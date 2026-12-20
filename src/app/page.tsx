import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8 text-center gap-6">
      <h1 className="text-4xl font-bold">MesoTrack</h1>
      <p className="max-w-md text-neutral-400">
        Hypertrophy workout tracker and weighed macro PWA built for consistent progression.
      </p>
      <div className="flex gap-4">
        <Link
          href="/auth?mode=signup"
          className="px-5 py-2.5 rounded-lg bg-white text-black font-medium"
        >
          Sign Up
        </Link>
        <Link
          href="/auth?mode=login"
          className="px-5 py-2.5 rounded-lg border border-neutral-700 font-medium"
        >
          Log In
        </Link>
      </div>
    </main>
  );
}
