/** Short Cairo-time date for lists: "Today, 10:14", "Yesterday", "Mon 21 Dec", "3 Nov". */
export function when(iso: string) {
  const d = new Date(iso);
  const day = (x: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(x);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" }).format(d);
  if (day(d) === day(new Date())) return `Today, ${time}`;
  if (day(d) === day(new Date(Date.now() - 864e5))) return "Yesterday";
  const age = Date.now() - d.getTime();
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", ...(age < 6 * 864e5 ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short" }) }).format(d);
}

/** "Wed 23 Dec · 15:00" in Cairo time. */
export function slot(iso: string) {
  const d = new Date(iso);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", ...o }).format(d);
  return `${f({ weekday: "short", day: "numeric", month: "short" })} · ${f({ hour: "2-digit", minute: "2-digit" })}`;
}
