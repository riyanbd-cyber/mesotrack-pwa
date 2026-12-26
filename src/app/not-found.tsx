export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="text-sm text-[#34d399]">
        That route doesn&apos;t exist in Meso &amp; Diet.
      </p>
      <a
        href="/app/diet"
        className="rounded-lg bg-[#050706] px-4 py-2 text-sm font-medium text-[#050706]"
      >
        Back to Dashboard
      </a>
    </main>
  );
}
