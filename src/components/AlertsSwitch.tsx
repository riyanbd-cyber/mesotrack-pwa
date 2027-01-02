"use client";

import { useEffect, useState } from "react";
import { alertState, turnOffAlerts, turnOnAlerts, type AlertState } from "@/lib/alerts";

/** Turns on alerts for this phone. Shows nothing where they can't work. */
export default function AlertsSwitch({ text, showOff = false }: { text: string; /** Also show that they're on, with a way to stop them. */ showOff?: boolean }) {
  const [state, setState] = useState<AlertState>("none");
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let gone = false;
    alertState().then((s) => !gone && setState(s), () => {});
    return () => {
      gone = true;
    };
  }, []);

  async function change(run: () => Promise<AlertState>) {
    setProblem("");
    try {
      setState(await run());
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  }
  if (state === "none" || ((state === "on" || state === "blocked") && !showOff)) return null;
  return (
    <div className="text-sm">
      {state === "off" && (
        <button type="button" onClick={() => void change(turnOnAlerts)} className="min-h-11 cursor-pointer text-left font-medium text-accent">{text}</button>
      )}
      {state === "on" && (
        <p className="text-muted">
          Alerts are on for this phone.{" "}
          <button type="button" onClick={() => void change(async () => (await turnOffAlerts(), "off"))} className="min-h-11 cursor-pointer font-medium text-fg">Turn off</button>
        </p>
      )}
      {state === "install" && <p className="py-2 text-muted">{text}: first add Meso &amp; Diet to your Home Screen. Tap Share, then &quot;Add to Home Screen&quot;, and open it from there.</p>}
      {state === "blocked" && <p className="py-2 text-muted">Alerts are blocked for this site. Allow notifications in your browser settings to get them.</p>}
      {problem && <p role="alert" className="text-rose-300">{problem}</p>}
    </div>
  );
}
