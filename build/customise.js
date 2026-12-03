/* Customise page: the journey price calculator.
   Start from a real Adrion journey, choose a style, remove or add activities, and watch the receipt change.
   Every price below is a SAMPLE until Tomislav's price list arrives; the page says so. */

// Styles. mult is relative to a Classic journey's published price.
const STYLES = [
  { id: 'classic', name: 'Classic', mult: 1, night: 190,
    promise: 'The essential region, done privately and well.',
    includes: ['Selected four-star hotels with daily breakfast', 'Private Mercedes-Benz transportation', 'Licensed local guides at the main sights', 'Free evenings to dine where you like'] },
  { id: 'signature', name: 'Signature', mult: 1.28, night: 290,
    promise: "Adrion's own route, with hosts and activities you would not find alone.",
    includes: ['Adrion Travel Host throughout the journey', 'Curated boutique and five-star stays', 'Private Mercedes-Benz transportation', 'Adrion premium full-suspension e-bikes, ridden only if you want to', 'Winery, chef and local-host experiences', 'Signature welcome and farewell dinners', 'Selected photographs captured during the journey'] },
  { id: 'reserve', name: 'Reserve', mult: 1.95, night: 520,
    promise: 'The highest level: exclusive stays, private vessels and access arranged only for you.',
    includes: ['Everything in Signature', 'Private villas and top suites', 'Host and driver at your disposal all day', 'Private yacht days where the route meets the sea', 'After-hours openings and private access'] },
];

// Activities found in a journey's day-by-day text. price = per person, per day it appears.
const ACTIVITIES = [
  { id: 'ebike', name: 'E-bike riding', re: /e-?bike|e-mtb|cycl|bicycle/i, price: 120, instead: 'We drive the route instead, with short walks at the best viewpoints.' },
  { id: 'boat', name: 'Days on a private boat', re: /\bboat|cruis|yacht|catamaran|gulet|aboard|sailing/i, price: 260, instead: 'Island days move to car and ferry, with nights in hotels.' },
  { id: 'wine', name: 'Winery visits and tastings', re: /winer|tasting|cellar|sommelier/i, price: 70, instead: 'Free time, or a food producer in place of the winery.' },
  { id: 'water', name: 'Rafting, kayak and canoe', re: /raft|kayak|canoe|paddl/i, price: 90, instead: 'A guided walk along the water instead.' },
  { id: 'hike', name: 'Hiking', re: /\bhik|trek/i, price: 45, instead: 'Shorter walks, or a scenic drive.' },
  { id: 'horse', name: 'Horse riding', re: /horse/i, price: 110, instead: 'A carriage or a walk through the same countryside.' },
  { id: 'zip', name: 'Zipline and adrenaline', re: /zip-?line|adrenaline/i, price: 85, instead: 'A quieter nature programme.' },
  { id: 'truffle', name: 'Truffle hunting', re: /truffle/i, price: 120, instead: 'A tasting of truffle dishes without the hunt.' },
];

// Things to add. per: 'person' or 'group'.
const ADDONS = [
  { id: 'arch', name: 'A day with our archaeologist-guide', per: 'group', price: 420 },
  { id: 'photo', name: 'Private photographer for one day', per: 'group', price: 650 },
  { id: 'somm', name: 'Private sommelier dinner', per: 'person', price: 190 },
  { id: 'chef', name: "Chef's table at a private villa", per: 'person', price: 160 },
  { id: 'boatday', name: 'An extra private boat day', per: 'group', price: 1900 },
];

const SEASONS = [
  { id: 'winter', name: 'Winter', months: 'November to March', mult: 0.92 },
  { id: 'spring', name: 'Spring and autumn', months: 'April, May and October', mult: 1 },
  { id: 'early', name: 'Early and late summer', months: 'June and September', mult: 1.08 },
  { id: 'high', name: 'High summer', months: 'July and August', mult: 1.15 },
];

