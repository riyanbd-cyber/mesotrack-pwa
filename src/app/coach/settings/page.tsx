"use client";

import { useCoach } from "@/components/coach/CoachArea";
import CoachPageForm from "@/components/coach/CoachPageForm";
import { saveCoachPage } from "@/lib/coach";

export default function CoachSettingsPage() {
  const { uid, page, reload } = useCoach();
  return (
    <>
      <p className="mb-6 text-sm text-muted">
        {page.listed
          ? "Your page is in the public list of coaches."
          : "Only people with your invite link can see your page. The site owner decides who is in the public list."}
      </p>
      <CoachPageForm
        page={page}
        save={async (values) => {
          await saveCoachPage(uid, values, false);
          await reload();
        }}
      />
    </>
  );
}
