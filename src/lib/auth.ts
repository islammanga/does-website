import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { isConfigured } from "@/lib/env";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone?: string | null;
  role: "admin" | "member";
  is_active: boolean;
};

export async function getCurrentProfile(): Promise<Profile | null> {
  if (!isConfigured()) return null;
  const supabase = await serverClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  return (data as Profile) ?? null;
}

/** Any active account (member or admin). */
export async function requireMember(): Promise<Profile> {
  const p = await getCurrentProfile();
  if (!p) redirect("/login");
  if (!p.is_active) redirect("/login?error=inactive");
  return p;
}

export async function requireAdmin(): Promise<Profile> {
  const p = await requireMember();
  if (p.role !== "admin") redirect("/dashboard");
  return p;
}
