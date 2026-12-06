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
// The map uses the real map's projection (fitted on its city dots): x = 130.252*lon - 1739.008, y = -182.5745*lat + 8517.816.
const ISLANDS = { HR_00009: 'Hvar', 'S-BRAC': 'Brač', 'S-VIS': 'Vis', 'S-KORCULA': 'Korčula', 'S-MLJET': 'Mljet' };

// Two keys: examples until Tomislav names real partner stays.
const KEYS = [
  {
    id: 'inland', no: '07', base: 'Inland',
    stay: 'A lodge by a lake in Gorski Kotar',
    facts: [
      ['Room', 'Double room with a lake view'],
      ['Price basis', 'Per room, per night'],
      ['Meals', 'Breakfast; dinner at the lodge on request'],
      ['Fees', 'Tourist tax, paid at the property'],
    ],
  },
  {
    id: 'coast', no: '21', base: 'Coast',
    stay: 'A boutique hotel on Hvar',
    facts: [
      ['Room', 'Suite with a sea view'],
      ['Price basis', 'Per room, per night'],
      ['Meals', 'Breakfast'],
      ['Fees', 'Tourist tax, paid at the property'],
    ],
  },
];

// Change 21: samples in the partner API's own shape (Adriagate AG-WS). See tools/make-stays-sample.js.
const STAYS = JSON.parse(fs.readFileSync(path.join(__dirname, '../content/stays-sample.json'), 'utf8'));
const TYPE = { villa: 'Villa', house: 'House', apartment: 'Apartment', room: 'Room' };
// Which word a stay gets: villa is an object-level type, the rest come from the unit type (as on the live site).
const kindOf = (st) => (st.search.typeId === 'VILLA' ? 'villa' : st.search.units[0].typeId.toLowerCase());
function staysBlocks({ img, esc, assetV, whereOptions, helper }) {
  const q = (o) => new URLSearchParams(o).toString().replace(/&/g, '&amp;');
  /* ---- Where: the original curated places, then towns and islands (Change 21).
     On the live site the towns would come from the partner's full place list (GetAreas, 900+ names),
     which is why this is a type-to-search box and not a long select. ---- */
  const groups = [];
  const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim();
  for (const m of whereOptions.matchAll(/<optgroup label="([^"]*)"[^>]*>([\s\S]*?)<\/optgroup>/g)) {
    groups.push({ label: plain(m[1]), opts: [...m[2].matchAll(/<option value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/g)].map((o) => ({ v: o[1], t: plain(o[2]) })).filter((o) => !o.v.startsWith('region:ME')) });
  }
  const labelOf = {};
  groups.forEach((g) => g.opts.forEach((o) => (labelOf[o.v] = o.t)));
  const towns = [], seen = new Set();
  STAYS.forEach((st) => { const d = st.search.location; if (!seen.has(d.destinationID)) { seen.add(d.destinationID); towns.push({ v: `dest:${d.destinationID}`, t: d.destination, sub: labelOf[st.area.riviera] || labelOf[st.area.region] || '', name: true }); } });
  towns.sort((a, b) => a.t.localeCompare(b.t, 'hr'));
  const islands = Object.entries(ISLANDS).map(([id, t]) => ({ v: `island:${id}`, t, sub: 'Island', name: true }));
  const all = [...groups.filter((g) => g.opts.length), { label: 'Islands by name', opts: islands }, { label: 'Towns', opts: towns }];
  let oi = 0;
  const optHtml = (o) => `<li role="option" id="cbo-${oi++}" class="cb__o" data-v="${o.v}" aria-selected="false">${o.name ? `<span class="cb__t" translate="no">${esc(o.t)}</span>` : `<span class="cb__t">${esc(o.t)}</span>`}${o.sub ? `<span class="cb__s">${esc(o.sub)}</span>` : ''}</li>`;
  const placeList = `<li role="option" id="cbo-any" class="cb__o cb__o--any" data-v="" aria-selected="true"><span class="cb__t">Anywhere in Croatia</span></li>` + all.map((g, gi) => `<li role="presentation" class="cb__gwrap"><span class="cb__g" id="cbg-${gi}" aria-hidden="true">${esc(g.label)}</span><ul role="group" aria-labelledby="cbg-${gi}" class="cb__grp">${g.opts.map(optHtml).join('')}</ul></li>`).join('');
  /* ---- compact availability bar, in the page header ---- */
  const bar = `
<link rel="stylesheet" href="/assets/stays.css?v=${assetV}">
<form class="sb" data-stays role="search" aria-label="Check availability">
  <button type="button" class="sb__open" aria-expanded="false" aria-controls="sb-fields">Check availability</button>
  <div class="sb__fields" id="sb-fields">
    <div class="sb__f sb__f--where"><label for="sb-where-in">Where</label>
      <div class="cb">
        <input id="sb-where-in" class="cb__in" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sb-where-list" autocomplete="off" spellcheck="false" placeholder="Anywhere in Croatia">
        <input type="hidden" name="where" id="sb-where" value="">
        <div class="cb__pop" hidden><ul class="cb__list" id="sb-where-list" role="listbox" aria-label="Places">${placeList}</ul><p class="cb__none" hidden></p></div>
      </div>
    </div>
    <div class="sb__f"><label for="sb-in">Arrival</label><input id="sb-in" name="in" type="date"></div>
    <div class="sb__f"><label for="sb-out">Departure</label><input id="sb-out" name="out" type="date"></div>
    <div class="sb__f sb__f--n"><label for="sb-guests">Guests</label><input id="sb-guests" name="guests" type="number" min="1" max="30" value="2" inputmode="numeric"></div>
    <button type="submit" class="sb__go">Check availability</button>
  </div>
</form>
<p class="sb-help">${esc(helper || '')} Dates are optional. <a href="/inquire?${q({ source: 'stay', brief: 'Accommodation' })}">Or tell us what you need</a>.</p>`;

  /* ---- two-base: one frame, two pictures, keys stacked beside the text ---- */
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
      <a class="sk__ask" href="/inquire?${q({ source: 'stay', brief: `Accommodation: ${k.base.toLowerCase()} base, ${k.stay.toLowerCase()}` })}">Ask for a stay like this</a>
    </div>`;
  const twoBase = `
