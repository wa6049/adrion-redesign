/* Transfers page: route plate, picker, vehicles, trust strip.
   Route data, vehicles and sample prices live here until Adrion's price list arrives. */

// Map projection fitted to the Croatia outline used on /destinations (viewBox 0 0 812 796, Mercator, ~2px error)
const VB = [812, 796];
const merc = (la) => (Math.log(Math.tan(Math.PI / 4 + (la * Math.PI) / 360)) * 180) / Math.PI;
const proj = ([lat, lng]) => [+(130.2723 * lng - 1739.249).toFixed(1), +(-130.5468 * merc(lat) + 6895.646).toFixed(1)];

// Places a guest can pick. kind decides the pin style.
const PLACES = {
  zag: { name: 'Zagreb', ll: [45.813, 15.977] },
  zagAir: { name: 'Zagreb Airport', ll: [45.743, 16.069], kind: 'air' },
  plit: { name: 'Plitvice Lakes', ll: [44.9, 15.611] },
  rij: { name: 'Rijeka', ll: [45.327, 14.442] },
  opa: { name: 'Opatija', ll: [45.338, 14.306] },
  rov: { name: 'Rovinj', ll: [45.081, 13.638] },
  pulAir: { name: 'Pula Airport', ll: [44.894, 13.922], kind: 'air' },
  zad: { name: 'Zadar', ll: [44.119, 15.231] },
  zadAir: { name: 'Zadar Airport', ll: [44.108, 15.347], kind: 'air' },
  sib: { name: 'Šibenik', ll: [43.735, 15.89] },
  spl: { name: 'Split', ll: [43.508, 16.44] },
  splAir: { name: 'Split Airport', ll: [43.539, 16.298], kind: 'air' },
  mak: { name: 'Makarska', ll: [43.297, 17.017] },
  dbv: { name: 'Dubrovnik', ll: [42.65, 18.094] },
  dbvAir: { name: 'Dubrovnik Airport', ll: [42.561, 18.268], kind: 'air' },
  osi: { name: 'Osijek', ll: [45.554, 18.694] },
};

// Listed routes: road distance, drive time and the roads the line follows. Shown as fixed-price routes.
const KARLOVAC = [45.487, 15.548];
const A1_NORTH = [KARLOVAC, [45.42, 15.31], [45.27, 15.23], [45.0, 15.13], [44.87, 15.24], [44.55, 15.37], [44.33, 15.67], [44.21, 15.47]];
const ROUTES = [
  { a: 'zagAir', b: 'zag', km: 17, min: 25, via: [[45.78, 16.02]], popular: true },
  { a: 'zag', b: 'plit', km: 135, min: 120, via: [KARLOVAC, [45.117, 15.586]], popular: true },
  { a: 'zag', b: 'spl', km: 410, min: 240, via: [...A1_NORTH, [44.03, 15.62], [43.77, 15.98], [43.58, 16.23]], popular: true },
  { a: 'zag', b: 'zad', km: 285, min: 175, via: [...A1_NORTH, [44.14, 15.36]] },
  { a: 'zag', b: 'rov', km: 255, min: 170, via: [KARLOVAC, [45.37, 15.08], [45.4, 14.8], [45.33, 14.44], [45.29, 14.2], [45.24, 13.94], [45.12, 13.84]] },
  { a: 'zag', b: 'rij', km: 165, min: 105, via: [KARLOVAC, [45.37, 15.08], [45.4, 14.8]] },
  { a: 'zag', b: 'opa', km: 180, min: 115, via: [KARLOVAC, [45.37, 15.08], [45.4, 14.8], [45.33, 14.44]] },
  { a: 'zag', b: 'osi', km: 280, min: 165, via: [[45.7, 16.39], [45.47, 16.78], [45.26, 17.2], [45.16, 18.02], [45.31, 18.41]] },
  { a: 'splAir', b: 'spl', km: 25, min: 30, via: [[43.52, 16.37]], popular: true },
  { a: 'spl', b: 'dbv', km: 235, min: 195, via: [[43.58, 16.6], [43.45, 16.95], [43.2, 17.37], [43.05, 17.43], [42.93, 17.55], [42.84, 17.7], [42.79, 17.89]], popular: true },
  { a: 'spl', b: 'zad', km: 160, min: 105, via: [[43.58, 16.23], [43.77, 15.98], [44.03, 15.62], [44.14, 15.36]] },
  { a: 'spl', b: 'mak', km: 65, min: 70, via: [[43.44, 16.69], [43.36, 16.86]] },
  { a: 'spl', b: 'sib', km: 85, min: 70, via: [[43.58, 16.23]] },
  { a: 'dbvAir', b: 'dbv', km: 20, min: 25, via: [[42.6, 18.2]], popular: true },
  { a: 'zadAir', b: 'zad', km: 12, min: 15, via: [] },
  { a: 'pulAir', b: 'rov', km: 45, min: 40, via: [[44.96, 13.85]], popular: true },
];

