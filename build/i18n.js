/* Croatian and German versions of the built site.
 *
 * Works on the finished English HTML: every block of text is turned into a
 * key where inline tags become numbered tokens (<0>...</0>, <1/>), looked up
 * in content/i18n/<lang>.json, and written back with the original tags.
 * Missing keys stay English and are listed in content/i18n/missing-<lang>.json.
 */
const { parseHTML } = require('linkedom');

const INLINE = new Set(['A', 'STRONG', 'EM', 'B', 'I', 'BR', 'SPAN', 'SMALL', 'SUP', 'SUB', 'ABBR', 'TIME', 'MARK', 'CITE', 'Q', 'CODE', 'U', 'S']);
const SKIP = new Set(['SCRIPT', 'STYLE', 'SVG', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'CANVAS', 'VIDEO', 'PICTURE', 'IMG']);
const ATTRS = ['alt', 'aria-label', 'title', 'placeholder', 'data-caption', 'data-title', 'data-label', 'label'];
const hasWords = (s) => /[A-Za-z]{2}/.test(s);
const norm = (s) => s.replace(/\s+/g, ' ').trim();

function inlineOnly(el) {
  for (const c of el.childNodes) {
    if (c.nodeType === 1) {
      if (!INLINE.has(c.tagName) || SKIP.has(c.tagName) || c.getAttribute('translate') === 'no') return false;
      if (!inlineOnly(c)) return false;
    }
  }
  return true;
}

/* element -> { key, tags } with inline tags replaced by numbered tokens */
function tokenize(el) {
  const tags = [];
  const walk = (n) => {
    let s = '';
    for (const c of n.childNodes) {
      if (c.nodeType === 3) s += c.textContent.replace(/</g, '&lt;');
      else if (c.nodeType === 1) {
        const i = tags.length;
        const clone = c.cloneNode(false);
        tags.push(clone.outerHTML);
        if (c.tagName === 'BR') s += `<${i}/>`;
        else s += `<${i}>` + walk(c) + `</${i}>`;
      }
    }
    return s;
  };
  const raw = walk(el);
  const lead = raw.match(/^\s*/)[0] ? ' ' : '';
  const trail = raw.match(/\s*$/)[0] ? ' ' : '';
  return { key: norm(raw), tags, lead, trail };
}

function detokenize(str, tags) {
  return str.replace(/<(\d+)(\/?)>|<\/(\d+)>/g, (m, open, self, close) => {
    if (close !== undefined) { const t = tags[+close]; return t ? '</' + t.match(/^<([a-z0-9-]+)/i)[1] + '>' : ''; }
    const t = tags[+open];
    if (!t) return '';
    if (self) return t;
    return t.replace(/<\/[a-z0-9-]+>$/i, '');
  }).replace(/&lt;/g, '<').replace(/<(?![a-z\/!])/gi, '&lt;');
}

/* visit text blocks: fn(kind, payload) */
function units(root, fn) {
  const visit = (el) => {
    if (SKIP.has(el.tagName) || el.getAttribute('translate') === 'no') return; // proper names (stays, places) stay as they are
    if (el.childNodes.length && inlineOnly(el) && hasWords(el.textContent)) { fn('block', el); return; }
    for (const c of [...el.childNodes]) {
      if (c.nodeType === 1) visit(c);
      else if (c.nodeType === 3 && hasWords(c.textContent)) fn('text', c);
    }
  };
  visit(root);
  root.querySelectorAll('*').forEach((e) => !(e.closest && e.closest('[translate="no"]')) && ATTRS.forEach((a) => { const v = e.getAttribute(a); if (v && hasWords(v)) fn('attr', [e, a]); }));
}

