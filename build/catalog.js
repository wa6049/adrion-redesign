/* Tomislav's product catalog (Katalog/*.csv, 24 Nov 2026): product IDs and tiers by URL.
   Tiers: Signature, Classic, or none yet ("Dodjela nakon potvrde" = assign after confirmation). */
const fs = require('fs');
const path = require('path');
const DIR = path.join(__dirname, '..', 'content', 'katalog');
const rd = (f) => {
  const [head, ...rows] = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter(Boolean).map((l) => l.split(';'));
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] || ''])));
};
const URLS = Object.fromEntries(rd('URL-i-jezici.csv').map((r) => [r.ID, r['URL EN'].replace('https://www.adriondmc.com', '')]));
const TIER = {}; const ID = {};
for (const f of ['Izleti.csv', 'Visednevni-programi-HR-EN-DE.csv']) {
  for (const r of rd(f)) {
    const p = URLS[r.ID]; if (!p) continue;
    ID[p] = r.ID;
    const t = r['Razina / podloga'];
    TIER[p] = /^Signature/.test(t) ? 'signature' : /^Classic/.test(t) ? 'classic' : '';
  }
}
module.exports = { TIER, ID };
