import { redirect } from "next/navigation";

// Old links and "save a new developer" land here: open it in the developers list.
export default async function DeveloperRedirect({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const p = new URLSearchParams({ id: id === "new" || /^[0-9a-f-]{36}$/i.test(id) ? id : "" });
  for (const k of ["saved", "error"]) if (sp[k]) p.set(k, sp[k]!);
  redirect(`/admin/developers?${p}`);
}
