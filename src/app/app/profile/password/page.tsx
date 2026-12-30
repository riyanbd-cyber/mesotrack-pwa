"use client";

import { useState } from "react";
import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";
import { Field, PRIMARY } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

export default function PasswordPage() {
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    setSaved(false);
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) throw error;
      setPassword("");
      setSaved(true);
      setStatus("Your new password is saved.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Couldn't save your password.");
    }
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-6">
      <Link href="/app/profile" className="text-sm text-muted hover:text-fg">‹ Profile</Link>
      <h1 className="mb-6 mt-2 text-2xl font-bold tracking-tight">New password</h1>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="New password (at least 8 characters)">
          <PasswordInput value={password} onChange={setPassword} isNew />
        </Field>
        <button type="submit" disabled={status === "saving"} className={PRIMARY}>
          {status === "saving" ? "Saving..." : "Save password"}
        </button>
        {status && status !== "saving" && (
          <p role="status" className={`text-sm ${saved ? "text-accent" : "text-rose-300"}`}>{status}</p>
        )}
      </form>
    </main>
  );
}
