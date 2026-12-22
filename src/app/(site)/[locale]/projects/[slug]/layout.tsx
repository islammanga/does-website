import { notFound } from "next/navigation";
import { getProject } from "@/lib/data";
import { getCurrentProfile } from "@/lib/auth";

// Runs before the page's loading screen, so a project that doesn't exist answers
// with a real 404 status (the page itself streams after the loader, too late to change it).
// Admins pass through: they may be previewing an unpublished project (?preview=1).
export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(await getProject(slug))) {
    const me = await getCurrentProfile();
    if (!(me?.role === "admin" && me.is_active)) notFound();
  }
  return children;
}
