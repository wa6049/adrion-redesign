/* Change 20: the accommodation page.
 *  1. Two keys: the two-base model (one base inland, one on the coast) as two room-key tags that turn
 *     over to show the stay facts Tomislav's final document asks for (room type, price basis, meals,
 *     mandatory fees, real availability vs example).
 *  2. The live search, redesigned: curated by default, a list beside a drawn coast map, facts on every
 *     result, a side panel with one main action.
 * The prototype has no partner (Adriagate) keys, so the results are SAMPLES, labelled on every card.
 * The coast is the real site's own region map (adrion-dmc src/lib/content/croatia-map.ts).
 */
const fs = require('fs');
const path = require('path');

const MAP = JSON.parse(fs.readFileSync(path.join(__dirname, '../content/croatia-map.json'), 'utf8'));
// Same projection as the real map (fitted on its city dots: exact to the pixel).
const px = (lon) => Math.round(130.252 * lon - 1739.008);
const py = (lat) => Math.round(-182.5745 * lat + 8517.816);

// Two keys: examples until Tomislav names real partner stays.
const KEYS = [
  {
    id: 'inland', no: '07', base: 'Inland',
    stay: 'A stone estate in the Dalmatian hinterland',
    facts: [
      ['Room', 'Double room with a garden view'],
      ['Price basis', 'Per room, per night'],
      ['Meals', 'Breakfast; dinner at the estate on request'],
      ['Fees', 'Tourist tax, paid at the property'],
    ],
  },
  {
    id: 'coast', no: '21', base: 'Coast',
    stay: 'A boutique hotel on the Makarska riviera',
    facts: [
      ['Room', 'Suite with a sea view'],
      ['Price basis', 'Per room, per night'],
      ['Meals', 'Breakfast'],
      ['Fees', 'Tourist tax, paid at the property'],
    ],
  },
];

// Samples standing in for the partner feed. Same fields the real feed gives the site
// (type, units, price, coordinates, photos) plus the facts Tomislav's document asks for.
const SAMPLES = [
  { id: 's1', name: 'Villa with a pool above Primošten', type: 'villa', place: 'Primošten', area: 'riviera:HR_007', region: 'region:HR_003', lat: 43.586, lon: 15.923, cap: 8, units: 1, night: 640, pool: true, photo: '/img/moments/stay-3.webp', meals: 'Self-catering; a private chef on request', outdoors: 'Private pool, sea view' },
  { id: 's2', name: 'Stone house near Supetar', type: 'house', place: 'Supetar, Brač', area: 'riviera:HR_009', region: 'region:HR_003', lat: 43.384, lon: 16.552, cap: 6, units: 1, night: 410, pool: true, photo: '/img/moments/stay-2.webp', meals: 'Self-catering', outdoors: 'Shared pool, five minutes to the sea' },
  { id: 's3', name: 'Villa on the Makarska riviera', type: 'villa', place: 'Tučepi', area: 'riviera:HR_010', region: 'region:HR_003', lat: 43.27, lon: 17.05, cap: 10, units: 2, night: 780, pool: true, photo: '/img/moments/stay-5.webp', meals: 'Breakfast on request', outdoors: 'Private pool, sea view' },
  { id: 's4', name: 'Town house in Rovinj', type: 'house', place: 'Rovinj', area: 'region:HR_001', region: 'region:HR_001', lat: 45.081, lon: 13.638, cap: 4, units: 1, night: 360, pool: false, photo: '/img/moments/stay.webp', meals: 'Self-catering', outdoors: 'Old town, two minutes to the sea' },
  { id: 's5', name: 'Country estate near Bale', type: 'villa', place: 'Bale, Istria', area: 'region:HR_001', region: 'region:HR_001', lat: 45.04, lon: 13.785, cap: 8, units: 1, night: 690, pool: true, photo: '/img/moments/stay-4.webp', meals: 'Breakfast; a private chef on request', outdoors: 'Private pool, countryside, fifteen minutes to the sea' },
  { id: 's6', name: 'Harbour apartments in Hvar', type: 'apartment', place: 'Hvar', area: 'riviera:HR_009', region: 'region:HR_003', lat: 43.172, lon: 16.441, cap: 4, units: 3, night: 260, pool: false, photo: '/img/places/hvar-3.webp', meals: 'Self-catering', outdoors: 'Harbour view' },
  { id: 's7', name: 'Vineyard villa on Pelješac', type: 'villa', place: 'Orebić, Pelješac', area: 'riviera:HR_012', region: 'region:HR_003', lat: 42.975, lon: 17.177, cap: 8, units: 1, night: 720, pool: true, photo: '/img/places/vis.webp', meals: 'Self-catering; wine tasting on request', outdoors: 'Private pool, sea view' },
  { id: 's8', name: 'Stone house in Konavle', type: 'house', place: 'Čilipi, Konavle', area: 'riviera:HR_013', region: 'region:HR_003', lat: 42.56, lon: 18.27, cap: 6, units: 1, night: 540, pool: true, photo: '/img/places/dubrovnik-above-2.webp', meals: 'Self-catering', outdoors: 'Private pool, ten minutes to the sea' },
  { id: 's9', name: 'Villa above Opatija', type: 'villa', place: 'Opatija', area: 'region:HR_002', region: 'region:HR_002', lat: 45.338, lon: 14.305, cap: 6, units: 1, night: 600, pool: true, photo: '/img/moments/stay-5.webp', meals: 'Breakfast on request', outdoors: 'Private pool, view over the Kvarner bay' },
  { id: 's10', name: 'Apartments by the sea at Petrčane', type: 'apartment', place: 'Petrčane, Zadar riviera', area: 'riviera:HR_006', region: 'region:HR_003', lat: 44.18, lon: 15.16, cap: 4, units: 4, night: 210, pool: true, photo: '/img/places/kornati-2.webp', meals: 'Self-catering', outdoors: 'Shared pool, on the beach' },
];
const TYPE = { villa: 'Villa', house: 'House', apartment: 'Apartment', room: 'Room' };

