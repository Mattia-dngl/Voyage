const B=require('./base.cjs');const W=+(process.argv[2]||390),tel=W<900;
(async()=>{const [s,U]=await B.server(),b=await B.pw.chromium.launch(),c=await b.newContext({viewport:{width:W,height:tel?844:860},locale:'it-IT',timezoneId:'Europe/Rome',hasTouch:tel,serviceWorkers:'block'});await B.finti(c);
const p=await c.newPage(),E=[];let ok=0;p.on('pageerror',e=>E.push('JS '+e.stack.slice(0,300)));p.setDefaultTimeout(6000);const pr=(n,v)=>{v?ok++:E.push('NO '+n)};
const dt=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString('sv')},T=()=>p.locator('main').innerText(),foto=async n=>{await p.waitForTimeout(500);const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o>0)E.push('TRABOCCA '+n);const u=(await T()).match(/undefined|NaN|\[object/);if(u)E.push('TESTO '+n+u);await p.screenshot({path:`s/m${W}-${n}.png`,fullPage:true})};
try{await p.goto(U);await p.waitForSelector('.eroe');
const id=await p.evaluate(([a,z])=>{const t=salva('viaggi',{nome:'Parigi',destinazione:'Parigi',paese:'Francia',inizio:a,fine:z,valuta:'EUR',lat:48.8534,lng:2.3488,persone:['Io']});[['Tour Eiffel','10:00',48.8584,2.2945],['Museo del Louvre con un nome piuttosto lungo','12:00',48.8606,2.3376],['Notre-Dame','15:00',48.853,2.3499]].forEach(([titolo,ora,lat,lng])=>salva('tappe',{v:t.id,titolo,ora,data:a,tipo:'attrazione',lat,lng}));return t.id},[dt(0),dt(2)]);
await p.evaluate(i=>vai(i,'programma'),id);await p.locator('.segmenti button:nth-child(2)').first().click();await p.waitForSelector('.giro');await p.waitForFunction(()=>/in tutto/.test(document.querySelector('.giro').innerText));
await foto('giro');pr('tre punti',await p.locator('.punto').count()===3);pr('tratti',await p.locator('.tratto').count()===2);pr('una richiesta',B.strade.length===1);pr('linea',await p.locator('.leaflet-overlay-pane path').count()===2);
await p.locator('.giro .segmenti button').first().click();await p.waitForFunction(()=>/a piedi/.test(document.querySelector('.giro').innerText.toLowerCase()));pr('a piedi',/routed-foot/.test(B.strade.at(-1)[1])||/routed-foot/.test(B.strade[0][1]));
await p.locator('.t-m').nth(1).click();await p.waitForTimeout(400);pr('scelta',await p.locator('.punto.scelto').count()===1&&await p.locator('li.scelta').count()===1);await foto('scelta');
await p.locator('.punto').nth(2).click();await p.waitForTimeout(200);pr('tocco sul punto',await p.locator('li.scelta').innerText().then(x=>/Notre/.test(x)));
// permesso negato
await p.locator('.tappe-m .btn').nth(2).click();await p.waitForFunction(()=>/Consenti la posizione/.test(document.querySelector('.verso')?.innerText));await foto('negato');pr('google senza permesso',(await p.locator('.verso a').first().getAttribute('href')).includes('destination=48.853,2.3499&travelmode=walking'));
await c.grantPermissions(['geolocation']);await c.setGeolocation({latitude:48.8606,longitude:2.32});await p.locator('.verso .btn',{hasText:'Riprova'}).click();await p.waitForFunction(()=>/min|\d h/.test(document.querySelector('.verso .grande')?.innerText));await foto('verso');pr('pallino',await p.locator('.io').count()===1);pr('da qui',/2\.32000,48\.86060;2\.34990,48\.85300/.test(B.strade.at(-1)[1]));
await p.locator('.verso .segmenti button').nth(1).click();await p.waitForFunction(()=>/in auto/.test(document.querySelector('.verso').innerText));pr('auto',/routed-car/.test(B.strade.at(-1)[1]));
await p.locator('.chiudi-verso').click();await p.waitForSelector('.giro');pr('torna al giro',await p.locator('.verso').count()===0);
await p.locator('.mira').click();await p.waitForSelector('.io');ok++;
// lontano
await p.waitForTimeout(5200);await c.setGeolocation({latitude:41.9,longitude:12.5});await p.locator('.tappe-m .btn').first().click();await p.waitForFunction(()=>/troppo lontano/.test(document.querySelector('.verso')?.innerText));await foto('lontano');const n=B.strade.length;
// servizio guasto: un altro modo mai chiesto
await p.locator('.chiudi-verso').click();B.stradeGuaste=true;await p.waitForTimeout(5200);await c.setGeolocation({latitude:48.85,longitude:2.31});await p.locator('.tappe-m .btn').first().click();await p.waitForFunction(()=>/linea d’aria/.test(document.querySelector('.verso')?.innerText));await foto('guasto');pr('nessuna strada chiesta da lontano',B.strade.length===n+1);
// dalla scheda della tappa
await p.locator('.chiudi-verso').click();await p.locator('.g-testa ~ * .segmenti button:nth-child(1), .segmenti button:nth-child(1)').first().click();await p.locator('.tappa .copri').first().click();await p.locator('#foglio button',{hasText:'Come ci arrivo'}).click();await p.waitForSelector('.verso');pr('dalla scheda',!await p.evaluate(()=>document.querySelector('#foglio').open));
const g=B.strade.map(x=>x[0]);pr('una al secondo',g.every((x,i)=>!i||x-g[i-1]>950));pr('posizione non salvata',await p.evaluate(()=>!/48\.8606,2\.32|"io"/.test(JSON.stringify(S))));
}catch(e){E.push('STOP '+e.message.slice(0,300));await p.screenshot({path:`s/m${W}-stop.png`})}
console.log(W,ok+' ok',E.length?E:'');await b.close();s.close()})();
