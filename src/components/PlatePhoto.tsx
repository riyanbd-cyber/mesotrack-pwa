"use client";

import { useState } from "react";
import Link from "next/link";
import type { PlateFood } from "@/lib/plate";
import { shrinkPhoto } from "@/lib/shrinkPhoto";

export type PhotoAccess = { on: boolean; plan?: "guest" | "free" | "paid" | "owner"; left?: number; paused?: boolean };

const LONGEST_SIDE = 1024;
const PROBLEMS: Record<string, string> = {
  no_food: "We couldn't see any food in that photo. Try again from above, with good light. It didn't use up a photo.",
  none_left: "You've used all your photos for now.",
  paused: "Photos are paused for the rest of this month. You can still search for your food.",
  signin: "Please sign in again to use photos.",
  format: "We couldn't open that picture. Try another one.",
  failed: "We couldn't read that photo. Please try again. If it keeps happening, search for your food instead.",
};

/** "Take a photo of your plate": gives back the foods it could see. */
export default function PlatePhoto({ access, onPhoto, onFound, onLeft }: {
  access: PhotoAccess;
  /** The small copy, in base64. */
  onPhoto?: (base64: string) => void;
  onFound: (foods: PlateFood[]) => void;
  onLeft: (left: number) => void;
}) {
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState("");

  async function send(file: File) {
    setProblem("");
    setReading(true);
    let issue = "failed";
    try {
      const photo = await shrinkPhoto(file, LONGEST_SIDE).catch(() => "");
      if (!photo) {
        issue = "format";
        return;
      }
      onPhoto?.(photo);
      const res = await fetch("/api/plate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photo }),
      });
      const body = await res.json();
      if (!res.ok) {
        issue = body.error in PROBLEMS ? body.error : "failed";
        if (issue === "none_left") onLeft(0);
        return;
      }
      issue = "";
      onLeft(body.left);
      onFound(body.foods);
    } catch {
      // Lost connection: "failed" is already the message.
    } finally {
      setProblem(issue && PROBLEMS[issue]);
      setReading(false);
    }
  }

  const { plan, left = 0, paused } = access;
  const box = "block w-full rounded-2xl border border-dashed border-line px-4 py-4 text-center text-sm";
  const note = (text: string) => <span className="mt-0.5 block text-xs font-normal text-muted">{text}</span>;

  if (plan === "guest") {
    return (
      <Link href="/auth" className={`${box} font-medium text-accent`}>
        Take a photo of your plate
        {note("Sign in to try it free")}
      </Link>
    );
  }
  if (paused || (left <= 0 && !reading)) {
    return (
      <p className={`${box} text-muted`}>
        {paused ? PROBLEMS.paused : plan === "free" ? "You've used your free photos. Subscriptions are coming soon." : "You've used today's photos. You get more tomorrow."}
      </p>
    );
  }
  return (
    <div>
      <label className={`${box} font-medium text-accent focus-within:border-accent ${reading ? "" : "cursor-pointer hover:bg-field"}`}>
        {reading ? "Looking at your plate..." : "Take a photo of your plate"}
        {note(reading ? "This takes a few seconds" : plan === "free" ? `${left} free ${left === 1 ? "photo" : "photos"} left` : `${left} left today`)}
        <input
          type="file" accept="image/*" disabled={reading} className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) send(file);
          }}
        />
      </label>
      <p role="status" className={problem ? "mt-2 px-2 text-sm text-rose-300" : "sr-only"}>{problem}</p>
    </div>
  );
}
