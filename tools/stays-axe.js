// Accessibility check (axe) of the accommodation results view, Where list, stay panel and filters (Change 21). Run: PWEXE=<chrome> node tools/stays-axe.js
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path = require('path'), fs = require('fs'), http = require('http');
const DIST = path.join(__dirname, '../dist'), OUT = path.join(__dirname, '../shots'), FONTS = '/tmp/fontchk/node_modules/@fontsource';
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = u.startsWith('/__f/') ? path.join(FONTS, u.slice(5)) : path.join(DIST, u); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(4181);
const fontCss = `@font-face{font-family:"Marcellus SC";src:url(http://localhost:4181/__f/marcellus-sc/files/marcellus-sc-latin-ext-400-normal.woff2)}@font-face{font-family:"Schibsted Grotesk";src:url(http://localhost:4181/__f/schibsted-grotesk/files/schibsted-grotesk-latin-400-normal.woff2)}`;
const ph = (h) => `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="100%" height="100%" fill="hsl(${h},18%,36%)"/></svg>`;
const R = []; const ok = (n, c, i = '') => R.push((c ? 'PASS ' : 'FAIL ') + n + (i ? ' | ' + i : ''));
const STAYS = require('../content/stays-sample.json');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PWEXE });
  const axe = fs.readFileSync('/home/claude/adrion-redesign/node_modules/axe-core/axe.min.js', 'utf8');
  for (const [vp, w, h] of [['d', 1440, 900], ['m', 390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.request().resourceType() === 'image' ? r.fulfill({ status: 200, contentType: 'image/svg+xml', body: ph(200) }) : r.fulfill({ status: 200, body: '' }));
    const pg = await ctx.newPage();
    await pg.goto('http://localhost:4181/luxury-accommodation?in=2027-06-12&out=2027-06-19&guests=4'); await pg.waitForTimeout(700);
    await pg.evaluate(() => { const c = document.querySelector('aside.cookie'); if (c) c.hidden = true; });
    const run = async (label, sel) => { await pg.addScriptTag({ content: axe }); const r = await pg.evaluate(async (s) => { const res = await axe.run(s || document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] }); return res.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`); }, sel); console.log(`[${vp}] ${label}:`, r.length ? r : 'clean'); };
    await run('results', '#stay-results');
    if (vp === 'm') await pg.click('.sb__open'); await pg.click('#sb-where-in'); await pg.waitForTimeout(150);
    await run('where list', '.sb');
    await pg.keyboard.press('Escape'); await pg.click('[data-sum]').catch(() => {});
    await pg.click('.sr-card:not([hidden]) .sr-card__btn'); await pg.waitForTimeout(400);
    await run('stay panel', '#sr-panel');
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
    if (vp === 'm' && await pg.evaluate(() => !document.getElementById('sr-panel').hidden)) { await pg.goBack(); await pg.waitForTimeout(300); }
    await pg.click('[data-fd-open]'); await pg.waitForTimeout(400);
    await run('filters', '#sr-filters');
    await ctx.close();
  }
  await b.close(); srv.close();
})();
