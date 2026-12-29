// Offline: Jede Version liegt als Ganzes in einem eigenen Lager und wird nur als Ganzes getauscht (2.5.1). Fehlt beim Einrichten eine Datei, bleibt die alte Version vollständig stehen.
// Seite (index.html, hilfe.html): erst das Netz, damit neue Versionen sofort ankommen, ohne Netz oder nach 4 s die gespeicherte. Dateien mit ?v=: nur aus genau dieser Version, nie gemischt.
// Kommt eine Datei der neuen Version nicht an, lädt die Seite mit ?lager neu und bekommt die gespeicherte Version. Die Versionsprüfung (no-store) geht immer am Lager vorbei.
const VERSION='2026-12-29.1650'; // immer gleich APP_VERSION in index.html
const LAGER='gitarre2-'+VERSION;
const ALLES=['./','index.html','hilfe.html','manifest.json','css/app.css','css/band.css','css/hilfe.css','css/schrift.css','schrift/mplus-rounded-400.woff2','schrift/mplus-rounded-500.woff2','schrift/mplus-rounded-700.woff2','texte/de.json','texte/hilfe.de.json','texte/claude-auftrag.de.txt','lib/signalsmith-stretch.js','hilfe/uebung.band.json','hilfe/stellen.json','hilfe/uebersicht.webp','icons/192.png','bp/bp.js','bp/model/group1-shard1of1.bin','bp/model/model.json','lib/ort/ort.wasm.bundle.min.mjs','lib/guitab/dsp.js','lib/guitab/notes.js','lib/guitab/guitar.js','lib/guitab/dsp.json'].concat(['grundlagen','stimmgeraet','uhr','erkennung','sicherung','mitschnitt','basic-pitch','blatt','abspielen','speichern','sprache','aehnliche','band-block','band','band-spuren','tab-logik','spur-tab','verbunden','ein-stueck','mit-claude','opus','zip','alles-sichern','band-rahmen','neues-stueck','stueckliste','spur-wahl','tab-arbeiter','hilfe','start'].map(x=>'js/'+x+'.js'));
const GROSS=/^(bp|lib|hilfe|icons|schrift)\//; // ändern sich selten: ohne ?v= holen, dann muss Unverändertes nicht neu geladen werden
const ohne=u=>{ const x=new URL(u); x.search=''; x.hash=''; return x.href; };
const IM=new Set(ALLES.map(u=>new URL(u,location).href));
const frist=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error('zu langsam')),ms))]);
async function einrichten(){ const T=await Promise.all(ALLES.map(async u=>{ const r=await fetch(GROSS.test(u)?u:u+'?v='+VERSION,{cache:'no-cache'}); if(!r.ok) throw new Error(u+' '+r.status); return [new URL(u,location).href,new Response(await r.blob(),{headers:{'Content-Type':r.headers.get('Content-Type')||''}})]; }));
  for(const [u,r] of T) if(/(\/|\.html)$/.test(u)&&!(await r.clone().text()).includes("APP_VERSION='"+VERSION+"'")) throw new Error('andere Version: '+u);
  const neu=!await caches.has(LAGER), c=await caches.open(LAGER); try{ await Promise.all(T.map(([u,r])=>c.put(u,r))); }catch(e){ if(neu) await caches.delete(LAGER); throw e; } }
self.addEventListener('install',e=>e.waitUntil(einrichten().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(k=>k.startsWith('gitarre2-')&&k!==LAGER).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
const hole=k=>caches.match(k,{cacheName:LAGER}); // nicht caches.open: das legte ein schon gelöschtes Lager leer wieder an
async function seite(u){ const da=await hole(ohne(u.href)); if(da&&u.searchParams.has('lager')) return da;
  const netz=fetch(u.href,{cache:'no-cache',credentials:'same-origin'}); netz.catch(()=>{}); if(!da) return netz; try{ const r=await frist(netz,4000); return r.ok?r:da; }catch(e){ return da; } }
async function datei(q,u){ const k=ohne(u.href), v=u.searchParams.get('v'), da=await hole(k); if(da&&(v===VERSION||/\/schrift\//.test(k))) return da;
  const netz=fetch(q); netz.catch(()=>{}); if(v&&v!==VERSION){ try{ const r=await frist(netz,8000); if(r.ok) return r; }catch(e){} return da&&(v<VERSION||GROSS.test(k.slice(new URL('./',location).href.length)))?da:Response.error(); } // eine noch offene ältere Seite darf nachladen, eine neuere nie Altes bekommen
  const merk=netz.then(r=>{ if(r.ok&&r.status===200&&!IM.has(k)){ const z=r.clone(); caches.has(LAGER).then(h=>h&&caches.open(LAGER).then(c=>c.put(k,z))).catch(()=>{}); } return r; }); merk.catch(()=>{}); if(!da) return merk; try{ const r=await frist(merk,4000); return r.ok?r:da; }catch(e){ return da; } }
self.addEventListener('fetch',e=>{ const q=e.request, u=new URL(q.url); if(q.method!=='GET'||u.origin!==location.origin||q.headers.has('range')||q.cache==='no-store') return; e.respondWith(q.mode==='navigate'?seite(u):datei(q,u)); });
