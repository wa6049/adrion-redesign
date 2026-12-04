/* Tomislav's product catalog (Katalog/*.csv, 24 Nov 2026): product IDs and tiers by URL.
   Tiers: Signature, Classic, or none yet ("Dodjela nakon potvrde" = assign after confirmation).
   Reserve comes from build/tiers.js (Tomislav's 4 Dec rule: journeys with a charter). */
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '..', 'content', 'katalog');
const rd = (f) => {
  const [head, ...rows] = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter(Boolean).map((l) => l.split(';'));
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] || ''])));
};
const URLS = Object.fromEntries(rd('URL-i-jezici.csv').map((r) => [r.ID, r['URL EN'].replace('https://www.adriondmc.com', '')]));
const { RESERVE_PROPOSED } = require('./tiers');
// TIER: the style shown on the site. PRICE_TIER: the style the published price was set for (catalog).
const TIER = {}; const PRICE_TIER = {}; const ID = {};
for (const f of ['Izleti.csv', 'Visednevni-programi-HR-EN-DE.csv']) {
  for (const r of rd(f)) {
    const p = URLS[r.ID]; if (!p) continue;
    ID[p] = r.ID;
    const t = r['Razina / podloga'];
    PRICE_TIER[p] = /^Signature/.test(t) ? 'signature' : /^Classic/.test(t) ? 'classic' : '';
    TIER[p] = RESERVE_PROPOSED.includes(r.ID) ? 'reserve' : PRICE_TIER[p];
  }
}
// Prices published on the site so far, per person for 4, 5 and 6 guests (Prethodno-objavljene-cijene.csv; compare only, not a valid price list)
const GROUP = {};
for (const r of rd('Prethodno-objavljene-cijene.csv')) {
  const p = URLS[r.ID]; if (!p) continue;
  const n = (k) => +(r[k] || '').replace(/[^\d]/g, '') || 0;
  GROUP[p] = { 4: n('4 gosta, EUR/os.'), 5: n('5 gostiju, EUR/os.'), 6: n('6 gostiju, EUR/os.'), from: n('Početna / navedena') };
}
module.exports = { TIER, PRICE_TIER, ID, GROUP };
