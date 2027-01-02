/** Alerts on this phone or computer, also when the site is closed. */
export type AlertState =
  /** Switched off on the website, or this browser can't do it. */
  | "none"
  /** An iPhone needs the site on its Home Screen first. */
  | "install"
  | "blocked" | "off" | "on";

const can = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const onHomeScreen = () => window.matchMedia("(display-mode: standalone)").matches;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

async function siteKey(): Promise<string | null> {
  const res = await fetch("/api/push");
  return res.ok ? ((await res.json()) as { key: string | null }).key : null;
}

export async function alertState(): Promise<AlertState> {
  const key = await siteKey().catch(() => null);
  if (!key) return "none";
  if (isIos() && !onHomeScreen()) return "install";
  if (!can()) return "none";
  if (Notification.permission === "denied") return "blocked";
  const registration = await navigator.serviceWorker.getRegistration();
  const device = await registration?.pushManager.getSubscription();
  if (!device || Notification.permission !== "granted") return "off";
  // Saved again each time, in case someone else signed in on this phone.
  return (await save(device)) ? "on" : "off";
}

const save = async (device: PushSubscription) =>
  (await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(device) })).ok;

/** Must run from a tap: phones only ask then. */
export async function turnOnAlerts(): Promise<AlertState> {
  if ((await Notification.requestPermission()) !== "granted") return Notification.permission === "denied" ? "blocked" : "off";
  const key = await siteKey();
  if (!key) return "none";
  await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  const registration = await navigator.serviceWorker.ready;
  const bytes = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const old = await registration.pushManager.getSubscription();
  const device = old ?? (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes }));
  if (!(await save(device))) throw new Error("Couldn't turn on alerts. Check your connection and try again.");
  return "on";
}

/** Before signing out, so the next person on this phone doesn't get them. */
export async function turnOffAlerts() {
  if (!can()) return;
  const device = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!device) return;
  await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: device.endpoint }) });
  await device.unsubscribe();
}
