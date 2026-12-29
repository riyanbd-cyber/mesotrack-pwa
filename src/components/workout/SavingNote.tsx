/** Floats near the top while a plan change is on its way, so a tap never seems ignored. */
export default function SavingNote({ show }: { show: boolean }) {
  return (
    <p role="status" className="pointer-events-none fixed inset-x-0 top-4 z-50 text-center sm:top-20">
      {show && <span className="rounded-full bg-fg px-4 py-2 text-sm font-medium text-ink shadow-lg">Saving...</span>}
    </p>
  );
}
