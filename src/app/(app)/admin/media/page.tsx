import Link from "next/link";
import { listMedia, mediaUsage } from "@/lib/admin/media";
import { deleteMedia } from "@/lib/admin/actions";
import { mediaUrl } from "@/lib/data";
import { Flash } from "@/components/admin/Shell";
import { CopyButton } from "@/components/admin/CopyButton";
import { AutoSubmit } from "@/components/admin/AutoSubmit";
import { SubmitButton } from "@/components/admin/SubmitButton";

const PER_PAGE = 48;
const size = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default async function MediaPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [files, used] = await Promise.all([listMedia(), mediaUsage()]);
  const folders = [...new Set(files.map((f) => f.folder))].sort();
  let shown = files;
  if (sp.folder) shown = shown.filter((f) => f.folder === sp.folder);
  if (sp.use === "unused") shown = shown.filter((f) => !used.has(f.path));
  if (sp.use === "used") shown = shown.filter((f) => used.has(f.path));
  const total = files.reduce((n, f) => n + f.size, 0);
  const unused = files.filter((f) => !used.has(f.path));
  const page = Math.max(1, Number(sp.page) || 1);
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const slice = shown.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const back = new URLSearchParams(Object.entries({ folder: sp.folder, use: sp.use, page: sp.page }).filter(([, v]) => v) as [string, string][]).toString();
  const pageHref = (n: number) => `/admin/media?${new URLSearchParams({ ...(sp.folder ? { folder: sp.folder } : {}), ...(sp.use ? { use: sp.use } : {}), page: String(n) })}`;

  return (
    <>
      <header className="fd-head">
        <div>
          <p className="kick">Admin</p>
          <h1>Media library</h1>
          <p className="help">
            {files.length} files · {size(total)} of the 1 GB free storage
            {unused.length > 0 && <> · <Link href="/admin/media?use=unused">{unused.length} not used anywhere ({size(unused.reduce((n, f) => n + f.size, 0))})</Link></>}
          </p>
        </div>
      </header>
      <Flash sp={sp} />
      <form key={JSON.stringify(sp)} className="list-tools" action="/admin/media">
        <AutoSubmit />
        <label className="f">Folder
          <select name="folder" defaultValue={sp.folder ?? ""}><option value="">All</option>{folders.map((f) => <option key={f}>{f}</option>)}</select>
        </label>
        <label className="f">Show
          <select name="use" defaultValue={sp.use ?? ""}><option value="">All files</option><option value="used">In use</option><option value="unused">Not used</option></select>
        </label>
        <button className="btn light" type="submit">Filter</button>
      </form>

      {slice.length ? (
        <ul className="media-grid">
          {slice.map((f) => {
            const uses = used.get(f.path) ?? [];
            const url = mediaUrl(f.path);
            const isImg = f.type.startsWith("image/") || /\.(webp|jpe?g|png|gif|avif)$/i.test(f.path);
            return (
              <li key={f.path} className="card">
                <a href={url} target="_blank" rel="noreferrer" className="media-thumb">
                  {isImg ? <img src={url} alt="" loading="lazy" /> : <span>{f.path.split(".").pop()?.toUpperCase()}</span>}
                </a>
                <div className="media-meta">
                  <span title={f.path}>{f.folder} · {size(f.size)}</span>
                  {uses.length ? <span className="badge yes" title={uses.join("\n")}>In use: {uses[0]}{uses.length > 1 ? ` +${uses.length - 1}` : ""}</span> : <span className="badge">Not used</span>}
                </div>
                <div className="actions" style={{ paddingTop: 4 }}>
                  <CopyButton text={url} />
                  <form action={deleteMedia} className="media-del">
                    <input type="hidden" name="path" value={f.path} />
                    <input type="hidden" name="back" value={back} />
                    {uses.length > 0 && <label className="check" style={{ fontWeight: 400, fontSize: 12 }}><input type="checkbox" name="force" value="yes" required />Delete anyway</label>}
                    <SubmitButton label="Delete" pendingLabel="Deleting…" className="btn danger" />
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="sub">No files here.</p>}

      {pages > 1 && (
        <nav className="actions" aria-label="Pages" style={{ marginTop: 16 }}>
          {page > 1 && <Link className="btn light" href={pageHref(page - 1)}>← Previous</Link>}
          <span className="sub">Page {page} of {pages}</span>
          {page < pages && <Link className="btn light" href={pageHref(page + 1)}>Next →</Link>}
        </nav>
      )}
    </>
  );
}
