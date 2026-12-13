import { notFound } from "next/navigation";

// Any unknown address under /en or /ar shows the branded 404 (not-found.tsx) inside the site layout.
export default function CatchAll() {
  notFound();
}
