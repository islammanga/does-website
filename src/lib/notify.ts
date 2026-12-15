import "server-only";
import { leadAlert } from "@/lib/env";

type Lead = Record<string, string | null | undefined>;

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Emails the owner about a new lead through Resend's HTTP API.
 * Never throws: a failed email must never stop the lead from being saved.
 */
export async function emailNewLead(lead: Lead, projectName: string, siteOrigin: string) {
  const { apiKey, to, from } = leadAlert();
  if (!apiKey || !to) return;
  const rows = [
    ["Name", lead.name], ["Phone", lead.phone], ["Email", lead.email], ["Project", projectName],
    ["Unit type", lead.unit_type], ["Best time to call", lead.best_time], ["Message", lead.message], ["Sent from", lead.source_page],
  ].filter(([, v]) => v);
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#141412">
    <h2 style="margin:0 0 12px">New enquiry${projectName ? ` — ${esc(projectName)}` : ""}</h2>
    <table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="color:#6b6455;vertical-align:top">${esc(k)}</td><td style="white-space:pre-wrap">${esc(v)}</td></tr>`).join("")}</table>
    <p style="margin-top:16px"><a href="${esc(siteOrigin)}/admin/leads">Open the leads in the admin portal</a></p>
  </div>`;
  const text = rows.map(([k, v]) => `${k}: ${v}`).join("\n") + `\n\n${siteOrigin}/admin/leads`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from, to: to.split(",").map((x) => x.trim()).filter(Boolean),
        subject: `New enquiry: ${String(lead.name ?? "").slice(0, 60)}${projectName ? ` — ${projectName}` : ""}`,
        html, text,
        // A malformed address would make Resend refuse the whole email, so only use a valid-looking one.
        ...(lead.email && /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/i.test(lead.email) ? { reply_to: lead.email } : {}),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("Lead email failed:", res.status, (await res.text()).slice(0, 300));
  } catch (e) {
    console.error("Lead email failed:", (e as Error).message);
  }
}
