// =================== Stückliste (2.9, Manu 27.12.): eine Seite „Stücke“ für Band und Akkorde ===================
// Sie ist die Listen-Ansicht der Band (#band, data-v="liste"). SL.her sagt, woher man kommt: 'band' (Start oder Pfeil), 'stk' (Name oben im offenen Band-Stück, es bleibt darunter offen) oder 'akk'. Antippen öffnet das Stück in dieser Ansicht.
// Aus Akkorde heraus bleibt das offene Blatt darunter stehen (auch CH.stk mit BD.st): Hier BD.st nie leeren, sondern vor jedem Wechsel in die Band slVerlasse() rufen. Für 'stk' gilt dasselbe.
// Quellen: Band-Stücke (BA) und reine Akkord-Stücke (NF.list ohne lebendes Band-Stück). Ein Eintrag mit band ist nur ein Verweis und steht nicht doppelt da;
// nur:1 = Verweis ohne eigenes Blatt (reines Band-Stück, das einmal aus Akkorde geöffnet wurde), er verschwindet mit dem Band-Stück.
// Papierkorb: Akkord-Stücke tragen weg = Zeitpunkt (wie Band-Stücke). weg = true heißt: Das verbundene Band-Stück liegt im Papierkorb.
const SL={her:'band',v:'',nr:0};
const slOffen=x=>SL.her==='stk'?x.art==='band'&&!!BD.st&&BD.st.id===x.id:SL.her==='akk'&&(CH.stk?x.art==='band'&&!!BD.st&&BD.st.id===x.id:x.art==='akk'&&NF.cur()===x.id);
const slSichtbar=()=>BD.v==='liste'&&$('#band').classList.contains('on');

// ---- Bestand ----
async function slAkkWeg(id){ await NF.del('blatt:'+id); await NF.del('klang:'+id); await NF.del('staende:'+id); await NF.put('stuecke',(await NF.list()).filter(e=>e.id!==id)); if(await NF.get('aktuell')===id) await NF.del('aktuell'); }
async function slBestand(){ let S0=[]; try{ S0=await bdAufraeumen(await BA.liste()); }catch(e){} let K=[]; try{ K=await esAbgleich(); }catch(e){} const da=new Map(S0.map(s=>[s.id,s])), L=[], korb=[], ver=new Map();
  for(const e of K){ if(e.band&&da.has(e.band)){ ver.set(e.band,e); continue; } if(typeof e.weg==='string'&&bdAlt(e.weg)){ await slAkkWeg(e.id); continue; } (e.weg?korb:L).push({art:'akk',id:e.id,titel:e.name||'',e,zeit:String(e.used||e.created||''),weg:e.weg}); }
  S0.forEach(s=>{ const e=ver.get(s.id), z=[String(s.geaendert||''),String(e&&e.used||'')].sort()[1]; (s.weg?korb:L).push({art:'band',id:s.id,titel:s.titel||'',st:s,e,zeit:z,weg:s.weg}); });
  L.sort((a,b)=>b.zeit.localeCompare(a.zeit)); korb.sort((a,b)=>String(b.weg).localeCompare(String(a.weg))); return {L,korb}; }

// ---- Anzeige ----
const slName=x=>x.titel||t('band.ohneTitel');
function slInfo(x){ const i=[]; if(x.art==='band'){ const s=x.st, K=bbLesen(s.block).kopf; if(K.tempo) i.push(fmtNum(K.tempo)+' BPM'); if(K.kapo) i.push('Capo '+K.kapo); if(s.dauer) i.push(bdZ(s.dauer)); if(!s.zeiten) i.push(t('band.nichtAngelegt')); if(!s.spuren.length) i.push(t('band.ohneAufnahme')); }
  else { const e=x.e, n=(k,a)=>t(k+(a===1?'1':'N'),{n:a}); if(x.zeit) i.push(new Date(x.zeit).toLocaleDateString(TX.lang,{day:'numeric',month:'numeric'})); i.push(n('stuecke.akk',e.nA||0)); if(e.nT) i.push(n('stuecke.ton',e.nT)); }
  if(slOffen(x)) i.push(t('stuecke.offen')); return i.join(' · '); }
