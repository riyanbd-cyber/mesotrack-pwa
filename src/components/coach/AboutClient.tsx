import { EXPERIENCE, PLACE, type ClientAnswers } from "@/lib/clientAnswers";

/** The starting answers that matter for a workout or for a diet. Undefined while they can't be loaded. */
export default function AboutClient({ answers, name, part }: { answers: ClientAnswers | null | undefined; name: string; part: "workout" | "diet" }) {
  if (answers === undefined) return null;
  if (!answers) return <p className="text-sm text-muted">{name} hasn&apos;t answered your starting questions yet. They&apos;re on their Coach page.</p>;
  const warnings = [
    part === "workout" ? ["Injuries", answers.injuries] : ["Doesn't eat", answers.avoid_foods],
    ["Health", answers.health],
  ].filter(([, text]) => text);
  if (part === "diet" && !warnings.length) return null;
  return (
    <section aria-label={`About ${name}`} className="flex flex-col gap-1.5 rounded-2xl bg-panel px-5 py-4 text-sm">
      {warnings.map(([label, text]) => (
        <p key={label} className="whitespace-pre-line break-words text-amber-300"><span className="font-semibold">{label}:</span> {text}</p>
      ))}
      {part === "workout" && (
        <p className="text-muted">{EXPERIENCE[answers.experience]} · {answers.days} {answers.days === 1 ? "day" : "days"} a week · {PLACE[answers.place]}</p>
      )}
    </section>
  );
}