<div class="tb">
  <figure class="tb__frame" aria-label="The two bases">
    <span class="tb__img is-on" data-base="inland">${img('/img/places/lokvarsko-2.webp', { alt: 'Lokvarsko lake in Gorski Kotar, an inland base', sizes: '(max-width: 860px) 100vw, 520px' })}</span>
    <span class="tb__img" data-base="coast">${img('/img/places/hvar-2.webp', { alt: 'The coast at Hvar, a coastal base', sizes: '(max-width: 860px) 100vw, 520px' })}</span>
    <figcaption class="tb__cap"><span data-cap="inland">Inland: Lokvarsko lake, Gorski Kotar</span><span data-cap="coast" hidden>Coast: Hvar</span></figcaption>
  </figure>
  <div class="tb__side">
    <div class="tb__text"></div>
    <div class="sk-col" role="group" aria-label="The two bases, as two room keys">${KEYS.map(key).join('')}</div>
    <p class="sk-note">Examples of the two kinds of stay. Each real journey names its own two properties, with these facts in your offer.</p>
  </div>
</div>`;

  const closing = `
<div class="sb-close">
  <p class="sb-close__line">Have your dates? See what is open, or tell us what you have in mind.</p>
  <div class="sb-close__acts"><button type="button" class="sb-close__go" data-to-bar>Check availability</button><a class="sb-close__ask" href="/inquire?${q({ source: 'stay', brief: 'Accommodation' })}">Tell us what you need</a></div>
