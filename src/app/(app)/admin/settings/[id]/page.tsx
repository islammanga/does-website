import { redirect } from "next/navigation";

// Old links (/admin/settings/1) open the settings page.
export default async function SettingsRedirect({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const p = new URLSearchParams();
  for (const k of ["saved", "error"]) if (sp[k]) p.set(k, sp[k]!);
  redirect(`/admin/settings${p.size ? `?${p}` : ""}`);
}
