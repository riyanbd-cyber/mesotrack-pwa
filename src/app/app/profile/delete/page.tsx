"use client";

import { useState } from "react";
import Link from "next/link";
import { CARD, Field, INPUT } from "@/components/ui";
import { deleteAllPictures } from "@/lib/checkinPictures";
import { deleteAllFoodPhotos } from "@/lib/foodRequests";
import { deleteMyAccount, getUserId } from "@/lib/coach";
import { createClient } from "@/lib/supabase/client";

export default function DeleteAccountPage() {
  const [typed, setTyped] = useState("");
  const [status, setStatus] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("deleting");
    try {
      const uid = await getUserId();
      if (uid) await Promise.all([deleteAllPictures(uid), deleteAllFoodPhotos(uid)]);
      await deleteMyAccount();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "That didn't work.");
      return;
    }
    // The account is gone, so only this device is left to clean up.
    await createClient().auth.signOut({ scope: "local" }).catch(() => {});
    Object.keys(localStorage).filter((k) => k.startsWith("mesotrack")).forEach((k) => localStorage.removeItem(k));
    window.location.replace("/");
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <Link href="/app/profile" className="text-sm text-muted hover:text-fg">‹ Profile</Link>
      <h1 className="mb-2 mt-2 text-2xl font-bold tracking-tight">Delete my account</h1>
      <p className="text-sm leading-relaxed text-muted">
        This permanently deletes your account, workouts, diet and messages. If you&apos;re a coach, it also deletes your coach
        page, client list and payment records. It can&apos;t be undone.
      </p>
      <a href="/api/account/export" download className="mt-3 inline-block py-2 text-sm font-medium text-accent">Download my data first</a>
      <form onSubmit={submit} className={`${CARD} mt-4 flex flex-col gap-4`}>
        <Field label='Type "delete" to confirm'>
          <input autoComplete="off" autoCapitalize="none" value={typed} onChange={(e) => setTyped(e.target.value)} className={INPUT} />
        </Field>
        <button
          type="submit"
          disabled={typed.trim().toLowerCase() !== "delete" || status === "deleting"}
          className="cursor-pointer rounded-xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white disabled:cursor-default disabled:opacity-40"
        >
          {status === "deleting" ? "Deleting..." : "Delete my account for good"}
        </button>
        {status && status !== "deleting" && <p role="alert" className="text-sm text-rose-300">{status}</p>}
      </form>
    </main>
  );
}
