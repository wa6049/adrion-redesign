/* /journeys: every journey and day tour, filtered by type, region, length, interests and style. */
const INTERESTS = [
  ['cycling', 'Cycling', /e-?bike|e-mtb|cycl|bicycle/i],
  ['sea', 'On the water', /\bboat|cruis|yacht|catamaran|gulet|sailing|aboard/i],
  ['wine', 'Wine and food', /winer|tasting|sommelier|truffle/i],
  ['adventure', 'Adventure', /raft|kayak|canoe|zip-?line|adrenaline|\bhik|canyon/i],
  ['history', 'History and archaeology', /archaeolog|\broman\b|salona|neanderthal|diocletian|amphitheat|prehistor/i],
  ['parks', 'National and nature parks', /national park|nature park|wetland/i],
];
const LENGTHS = [['any', 'Any length'], ['1', 'One day'], ['2-4', '2 to 4 days'], ['5-7', '5 to 7 days'], ['8+', '8 days or more']];

function finderMain({ journeys, D, durationOf, journeyCard, TIER, REGIONS, esc, img, REGION_IMG }) {
  const list = Object.values(journeys).filter((j) => /€/.test(j.price || '') || j.group === 'One-day');
  const order = (j) => (j.group === 'One-day' ? 3 : ({ reserve: 0, signature: 1, classic: 2 })[TIER[j.path]] ?? 2);
  list.sort((a, b) => order(a) - order(b) || (a.region || '').localeCompare(b.region || '') || (a.cardTitle || a.title).localeCompare(b.cardTitle || b.title));
  const items = list.map((j) => {
    const doc = D(j.path);
    const main = doc.querySelector('main') || doc.body;
    let t = j.title + ' ' + main.textContent;
    main.querySelectorAll('.ax-related, .ax-czlink').forEach((el) => { t = t.replace(el.textContent, ' '); });
    const ints = INTERESTS.filter(([, , re]) => re.test(t)).map(([k]) => k);
    const days = j.group === 'One-day' ? 1 : parseInt(durationOf(j), 10) || 1;
    const card = journeyCard(j).replace('<li>', `<li data-type="${j.group === 'One-day' ? 'day' : 'multi'}" data-region="${j.region}" data-days="${days}" data-tier="${TIER[j.path] || ''}" data-int="${ints.join(' ')}">`);
    return card;
  }).join('');
  const pill = (group, value, label, pressed) => `<button type="button" class="jf-pill" data-f="${group}" data-v="${value}" aria-pressed="${pressed}">${esc(label)}</button>`;
  return `
<link rel="stylesheet" href="/assets/finder.css?v=__V__">
<main class="jf" id="journey-finder">
  <header class="jf-head">
    <h1 class="jf-title">Journeys and day tours</h1>
    <p class="jf-lede">Every journey is private and can be changed. Filter by region, length or what you love doing, then open a journey or shape your own.</p>
  </header>
  <div class="jf-regions" role="group" aria-label="Region">${Object.entries(REGIONS).map(([k, r]) => `<button type="button" class="jf-region" data-f="region" data-v="${k}" aria-pressed="false"><span class="jf-region__img">${img(REGION_IMG[k], { alt: '', sizes: '(max-width: 620px) 46vw, 16vw' })}</span><span class="jf-region__name">${esc(r.short)}</span><span class="jf-region__n">${list.filter((j) => j.region === k).length}</span></button>`).join('')}</div>
  <form class="jf-filters" aria-label="Filter journeys" novalidate>
    <div class="jf-row">
      <div class="jf-seg" role="group" aria-label="Type">${pill('type', 'all', 'All', true)}${pill('type', 'multi', 'Multi-day', false)}${pill('type', 'day', 'Day tours', false)}</div>
      <label class="jf-select"><span class="jf-sr">Length</span><select name="len">${LENGTHS.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></label>
      <div class="jf-seg" role="group" aria-label="Style">${pill('tier', 'any', 'Any style', true)}${pill('tier', 'classic', 'Classic', false)}${pill('tier', 'signature', 'Signature', false)}${pill('tier', 'reserve', 'Reserve', false)}</div>
    </div>
    <div class="jf-row jf-row--ints" role="group" aria-label="Interests">${INTERESTS.map(([k, l]) => pill('int', k, l, false)).join('')}</div>
  </form>
  <div class="jf-status"><p class="jf-count" aria-live="polite"><span data-count>${list.length}</span> <span data-one hidden>journey</span><span data-many>journeys</span></p><button type="button" class="jf-clear" data-clear hidden>Clear filters</button></div>
  <ul class="ax-cards ax-cards--3 jf-grid">${items}</ul>
  <div class="jf-empty" hidden><p>No journey matches all of these. Remove a filter, or shape your own.</p><a class="jf-empty__cta" href="/customise">Customise your journey</a></div>
</main>
<script defer src="/assets/finder.js?v=__V__"></script>`;
}

module.exports = { finderMain };
