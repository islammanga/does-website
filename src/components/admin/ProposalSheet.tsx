import { areaText, STATUS, type loadCompare } from "@/lib/market/compare-data";
import { CATEGORY_LABEL } from "@/lib/market/normalize";
import { area, beds, fmtInt, range } from "@/lib/market/format";

type Data = Awaited<ReturnType<typeof loadCompare>>;
const today = () => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "long", year: "numeric" }).format(new Date());

// The printed proposal in one fixed Dose layout. Every page of the PDF ends
// with the partner's name and phone (see .pp-foot in app.css).
export function ProposalSheet({ data, client, withUnits, partner }: {
  data: Data; client: string; withUnits: boolean;
  partner: { full_name?: string | null; phone?: string | null; email?: string | null };
}) {
  const { cols, bestPrice, bestPpm, updated } = data;
  const me = partner;
  const asOf = updated ? new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "long", year: "numeric" }).format(new Date(updated)) : null;

  const rows: [string, (c: (typeof cols)[number]) => React.ReactNode][] = [
    ["Developer", (c) => c.p.developer || "—"],
    ["Location", (c) => areaText(c.p) || "—"],
    ["Status", (c) => STATUS[c.p.status] ?? "—"],
    ["Delivery", (c) => c.p.delivery || "—"],
    ["Starting price", (c) => <span className={c.priceMin != null && c.priceMin === bestPrice ? "pp-best" : ""}>EGP {fmtInt(c.priceMin)}</span>],
    ["Price range", (c) => `EGP ${range(c.priceMin, c.priceMax)}`],
    ["Price per m²", (c) => <span className={c.ppmMin != null && c.ppmMin === bestPpm ? "pp-best" : ""}>EGP {range(c.ppmMin, c.ppmMax, fmtInt)}</span>],
    ["Unit sizes", (c) => area(c.buaMin, c.buaMax)],
    ["Bedrooms", (c) => beds(c.bedMin, c.bedMax)],
    ["Unit types", (c) => [...c.cats.keys()].map((k) => CATEGORY_LABEL[k] ?? k).join(", ") || "—"],
    ["Finishing", (c) => c.p.finishing || "—"],
    ["Cash discount", (c) => c.p.cash_discount || "—"],
    ["Maintenance", (c) => c.p.maintenance || "—"],
    ["Club membership", (c) => c.p.club_fees || "—"],
    ["Parking", (c) => c.p.parking_fees || "—"],
    ["Project size", (c) => c.p.project_area || "—"],
  ];

  return (
    <div className={`pp${cols.length > 2 ? " wide" : ""}`}>
      {/* The table's footer row repeats on every printed page and keeps space for the fixed footer. */}
      <table className="pp-frame">
        <tbody><tr><td>
          <header className="pp-head">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="pp-logo-img" src="/brand/dose-logo-gold.svg" alt="Dose Investment" width={92} height={36} />
            <div className="pp-meta">
              <span>Property comparison</span>
              <span>{today()}</span>
            </div>
          </header>

          <h1 className="pp-title">{cols.map((c) => c.p.name).join(" · ")}</h1>
          {client && <p className="pp-for">Prepared for <b>{client}</b></p>}

          <table className="pp-table">
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">Detail</span></th>
                {cols.map((c) => <th scope="col" key={c.p.id}>{c.p.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, cell]) => (
                <tr key={label}><th scope="row">{label}</th>{cols.map((c) => <td key={c.p.id}>{cell(c)}</td>)}</tr>
              ))}
            </tbody>
          </table>
          {(bestPrice != null || bestPpm != null) && <p className="pp-key"><span className="pp-best">Highlighted</span> = lowest of the projects compared.</p>}

          <h2 className="pp-h2">Payment plans</h2>
          <div className={`pp-plans n${cols.length}`}>
            {cols.map((c) => (
              <section key={c.p.id} className="pp-plan">
                <h3>{c.p.name}</h3>
                {c.plans.length ? (
                  <ul>{[...new Set(c.plans.flatMap((pl) => pl.split("\n")).map((l) => l.trim()).filter(Boolean))].map((l, i) => <li key={i}>{l}</li>)}</ul>
                ) : <p>Ask for the current plans.</p>}
              </section>
            ))}
          </div>

          {withUnits && cols.map((c) => (
            <section key={c.p.id} className="pp-units">
              <h2 className="pp-h2">{c.p.name}: units and prices</h2>
              <table className="pp-table small">
                <thead><tr><th scope="col">Unit</th><th scope="col">Bedrooms</th><th scope="col">Size</th><th scope="col">Price (EGP)</th><th scope="col">Finishing</th><th scope="col">Delivery</th></tr></thead>
                <tbody>
                  {c.units.map((u) => (
                    <tr key={u.id}>
                      <td>{u.unit_type}{u.phase ? <span className="pp-sub">{u.phase}</span> : null}</td>
                      <td>{beds(u.bedrooms)}</td>
                      <td>{area(u.bua_from, u.bua_to)}</td>
                      <td>{range(u.price_from, u.price_to, fmtInt)}</td>
                      <td>{u.finishing || c.p.finishing || "—"}</td>
                      <td>{u.delivery || c.p.delivery || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}

          <p className="pp-note">
            Prices, payment plans and availability are indicative{asOf ? `, from developer price lists updated ${asOf}` : ""}, and can change
            without notice. They are not an offer. Please confirm with your Dose advisor before booking.
          </p>
        </td></tr></tbody>
        <tfoot><tr><td><div className="pp-foot-space" /></td></tr></tfoot>
      </table>

      <footer className="pp-foot">
        <span><b>{me.full_name || me.email}</b>{me.phone && <> · <span dir="ltr">{me.phone}</span></>}{me.email && <> · {me.email}</>}</span>
        <span className="pp-foot-brand">DOSE INVESTMENT</span>
      </footer>
    </div>
  );
}
