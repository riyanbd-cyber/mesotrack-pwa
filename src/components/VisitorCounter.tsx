'use client';

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';

const ID = /[0-9a-f]{8}-[0-9a-f-]{27}/gi;

/** Counts page visits without cookies. Sends only the page, never a client's id or anything after the "?". */
function tidy(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  return { ...event, url: url.origin + url.pathname.replace(ID, '[id]') };
}

export default function VisitorCounter() {
  return <Analytics beforeSend={tidy} />;
}
