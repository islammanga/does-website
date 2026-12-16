# When something goes wrong: finding the error

The website keeps a log of every visit and every error for a few days. Look there first when a page shows "Something went wrong", a form won't send, or a page looks empty.

## 1. The website's log (Cloudflare)

1. Sign in at **dash.cloudflare.com** → **Workers & Pages** → **does-website**.
2. Open the **Observability** tab (logs).
3. Pick a time range around when the problem happened, then filter by level **error**.

What the messages mean:

| Message starts with | What happened | What to do |
|---|---|---|
| `[data] … failed` | The site couldn't read the database. Pages still show, but some lists may be empty for those visitors. | Check Supabase (step 2). Usually it fixes itself; nothing broken is kept in the cache. |
| `[lead] could not be saved` | An enquiry form failed to save. | Check Supabase (step 2). The visitor was asked to try again or call. |
| `[lead] limit reached` | More than 30 enquiries arrived in 10 minutes, probably a bot. | Nothing, unless it keeps happening during a real campaign. Then raise the limit in `supabase/15-lead-limits.sql`. |
| `[lead] Turnstile check failed` | The bot check service couldn't be reached. | Usually brief. If it lasts, the forms keep refusing; tell the developer. |
| `Lead email failed` | The email alert for a new lead wasn't sent (the lead itself is saved). | Check the Resend key (once emails are set up). |
| `Exceeded CPU` / error 1102 | A page took too much work for the free plan. | Tell the developer which page. |

The **Metrics** tab shows how many requests failed over time, which is useful to see if a problem is ongoing.

## 2. The database (Supabase)

1. Sign in at **supabase.com** → the project.
2. If it says the project is **paused** (free projects pause after a week with no visits), press **Restore**.
3. **Logs** in the left menu shows database and API errors.

## 3. Backups

Every night GitHub saves the database (kept 14 days) and the uploaded files (kept 7 days): GitHub → the repository → **Actions** → **Database backup** → a run → **Artifacts**. A red run means that night's backup failed; GitHub emails the repository owner.
