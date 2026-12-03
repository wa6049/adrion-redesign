// Screenshots of the Transfers page with motion on, local fonts, placeholder photos (no internet here).
// usage: node tools/tp-shot.js [path] [outPrefix]
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const DIST = path.join(__dirname, '..', 'dist'); const OUT = path.join(__dirname, '..', 'shots');
const FONTS = '/tmp/fontchk/node_modules/@fontsource';
fs.mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  let f = u.startsWith('/__f/') ? path.join(FONTS, u.slice(5)) : path.join(DIST, u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
}).listen(4175);
const fontCss = `@font-face{font-family:"Marcellus SC";src:url(http://localhost:4175/__f/marcellus-sc/files/marcellus-sc-latin-ext-400-normal.woff2)}@font-face{font-family:"Marcellus SC";src:url(http://localhost:4175/__f/marcellus-sc/files/marcellus-sc-latin-400-normal.woff2);unicode-range:U+0000-00FF}
@font-face{font-family:"Schibsted Grotesk";font-weight:100 400;src:url(http://localhost:4175/__f/schibsted-grotesk/files/schibsted-grotesk-latin-400-normal.woff2)}@font-face{font-family:"Schibsted Grotesk";font-weight:500 900;src:url(http://localhost:4175/__f/schibsted-grotesk/files/schibsted-grotesk-latin-500-normal.woff2)}`;
const ph = (h) => `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},18%,30%)"/><stop offset="1" stop-color="hsl(${h + 20},14%,12%)"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`;
const p = process.argv[2] || '/transfers'; const pre = process.argv[3] || 'tp'; const isTp = p.includes('transfers');
(async () => {
  const b = await chromium.launch(process.env.PWEXE ? { executablePath: process.env.PWEXE } : {});
  for (const [vp, w, h] of [['d', 1440, 900], ['m', 390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: vp === 'm' ? 2 : 1 });
    let n = 0;
    await ctx.route(/^https?:\/\/(?!localhost)/, (r) => {
      const url = r.request().url(), t = r.request().resourceType();
      if (url.includes('fonts.googleapis')) return r.fulfill({ status: 200, contentType: 'text/css', body: fontCss });
      if (t === 'image') return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: ph([40, 200, 160][n++ % 3]) });
      return r.fulfill({ status: 200, body: '' });
    });
    const pg = await ctx.newPage();
    const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await pg.goto('http://localhost:4175' + p, { waitUntil: 'load' });
    await pg.evaluate(() => { const c = document.querySelector('aside.cookie'); if (c) c.hidden = true; });
    await pg.waitForTimeout(4200);
    await pg.screenshot({ path: path.join(OUT, `${pre}-${vp}-1.png`) });
    if (vp === 'd' && isTp) {
      await pg.click('.tp-chip[data-a="spl"][data-b="dbv"]'); await pg.waitForTimeout(3500);
      await pg.screenshot({ path: path.join(OUT, `${pre}-${vp}-2.png`) });
      await pg.click('.tp-chip[data-a="zagAir"]'); await pg.waitForTimeout(3500);
      await pg.screenshot({ path: path.join(OUT, `${pre}-${vp}-3.png`) });
      await pg.selectOption('select[name=from]', 'osi'); await pg.selectOption('select[name=to]', 'rov'); await pg.fill('input[name=guests]', '5'); await pg.waitForTimeout(3500);
      await pg.screenshot({ path: path.join(OUT, `${pre}-${vp}-4.png`) });
    }
    await pg.screenshot({ path: path.join(OUT, `${pre}-${vp}-full.png`), fullPage: true });
    console.log(vp, errs.length ? errs : 'no errors');
    await ctx.close();
  }
  await b.close(); srv.close();
})();
