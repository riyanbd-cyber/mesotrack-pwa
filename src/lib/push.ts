import { createCipheriv, createDecipheriv, createECDH, createHash, randomBytes } from "node:crypto";
import { sendNotification, type PushSubscription } from "web-push";

/** Only the browsers' own alert services, so a made-up address can't point the website somewhere else. */
const SERVICES = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
const WAIT_MS = 8000;

/** Alerts are off until PUSH_PRIVATE_KEY is set. The public key comes from it. */
function keys() {
  const secret = process.env.PUSH_PRIVATE_KEY?.trim();
  if (!secret || !/^[A-Za-z0-9_-]{43}$/.test(secret)) return null;
  const curve = createECDH("prime256v1");
  curve.setPrivateKey(Buffer.from(secret, "base64url"));
  return { secret, open: curve.getPublicKey("base64url"), lock: createHash("sha256").update(`push-devices:${secret}`).digest() };
}
export const publicKey = () => keys()?.open ?? null;

/** A device's address, checked and locked for the database. Null when it isn't a real one. */
export function sealDevice(value: unknown): { id: string; sealed: string } | null {
  const k = keys();
  const s = value as PushSubscription | null;
  if (!k || typeof s?.endpoint !== "string" || s.endpoint.length > 1500 || typeof s.keys?.p256dh !== "string" || typeof s.keys.auth !== "string") return null;
  if (s.keys.p256dh.length > 200 || s.keys.auth.length > 100) return null;
  let url: URL;
  try {
    url = new URL(s.endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port || !SERVICES.test(url.hostname)) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k.lock, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify({ endpoint: url.href, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } })), cipher.final()]);
  return { id: deviceId(url.href), sealed: Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url") };
}
export const deviceId = (endpoint: string) => createHash("sha256").update(endpoint).digest("hex");

export function openDevice(sealed: string): PushSubscription | null {
  const k = keys();
  if (!k) return null;
  try {
    const all = Buffer.from(sealed, "base64url");
    const plain = createDecipheriv("aes-256-gcm", k.lock, all.subarray(0, 12)).setAuthTag(all.subarray(12, 28));
    return JSON.parse(Buffer.concat([plain.update(all.subarray(28)), plain.final()]).toString()) as PushSubscription;
  } catch {
    return null;
  }
}

/** Returns how many phones took it. A phone that's gone is skipped. */
export async function sendAlert(devices: string[], alert: { title: string; body: string; url: string; tag: string }): Promise<number> {
  const k = keys();
  if (!k) return 0;
  const sent = await Promise.allSettled(
    devices.flatMap((d) => openDevice(d) ?? []).map((device) =>
      sendNotification(device, JSON.stringify(alert), {
        vapidDetails: { subject: "https://www.mesoanddiet.com", publicKey: k.open, privateKey: k.secret },
        TTL: 6 * 3600, urgency: "high", timeout: WAIT_MS,
      })
    )
  );
  return sent.filter((s) => s.status === "fulfilled").length;
}