function extract(html) {
  const { document } = parseHTML(html);
  const keys = [];
  units(document.body, (kind, x) => {
    if (kind === 'block') keys.push(tokenize(x).key);
    else if (kind === 'text') keys.push(norm(x.textContent));
    else keys.push(norm(x[0].getAttribute(x[1])));
  });
  const head = document.querySelector('head');
  if (head) {
    const t = head.querySelector('title'); if (t) keys.push(norm(t.textContent));
    head.querySelectorAll('meta[name="description"], meta[property="og:title"], meta[property="og:description"], meta[name="twitter:title"], meta[name="twitter:description"]').forEach((m) => keys.push(norm(m.getAttribute('content') || '')));
  }
  return keys.filter(hasWords);
}


/* ---------- patterns that compose from smaller translated pieces ---------- */
const num = (n, lang) => n.replace(/,/g, '.');
const plural = (n, lang, [one, few, many]) => {
  n = +n;
  if (lang === 'de') return n === 1 ? one : many;
  const d = n % 10, dd = n % 100;
  if (d === 1 && dd !== 11) return one;
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return few;
  return many;
};
const W = {
  hr: { from: 'Od', pp: 'po osobi', view: 'Pogledaj fotografiju', day: 'dan', photo: 'fotografija', prev: 'Prethodna fotografija', next: 'Sljedeća fotografija', photoN: 'Fotografija', days: ['dan', 'dana', 'dana'], guests: ['gost', 'gosta', 'gostiju'], journeys: ['putovanje', 'putovanja', 'putovanja'], nights: ['noćenje', 'noćenja', 'noćenja'], photos: ['fotografija', 'fotografije', 'fotografija'] },
  de: { from: 'Ab', pp: 'pro Person', view: 'Foto ansehen', day: 'Tag', photo: 'Foto', prev: 'Vorheriges Foto', next: 'Nächstes Foto', photoN: 'Foto', days: ['Tag', 'Tage', 'Tage'], guests: ['Gast', 'Gäste', 'Gäste'], journeys: ['Reise', 'Reisen', 'Reisen'], nights: ['Nacht', 'Nächte', 'Nächte'], photos: ['Foto', 'Fotos', 'Fotos'] },
};
function rule(k, lang, T) {
  const w = W[lang]; let m;
  if ((m = k.match(/^€([\d,]+)$/))) return `${num(m[1])} €`;
  if ((m = k.match(/^From €([\d,]+)$/))) return `${w.from} ${num(m[1])} €`;
  if ((m = k.match(/^From €([\d,]+) per person$/))) return `${w.from} ${num(m[1])} € ${w.pp}`;
  if ((m = k.match(/^(\d+) (days?|guests?|journeys?|nights?|photographs?)$/))) {
    const key = { day: 'days', guest: 'guests', journey: 'journeys', night: 'nights', photograph: 'photos' }[m[2].replace(/s$/, '')];
    return `${m[1]} ${plural(m[1], lang, w[key])}`;
  }
  if ((m = k.match(/^€([\d,]+) per person, based on a private group of (\d+)$/))) return lang === 'hr' ? `${num(m[1])} € po osobi, za privatnu grupu od ${m[2]} osoba` : `${num(m[1])} € pro Person bei einer privaten Gruppe von ${m[2]} Personen`;
  if ((m = k.match(/^Day (\d+)$/))) return (lang === 'hr' ? 'Dan ' : 'Tag ') + m[1];
  if ((m = k.match(/^(\d+)–(\d+) guests$/))) return lang === 'hr' ? `${m[1]}–${m[2]} gostiju` : `${m[1]}–${m[2]} Gäste`;
  if ((m = k.match(/^Map — (.+)$/))) { const t = T(m[1]); return t == null ? null : (lang === 'hr' ? 'Karta — ' : 'Karte — ') + t; }
  if ((m = k.match(/^Locations in (.+)$/))) { const t = T(m[1]); return t == null ? null : (lang === 'hr' ? 'Lokacije: ' : 'Orte: ') + t; }
  if ((m = k.match(/^Route map: (.+)$/))) { const parts = m[1].split(', ').map((x) => T(x)); return parts.includes(null) ? null : (lang === 'hr' ? 'Karta rute: ' : 'Routenkarte: ') + parts.join(', '); }
  if ((m = k.match(/^(.+), ([^,()]+) \(photo (\d+)\)$/)) && !/^day \d+$/.test(m[2])) { const a = T(m[1]), b = T(m[2]); return a == null || b == null ? null : `${a}, ${b.charAt(0).toLowerCase() + b.slice(1)} (${w.photo} ${m[3]})`; }
  if (!/<\d/.test(k) && k.includes(' | ')) { const parts = k.split(' | ').map((x) => T(x)); return parts.includes(null) ? null : parts.join(' | '); }
  if ((m = k.match(/^View photo: (.+)$/))) { const t = T(m[1]); return t == null ? null : `${w.view}: ${t}`; }
  if ((m = k.match(/^(.+), day (\d+) \(photo (\d+)\)$/))) { const t = T(m[1]); return t == null ? null : `${t}, ${w.day} ${m[2]} (${w.photo} ${m[3]})`; }
  if ((m = k.match(/^Previous photo, (.+)$/))) { const t = T(m[1]); return t == null ? null : `${w.prev}, ${t}`; }
  if ((m = k.match(/^Next photo, (.+)$/))) { const t = T(m[1]); return t == null ? null : `${w.next}, ${t}`; }
  if ((m = k.match(/^Photo (\d+), (.+)$/))) { const t = T(m[2]); return t == null ? null : `${w.photoN} ${m[1]}, ${t}`; }
  if ((m = k.match(/^(.+) — Adrion Custom Travel Agency$/))) { const parts = m[1].split(' — ').map((x) => T(x)); return parts.includes(null) ? null : parts.join(' — ') + ' — Adrion Custom Travel Agency'; }
  if (!/<\d/.test(k) && k.includes(' → ')) { const parts = k.split(' → ').map((x) => T(x)); return parts.includes(null) ? null : parts.join(' → '); }
  if (!/<\d/.test(k) && k.includes(' · ')) { const parts = k.split(' · ').map((x) => T(x)); return parts.includes(null) ? null : parts.join(' · '); }
  if (/^[\s\d€.,:+\-–—→←·/%()×]+$/.test(k) || /^[A-Z]{2}$/.test(k) || /^[\w.+-]+@[\w.-]+$/.test(k)) return k;
  return null;
}
/* split "<0>a</0> b <1/>" into pieces and translate each piece on its own */
function segments(k, T) {
  const re = /<(\d+)>([\s\S]*?)<\/\1>|<(\d+)\/>/g; let m, last = 0, out = '', any = false;
  const tx = (s) => { if (!s.trim() || !/[A-Za-z]{2}/.test(s)) return s; const v = T(s.trim()); if (v == null) throw 0; return s.match(/^\s*/)[0] + v + s.match(/\s*$/)[0]; };
  try {
    while ((m = re.exec(k))) {
      any = true;
      out += tx(k.slice(last, m.index));
      out += m[3] !== undefined ? m[0] : `<${m[1]}>` + tx(m[2]) + `</${m[1]}>`;
      last = re.lastIndex;
    }
    if (!any) return null;
    return out + tx(k.slice(last));
  } catch (e) { return null; }
}
function lookup(k, lang, dict, missing) {
  const seen = new Set();
  const T = (x) => {
    if (dict[x] != null && dict[x] !== '') return dict[x];
    if (seen.has(x)) return null; seen.add(x);
    const r = rule(x, lang, T); if (r != null) return r;
    const s = segments(x, T); if (s != null) return s;
    missing.add(x); return null;
  };
  return T(k);
}

