"use client";

import { useRouter } from "next/navigation";
import DietLoadState from "@/components/DietLoadState";
import DietSetup from "@/components/DietSetup";
import { DEFAULT_DIET_PROFILE } from "@/lib/dietProfile";
import { getDietValue, useDietStore } from "@/lib/dietStore";

export default function BodyStatsPage() {
  const router = useRouter();
  const { phase, data } = useDietStore();
  const plan = getDietValue(data, "plan");

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Body stats &amp; goal</h1>
      {phase === "ready" ? (
        <DietSetup
          initial={{ ...DEFAULT_DIET_PROFILE, ...getDietValue(data, "profile") }}
          lockedBy={plan?.locked ? plan.coachName : undefined}
          onSaved={() => router.push("/app/diet")}
        />
      ) : (
        <DietLoadState phase={phase} />
      )}
    </main>
  );
}
