/* Journey finder: filters run on the cards already in the page; state lives in the URL so menu links can open a filtered view. */
(() => {
  const root = document.getElementById('journey-finder');
  if (!root) return;
  const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
  const cards = $$('.jf-grid > li');
  const len = $('select[name="len"]');
  const st = { type: 'all', tier: 'any', region: '', int: new Set() };
  const q = new URLSearchParams(location.search);
  if (['multi', 'day'].includes(q.get('type'))) st.type = q.get('type');
  if (['classic', 'signature', 'reserve'].includes(q.get('tier'))) st.tier = q.get('tier');
  (q.get('interest') || '').split(',').filter(Boolean).forEach((i) => st.int.add(i));
  if (q.get('region') && root.querySelector(`.jf-region[data-v="${CSS.escape(q.get('region'))}"]`)) st.region = q.get('region');
  if (q.get('len') && len.querySelector(`option[value="${CSS.escape(q.get('len'))}"]`)) len.value = q.get('len');

  const inLen = (d, v) => v === 'any' || (v === '1' ? d === 1 : v === '2-4' ? d >= 2 && d <= 4 : v === '5-7' ? d >= 5 && d <= 7 : d >= 8);
  function apply(push) {
    let n = 0;
    cards.forEach((li) => {
      const ints = li.dataset.int.split(' ');
      const ok = (st.type === 'all' || li.dataset.type === st.type)
        && (!st.region || li.dataset.region === st.region)
        && inLen(+li.dataset.days, len.value)
        && (st.tier === 'any' || li.dataset.tier === st.tier)
        && [...st.int].every((i) => ints.includes(i));
      li.hidden = !ok; if (ok) n++;
    });
    $$('.jf-pill, .jf-region').forEach((b) => {
      const f = b.dataset.f, v = b.dataset.v;
      b.setAttribute('aria-pressed', String(f === 'int' ? st.int.has(v) : st[f] === v));
    });
    $('.jf-regions').classList.toggle('has-pick', !!st.region);
    $('[data-count]').textContent = n;
    $('[data-one]').hidden = n !== 1; $('[data-many]').hidden = n === 1;
    $('.jf-empty').hidden = n > 0;
    const filtered = st.type !== 'all' || st.tier !== 'any' || st.int.size || st.region || len.value !== 'any';
    $('[data-clear]').hidden = !filtered;
    if (push) {
      const p = new URLSearchParams();
      if (st.type !== 'all') p.set('type', st.type);
      if (st.region) p.set('region', st.region);
      if (len.value !== 'any') p.set('len', len.value);
      if (st.tier !== 'any') p.set('tier', st.tier);
      if (st.int.size) p.set('interest', [...st.int].join(','));
      history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
    }
  }
  $$('.jf-pill, .jf-region').forEach((b) => b.addEventListener('click', () => {
    const f = b.dataset.f, v = b.dataset.v;
    if (f === 'int') st.int.has(v) ? st.int.delete(v) : st.int.add(v);
    else if (f === 'region') st.region = st.region === v ? '' : v;
    else st[f] = v;
    apply(true);
  }));
  len.addEventListener('change', () => apply(true));
  $('[data-clear]').addEventListener('click', () => { st.type = 'all'; st.tier = 'any'; st.int.clear(); st.region = ''; len.value = 'any'; apply(true); });
  $('.jf-filters').addEventListener('submit', (e) => e.preventDefault());
  apply(false);
})();