const LOCALE = { hr: 'hr_HR', de: 'de_DE' };
const ORIGIN = 'https://www.adriondmc.com';

/* path of an English page -> localized path */
const localPath = (lang, p) => '/' + lang + (p === '/' ? '' : p);

function translate(html, lang, dict, missing, p) {
  const { document } = parseHTML(html);
  const tr = (k) => { if (!hasWords(k)) return null; const miss = new Set(); const v = lookup(k, lang, dict, miss); if (v == null) miss.forEach((x) => missing.add(x)); return v; };
  const jobs = [];
  units(document.body, (kind, x) => jobs.push([kind, x]));
  for (const [kind, x] of jobs) {
    if (kind === 'block') {
      const { key, tags, lead, trail } = tokenize(x);
      const v = tr(key);
      if (v != null) x.innerHTML = lead + detokenize(v, tags) + trail;
    } else if (kind === 'text') {
      const raw = x.textContent; const v = tr(norm(raw));
      if (v != null) x.textContent = (/^\s/.test(raw) ? ' ' : '') + v + (/\s$/.test(raw) ? ' ' : '');
    } else {
      const [e, a] = x; const v = tr(norm(e.getAttribute(a)));
      if (v != null) e.setAttribute(a, v);
    }
  }
  const head = document.querySelector('head');
  const t = head.querySelector('title');
  if (t) { const v = tr(norm(t.textContent)); if (v) t.textContent = v; }
  head.querySelectorAll('meta[name="description"], meta[property="og:title"], meta[property="og:description"], meta[name="twitter:title"], meta[name="twitter:description"]').forEach((m) => { const v = tr(norm(m.getAttribute('content') || '')); if (v) m.setAttribute('content', v); });
  const loc = head.querySelector('meta[property="og:locale"]'); if (loc) loc.setAttribute('content', LOCALE[lang]);
  const ogu = head.querySelector('meta[property="og:url"]'); if (ogu) ogu.setAttribute('content', ORIGIN + localPath(lang, p));
  const can = head.querySelector('link[rel="canonical"]'); if (can) can.setAttribute('href', ORIGIN + localPath(lang, p));

  // internal links stay inside the language
  const isPage = (h) => h.startsWith('/') && !h.startsWith('//') && !/^\/(_app|assets|icons|og|hr|de)(\/|$)/.test(h) && !/\.[a-z0-9]{2,5}([?#]|$)/i.test(h);
  document.querySelectorAll('a[href]').forEach((a) => { const h = a.getAttribute('href'); if (isPage(h)) a.setAttribute('href', localPath(lang, h.split(/[?#]/)[0]) + (h.match(/[?#].*$/) || [''])[0]); });
  document.querySelectorAll('form[action]').forEach((f) => { const h = f.getAttribute('action'); if (isPage(h)) f.setAttribute('action', localPath(lang, h)); });

  document.documentElement.setAttribute('lang', lang);
  return '<!doctype html>\n' + document.documentElement.outerHTML;
}

/* language switch + hreflang on every version of a page */
function languageLinks(html, lang, p) {
  const { document } = parseHTML(html);
  const href = { en: p, hr: localPath('hr', p), de: localPath('de', p) };
  document.querySelectorAll('.lang a, .overlay__lang a').forEach((a) => {
    const code = a.textContent.trim().toLowerCase();
    if (!href[code]) return;
    a.setAttribute('href', href[code]);
    a.setAttribute('hreflang', code);
    a.setAttribute('lang', code);
    if (code === lang) { a.setAttribute('aria-current', 'true'); a.classList.add('active'); } else { a.removeAttribute('aria-current'); a.classList.remove('active'); }
  });
  const head = document.querySelector('head');
  head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((l) => l.remove());
  for (const [code, h] of Object.entries({ ...href, 'x-default': p })) {
    const l = document.createElement('link');
    l.setAttribute('rel', 'alternate'); l.setAttribute('hreflang', code); l.setAttribute('href', ORIGIN + h);
    head.appendChild(l);
  }
  return '<!doctype html>\n' + document.documentElement.outerHTML;
}

module.exports = { extract, translate, languageLinks, localPath, tokenize, detokenize };
