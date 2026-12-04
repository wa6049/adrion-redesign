/* Adrion transfers: the route plate.
   Croatia as a tilted plate; a chosen route is drawn in gold, a light travels the drive,
   and the view eases to frame it while distance, time and prices update. No map service, no cookies. */
(() => {
  const root = document.getElementById('transfer-planner');
  if (!root) return;
  const $ = (s, el = root) => el.querySelector(s);
  const $$ = (s, el = root) => [...el.querySelectorAll(s)];
  const D = JSON.parse($('#tp-data').textContent);
  const S = (k) => { const el = $(`#tp-strings [data-k="${k}"]`); return el ? el.textContent.trim() : k; };
  const PN = (k) => { const el = $(`#tp-strings [data-place="${k}"]`); return el ? el.textContent.trim() : k; };
  const lang = document.documentElement.lang || 'en';
  const money = new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat(lang);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const form = $('.tp-form');
  const from = form.elements.from, to = form.elements.to, guests = form.elements.guests, bags = form.elements.bags;
  const plate = $('.tp-plate');
  const route = $('.tp-route'), glow = $('.tp-route-glow'), spark = $('.tp-spark');
  const pinA = $('.tp-pin--a'), pinB = $('.tp-pin--b');
  const [VW, VH] = D.vb;
  let current = null; // { a, b, km, min, listed, reversed, len, prices }
  let sparkRun = 0;

  /* ---------- route lookup ---------- */
  const hav = (p, q) => {
    const r = Math.PI / 180, dLa = (q[0] - p[0]) * r, dLo = (q[1] - p[1]) * r;
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(p[0] * r) * Math.cos(q[0] * r) * Math.sin(dLo / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  };
  function resolve(a, b) {
    const r = D.routes.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
    if (r) return { a, b, km: r.km, min: r.min, d: r.d, listed: true, reversed: r.a !== a, prices: r.prices };
    // Not a listed route: a gentle arc between the two places, approximate figures, price on request
    const A = D.places[a], B = D.places[b];
    const [x1, y1] = A.xy, [x2, y2] = B.xy;
    const dx = x2 - x1, dy = y2 - y1, k = 0.14;
    const cx = (x1 + x2) / 2 - dy * k, cy = (y1 + y2) / 2 + dx * k;
    const km = Math.max(10, Math.round((hav(A.ll, B.ll) * 1.3) / 5) * 5);
    const min = Math.max(15, Math.round(((km / 75) * 60) / 15) * 15);
    return { a, b, km, min, d: `M${x1},${y1} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2},${y2}`, listed: false, reversed: false, prices: null };
  }

  /* ---------- formatting ---------- */
  function duration(min, approx) {
    const h = Math.floor(min / 60), m = min % 60;
    const t = h ? `${h} ${S('h')}${m ? ` ${m} ${S('min')}` : ''}` : `${m} ${S('min')}`;
    return approx ? `${S('about')} ${t}` : t;
  }

  /* ---------- camera ---------- */
  function frame(bb) {
    const pad = 1.5;
    const s = Math.max(1, Math.min(2.4, Math.min(VW / (bb.width * pad + 60), VH / (bb.height * pad + 60))));
    const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
    plate.style.setProperty('--s', s.toFixed(3));
    plate.style.setProperty('--tx', ((0.5 - cx / VW) * 100).toFixed(2) + '%');
    plate.style.setProperty('--ty', ((0.5 - cy / VH) * 100).toFixed(2) + '%');
  }
  function place(pin, key) {
    const [x, y] = D.places[key].xy;
    pin.style.left = (x / VW) * 100 + '%';
    pin.style.top = (y / VH) * 100 + '%';
    $('.tp-pin__label', pin).textContent = PN(key);
    pin.hidden = false;
  }

  /* ---------- drawing ---------- */
  function draw(r) {
    route.setAttribute('d', r.d);
    glow.setAttribute('d', r.d);
    const len = route.getTotalLength();
    r.len = len;
    [route, glow].forEach((p) => { p.getAnimations().forEach((a) => a.cancel()); p.style.strokeDasharray = `${len} ${len}`; p.style.strokeDashoffset = '0'; });
    if (!reduce.matches && route.animate) {
      const fromOff = r.reversed ? -len : len;
      const opts = { duration: Math.min(2200, 900 + len * 2.2), easing: 'cubic-bezier(.65,.05,.36,1)', fill: 'backwards', delay: 350 };
      route.animate([{ strokeDashoffset: fromOff }, { strokeDashoffset: 0 }], opts);
      glow.animate([{ strokeDashoffset: fromOff }, { strokeDashoffset: 0 }], opts);
    }
    $$('.tp-dots circle').forEach((c) => c.classList.toggle('on', c.dataset.p === r.a || c.dataset.p === r.b));
    frame(route.getBBox());
    place(pinA, r.a);
    place(pinB, r.b);
    // close pins: send the labels to opposite sides so they never sit on top of each other
    const xa = D.places[r.a].xy[0], xb = D.places[r.b].xy[0];
    const close = Math.hypot(xa - xb, D.places[r.a].xy[1] - D.places[r.b].xy[1]) < 90;
    pinA.classList.toggle('tp-pin--l', close && xa <= xb); pinA.classList.toggle('tp-pin--r', close && xa > xb);
    pinB.classList.toggle('tp-pin--l', close && xb < xa); pinB.classList.toggle('tp-pin--r', close && xb >= xa);
    startSpark(r);
  }

  function startSpark(r) {
    const run = ++sparkRun;
    spark.style.opacity = '0';
    if (reduce.matches) return;
    const travel = Math.max(2600, Math.min(7000, r.len * 9));
    const wait = Math.min(2200, 900 + r.len * 2.2) + 500;
    let t0 = null;
    const step = (now) => {
      if (run !== sparkRun) return;
      if (!visible) { t0 = null; requestAnimationFrame(step); return; }
      if (t0 === null) t0 = now + wait;
      const cycle = travel + 1400;
      const t = (now - t0) % cycle;
      if (now < t0 || t > travel) spark.style.opacity = '0';
      else {
        const f = t / travel, e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
        const p = route.getPointAtLength((r.reversed ? 1 - e : e) * r.len);
        const k = plate.offsetWidth / VW, s = parseFloat(plate.style.getPropertyValue('--s')) || 1;
        spark.style.transform = `translate3d(${(p.x * k).toFixed(1)}px, ${(p.y * k).toFixed(1)}px, 17px) scale(${(1 / s).toFixed(3)})`;
        spark.style.opacity = String(Math.min(1, Math.sin(f * Math.PI) * 3));
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- readout and vehicles ---------- */
  function update() {
    const a = from.value, b = to.value;
    $$('.tp-chip').forEach((c) => c.setAttribute('aria-pressed', String((c.dataset.a === a && c.dataset.b === b) || (c.dataset.a === b && c.dataset.b === a))));
    if (!a || !b || a === b) { current = null; renderCars(); return; }
    if (!current || current.a !== a || current.b !== b) {
      current = resolve(a, b);
      draw(current);
    }
    $('[data-km]').textContent = `${current.listed ? '' : S('about') + ' '}${num.format(current.km)} ${S('km')}`;
    $('[data-time]').textContent = duration(current.min, !current.listed);
    root.classList.toggle('tp--approx', !current.listed);
    renderCars();
  }

  function renderCars() {
    const g = Math.max(1, +guests.value || 1), bg = Math.max(0, +bags.value || 0);
    $$('.tp-car').forEach((car) => {
      const id = car.dataset.v, seats = +car.dataset.seats, cap = +car.dataset.bags;
      const amount = $('[data-amount]', car), basis = $('[data-basis]', car), warn = $('[data-warn]', car);
      const req = car.hasAttribute('data-req');
      if (req) { amount.textContent = S('reqPrice'); basis.textContent = S('reqNote'); }
      else if (!current) { amount.textContent = '–'; basis.textContent = S('pick'); }
      else if (current.listed) { amount.textContent = money.format(current.prices[id]); basis.textContent = S('fixed'); }
      else { amount.textContent = S('onRequest'); basis.textContent = S('onRequestNote'); }
      car.classList.toggle('tp-car--onrequest', req || (!!current && !current.listed));
      // more guests than the V-Class seats: point to the Sprinter
      const suggest = car.hasAttribute('data-large') && g > 7;
      car.classList.toggle('tp-car--suggest', suggest);
      let tag = $('[data-suggest]', car);
      if (suggest && !tag) { car.querySelector('.tp-car__body').insertAdjacentHTML('afterbegin', `<p class="tp-car__tag" data-suggest>${S('suggest')}</p>`); }
      else if (!suggest && tag) tag.remove();
      const small = g > seats, full = !small && bg > cap;
      warn.hidden = !(small || full);
      warn.textContent = small ? S('tooSmall').replace('{n}', seats).replace('{g}', g) : full ? S('tooManyBags').replace('{n}', cap) : '';
      car.classList.toggle('tp-car--small', small);
    });
  }

  /* ---------- request: hand over to the enquiry form ---------- */
  function request(vid) {
    const car = $(`.tp-car[data-v="${vid}"]`);
    const parts = [];
    if (from.value && to.value) parts.push(`${PN(from.value)} → ${PN(to.value)}`);
    const when = [form.elements.date.value, form.elements.time.value].filter(Boolean).join(' ');
    if (when) parts.push(when);
    parts.push(`${guests.value || 1} ${S('guests')}`, `${bags.value || 0} ${S('bags')}`);
    parts.push(`${S('vehicle')}: ${$('.tp-car__name', car).textContent.trim()}`);
    if (current && current.listed && current.prices[vid]) parts.push(`${money.format(current.prices[vid])} (${S('sample')})`);
    else if (!current || !current.prices || !current.prices[vid]) parts.push(S('reqPrice'));
    const nav = document.querySelector('nav.bar a[href*="inquire"]');
    const url = (nav ? nav.getAttribute('href') : '/inquire') + '?' + new URLSearchParams({ source: 'transfer', brief: `${S('brief')}: ${parts.join(', ')}`, party: guests.value || '' });
    location.href = url;
  }

  /* ---------- wiring ---------- */
  $$('.tp-chip').forEach((c) => c.addEventListener('click', () => { from.value = c.dataset.a; to.value = c.dataset.b; update(); }));
  [from, to].forEach((el) => el.addEventListener('change', update));
  [guests, bags].forEach((el) => el.addEventListener('input', renderCars));
  $('.tp-swap').addEventListener('click', () => { const x = from.value; from.value = to.value; to.value = x; update(); });
  form.addEventListener('submit', (e) => e.preventDefault());
  $$('[data-request]').forEach((b) => b.addEventListener('click', () => request(b.dataset.request)));
  const today = new Date(); today.setDate(today.getDate() + 1);
  form.elements.date.min = today.toISOString().slice(0, 10);

  // The one orchestrated moment: the plate tilts up from flat when it first comes into view, then the route draws.
  let inView = false, visible = true, started = false;
  const begin = () => {
    if (started) return; started = true;
    plate.classList.remove('tp-plate--flat');
    from.value = from.value || 'zag'; to.value = to.value || 'spl';
    setTimeout(update, reduce.matches ? 0 : 700);
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => es.forEach((e) => { inView = e.isIntersecting; visible = inView && !document.hidden; if (inView) begin(); }), { threshold: 0.25 }).observe($('.tp-stage'));
  } else begin();
  document.addEventListener('visibilitychange', () => { visible = inView && !document.hidden; });
  plate.classList.add('tp-plate--flat');
  root.classList.add('tp--js');
  renderCars();
})();
