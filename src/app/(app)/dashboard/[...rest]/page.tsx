import { notFound } from "next/navigation";

// Any unknown address under /dashboard shows the portal's own "not found" ((app)/not-found.tsx)
// instead of the bare default page.
export default function CatchAll() {
  notFound();
}
