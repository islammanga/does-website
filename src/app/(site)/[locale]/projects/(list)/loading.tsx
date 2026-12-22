// Projects list while it loads (design/source/Skeleton.dc.html): the heading and the card grid as shimmering shapes.
const SIZES = [[2, 2], [1, 2], [1, 1], [1, 1], [2, 1], [1, 1], [1, 1]];

export default function Loading() {
  return (
    <div className="sk" aria-busy="true">
      <div className="sk-hero"><div className="wrap"><i className="sk-l s1" /><i className="sk-l s2" /><i className="sk-l s3" /><i className="sk-l s4" /></div></div>
      <div className="on-light sk-body">
        <div className="wrap">
          <div className="sk-tabs">{[1, 2, 3, 4, 5, 6].map((k) => <i key={k} />)}</div>
          <div className="coll">
            {SIZES.map(([c, r], k) => (
              <div key={k} className="sk-card" style={{ gridColumn: `span ${c}`, gridRow: `span ${r}` }}>
                <span><i className="sk-l x1" /><i className="sk-l x2" /><i className="sk-l x3" /></span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
