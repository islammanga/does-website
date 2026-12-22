// Sign in · forgot password · new password (design: PortalLogin). Dark story on the left, the form on cream.
export function AuthFrame({ title, sub, children }: { title: string; sub?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="au">
      <section className="au-dark" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/dose-logo-gold.svg" alt="" width={108} height={42} />
        <small>Partner portal</small>
        <p className="au-h">The whole market,<br /><em>in your pocket.</em></p>
        <p className="au-p">Every project, every unit and today&rsquo;s prices, ready to send to your client in a minute.</p>
      </section>
      <main className="au-form">
        <div className="au-in">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="au-logo" src="/brand/dose-logo-gold.svg" alt="Dose Investment" width={92} height={36} />
          <h1>{title}</h1>
          {sub && <p className="sub au-sub">{sub}</p>}
          {children}
        </div>
      </main>
    </div>
  );
}