function staysBlocks({ img, esc, assetV }) {
  const key = (k) => `
    <div class="sk" data-key="${k.id}">
      <span class="sk__ring" aria-hidden="true"></span>
      <button type="button" class="sk__fob" aria-pressed="false">
        <span class="sk__face sk__face--front">
          <span class="sk__hole" aria-hidden="true"></span>
          <span class="sk__base">${esc(k.base)}</span>
          <span class="sk__no">${k.no}</span>
          <span class="sk__turn">Turn for the facts</span>
        </span>
        <span class="sk__face sk__face--back">
          <span class="sk__hole" aria-hidden="true"></span>
          <span class="sk__stay">${esc(k.stay)}</span>
          <span class="sk__facts">${k.facts.map(([a, b]) => `<span class="sk__dt">${esc(a)}</span><span class="sk__dd">${esc(b)}</span>`).join('')}</span>
          <span class="sk__status">Example</span>
        </span>
      </button>
      <a class="sk__ask" href="/inquire?${new URLSearchParams({ source: 'stay', brief: `Accommodation: ${k.base.toLowerCase()} base, ${k.stay.toLowerCase()}` }).toString().replace(/&/g, '&amp;')}">Ask for a stay like this</a>
    </div>`;

  const keys = `
<link rel="stylesheet" href="/assets/stays.css?v=${assetV}">
<div class="sk-pair ax-reveal" role="group" aria-label="The two bases, as two room keys">
  ${KEYS.map(key).join('')}
  <p class="sk-note">Examples of the two kinds of stay. Each real journey names its own two properties, with these facts in your offer.</p>
</div>`;

  const shapes = Object.values(MAP.shapes).map((d) => `<path d="${d}"/>`).join('');
  const cards = SAMPLES.map((s) => `
      <li class="sr-card" data-id="${s.id}" data-type="${s.type}" data-pool="${s.pool ? 1 : 0}" data-cap="${s.cap}" data-night="${s.night}" data-area="${s.area}" data-region="${s.region}">
        <button type="button" class="sr-card__btn" aria-controls="sr-panel">
          <span class="sr-card__media">${img(s.photo, { alt: '', sizes: '160px' })}</span>
          <span class="sr-card__body">
            <span class="sr-card__name">${esc(s.name)}</span>
            <span class="sr-card__meta"><span>${TYPE[s.type]}</span><span>${esc(s.place)}</span></span>
            <span class="sr-card__price"><b data-pn></b> <span data-pt></span></span>
            <span class="sr-card__tags"><span class="sr-tag">Sample</span>${s.units > 1 ? `<span class="sr-tag sr-tag--q">${s.units} units</span>` : ''}</span>
          </span>
        </button>
      </li>`).join('');
  const facts = SAMPLES.map((s) => `
      <div class="sr-facts" data-for="${s.id}" hidden>
        <p class="sr-p__place">${esc(s.place)}</p>
        <h3 class="sr-p__name" tabindex="-1">${esc(s.name)}</h3>
        <dl class="sr-p__dl">
          <dt>Type</dt><dd>${TYPE[s.type]}, ${s.units > 1 ? `${s.units} units, we match one to your party` : 'the whole property'}, up to ${s.cap} guests</dd>
          <dt>Price basis</dt><dd data-basis></dd>
          <dt>Meals</dt><dd>${esc(s.meals)}</dd>
          <dt>Fees</dt><dd>Tourist tax, paid at the property</dd>
          <dt>Outdoors</dt><dd>${esc(s.outdoors)}</dd>
          <dt>Status</dt><dd>Sample in this preview. On the live site: availability from our partner, held once Adrion confirms.</dd>
        </dl>
      </div>`).join('');
  const pins = SAMPLES.map((s) => `<circle class="sr-pin" data-pin="${s.id}" cx="${px(s.lon)}" cy="${py(s.lat)}" r="9"/>`).join('');

  const results = `
<section class="sr" id="stay-results" hidden aria-live="polite">
  <div class="sr-head">
    <p class="sr-sum" data-sum></p>
    <button type="button" class="sr-change" data-change>Change search</button>
  </div>
  <p class="sr-count" data-count></p>
  <div class="sr-chips" role="group" aria-label="Narrow the results">
    <button type="button" class="sr-chip" aria-pressed="true" data-chip="vh">Villas and houses only</button>
    <button type="button" class="sr-chip" aria-pressed="true" data-chip="pool">With a pool</button>
  </div>
  <div class="sr-grid">
    <ul class="sr-list">${cards}</ul>
    <div class="sr-side">
      <svg class="sr-map" viewBox="0 0 ${MAP.w} ${MAP.h}" aria-hidden="true"><g class="sr-land">${shapes}</g>${pins}</svg>
      <div class="sr-panel" id="sr-panel" hidden>
        ${facts}
        <div class="sr-p__actions"><a class="sr-hold" data-hold href="/inquire">Ask Adrion to hold this stay</a> <button type="button" class="sr-back" data-back>Back to the list</button></div>
      </div>
      <p class="sr-empty" data-empty hidden>Nothing fits yet. Turn off a filter above, or tell us what you have in mind and we will look ourselves.</p>
    </div>
  </div>
  <div hidden id="sr-strings"><span data-k="night">a night</span><span data-k="for">for {n} nights</span><span data-k="fit">{n} stays fit your search.</span><span data-k="fit1">1 stay fits your search.</span><span data-k="sampleNote">These are samples in this preview. The live site shows our partner's availability.</span><span data-k="guests">guests</span><span data-k="guest">guest</span><span data-k="guestsFew">guests, for 2 to 4</span><span data-k="to">to</span><span data-k="anywhere">Anywhere in Croatia</span><span data-k="basis">{p} a night for the property, {t} for {n} nights</span><span data-k="brief">Accommodation</span><span data-k="nights">nights</span></div>
</section>
<script defer src="/assets/stays.js?v=${assetV}"></script>`;

  return { keys, results };
}

module.exports = { staysBlocks, SAMPLES, KEYS };