</div>`;

  /* ---- results view (Change 21) ---- */
  const shapes = Object.values(MAP.shapes).map((d) => `<path d="${d}"/>`).join('');
  const tn = (t) => `<span translate="no">${esc(t)}</span>`; // proper names: not run through the dictionary
  const yesOf = (st, gid) => (st.listing.attributeGroups.find((g) => g.id === gid) || { attributes: [] }).attributes;
  const cards = STAYS.map((st) => {
    const s = st.search, f = st.filter, k = kindOf(st);
    const cap = Math.max(...s.units.map((u) => u.maxPersons));
    const night = Math.min(...s.units.map((u) => u.night));
    const lp = s.location.locationPoint;
    const fl = ['pool', 'airCondition', 'parking', 'pets', 'heating', 'internet', 'washingMachine', 'dishwasher', 'babyCrib', 'boatMooring', 'stoneHouses'].filter((x) => f[x]).join(' ');
    return `
      <li class="sr-card" data-id="${s.id}" data-type="${k}" data-cap="${cap}" data-night="${night}" data-disc="${s.discount || 0}" data-units="${s.units.length}" data-f="${fl}" data-beach="${f.beachDistance}" data-rooms="${f.roomNumbers}" data-region="${st.area.region}" data-riviera="${st.area.riviera || ''}" data-island="${st.area.island || ''}" data-dest="${s.location.destinationID}" data-lat="${lp.latitude}" data-lon="${lp.longitude}">
        <button type="button" class="sr-card__btn" aria-controls="sr-panel" aria-expanded="false">
          <span class="sr-card__media">${img(s.images[0].url, { alt: '', sizes: '160px' })}</span>
          <span class="sr-card__body">
            <span class="sr-card__name" translate="no">${esc(s.name)}</span>
            <span class="sr-card__meta"><span translate="no">${esc(s.location.destination)}</span></span>
            <span class="sr-card__meta"><span>${TYPE[k]}</span><span class="sr-card__cap"><span>Sleeps</span> <data value="${cap}">${cap}</data></span>${s.units.length > 1 ? `<span><span>Units</span> <data value="${s.units.length}">${s.units.length}</data></span>` : ''}</span>
            <span class="sr-card__price"><s data-po></s> <b data-pn></b> <span data-pt></span></span>
            <span class="sr-card__tags"><span class="sr-tag">Sample</span></span>
          </span>
        </button>
      </li>`;
  }).join('');
  const amt = (n) => `<data value="${n}">€${n}</data>`;
  const cancelLine = (p, i, all) => {
    const next = all[i - 1];
    if (p.cancellationFeePercent === 0) return `<li><span>Free cancellation until</span> <data value="${p.nightsBeforeCheckIn}">${p.nightsBeforeCheckIn}</data> <span>nights before arrival</span></li>`;
    const fee = p.administrativeCancellationFee ? ` <span>plus a fee of</span> ${amt(p.administrativeCancellationFee.amount)}` : '';
    return `<li><data value="${p.cancellationFeePercent}">${p.cancellationFeePercent}%</data> <span>of the total from</span> <data value="${p.nightsBeforeCheckIn}">${p.nightsBeforeCheckIn}</data> <span>nights before arrival</span>${fee}</li>`;
  };
  const facts = STAYS.map((st) => {
    const s = st.search, L = st.listing, k = kindOf(st);
    const photos = [...s.images, ...s.units[0].images].slice(0, 6);
    const cap = Math.max(...s.units.map((u) => u.maxPersons));
    const gen = Object.fromEntries(yesOf(st, 'UNIT_GENERAL').map((a) => [a.question, a.answer]));
    const has = [...yesOf(st, 'UNIT_EQUIPMENT'), ...yesOf(st, 'OBJECT_OUTSIDE')].filter((a) => a.answer === 'Yes').map((a) => `<li>${esc(a.question)}</li>`).join('');
    const qa = (gid) => yesOf(st, gid).map((a) => `<dt>${esc(a.question)}</dt><dd>${/^[\d.]+ m$/.test(a.answer) ? `<data value="${parseInt(a.answer, 10)}">${esc(a.answer)}</data>` : esc(a.answer)}</dd>`).join('');
    const svc = (t) => L.services.filter((x) => x.type === t).map((x) => `<dt>${esc(x.name)}</dt><dd>${amt(x.amount)} <span>${esc(x.per)}</span></dd>`).join('');
    const pol = L.reservationCancellationPolicy.policyPeriods;
    const units = s.units.length > 1 ? `
          <h4 class="sr-p__h">Units in this property</h4>
          <ul class="sr-p__units">${s.units.map((u) => `<li data-unit-night="${u.night}"><span class="sr-p__un" translate="no">${esc(u.name)}</span> <span class="sr-p__uc"><span>Sleeps</span> <data value="${u.maxPersons}">${u.maxPersons}</data></span> <b data-up></b></li>`).join('')}</ul>
          <p class="sr-p__note">We match the unit that fits your party when we confirm.</p>` : '';
    return `
      <div class="sr-facts" data-for="${s.id}" hidden>
        <div class="sg" data-g>
          <div class="sg__track" tabindex="0" role="region" aria-label="Photos">${photos.map((ph, i) => `<figure class="sg__slide">${img(ph.url, { alt: `Photo ${i + 1} of ${photos.length}`, sizes: '(max-width: 860px) 100vw, 460px' })}</figure>`).join('')}</div>
          <button type="button" class="sg__nav sg__prev" aria-label="Previous photo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>
          <button type="button" class="sg__nav sg__next" aria-label="Next photo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>
          <span class="sg__count"><span data-i>1</span> / ${photos.length}</span>
          <div class="sg__thumbs">${photos.map((ph, i) => `<button type="button" class="sg__thumb" data-to="${i}" aria-label="Photo ${i + 1}"${i === 0 ? ' aria-current="true"' : ''}>${img(ph.url, { alt: '', sizes: '72px' })}</button>`).join('')}</div>
        </div>
        <div class="sr-p__body">
          <p class="sr-p__place" translate="no">${esc(s.location.destination)}</p>
          <h3 class="sr-p__name" tabindex="-1" translate="no">${esc(s.name)}</h3>
          <p class="sr-p__price" data-basis></p>
          <p class="sr-p__desc">${esc(L.detailDescription)}</p>
          <dl class="sr-p__dl sr-p__key">
            <dt>Type</dt><dd>${TYPE[k]}</dd>
            <dt>Sleeps</dt><dd><data value="${cap}">${cap}</data></dd>
            <dt>Bedrooms</dt><dd><data value="${L.rooms.length}">${L.rooms.length}</data></dd>
            <dt>Bathrooms</dt><dd><data value="${gen.Bathrooms}">${gen.Bathrooms}</data></dd>
            <dt>Living area</dt><dd><data value="${parseInt(gen['Living area'], 10)}">${esc(gen['Living area'])}</data></dd>
            <dt>Star rating</dt><dd><data value="${gen['Star rating']}">${gen['Star rating']}</data></dd>
          </dl>
          ${units}
          <h4 class="sr-p__h">Beds</h4>
          <dl class="sr-p__dl">${L.rooms.map((r, i) => `<dt><span>Bedroom</span> <data value="${i + 1}">${i + 1}</data></dt><dd>${esc(r.beds)}</dd>`).join('')}</dl>
          <h4 class="sr-p__h">What it has</h4>
          <ul class="sr-p__has">${has}</ul>
          <h4 class="sr-p__h">Distances</h4>
          <dl class="sr-p__dl">${qa('OBJECT_DISTANCE')}</dl>
          <h4 class="sr-p__h">House rules</h4>
          <dl class="sr-p__dl">${qa('OBJECT_RULES')}</dl>
          <h4 class="sr-p__h">Paid on top</h4>
          <dl class="sr-p__dl">${svc('MAS')}</dl>
          ${svc('OAS') ? `<h4 class="sr-p__h">On request</h4><dl class="sr-p__dl">${svc('OAS')}</dl>` : ''}
          <h4 class="sr-p__h">Cancellation</h4>
          <ul class="sr-p__cancel">${pol.map(cancelLine).join('')}</ul>
          <p class="sr-p__status">Sample in this preview. On the live site, these details come from our partner's listing, and Adrion confirms availability before anything is held.</p>
        </div>
      </div>`;
  }).join('');
  const chip = (k, label) => `<button type="button" class="sr-chip" aria-pressed="false" data-chip="${k}">${label}</button>`;
  const box = (k, label) => `<label class="fd__box"><input type="checkbox" data-f="${k}"> <span>${label}</span></label>`;
  const radios = (name, opts) => opts.map(([v, label], i) => `<label class="fd__pill"><input type="radio" name="${name}" value="${v}"${i === 0 ? ' checked' : ''}> <span>${label}</span></label>`).join('');
  const drawer = `
  <div class="fd" id="sr-filters" role="dialog" aria-modal="true" aria-labelledby="fd-title" hidden>
    <div class="fd__in">
      <div class="fd__head"><h3 class="fd__title" id="fd-title">Filters</h3><button type="button" class="fd__x" data-fd-close aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" stroke="currentColor" stroke-width="1.6"/></svg></button></div>
      <div class="fd__body">
        <fieldset class="fd__set"><legend>Bedrooms</legend><div class="fd__pills">${radios('fd-rooms', [['0', 'Any'], ['2', '2 or more'], ['3', '3 or more'], ['4', '4 or more'], ['5', '5 or more']])}</div></fieldset>
        <fieldset class="fd__set"><legend>Distance to the beach</legend><div class="fd__pills">${radios('fd-beach', [['0', 'Any'], ['100', 'Up to 100 m'], ['300', 'Up to 300 m'], ['1000', 'Up to 1 km']])}</div></fieldset>
        <fieldset class="fd__set"><legend>Must have</legend><div class="fd__boxes">${box('pool', 'Pool')}${box('airCondition', 'Air-conditioning')}${box('parking', 'Parking')}${box('pets', 'Pets welcome')}${box('heating', 'Heating')}${box('internet', 'Internet')}${box('washingMachine', 'Washing machine')}${box('dishwasher', 'Dishwasher')}${box('babyCrib', 'Baby crib')}${box('boatMooring', 'Boat mooring')}</div></fieldset>
        <fieldset class="fd__set"><legend>Character</legend><div class="fd__boxes">${box('stoneHouses', 'Built of stone')}</div></fieldset>
      </div>
      <div class="fd__foot"><button type="button" class="fd__clear" data-fd-clear>Clear all</button><button type="button" class="fd__go" data-fd-go></button></div>
    </div>
  </div>`;
  const pts = STAYS.map((st) => ({ id: st.search.id, x: +(130.252 * st.search.location.locationPoint.longitude - 1739.008).toFixed(2), y: +(-182.5745 * st.search.location.locationPoint.latitude + 8517.816).toFixed(2) }));
  const results = `
