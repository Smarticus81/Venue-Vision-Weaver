/** Regenerate venue email artwork and legacy browser entry points from the web identity.
 * Run with pnpm --filter @workspace/brand run build:venue and a Playwright Chromium install.
 */
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";
import { VENUE_ARCH } from "../src/glimpse.js";
import { ico } from "./ico.js";

const web = (name: string) => fileURLToPath(new URL(`../../../artifacts/wedding-app/${name}`, import.meta.url));
const asset = (name: string) => web(`public/${name}`);
const fontUrl = (name: string) => `data:font/woff2;base64,${readFileSync(asset(`fonts/${name}.woff2`)).toString("base64")}`;

// Use the page typography and linked arches at 4x. Mail clients cannot reliably load web fonts or SVG.
const css = readFileSync(web("src/styles/venue.css"), "utf8")
  .replace("/fonts/instrument-serif.woff2", fontUrl("instrument-serif"));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage({ viewport: { width: 144, height: 54 }, deviceScaleFactor: 4 });
  await page.setContent(`<style>
    @font-face {font-family:Figtree;src:url("${fontUrl("figtree-latin-variable")}") format("woff2");font-weight:100 900}
    ${css}
    body {margin:0;display:grid;place-items:center;height:54px}
    .gv-logo {font-size:33px;gap:10px}
    .gv-logo svg {width:39px}
    .gv-logo small {font-size:9px}
  </style><span class="gv-logo">
    <svg width="39" height="42" viewBox="0 0 40 42" stroke="currentColor" stroke-width="1.7" fill="none">
      <path d="${VENUE_ARCH}"/>
    </svg><span>Glimpse <small>Venue</small></span></span>`);
  await page.evaluate("document.fonts.ready");
  for (const [tone, color] of [["ink", "var(--gv-dusk)"], ["reversed", "var(--gv-chalk)"]]) {
    await page.addStyleTag({ content: `body{color:${color}}` });
    await page.screenshot({ path: asset(`brand/venue-lockup-${tone}.png`), omitBackground: true });
  }

  // Render the social card as HTML so the image stays in sync with the website typography.
  const card = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  const data = (file: string) => readFileSync(asset("brand/" + file)).toString("base64");
  await card.setContent(`<style>
    @font-face {font-family:Figtree;src:url("${fontUrl("figtree-latin-variable")}") format("woff2");font-weight:100 900}
    ${css}
    body {margin:0; padding:42px 64px; color:var(--gv-chalk); font:23px/1.4 Figtree;
      background:linear-gradient(90deg,rgba(17,21,12,.97),rgba(17,21,12,.78) 32%,transparent 74%),
        url(data:image/webp;base64,${data("villa-1920.webp")}) 63% 50% / cover no-repeat;}
    header {border-bottom:1px solid #fff5; padding-bottom:21px}
    img {display:block}
    .gv-kicker {color:var(--gv-pollen);font-size:14px;margin:56px 0 24px}
    h1 {font:400 104px/.98 var(--gv-type);letter-spacing:-.035em;margin:0}
    p {max-width:465px;margin-top:26px}
  </style><header><img width="148" src="data:image/png;base64,${data("venue-lockup-reversed.png")}"></header>
  <div class="gv-kicker">For wedding venues</div>
  <h1>Your venue.<br>Their wedding.</h1>
  <p>Give couples four wedding previews, a personal reel and a link to check their date.</p>`);
  await card.evaluate("document.fonts.ready");
  await card.screenshot({ path: asset("brand/venue-social.jpg"), quality: 93 });
} finally {
  await browser.close();
}

// Some browsers and social crawlers request these paths even without an explicit link.
copyFileSync(asset("brand/venue.svg"), asset("favicon.svg"));
for (const size of [192, 512]) copyFileSync(asset(`brand/venue-${size}.png`), asset(`icon-${size}.png`));
const tile = sharp(asset("brand/venue-512.png"));
await tile.clone().resize(180).png().toFile(asset("apple-touch-icon.png"));
await tile.clone().resize(384).extend({ top: 64, bottom: 64, left: 64, right: 64, background: "#191c16" })
  .flatten({ background: "#191c16" }).png().toFile(asset("icon-maskable-512.png"));
const icons = await Promise.all([16, 32, 48].map(async size => ({
  size, data: await tile.clone().resize(size).png().toBuffer(),
})));
writeFileSync(asset("favicon.ico"), ico(icons));
await sharp(asset("brand/venue-social.jpg")).png({ palette: true }).toFile(asset("og-image.png"));