// Fleet per Tomislav, 4 Dec 2026 (vault: 03 Decisions/2026-12-04 Fleet): his own V-Class plus new 2025 V-Classes and
// E-Classes; luxury limousines through a partner he is still finding; another Sprinter not yet found.
// Own cars get fixed sample prices; partner and unconfirmed cars are on request. Seats and prices are samples.
const VEHICLES = [
  { id: 'e', name: 'Mercedes-Benz E-Class', year: '2025', seats: 3, bags: 3, photo: '/img/fleet/e-class-dusk-lake.webp', alt: 'The Adrion Mercedes-Benz E-Class at dusk by a lake', fit: 'For two, or an executive arrival', base: 45, perKm: 1.6 },
  { id: 'v', name: 'Mercedes-Benz V-Class', year: '2025', seats: 7, bags: 7, photo: '/img/fleet/v-class-square-transfer.webp', alt: 'The Adrion Mercedes-Benz V-Class at a hotel entrance', fit: 'For families and small groups', base: 60, perKm: 2.0 },
  { id: 'lux', name: 'Luxury limousine', models: ['Mercedes-Benz S-Class', 'Audi A8', 'BMW 7 Series'], seats: 3, bags: 3, fit: 'Through a partner Adrion works with. On request.', onRequest: true },
  { id: 's', name: 'Mercedes-Benz Sprinter', seats: 16, bags: 16, photo: '/img/fleet/sprinter.webp', alt: 'The Adrion Mercedes-Benz Sprinter', fit: 'For larger parties and equipment. On request.', onRequest: true, large: true },
];
const samplePrice = (v, km) => Math.round((v.base + v.perKm * km) / 5) * 5;

// Catmull-Rom through the projected points, as a smooth SVG path
function smoothPath(pts) {
  if (pts.length < 3) return 'M' + pts.map((p) => p.join(',')).join(' L');
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1.map((n) => n.toFixed(1)).join(',')} ${c2.map((n) => n.toFixed(1)).join(',')} ${p2.join(',')}`;
  }
  return d;
}

function data() {
  const places = Object.fromEntries(Object.entries(PLACES).map(([k, p]) => [k, { xy: proj(p.ll), ll: p.ll, air: p.kind === 'air' }]));
  const routes = ROUTES.map((r) => {
    const pts = [PLACES[r.a].ll, ...r.via, PLACES[r.b].ll].map(proj);
    return { a: r.a, b: r.b, km: r.km, min: r.min, d: smoothPath(pts), popular: !!r.popular, prices: Object.fromEntries(VEHICLES.filter((v) => !v.onRequest).map((v) => [v.id, samplePrice(v, r.km)])) };
  });
  const vehicles = VEHICLES.map((v) => ({ id: v.id, seats: v.seats, bags: v.bags }));
  return { vb: VB, places, routes, vehicles };
}

// 1° graticule, projected, for the plate's fine grid
function graticule() {
  const lines = [];
  for (let lng = 13; lng <= 20; lng += 0.5) { const [x1, y1] = proj([46.6, lng]); const [x2, y2] = proj([42.2, lng]); lines.push(`M${x1},${y1}L${x2},${y2}`); }
  for (let lat = 42.5; lat <= 46.5; lat += 0.5) { const [x1, y1] = proj([lat, 12.9]); const [x2, y2] = proj([lat, 19.6]); lines.push(`M${x1},${y1}L${x2},${y2}`); }
  return lines.join('');
}

function transfersMain({ landPaths, img, esc, assetV }) {
  const opt = (k) => `<option value="${k}">${esc(PLACES[k].name)}</option>`;
  const sorted = Object.keys(PLACES).sort((x, y) => PLACES[x].name.localeCompare(PLACES[y].name, 'hr'));
  const chips = ROUTES.filter((r) => r.popular).map((r) => `<li><button type="button" class="tp-chip" data-a="${r.a}" data-b="${r.b}"><span>${esc(PLACES[r.a].name)}</span><svg class="tp-chip__to" viewBox="0 0 16 10" aria-hidden="true"><path d="M1 5h13M10 1.5 14 5l-4 3.5"/></svg><span class="tp-sr">to</span><span>${esc(PLACES[r.b].name)}</span></button></li>`).join('');
  const land = `<symbol id="tp-land" viewBox="0 0 ${VB.join(' ')}">${landPaths.map((d) => `<path d="${d}"/>`).join('')}</symbol>`;
  const depth = [10, 4].map((z, i) => `<svg class="tp-layer tp-layer--edge" style="--z:-${z}px;--o:${0.5 + i * 0.3}" viewBox="0 0 ${VB.join(' ')}" aria-hidden="true"><use href="#tp-land"/></svg>`).join('');
  const cards = VEHICLES.map((v) => `
    <li class="tp-car${v.onRequest ? ' tp-car--req' : ''}" data-v="${v.id}" data-seats="${v.seats}" data-bags="${v.bags}"${v.onRequest ? ' data-req' : ''}${v.large ? ' data-large' : ''}>
      ${v.photo ? `<span class="tp-car__media">${img(v.photo, { alt: v.alt, sizes: '(max-width: 760px) 100vw, 360px', cls: 'ax-img' })}</span>`
        : `<span class="tp-car__media tp-car__plate" aria-hidden="true">${v.models.map((m) => `<span>${esc(m)}</span>`).join('')}</span>`}
      <div class="tp-car__body">
        <h3 class="tp-car__name">${esc(v.name)}${v.year ? ` <span class="tp-car__year">${v.year}</span>` : ''}</h3>
        ${v.models ? `<p class="tp-car__models">${v.models.map(esc).join(', ')}</p>` : ''}
        <p class="tp-car__fit">${esc(v.fit)}</p>
        <p class="tp-car__cap">Up to ${v.seats} guests and ${v.bags} suitcases</p>
        <p class="tp-car__price"><span class="tp-car__amount" data-amount>–</span> <span class="tp-car__basis" data-basis>Choose a route to see the price</span></p>
        <p class="tp-car__warn" data-warn hidden></p>
        <button type="button" class="tp-btn" data-request="${v.id}">Request a Transfer</button>
      </div>
    </li>`).join('');

  return `