<section class="sr" id="stay-results" hidden aria-labelledby="sr-sum">
  <div class="sr-head">
    <h2 class="sr-sum" id="sr-sum" tabindex="-1" data-sum></h2>
    <button type="button" class="sr-backpage" data-backpage>Back to Adrion's stays</button>
  </div>
  <div class="sr-chips" role="group" aria-label="Narrow the results">
    ${chip('villa', 'Villas')}${chip('house', 'Houses')}${chip('apartment', 'Apartments')}${chip('room', 'Rooms')}<span class="sr-chips__sep" aria-hidden="true"></span>${chip('pool', 'Pool')}
    <button type="button" class="sr-fbtn" data-fd-open aria-haspopup="dialog" aria-controls="sr-filters"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M4 8h8M6 12h4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg><span>Filters</span> <data class="sr-fbtn__n" value="0" hidden></data></button>
  </div>
  <p class="sr-count" data-count aria-live="polite"></p>
  <div class="sr-grid">
    <div class="sr-listcol">
      <ul class="sr-list">${cards}</ul>
      <button type="button" class="sr-more" data-more hidden></button>
    </div>
    <div class="sr-side">
      <div class="sr-mapwrap">
        <div class="mp" data-map>
          <svg class="mp__svg" viewBox="0 0 ${MAP.w} ${MAP.h}" preserveAspectRatio="none" aria-hidden="true"><rect class="mp__sea" x="-4000" y="-4000" width="9000" height="9000"/><g class="sr-land">${shapes}</g></svg>
          <div class="mp__marks" role="group" aria-label="Stays on the map"></div>
          <div class="mp__ctl"><button type="button" data-z="in" aria-label="Zoom in"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.6"/></svg></button><button type="button" data-z="out" aria-label="Zoom out"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10" stroke="currentColor" stroke-width="1.6"/></svg></button><button type="button" data-z="fit" aria-label="Show all results"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" stroke="currentColor" stroke-width="1.5" fill="none"/></svg></button></div>
          <div class="mp__pop" role="dialog" aria-label="Stays here" hidden><p class="mp__pop-h"></p><ul class="mp__pop-list"></ul></div>
        </div>
        <div class="sr-strip" aria-label="Stays on the map">${STAYS.map((st) => `<button type="button" class="sr-sc" data-sc="${st.search.id}"><span class="sr-sc__img">${img(st.search.images[0].url, { alt: '', sizes: '96px' })}</span><span class="sr-sc__t"><span class="sr-sc__n" translate="no">${esc(st.search.name)}</span><span class="sr-sc__p" data-scp></span></span></button>`).join('')}</div>
      </div>
      <div class="sr-panel" id="sr-panel" role="dialog" aria-modal="false" aria-label="Stay details" hidden>
        <button type="button" class="sr-close" data-close aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13" stroke="currentColor" stroke-width="1.6"/></svg></button>
        ${facts}
        <div class="sr-p__actions"><a class="sr-hold" data-hold href="/inquire">Ask Adrion to hold this stay</a> <button type="button" class="sr-back" data-back>Back to the map</button></div>
      </div>
      <p class="sr-empty" data-empty hidden>Nothing fits yet. Turn off a filter above, or tell us what you have in mind and we will look ourselves.</p>
    </div>
  </div>
  ${drawer}
  <button type="button" class="sr-switch" data-switch aria-pressed="false"><span data-sw-map>Map</span><span data-sw-list hidden>List</span></button>
  <script type="application/json" id="sr-points">${JSON.stringify(pts)}</script>
  <div hidden id="sr-strings"><div data-k="total">total</div><div data-k="from">from</div><div data-k="for">for {n} nights</div><div data-k="for1">for 1 night</div><div data-k="fit">{n} stays fit your search.</div><div data-k="fit1">1 stay fits your search.</div><div data-k="showing">Showing {a} of {b}.</div><div data-k="more">Show {n} more</div><div data-k="sampleNote">These are samples in this preview. The live site shows our partner's availability.</div><div data-k="guests">guests</div><div data-k="guest">guest</div><div data-k="guestsFew">guests, for 2 to 4</div><div data-k="to">to</div><div data-k="anywhere">Anywhere in Croatia</div><div data-k="anydates">any dates</div><div data-k="basis">{t} for {n} nights, for the whole property</div><div data-k="basisFrom">From {t} for {n} nights, for the unit that fits your party</div><div data-k="basisNoDates">Add dates to see the price for your stay</div><div data-k="addDates">Add dates to see prices</div><div data-k="brief">Accommodation</div><div data-k="edit">Edit search</div><div data-k="check">Check availability</div><div data-k="outAfter">Departure must be after arrival</div><div data-k="show">Show {n} stays</div><div data-k="show1">Show 1 stay</div><div data-k="show0">No stays fit</div><div data-k="cluster">{n} stays here</div><div data-k="sleeps">Sleeps {n}</div><div data-k="noMatch">No place by that name. Try a town, island or region.</div></div>
</section>
<script defer src="/assets/vendor/supercluster.js?v=${assetV}"></script>
<script defer src="/assets/stays.js?v=${assetV}"></script>`;

  return { bar, twoBase, closing, results };
}

module.exports = { staysBlocks, STAYS, KEYS };
