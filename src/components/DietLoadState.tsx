import { openDietStore, type DietSnapshot } from "@/lib/dietStore";

export default function DietLoadState({ phase }: { phase: DietSnapshot["phase"] }) {
  if (phase !== "error") return <p className="text-sm text-muted">Loading...</p>;
  return (
    <div className="text-sm text-muted">
      <p role="alert">Couldn&apos;t load your diet. Check your connection and try again.</p>
      <button
        type="button"
        onClick={() => void openDietStore()}
        className="mt-3 cursor-pointer rounded-xl bg-panel px-4 py-2.5 font-medium text-fg"
      >
        Try again
      </button>
    </div>
  );
}
