// Customise page screenshots: default state, then a few edits.
process.argv[2] = process.argv[2] || '/customise';
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'); const fs = require('fs'); const http = require('http');
const DIST = path.join(__dirname, '..', 'dist'); const OUT = path.join(__dirname, '..', 'shots'); const FONTS = '/tmp/fontchk/node_modules/@fontsource';
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = u.startsWith('/__f/') ? path.join(FONTS, u.slice(5)) : path.join(DIST, u); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(4176);
const fontCss = `@font-face{font-family:"Marcellus SC";src:url(http://localhost:4176/__f/marcellus-sc/files/marcellus-sc-latin-ext-400-normal.woff2)}@font-face{font-family:"Marcellus SC";src:url(http://localhost:4176/__f/marcellus-sc/files/marcellus-sc-latin-400-normal.woff2);unicode-range:U+0000-00FF}@font-face{font-family:"Schibsted Grotesk";font-weight:100 400;src:url(http://localhost:4176/__f/schibsted-grotesk/files/schibsted-grotesk-latin-400-normal.woff2)}@font-face{font-family:"Schibsted Grotesk";font-weight:500 900;src:url(http://localhost:4176/__f/schibsted-grotesk/files/schibsted-grotesk-latin-500-normal.woff2)}`;
const ph = (h) => `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="100%" height="100%" fill="hsl(${h},16%,24%)"/></svg>`;
const p = process.argv[2], pre = process.argv[3] || 'cz';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PWEXE });
  for (const [vp, w, h] of [['d', 1440, 900], ['m', 390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: vp === 'm' ? 2 : 1 });
    await ctx.route(/^https?:\/\/(?!localhost)/, (r) => { const url = r.request().url(); if (url.includes('fonts.googleapis')) return r.fulfill({ status: 200, contentType: 'text/css', body: fontCss }); if (r.request().resourceType() === 'image') return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: ph(160) }); return r.fulfill({ status: 200, body: '' }); });
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await pg.goto('http://localhost:4176' + p, { waitUntil: 'load' });
    await pg.evaluate(() => { const c = document.querySelector('aside.cookie'); if (c) c.hidden = true; });
    await pg.waitForTimeout(800);
    await pg.screenshot({ path: path.join(OUT, `${pre}-${vp}-1.png`) });
    if (vp === 'd') {
      await pg.click('[data-style="reserve"]'); await pg.click('[data-season="high"]');
      await pg.click('[data-stepper="guests"] [data-inc]'); await pg.click('[data-stepper="nights"] [data-inc]');
      await pg.click('.cz-toggle:has([data-act="ebike"])').catch(() => {});
      await pg.click('.cz-toggle:has([data-addon="photo"])');
      await pg.evaluate(() => window.scrollTo(0, 700)); await pg.waitForTimeout(300);
      await pg.screenshot({ path: path.join(OUT, `${pre}-${vp}-2.png`) });
      await pg.click('[data-style="classic"]'); await pg.waitForTimeout(700);
      await pg.evaluate(() => window.scrollTo(0, 0));
      await pg.screenshot({ path: path.join(OUT, `${pre}-${vp}-3.png`) });
    }
    await pg.screenshot({ path: path.join(OUT, `${pre}-${vp}-full.png`), fullPage: true });
    console.log(vp, errs.length ? errs : 'no errors'); await ctx.close();
  }
  await b.close(); srv.close();
})();