async function slMale(){ const nr=++SL.nr, {L,korb}=await slBestand(); if(nr!==SL.nr||BD.v!=='liste') return; const B=$('#bListe'); B.textContent=''; if(!L.length) B.append(bdEl('p','bleer',t('band.leer')));
  L.forEach(x=>{ const z=bdEl('div','slz'), b=bdEl('button','bstueck'+(slOffen(x)?' offen':'')), m=bdEl('button','still slm'), i=bdEl('span','',slInfo(x)); if(x.art==='akk') i.append(' · ',bdEl('i','',t(x.e.band?'stuecke.alterStand':'stuecke.nurAkk'))); b.append(bdEl('b','',slName(x)),i); b.onclick=()=>slOeffne(x);
    m.setAttribute('aria-label',t('stuecke.mehr',{n:slName(x)})); m.innerHTML='<svg viewBox="0 0 24 24"><circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/></svg>'; m.onclick=()=>slMenue(x); z.append(b,m); B.append(z); });
  if(korb.length){ const k=bdEl('button','bkorb',t('band.papierkorb',{n:korb.length})); k.onclick=()=>slKorb(korb); B.append(k); }
  try{ const q=await navigator.storage.estimate(); if(nr===SL.nr) B.append(bdEl('p','slplatz',t('stuecke.platz',{u:Math.max(1,Math.round(q.usage/1048576)),q:(q.quota/1073741824).toLocaleString(TX.lang,{maximumFractionDigits:1})}))); }catch(e){} return korb; }

// ---- Aus Akkorde: Liste über das offene Blatt legen, wieder schließen, oder das Blatt sichern und in die Band wechseln ----
async function slAuf(){ if(CH.mic) return cMsg(t('speichern.erstStop')); if(CH.spur||(CH.stk&&CH.stk.von==='band')) return cMsg(t('es.gehtNicht')); if(slSichtbar()) return; hfLade().catch(()=>{}); if(PL.on) plStop(); NF.fz=0; await NF.save(true); // auch wenn das Sichern scheitert: Hier wird Platz geschaffen
  SL.her='akk'; SL.v=BD.v; bdZeige('liste'); $('#band').classList.add('on'); await slMale(); }
// Aus dem offenen Band-Stück (Name oben, Sprache): Stück anhalten, Liste darüber; schließen bringt an dieselbe Stelle zurück (2.9.2)
async function slStk(){ if(BD.auf||BD.v!=='spiel'||!BD.st) return; if(BV.an) bdHoerAus(); bdStopp(); if(BD.tipp) bdTippEnde(false); bdWahlAus(); if(BD.buehne) bdBuehne(false); SL.sc=$('#bBlatt').scrollTop; SL.gr=innerWidth+'x'+innerHeight; SL.her='stk'; bdZeige('liste'); await bsMerkFertig(); await slMale(); }
function slZu(){ SL.nr++; if(SL.her==='stk'){ bdFensterZu(); SL.her='band'; bdZeige('spiel'); if(BD.B) BD.B.kopf.titel=BD.st.titel; BD.ziel=null; BD.kaB=0; bdLeiUI(); bdKnoepfe(); bdWelleNeu(); bdMale(true); if(SL.gr!==innerWidth+'x'+innerHeight) dispatchEvent(new Event('resize')); /* inzwischen gedreht: auch den Tab neu setzen */ $('#bBlatt').scrollTop=SL.sc; return; } bdFensterZu(); $('#band').classList.remove('on'); bdZeige(SL.v); SL.her='band'; }
function slSchliessen(){ SL.her==='band'?bandZu():slZu(); }
async function slVerlasse(){ if(SL.her==='stk') await bdListe(); if(SL.her!=='akk') return true; if(!await esVerlassen()||await NF.save(true)===false){ nsFehler('speichern.fehler'); return false; } SL.her='band'; stopChords(); esBandZeigen(); bdZeige('liste'); return true; }
// In die Akkord-Ansicht, ohne dass sie von selbst das letzte Stück holt
function slNachAkk(){ if(SL.her==='akk') return slZu(); bdFensterZu(); bandZu(); NF.ohne=true; startChords(); }

// ---- Öffnen: ziel 'band' oder 'akk', ohne Angabe die Ansicht, aus der man kommt ----
// Ein reines Akkord-Stück öffnet immer in Akkorde; umgewandelt wird es nur über „In Band öffnen“. Ein Band-Stück ohne Takte kann Akkorde nicht zeigen, es öffnet in der Band.
async function slOeffne(x,ziel){ if(SL.laeuft) return; SL.laeuft=true; try{ const z=ziel||(x.art==='akk'?'akk':x.st.zeiten&&SL.her==='akk'?'akk':'band'), offen=slOffen(x), stk=SL.her==='stk'; if(offen&&stk&&z==='band') return slZu();
    if(x.art==='akk'){ const da=offen||NF.cur()===x.id&&CH.ev.length>0; slNachAkk(); if(!da&&!await KS.open(x.id,z==='band')) return; if(z==='band') await esInBand(); return; }
    if(z==='band'||!x.st.zeiten){ if(!await slVerlasse()) return; await bdOeffne(x.id); if(z==='akk') await esAuf('band'); return; }
    if(offen&&!stk) return slZu(); let e=x.e; if(!e){ const w=new Date().toISOString(); e={id:uid(),name:x.titel,created:w,used:w,band:x.id,nur:1,nA:0,nT:0}; await NF.setEntry(e); } slNachAkk(); await KS.open(e.id); }finally{ SL.laeuft=false; } }