<link rel="stylesheet" href="/assets/transfers.css?v=${assetV}">
<main class="tp" id="transfer-planner">

  <section class="tp-planner" aria-label="Plan your transfer">
    <div class="tp-side">
    <header class="tp-head">
    <h1 class="tp-title">Private transfers across Croatia</h1>
    <p class="tp-lede">Book a driver on its own or as part of a journey. Pick a route to see the drive, how long it takes and a fixed price for each vehicle.</p>
    </header>
    <form class="tp-form" novalidate>
      <p class="tp-form__label" id="tp-pop">Popular routes</p>
      <ul class="tp-chips" aria-labelledby="tp-pop">${chips}</ul>
      <div class="tp-fields">
        <label class="tp-field tp-field--wide"><span>From</span><select name="from" required><option value="">Choose a place</option>${sorted.map(opt).join('')}</select></label>
        <button type="button" class="tp-swap" aria-label="Swap from and to"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3v12M6 15l-3-3M6 15l3-3M14 17V5M14 5l-3 3M14 5l3 3"/></svg></button>
        <label class="tp-field tp-field--wide"><span>To</span><select name="to" required><option value="">Choose a place</option>${sorted.map(opt).join('')}</select></label>
        <label class="tp-field"><span>Date</span><input type="date" name="date"></label>
        <label class="tp-field"><span>Time</span><input type="time" name="time" step="900"></label>
        <label class="tp-field"><span>Guests</span><input type="number" name="guests" min="1" max="50" value="2" inputmode="numeric"></label>
        <label class="tp-field"><span>Suitcases</span><input type="number" name="bags" min="0" max="60" value="2" inputmode="numeric"></label>
      </div>
    </form>
    </div>
    <div class="tp-view">
    <div class="tp-stage" aria-hidden="true">
      <svg width="0" height="0" style="position:absolute" aria-hidden="true">${land}</svg>
      <div class="tp-plate">
        ${depth}
        <svg class="tp-layer tp-layer--top" viewBox="0 0 ${VB.join(' ')}">
          <path class="tp-grid" d="${graticule()}"/>
          <use href="#tp-land" class="tp-land"/>
          <g class="tp-dots">${Object.entries(PLACES).map(([k, p]) => { const [x, y] = proj(p.ll); return `<circle data-p="${k}" cx="${x}" cy="${y}" r="2.2"/>`; }).join('')}</g>
        </svg>
        <svg class="tp-layer tp-layer--route" viewBox="0 0 ${VB.join(' ')}">
          <path class="tp-route-glow" d=""/>
          <path class="tp-route" d=""/>
        </svg>
        <span class="tp-spark"></span>
        <div class="tp-pin tp-pin--a" hidden><span class="tp-pin__stem"><span class="tp-pin__label"></span></span></div>
        <div class="tp-pin tp-pin--b" hidden><span class="tp-pin__stem"><span class="tp-pin__label"></span></span></div>
      </div>
    </div>
      <dl class="tp-readout" aria-live="polite">
        <div><dt>Distance</dt><dd data-km>–</dd></div>
        <div><dt>Drive time</dt><dd data-time>–</dd></div>
      </dl>
      <p class="tp-note" data-note>Fixed prices apply to the listed routes. For any other route we reply with a fixed total before you commit.</p>
    </div>
  </section>

  <section class="tp-fleet" aria-labelledby="tp-fleet-h">
    <div class="tp-fleet__head">
      <h2 id="tp-fleet-h">Choose the vehicle</h2>
      <p class="tp-fleet__proto"><mark class="ax-pending">Sample prices</mark> Seats and prices shown here are samples until Adrion's price list is confirmed.</p>
    </div>
    <ul class="tp-cars">${cards}</ul>
    <p class="tp-included">Every transfer includes a professional bilingual driver, flight tracking with waiting time for delays, water on board and child seats on request.</p>
  </section>

  <section class="tp-how" aria-labelledby="tp-how-h">
    <h2 id="tp-how-h">How it works</h2>
    <dl class="tp-how__list">
      <div><dt>Met on arrival</dt><dd>We meet you at Zagreb, Split, Dubrovnik and Pula airports, and at the ports and marinas in between. Flights are tracked, so a delay moves the pickup, not your plan.</dd></div>
      <div><dt>Drivers who know the way</dt><dd>Professional, bilingual and discreet. They know the roads, the marinas and the hotels, and keep the drive quiet unless you want to talk.</dd></div>
      <div><dt>Land and sea joined up</dt><dd>When the day continues by boat, the car meets the boat. If the plan changes, we adjust it for you.</dd></div>
    </dl>
  </section>

  <section class="tp-trust" aria-label="Booking terms">
    <div><h3>Provider</h3><p>Adrion Custom Travel Agency, Zagreb. A transfer booked on its own is a single service, not a package.</p></div>
    <div><h3>Payment</h3><p><mark class="ax-pending">Pending</mark></p></div>
    <div><h3>Price and terms</h3><p>Once we have your route, date and guests, we send the total price, any supplements and the cancellation terms before you accept.</p></div>
    <div><h3>Legal</h3><p><a href="/terms">Terms</a>, <a href="/cancellation">Cancellation</a>, <a href="/complaints">Complaints</a></p></div>
  </section>

  <div hidden id="tp-strings">
    <span data-k="to">to</span><span data-k="km">km</span><span data-k="h">h</span><span data-k="min">min</span>
    <span data-k="about">about</span><span data-k="fixed">fixed price for this route</span>
    <span data-k="onRequest">Price on request</span><span data-k="onRequestNote">We reply with a fixed total</span>
    <span data-k="pick">Choose a route to see the price</span><span data-k="reqPrice">Price on request</span><span data-k="reqNote">We confirm the car and send a fixed total before you commit</span><span data-k="suggest">Suggested for a group your size</span>
    <span data-k="tooSmall">Seats up to {n}. Choose a larger vehicle for {g} guests.</span>
    <span data-k="tooManyBags">Fits up to {n} suitcases.</span>
    <span data-k="approx">approximate, this route is priced on request</span>
    <span data-k="brief">Transfer</span><span data-k="guests">guests</span><span data-k="bags">suitcases</span><span data-k="vehicle">Vehicle</span>
    <span data-k="sample">Sample price</span>
    ${Object.entries(PLACES).map(([k, p]) => `<span data-place="${k}">${esc(p.name)}</span>`).join('')}
  </div>
  <script type="application/json" id="tp-data">${JSON.stringify(data())}</script>
</main>
<script defer src="/assets/transfers.js?v=${assetV}"></script>`;
}

module.exports = { transfersMain, PLACES, ROUTES, VEHICLES };
