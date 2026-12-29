/** Only allows paths inside this site, so a sign-in link can't send people somewhere else. */
export function safeNext(path: string | null | undefined, fallback = "/app/workout"): string {
  return path && /^\/(?![/\\])/.test(path) ? path : fallback;
}
