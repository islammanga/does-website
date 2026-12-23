// The redesign's fonts (design/HANDOFF.md §3), served from the site itself by next/font:
// no wait for Google before text shows, and fallbacks sized to match (less jumping).
// Each sets a CSS variable on <html>; site.css and app.css read them (--f-*).
import { Amiri, Cormorant_Garamond, IBM_Plex_Sans_Arabic, Outfit } from "next/font/google";

const display = Cormorant_Garamond({ subsets: ["latin"], weight: ["300", "400", "500"], style: ["normal", "italic"], display: "swap", variable: "--f-display" });
const body = Outfit({ subsets: ["latin"], weight: ["300", "400", "500", "600"], display: "swap", variable: "--f-body" });
// Arabic: only downloaded where Arabic text is shown, so not preloaded on English pages.
const displayAr = Amiri({ subsets: ["arabic"], weight: ["400", "700"], display: "swap", preload: false, variable: "--f-display-ar" });
const bodyAr = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["300", "400", "500", "600"], display: "swap", preload: false, variable: "--f-body-ar" });

/** Put on <html>. */
export const fontVars = [display.variable, body.variable, displayAr.variable, bodyAr.variable].join(" ");
