// Line icons for the portal and admin (18px, currentColor). Decorative: always next to a text label.
const P = ({ d, children }: { d?: string; children?: React.ReactNode }) => (
  <svg className="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {d ? <path d={d} /> : children}
  </svg>
);

export const Ic = {
  search: () => <P><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></P>,
  star: () => <P d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8L3.5 9.7l5.9-.9z" />,
  send: () => <P><path d="M21 3 10 14" /><path d="m21 3-7 18-4-7-7-4z" /></P>,
  user: () => <P><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.4-3.6 4.2-5.3 7.5-5.3s6.1 1.7 7.5 5.3" /></P>,
  chart: () => <P><path d="M4 20h16" /><path d="M7 16V9" /><path d="M12 16V5" /><path d="M17 16v-4" /></P>,
  building: () => <P><path d="M4 21V5l8-2v18" /><path d="M12 9h8v12" /><path d="M7.5 8h1M7.5 12h1M7.5 16h1M15.5 13h1M15.5 17h1" /><path d="M2.5 21h19" /></P>,
  upload: () => <P><path d="M12 15V4" /><path d="m7 9 5-5 5 5" /><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" /></P>,
  grid: () => <P><rect x="4" y="4" width="6.5" height="6.5" rx="1" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" /></P>,
  layers: () => <P><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 13 9 5 9-5" /></P>,
  mail: () => <P><rect x="3" y="5" width="18" height="14" rx="1.5" /><path d="m3.5 6 8.5 7 8.5-7" /></P>,
  users: () => <P><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1-3.2 3.5-4.8 6.5-4.8s5.5 1.6 6.5 4.8" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 15.4c1.7.6 2.9 2 3.5 4.6" /></P>,
  sliders: () => <P><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></P>,
  globe: () => <P><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.2 3.4 8.5s-1.1 6.1-3.4 8.5c-2.3-2.4-3.4-5.2-3.4-8.5S9.7 5.9 12 3.5z" /></P>,
  logout: () => <P><path d="M14 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4" /><path d="M10 16 6 12l4-4" /><path d="M6 12h10" /></P>,
  map: () => <P><path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2z" /><path d="M9 4v14M15 6v14" /></P>,
  image: () => <P><rect x="3" y="4" width="18" height="16" rx="1.5" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></P>,
  list: () => <P d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  clock: () => <P><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></P>,
  pin: () => <P><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></P>,
  check: () => <P d="m5 12.5 4.5 4.5L19 7.5" />,
  close: () => <P d="M6 6l12 12M18 6 6 18" />,
  plus: () => <P d="M12 5v14M5 12h14" />,
  edit: () => <P d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  eye: () => <P><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></P>,
  trash: () => <P d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />,
  back: () => <P d="M19 12H5m6-6-6 6 6 6" />,
  arrow: () => <P d="M5 12h14m-6-6 6 6-6 6" />,
  sort: () => <P d="M4 7h16M7 12h10M10 17h4" />,
  doc: () => <P><path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></P>,
  download: () => <P><path d="M12 4v11" /><path d="m7 10 5 5 5-5" /><path d="M5 20h14" /></P>,
  chat: () => <P d="M4 20l1.3-3.9A8 8 0 1 1 8 19z" />,
  copy: () => <P><rect x="8" y="8" width="12" height="12" rx="1.5" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></P>,
  phone: () => <P d="M5 4h3.5l1.5 4.5-2.2 1.3a11 11 0 0 0 6.4 6.4l1.3-2.2L20 15.5V19a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" />,
  calc: () => <P><rect x="5" y="3" width="14" height="18" rx="1.5" /><path d="M8 7h8M8.5 12h0M12 12h0M15.5 12h0M8.5 16h0M12 16h0M15.5 16h0" /></P>,
  compare: () => <P><rect x="3" y="5" width="7" height="14" rx="1" /><rect x="14" y="5" width="7" height="14" rx="1" /></P>,
  news: () => <P><rect x="3" y="5" width="18" height="14" rx="1.5" /><path d="M7 9h10M7 13h6" /></P>,
};
