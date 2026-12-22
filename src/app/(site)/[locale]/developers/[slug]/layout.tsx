import { notFound } from "next/navigation";
import { getDeveloper } from "@/lib/data";

// Runs before the page's loading screen, so a developer that doesn't exist answers with a real 404 status.
export default async function DeveloperLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(await getDeveloper(slug))) notFound();
  return children;
}
