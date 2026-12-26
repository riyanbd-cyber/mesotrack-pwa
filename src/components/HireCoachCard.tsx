import Link from "next/link";

export function HireCoachCard({ hasCoach = false }: { hasCoach?: boolean }) {
  return (
    <Link
      href={hasCoach ? "/coach/workspace" : "/coaching"}
      className="block rounded-2xl border border-emerald-500/35 bg-[#111618] p-5 hover:border-emerald-500/35 transition"
    >
      <p className="text-xs font-semibold uppercase tracking-widest text-[#34d399]">Coaching</p>
      <h2 className="text-lg font-bold mt-1 text-[#34d399]">{hasCoach ? "My Coach" : "Hire a Coach"}</h2>
      <p className="text-sm text-[#34d399] mt-1">
        {hasCoach
          ? "Open your split-screen plan, set logs, and weekly muscle compliance."
          : "Pick from 3 coaches for custom weekly splits, target sets, RIR, and meal plans."}
      </p>
    </Link>
  );
}