const { TIER, GROUP } = require('./catalog');
const DEFAULT_JOURNEY = '/destinations/central-dalmatia-signature-land-and-sea';

function buildData(journeys, D, durationOf, text) {
  const list = [];
  for (const j of Object.values(journeys)) {
    const m = (j.price || '').match(/€([\d,]+)/);
    if (!m) continue;
    const doc = D(j.path);
    const days = [...doc.querySelectorAll('li.node')].map((li) => li.textContent);
    const oneDay = j.group === 'One-day';
    const dayTexts = days.length ? days : [doc.querySelector('main') ? doc.querySelector('main').textContent : ''];
    const acts = {};
    for (const a of ACTIVITIES) { const n = dayTexts.filter((t) => a.re.test(t)).length; if (n) acts[a.id] = n; }
    const incl = [...doc.querySelectorAll('.includes__item')].map((li) => text(li).replace(/^—\s*/, '')).filter(Boolean);
    const nd = parseInt(durationOf(j), 10);
    list.push({
      id: j.path, title: j.cardTitle || j.title, region: j.region,
      tier: TIER[j.path] === 'signature' ? 'signature' : 'classic',
      oneDay, days: oneDay ? 1 : nd || days.length || 1,
      base: +m[1].replace(/,/g, ''), nref: 6, g: GROUP[j.path] && GROUP[j.path][4] && GROUP[j.path][6] ? [GROUP[j.path][4], GROUP[j.path][5], GROUP[j.path][6]] : null,
      img: j.slides[0] || '', acts, incl,
    });
  }
  const order = { signature: 0, classic: 1 };
  list.sort((a, b) => (a.oneDay - b.oneDay) || (order[a.tier] - order[b.tier]) || a.title.localeCompare(b.title));
  return list;
}