// Leeres Blatt zum Selbstschreiben
async function slLeer(name){ bdFensterZu(); if($('#band').classList.contains('on')) slNachAkk(); const vor=NF.cur(); await KS.neu(); name=(name||'').trim(); if(name&&NF.cur()!==vor){ CH.song.name=KS.unique(name,await KS.namen(NF.cur()),null); KS.ui(); } }

// ---- Menü ⋯ je Zeile ----
function slMenue(x){ bdFenster(slName(x),k=>{ const m=(key,fn,cls)=>{ const b=bdEl('button','bzeile '+(cls||''),t(key)); b.onclick=()=>{ bdFensterZu(); fn(); }; k.append(b); }; m('es.inAkkorde',()=>slOeffne(x,'akk')); m('es.inBand',()=>slOeffne(x,'band')); m('stuecke.umbenennen',()=>slUmbenennen(x)); m('stuecke.inKorb',()=>slWeg(x),'gefahr'); }); }
async function slUmbenennen(x){ if(x.art==='akk'||x.e) return KS.rename(x.e); const n=await KS.ask(t('stuecke.umbenennenTitel'),t('stuecke.umbenennen'),x.titel,x.id); if(n==null||n===x.titel) return; await esTitel(x.st,null,n); await slMale(); }
async function slWeg(x){ if(!await bdFrage(t('band.loeschenFrage',{n:slName(x)}),t('stuecke.inKorb'),true)) return; const jetzt=new Date().toISOString();
  if(x.art==='band'){ if(SL.her==='stk'&&slOffen(x)) await slVerlasse(); else if(slOffen(x)){ if(!await esVerlassen()) return nsFehler('speichern.fehler'); SL.her='akk'; SL.v=''; bdZeige('liste'); $('#band').classList.add('on'); } const st=await BA.get('stueck:'+x.id); if(st){ st.weg=jetzt; try{ await BA.put('stueck:'+x.id,st); }catch(e){ return nsFehler('band.speicherFehler'); } } if(x.e&&await NF.get('aktuell')===x.e.id) await NF.del('aktuell'); }
  else { if(NF.cur()===x.id){ await NF.save(true); while(NF.laeuft) await new Promise(r=>setTimeout(r,40)); NF.busy=true; try{ blattLeeren(); CH.song=null; }finally{ NF.busy=false; } KS.ui(); SV.saved=NF.blattSig(); SV.ui(); } if(await NF.get('aktuell')===x.id) await NF.del('aktuell'); await NF.setEntry({id:x.id,weg:jetzt}); }
  await slMale(); }
function slKorb(l){ bdFenster(t('band.papierkorb',{n:l.length}),k=>l.forEach(x=>k.append(bdKorbZeile(slName(x),x.weg,async()=>{ if(x.art==='band'){ const s=await BA.get('stueck:'+x.id); if(s){ delete s.weg; await BA.put('stueck:'+x.id,s); } } else await NF.setEntry({id:x.id,weg:false}); bdFensterZu(); slMale(); },
  async()=>{ const y=bdFenHoehe(); if(await bdFrage(t(x.e&&x.art==='band'&&!x.e.nur?'stuecke.endgueltigAlt':'band.endgueltigFrage',{n:slName(x)}),t('band.endgueltig'),true)) await (x.art==='band'?bdEndgueltig(x.st):slAkkWeg(x.id)); const rest=await slMale(); if(rest&&rest.length&&!$('#bFen').classList.contains('on')&&slSichtbar()){ slKorb(rest); bdFenHoehe(y); } })))); } // danach im Papierkorb weiter, bis er leer ist (2.9.3)

// ---- „Stück laden“: Band-Dateien und Akkord-Blätter ----
async function slLade(f){ if(!f) return; let o=null; try{ o=JSON.parse(await f.text()); }catch(e){} const akk=!!(o&&o.app==='Gitarren-App'&&o.blatt), band=!!(o&&/^band-(stueck|spur)$/.test(o.art)); o=null; if(akk){ slNachAkk(); return SV.load(f); } if(!band) return nsFehler('band.dateiFalsch'); if(await slVerlasse()) return bdDateiWahl(f); }

$('#csong').addEventListener('click',slAuf);
$('#cmStuecke').addEventListener('click',()=>{ closeCMenu(); slAuf(); });
