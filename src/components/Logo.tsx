/** The M-and-leaf mark with the site name. The same mark is drawn in public/icon.svg. */
export default function Logo() {
  return (
    <span className="inline-flex items-center gap-2 text-base font-bold tracking-tight text-fg">
      <svg aria-hidden="true" viewBox="14 10 72 80" fill="none" className="h-6 w-auto">
        <path d="M22 82V40L50 67L78 40V82" stroke="currentColor" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M50 51C35 41 35 25 50 12C65 25 65 41 50 51Z" className="fill-accent" />
      </svg>
      <span>Meso <span className="text-accent">&amp;</span> Diet</span>
    </span>
  );
}
