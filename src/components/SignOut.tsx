"use client";

import { turnOffAlerts } from "@/lib/alerts";

/** Signs out, and stops this phone's alerts so the next person doesn't get them. */
export default function SignOut({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <form
      action="/auth/signout" method="POST" className="mt-6"
      onSubmit={(e) => {
        const form = e.currentTarget;
        e.preventDefault();
        // Signing out never waits long for it.
        void Promise.race([turnOffAlerts().catch(() => {}), new Promise((done) => setTimeout(done, 2000))]).then(() => form.submit());
      }}
    >
      <button type="submit" className={className}>{children}</button>
    </form>
  );
}
