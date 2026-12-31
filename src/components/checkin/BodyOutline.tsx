import { facesLeft, outline, type Side } from "@/lib/silhouette";

/** Where to stand. Over the camera, everything outside the body is dimmed. */
export default function BodyOutline({ side, dim = false, className = "" }: { side: Side; dim?: boolean; className?: string }) {
  const { body, arm } = outline(side);
  return (
    <svg viewBox="0 0 300 400" aria-hidden="true" className={className}>
      <g transform={facesLeft(side) ? "translate(300 0) scale(-1 1)" : undefined} fill="none" stroke="currentColor" strokeLinejoin="round">
        {dim && <path d={`M0 0H300V400H0Z${body}`} fillRule="evenodd" fill="#000" fillOpacity={0.45} stroke="none" />}
        {dim && <path d={body} strokeWidth={9} strokeOpacity={0.18} />}
        <path d={body} strokeWidth={dim ? 2.5 : 4} />
        {arm && <path d={arm} strokeWidth={dim ? 1.5 : 2.5} strokeOpacity={0.5} />}
      </g>
    </svg>
  );
}
