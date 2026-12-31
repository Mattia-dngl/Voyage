// La risposta dell'AI interrotta (telefono spento, app chiusa, niente internet) riparte da sola.
const B=require('./base.cjs');(async()=>{const W=390,[s,U]=await B.server(),b=await B.pw.chromium.launch(),c=await b.newContext({viewport:{width:W,height:844},locale:'it-IT',serviceWorkers:'block'});await B.finti(c);
let p=await c.newPage();const E=[];let ok=0,modo='appeso',n=0;const pr=(q,v)=>{v?ok++:E.push('NO '+q)},segui=()=>{p.setDefaultTimeout(7000);p.on('pageerror',e=>E.push('JS '+e.stack.slice(0,300)))};segui();const A={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
const ev=(l,fine)=>l.map(w=>'data: '+JSON.stringify({choices:[{delta:{content:w}}]})+'\n\n').join('')+(fine?'data: '+JSON.stringify({choices:[{delta:{},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n':'');
await c.route(/openrouter\.ai\/api/,r=>{if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:A});n++;if(modo==='appeso')return;if(modo==='rete')return r.abort();r.fulfill({status:200,headers:{...A,'content-type':'text/event-stream'},body:ev(['Risposta ','numero '+n],modo!=='tagliata')})});
const chiedi=async q=>{await p.fill('#chat-in',q);await p.locator('#f-chat .pieno').click()},T=()=>p.locator('main').innerText(),ferma=()=>p.waitForFunction(()=>!chatStato.attesa);
const nasc=v=>p.evaluate(v=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>v});document.dispatchEvent(new Event('visibilitychange'))},v);
try{await p.goto(U);await p.waitForSelector('.eroe');await p.evaluate(()=>{salva('impostazioni',{id:'ai',chiave:'sk-or-v1-finta0000000000000'});location.hash='#assistente'});await p.waitForSelector('#chat-in');
await chiedi('Prima domanda');await p.waitForSelector('#parziale');pr('avviso',/Puoi anche chiudere/.test(await T()));await p.waitForTimeout(400);await p.screenshot({path:'s/r-attesa.png'});
await p.close();modo='ok';p=await c.newPage();segui();await p.goto(U);await p.waitForFunction(()=>/Ho risposto/.test(document.querySelector('#avviso').innerText));pr('riaperta',await p.evaluate(()=>S.chat.length===1&&S.chat[0].msgs.length===2&&S.chat[0].msgs[1].r==='a'));
await p.evaluate(()=>location.hash='#assistente-'+S.chat[0].id);await p.waitForSelector('.msgs');
modo='tagliata';await nasc(true);await chiedi('Seconda');await ferma();await p.waitForTimeout(1700);pr('salvata',/domanda è salvata/.test(await T()));await p.screenshot({path:'s/r-salvata.png'});pr('nessun giro a vuoto da nascosta',n===3||(E.push('n='+n),0));
modo='ok';await nasc(false);await p.waitForFunction(()=>S.chat[0].msgs.length===4&&S.chat[0].msgs[3].r==='a');ok++;
modo='rete';await chiedi('Terza');await p.waitForFunction(()=>S.chat[0].msgs.at(-1).attende===3&&!chatStato.attesa,null,{timeout:15000});const k=n;await p.waitForTimeout(4000);await p.waitForFunction(()=>!chatStato.attesa);pr('si ferma dopo pochi tentativi '+(n-k),n-k<=1);
modo='ok';await p.locator('.collega .btn').click();await p.waitForFunction(()=>S.chat[0].msgs.length===6&&S.chat[0].msgs[5].r==='a');ok++;
modo='appeso';await chiedi('Quarta');await p.waitForTimeout(300);await nasc(true);modo='ok';await nasc(false);await p.waitForFunction(()=>S.chat[0].msgs.length===8,null,{timeout:25000});ok++;
modo='appeso';await chiedi('Quinta');await p.waitForTimeout(300);await p.evaluate(()=>A.ferma());await ferma();modo='ok';const m=n;await p.reload();await p.waitForTimeout(2500);pr('fermata resta ferma',n===m);
pr('una domanda sola',await p.evaluate(()=>S.chat[0].msgs.filter(x=>x.t==='Terza').length===1));
}catch(e){E.push('STOP '+e.message.slice(0,300)+' n='+n);await p.screenshot({path:'s/r-stop.png'}).catch(()=>{})}console.log('ritorno ok',ok,E.length?E:'');await b.close();s.close()})();
