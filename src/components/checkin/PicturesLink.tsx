import Link from "next/link";
import { CARD } from "@/components/ui";

export default function PicturesLink({ href, weeks }: { href: string; weeks: number }) {
  return (
    <Link href={href} className={`${CARD} flex items-center justify-between gap-4`}>
      <span>
        <span className="block text-base font-semibold">Compare pictures</span>
        <span className="mt-0.5 block text-sm text-muted">{weeks === 1 ? "1 week so far" : `${weeks} weeks side by side`}</span>
      </span>
      <span aria-hidden="true" className="text-muted">›</span>
    </Link>
  );
}
