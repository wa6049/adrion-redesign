const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const path=require('path'),fs=require('fs'),http=require('http');
const DIST='/home/claude/adrion-redesign/dist',OUT='/home/claude/adrion-redesign/shots',FONTS='/tmp/fontchk/node_modules/@fontsource';
const T={'.html':'text/html','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2'};
http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]);let f=u.startsWith('/__f/')?path.join(FONTS,u.slice(5)):path.join(DIST,u);if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f)){s.writeHead(404);return s.end();}s.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s);}).listen(4181);
const fontCss=`@font-face{font-family:"Marcellus SC";src:url(http://localhost:4181/__f/marcellus-sc/files/marcellus-sc-latin-ext-400-normal.woff2)}@font-face{font-family:"Schibsted Grotesk";src:url(http://localhost:4181/__f/schibsted-grotesk/files/schibsted-grotesk-latin-400-normal.woff2)}`;
const ph=(h)=>`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200"><rect width="100%" height="100%" fill="hsl(${h},16%,34%)"/></svg>`;
const results=[];const ok=(name,cond,info='')=>results.push((cond?'PASS ':'FAIL ')+name+(info?' | '+info:''));
(async()=>{const b=await chromium.launch({executablePath:process.env.PWEXE});
for(const [vp,w,h] of [['d',1440,900],['m',390,844]]){
const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:vp==='m'?2:1,reducedMotion:'no-preference'});
await ctx.route(/^https?:\/\/(?!localhost)/,(r)=>{const url=r.request().url();if(url.includes('fonts.googleapis'))return r.fulfill({status:200,contentType:'text/css',body:fontCss});if(r.request().resourceType()==='image')return r.fulfill({status:200,contentType:'image/svg+xml',body:ph(url.length%360)});return r.fulfill({status:200,body:''});});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await pg.goto('http://localhost:4181/luxury-accommodation',{waitUntil:'load'});await pg.evaluate(()=>{const c=document.querySelector('aside.cookie');if(c)c.hidden=true;});
// Change 20b: page order, hero actions, fact strips, no mosaic
const lay=await pg.evaluate(()=>{const m=document.querySelector('main');const pos=(sel)=>{const e=m.querySelector(sel);return e?e.getBoundingClientRect().top+scrollY:-1};return{acts:[...m.querySelectorAll('.ax-stayacts a')].map(a=>a.getAttribute('href')),keys:pos('.sk-pair'),search:pos('#stay-search'),form:pos('form[data-stays]'),hotels:pos('.ax-facts'),facts:m.querySelectorAll('.ax-facts').length,mosaic:m.querySelectorAll('.ax-bleed, .ax-mosaic').length}});
ok(`[${vp}] header has search and ask actions`,lay.acts[0]==='#stay-search'&&/source=stay/.test(lay.acts[1]||''),lay.acts.join(' '));
ok(`[${vp}] search comes right after the keys, before hotels`,lay.keys<lay.search&&lay.search<lay.form&&lay.form<lay.hotels,JSON.stringify(lay));
ok(`[${vp}] two fact strips`,lay.facts===2);
ok(`[${vp}] mosaic removed`,lay.mosaic===0);
await pg.click('.ax-stayacts__go');await pg.waitForTimeout(900);
const ht=await pg.evaluate(()=>document.getElementById('stay-search').getBoundingClientRect().top);
ok(`[${vp}] search link brings the search into view`,ht>=0&&ht<300,String(Math.round(ht)));
// keys
const pair=await pg.$('.sk-pair');await pair.scrollIntoViewIfNeeded();await pg.evaluate(()=>window.scrollBy(0,-60));await pg.waitForTimeout(1900);
const auto=await pg.$$eval('.sk__fob',bs=>bs.map(b=>b.getAttribute('aria-pressed')));
if(vp==='d')ok('keys turn once on view',auto.every(x=>x==='true'),auto.join(','));
await pg.screenshot({path:`${OUT}/c20-keys-back-${vp}.png`});
await pg.click('.sk__fob >> nth=0');await pg.waitForTimeout(1100);
const after=await pg.$eval('.sk__fob',b=>b.getAttribute('aria-pressed'));
ok(`[${vp}] key turns back on click`,after==='false');
await pg.screenshot({path:`${OUT}/c20-keys-mixed-${vp}.png`});
// search
await pg.fill('#ac-in','2027-06-12');await pg.fill('#ac-out','2027-06-19');await pg.fill('#ac-adults','4');
await pg.click('form[data-stays] button[type="submit"]');await pg.waitForTimeout(900);
const vis=await pg.$eval('#stay-results',s=>!s.hidden);ok(`[${vp}] results show on submit`,vis);
const st=await pg.evaluate(()=>({sum:document.querySelector('[data-sum]').textContent,count:document.querySelector('[data-count]').textContent,shown:[...document.querySelectorAll('.sr-card')].filter(c=>!c.hidden).map(c=>c.dataset.id),price:document.querySelector('.sr-card:not([hidden]) .sr-card__price').textContent}));
ok(`[${vp}] summary sentence`,/12 June to 19 June, 4 guests/.test(st.sum),st.sum);
ok(`[${vp}] curated: villas/houses with pool, 4+ guests`,JSON.stringify(st.shown)===JSON.stringify(['s1','s2','s3','s5','s7','s8','s9']),st.shown.join(','));
ok(`[${vp}] price per night and total for 7 nights`,/€640 a night\s+€4,480 for 7 nights/.test(st.price),st.price);
await pg.click('[data-chip="vh"]');await pg.waitForTimeout(200);
const s2=await pg.evaluate(()=>[...document.querySelectorAll('.sr-card')].filter(c=>!c.hidden).map(c=>c.dataset.id));
ok(`[${vp}] chip off adds apartments with pool`,s2.includes('s10')&&!s2.includes('s6'),s2.join(','));
await pg.selectOption('#ac-where','region:HR_001');await pg.click('form[data-stays] button[type="submit"]');await pg.waitForTimeout(800);
const s3=await pg.evaluate(()=>[...document.querySelectorAll('.sr-card')].filter(c=>!c.hidden).map(c=>c.dataset.id));
ok(`[${vp}] region filter Istria`,JSON.stringify(s3)==='["s5"]',s3.join(','));
await pg.selectOption('#ac-where','');await pg.click('form[data-stays] button[type="submit"]');await pg.waitForTimeout(800);
// open a stay
await pg.click('.sr-card[data-id="s3"] .sr-card__btn');await pg.waitForTimeout(400);
const p=await pg.evaluate(()=>{const pn=document.getElementById('sr-panel');const f=pn.querySelector('.sr-facts:not([hidden])');return{hidden:pn.hidden,name:f&&f.querySelector('.sr-p__name').textContent,basis:f&&f.querySelector('[data-basis]').textContent,href:pn.querySelector('[data-hold]').href,pinOn:document.querySelector('[data-pin="s3"]').classList.contains('is-on'),parent:pn.parentElement.className,focus:document.activeElement.className}});
ok(`[${vp}] panel opens with facts`,!p.hidden&&p.name==='Villa on the Makarska riviera',p.name);
ok(`[${vp}] price basis`,/€780 a night for the property, €5,460 for 7 nights/.test(p.basis),p.basis);
ok(`[${vp}] hold link carries the stay`,/source=stay/.test(p.href)&&/Villa\+on\+the\+Makarska/.test(p.href),p.href.slice(0,140));
ok(`[${vp}] pin lit`,p.pinOn);
ok(`[${vp}] panel placement`,vp==='d'?p.parent==='sr-side':p.parent==='sr-slot',p.parent);
ok(`[${vp}] focus moves to panel heading`,/sr-p__name/.test(p.focus),p.focus);
await pg.screenshot({path:`${OUT}/c20-results-${vp}.png`,fullPage:false});
if(vp==='m'){const el=await pg.$('#sr-panel');await el.screenshot({path:`${OUT}/c20-panel-m.png`});}
await pg.keyboard.press('Escape');await pg.waitForTimeout(200);
ok(`[${vp}] Escape closes`,await pg.$eval('#sr-panel',x=>x.hidden));
// date validation
await pg.fill('#ac-out','2027-06-10');const valid=await pg.$eval('#ac-out',x=>x.checkValidity());ok(`[${vp}] departure before arrival is rejected`,!valid);
ok(`[${vp}] no JS errors`,errs.length===0,errs.join(' / '));
await ctx.close();}
// HR + reduced motion
const ctx=await b.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});await ctx.route(/^https?:\/\/(?!localhost)/,r=>r.fulfill({status:200,body:''}));
const pg=await ctx.newPage();await pg.goto('http://localhost:4181/hr/luxury-accommodation');
await pg.fill('#ac-in','2027-06-12');await pg.fill('#ac-out','2027-06-19');await pg.click('form[data-stays] button[type="submit"]');await pg.waitForTimeout(500);
const hr=await pg.evaluate(()=>({sum:document.querySelector('[data-sum]').textContent,count:document.querySelector('[data-count]').textContent,price:document.querySelector('.sr-card:not([hidden]) .sr-card__price').textContent,key:document.querySelector('.sk__base').textContent,pressed:[...document.querySelectorAll('.sk__fob')].map(b=>b.getAttribute('aria-pressed'))}));
ok('[hr] Croatian strings',/odgovara/.test(hr.count)&&/po noćenju/.test(hr.price)&&hr.key==='Unutrašnjost',JSON.stringify(hr));
ok('[reduced motion] keys do not auto-turn',hr.pressed.every(x=>x==='false'));
console.log(results.join('\n'));await b.close();process.exit(0);})();