function customiseMain({ journeys, D, durationOf, text, img, esc, assetV, regions }) {
  const J = buildData(journeys, D, durationOf, text);
  const groupOf = (j) => (j.oneDay ? 'Day experiences' : j.tier === 'signature' ? 'Signature journeys' : 'Classic journeys');
  const groups = ['Signature journeys', 'Classic journeys', 'Day experiences'];
  const options = groups.map((g) => `<optgroup label="${esc(g)}">${J.filter((j) => groupOf(j) === g).map((j) => `<option value="${j.id}"${j.id === DEFAULT_JOURNEY ? ' selected' : ''}>${esc(j.title)}</option>`).join('')}</optgroup>`).join('');
  const styleTabs = STYLES.map((s) => `<button type="button" class="cz-style" role="radio" aria-checked="${s.id === 'signature'}" data-style="${s.id}"><span class="cz-style__name">${esc(s.name)}</span></button>`).join('');
  const stylePanels = STYLES.map((s) => `<div class="cz-stylepanel" data-panel="${s.id}"${s.id === 'signature' ? '' : ' hidden'}><p class="cz-stylepanel__promise">${esc(s.promise)}</p><ul class="cz-stylepanel__list">${s.includes.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>${s.id === 'reserve' ? '<p class="cz-stylepanel__note">Reserve journeys are confirmed by personal offer only.</p>' : ''}</div>`).join('');
  const seasons = SEASONS.map((s) => `<button type="button" class="cz-pill" role="radio" aria-checked="${s.id === 'spring'}" data-season="${s.id}"><span>${esc(s.name)}</span><small>${esc(s.months)}</small></button>`).join('');
  const addons = ADDONS.map((a) => `<li><label class="cz-toggle"><input type="checkbox" data-addon="${a.id}"><span class="cz-toggle__track" aria-hidden="true"></span><span class="cz-toggle__text"><span class="cz-toggle__name">${esc(a.name)}</span><span class="cz-toggle__meta" data-addon-meta="${a.id}"></span></span></label></li>`).join('');
  const thumbs = J.map((j) => `<span class="cz-thumb" data-thumb="${j.id}" hidden>${j.img ? img(j.img, { alt: '', sizes: '160px', cls: 'ax-img' }) : ''}</span>`).join('');
  const strings = {
    perPerson: 'per person', perGroup: 'per group', forGroup: 'for your group', day: 'day', days: 'days', night: 'night', nights: 'nights',
    guest: 'guest', guests: 'guests', guestsFew: 'guests', daysFew: 'days', nightsFew: 'nights', base: 'Journey price', style: 'Style', season: 'Season', extraNights: 'Extra nights',
    without: 'Without', addons: 'Added', total: 'Total', estimate: 'Journey estimate', no: 'No.', included: 'Included',
    removedNote: 'Removed from your journey', inJourney: 'in this journey', notInJourney: 'This journey has no activities to remove. Add something below.',
    styleUp: 'style', seeJourney: 'See the full journey', sample: 'Sample prices', brief: 'Customised journey', request: 'Request this journey',
    groupNote: 'Private group of', oneDay: 'One day', classic: 'Classic', signature: 'Signature', reserve: 'Reserve',
  };
  const S = (k) => `<span data-k="${k}">${esc(strings[k])}</span>`;
  const data = { journeys: J.map(({ incl, ...rest }) => rest), styles: STYLES.map(({ id, mult, night }) => ({ id, mult, night })), activities: ACTIVITIES.map(({ id, price }) => ({ id, price })), addons: ADDONS.map(({ id, per, price }) => ({ id, per, price })), seasons: SEASONS.map(({ id, mult }) => ({ id, mult })), def: DEFAULT_JOURNEY };

  return `
<link rel="stylesheet" href="/assets/customise.css?v=${assetV}">
<main class="cz" id="journey-calculator">

  <div class="cz-grid">
    <div class="cz-main">
    <header class="cz-head">
    <h1 class="cz-title">Shape your journey</h1>
    <p class="cz-lede">Every Adrion journey can be changed. Run it without bikes, at a slower pace, with other activities or hosts. Start from one of our journeys, adjust it, and watch the price change as you go.</p>
    </header>
    <form class="cz-form" novalidate aria-label="Customise a journey">
      <section class="cz-sec" aria-labelledby="cz-style-h">
        <h2 class="cz-sec__title" id="cz-style-h">Choose a style</h2>
        <div class="cz-styles" role="radiogroup" aria-labelledby="cz-style-h">${styleTabs}</div>
        ${stylePanels}
      </section>

      <section class="cz-sec" aria-labelledby="cz-j-h">
        <h2 class="cz-sec__title" id="cz-j-h">Start from a journey</h2>
        <div class="cz-journey">
          <div class="cz-journey__media">${thumbs}</div>
          <div class="cz-journey__body">
            <label class="cz-select"><span class="cz-sr">Journey</span><select name="journey">${options}</select></label>
            <p class="cz-journey__meta" data-jmeta></p>
            <a class="cz-journey__link" data-jlink href="${DEFAULT_JOURNEY}">See the full journey</a>
          </div>
        </div>
      </section>

      <section class="cz-sec cz-sec--row" aria-label="Group and dates">
        <div class="cz-stepper" data-stepper="guests">
          <span class="cz-stepper__label" id="cz-g-l">Guests</span>
          <div class="cz-stepper__ctl"><button type="button" data-dec aria-label="Fewer guests">−</button><output aria-labelledby="cz-g-l" data-val>4</output><button type="button" data-inc aria-label="More guests">+</button></div>
        </div>
        <div class="cz-stepper" data-stepper="nights">
          <span class="cz-stepper__label" id="cz-n-l">Extra nights</span>
          <div class="cz-stepper__ctl"><button type="button" data-dec aria-label="Fewer extra nights">−</button><output aria-labelledby="cz-n-l" data-val>0</output><button type="button" data-inc aria-label="More extra nights">+</button></div>
        </div>
      </section>

      <section class="cz-sec" aria-labelledby="cz-s-h">
        <h2 class="cz-sec__title" id="cz-s-h">When you travel</h2>
        <div class="cz-seasons" role="radiogroup" aria-labelledby="cz-s-h">${seasons}</div>
      </section>

      <section class="cz-sec" aria-labelledby="cz-a-h">
        <h2 class="cz-sec__title" id="cz-a-h">Activities in this journey</h2>
        <p class="cz-sec__hint">Switch off anything you would rather skip. We fill the time with something calmer.</p>
        <ul class="cz-list" data-acts></ul>
      </section>

      <section class="cz-sec" aria-labelledby="cz-x-h">
        <h2 class="cz-sec__title" id="cz-x-h">Add to it</h2>
        <ul class="cz-list">${addons}</ul>
      </section>
    </form>
    </div>

    <aside class="cz-side" id="cz-estimate" aria-label="Your estimate">
      <div class="cz-slot" aria-hidden="true"></div>
      <div class="cz-feed">
      <div class="cz-receipt">
        <div class="cz-r__paper">
          <header class="cz-r__head">
            <span class="cz-r__brand">Adrion</span>
            <span class="cz-r__addr">Custom Travel Agency, Zagreb</span>
            <span class="cz-r__addr">+385 91 604 6578</span>
          </header>
          <p class="cz-r__doc">Journey estimate</p>
          <p class="cz-r__meta"><span data-no></span><span data-date></span></p>
          <div class="cz-r__item">
            <p class="cz-r__journey" data-rtitle></p>
            <p class="cz-r__facts" data-rfacts></p>
          </div>
          <ul class="cz-r__lines" data-lines aria-live="polite"></ul>
          <div class="cz-r__total"><span>Total for your group</span><span data-total>–</span></div>
          <div class="cz-r__stampwrap">
            <div class="cz-r__stamp" aria-live="polite"><span class="cz-r__stampstyle" data-stampstyle></span><span class="cz-r__pp" data-pp>–</span><span class="cz-r__ppunit">per person</span></div>
          </div>
          <details class="cz-r__incl"><summary>Included <span data-incl-count></span></summary><ul data-incl></ul></details>
          <p class="cz-r__foot">This is an estimate, not an offer. Prices are samples until Adrion's price list is confirmed. Your final offer comes after we check dates and availability.</p>
          <div class="cz-r__barcode" aria-hidden="true" data-barcode></div>
          <p class="cz-r__thanks">Thank you</p>
        </div>
      </div>
      </div>
      <div class="cz-actions">
        <button type="button" class="cz-request" data-request>Request this journey</button>
        <button type="button" class="cz-print" data-print>Print or save as PDF</button>
      </div>
    </aside>
  </div>

  <a class="cz-bar" href="#cz-estimate"><span class="cz-bar__label">Your estimate</span><span class="cz-bar__num" data-barpp>–</span><span class="cz-bar__unit">per person</span></a>

  <div hidden id="cz-strings">
    ${Object.keys(strings).map(S).join('')}
    ${STYLES.map((s) => `<span data-style-name="${s.id}">${esc(s.name)}</span>`).join('')}
    ${ACTIVITIES.map((a) => `<span data-act-name="${a.id}">${esc(a.name)}</span><span data-act-instead="${a.id}">${esc(a.instead)}</span>`).join('')}
    ${ADDONS.map((a) => `<span data-addon-name="${a.id}">${esc(a.name)}</span>`).join('')}
    ${SEASONS.map((s) => `<span data-season-name="${s.id}">${esc(s.name)}</span>`).join('')}
    ${Object.entries(regions).map(([k, r]) => `<span data-region="${k}">${esc(r.short)}</span>`).join('')}
    ${J.map((j) => `<div data-jincl="${j.id}">${j.incl.map((i) => `<span>${esc(i)}</span>`).join('')}</div>`).join('')}
  </div>
  <script type="application/json" id="cz-data">${JSON.stringify(data)}</script>
</main>
<script defer src="/assets/customise.js?v=${assetV}"></script>`;
}

module.exports = { customiseMain };
