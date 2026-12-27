// =================== Neues Stück (2.8): Startfenster mit vier Wegen – erste Spur einspielen, Aufnahme wählen, Vorlage einfügen, leeres Blatt in Akkorde (2.9) ===================
// Danach ist alles dasselbe Band-Stück (nur das leere Blatt bleibt in Akkorde). Aus Akkorde geöffnet: Erst wer einen Weg wählt, verlässt das offene Blatt (slVerlasse). Die erste Spur wird die Hauptaufnahme (typ 'band-aufnahme', beginnt bei 0), auf ihr liegen alle weiteren Spuren.
// Takte und Akkorde: dieselbe Erkennung wie beim Strummen in Akkorde (beatTrack, chordsPerBeat in js/basic-pitch.js), hier auf der fertigen Aufnahme. Mit Klick steht das Raster schon fest.
const NS={name:'',MAX:600,lang:1200};

// ---- Rechnen (ohne Oberfläche) ----
// Wo wird gespielt? Erste und letzte Stelle über 6 % der üblichen Lautheit (50-ms-Fenster); a braucht zwei Fenster hintereinander
function nsBereich(x,sr){ const w=Math.round(sr*.05), n=Math.floor(x.length/w), R=new Float32Array(n); for(let i=0;i<n;i++){ let s=0; for(let k=i*w;k<(i+1)*w;k+=3) s+=x[k]*x[k]; R[i]=Math.sqrt(s*3/w); }
  const v=R.slice().sort()[Math.floor(n*.95)]||0, g=Math.max(.0008,v*.06); let a=0, e=n-1; while(a<n-1&&!(R[a]>g&&R[a+1]>g)) a++; while(e>a&&R[e]<=g) e--; return a>=n-1?null:{a:a*.05,e:(e+1)*.05}; }
// Schläge und Akkorde hören. o: {a4, Z (Schlagzeiten vom Klick), nb}. Ergebnis {T: Schlagzeiten, C: Akkorde ab Schlag i, P: Schlaglänge, e: Ende des Spiels, fest: Raster vom Klick} oder null
function nsHoere(x,sr,o){ const B=nsBereich(x,sr); if(!B||B.e-B.a<2) return null; let T, P; 
  if(o.Z){ P=o.Z[1]-o.Z[0]; const n=Math.max(1,Math.ceil((B.e-.5*P-o.Z[0])/P/o.nb))*o.nb; T=o.Z.slice(0,n+1); while(T.length<n+1) T.push(T[T.length-1]+P); }
  else { const r=beatTrack(x,sr); P=60/r.bpm; T=r.beats.filter(b=>b>=B.a-.6*P&&b<=B.e-.3*P); if(T.length<4) return null; T.push(T[T.length-1]+P); }
  const c=chordsPerBeat(x,sr,T,{a4:o.a4||440,strong:o.Z?i=>i%o.nb===0||i%o.nb===o.nb/2:undefined}); return {T,P,C:c.chords,e:B.e,fest:!!o.Z}; }
// Raster daraus: w = {f: .5/1/2 (Tempo halb, wie gehört, doppelt), nb: Schläge je Takt, v: Eins um v Schläge später}. Ergebnis {Z: Zeit je Schlag, n: Schläge, bpm, E: [{q,c}]}, c null = Pause
function nsRaster(R,w){ let T=R.T.slice(0,-1), P=R.P, C=R.C.map(c=>Object.assign({},c)); const nb=w.nb;
  if(!R.fest&&w.f===2){ T=T.flatMap((t,i)=>[t,i+1<T.length?(t+T[i+1])/2:t+P/2]); P/=2; C.forEach(c=>c.i*=2); }
  if(!R.fest&&w.f===.5){ const an=p=>C.filter(c=>c.i%2===p).length, p=an(1)>an(0)?1:0; T=T.filter((_,i)=>i%2===p); P*=2; C.forEach(c=>c.i=(c.i-p)/2); }
  const zt=i=>i<0?T[0]+i*P:i>=T.length?T[T.length-1]+(i-T.length+1)*P:T[i], ganz=C.filter(c=>c.i>=0&&Number.isInteger(c.i)), ph=R.fest?0:((einsPhase(ganz.length?ganz:[{i:0,r:0,qi:0}],nb)+(w.v||0))%nb+nb)%nb, s0=ph?ph-nb:0;
  const n=Math.max(1,Math.ceil((T.length-s0-1e-6)/nb))*nb, Z=[]; for(let k=0;k<=n;k+=nb){ const a=zt(s0+k), b=zt(s0+k+nb); for(let j=0;j<(k<n?nb:1);j++) Z.push(Math.round((a+(b-a)*j/nb)*1e4)/1e4); }
  const E=C.map(c=>({q:c.i-s0,c:c.quiet?null:c})).filter(e=>e.q<n-1e-6); if(E.length&&E[0].q<0) E[0].q=0; return {Z,n,bpm:60*n/(Z[n]-Z[0]),E}; }
// Akkorde als Block: ein „Teil A“, klingende Namen (kein Kapo). Bevorzugte Namen gleicher Töne und Griffe gelten wie in Akkorde; Griffe, die die Band nicht selbst findet (D/F♯), stehen als Griff-Zeile dabei
function nsBlock(name,Q,nb){ const G={}, E=Q.E.map(e=>{ if(!e.c) return {q:e.q,c:null}; const c=preferName({type:'chord',r:e.c.r,qi:e.c.qi,bass:e.c.bass??null}), n=esName(c,0), f=evFrets(c), v=c.bass==null?voicings(c.r,c.qi)[0]:null; if(!v||v.f.join()!==f.join()) G[n]=f; return {q:e.q,c:n}; }), {P}=bbAusAkkorden({texte:{}},{schlaege:Q.n,segs:[],teile:[{art:'Teil A',nr:1,b:0,l:Q.n}]},E.length&&E[0].q>0?[{q:0,c:null}].concat(E):E);
  return bbSchreiben(nsKopf(name,Q.bpm,nb)+'\nTeil A: C 1\nAblauf: Teil A',P,G); }
const nsKopf=(name,bpm,nb)=>['befehle v2','Titel: '+name.replace(/\s+/g,' '),'Tempo: '+clamp(Math.round(bpm),20,300),'Taktart: '+(nb===6?'6/8':nb+'/4'),'Kapo: 0','Akkorde: klingend'].join('\n');
// Leere Takte über die ganze Länge: Platzhalter, wenn (noch) nichts erkannt ist
const nsLeer=(name,sek,bpm,nb)=>{ const n=Math.max(1,Math.ceil(sek*bpm/60/nb))*nb, L=[]; for(let r=n;r>0;r-=128) L.push('Pause '+Math.min(128,r)); return nsKopf(name,bpm,nb)+'\nTeil A: '+L.join(', ')+'\nAblauf: Teil A'; };
const nsZeile=(b,k,v)=>{ const re=new RegExp('^\\s*'+k+'\\s*:.*$','im'); return re.test(b)?b.replace(re,()=>k+': '+v):b.replace(/^(.*befehle.*)$/im,x=>x+'\n'+k+': '+v); };
async function nsName(roh){ const n=(roh||'').trim().slice(0,60); if(n) return n; let l=[]; try{ l=(await BA.liste()).filter(s=>!s.weg).map(s=>s.titel); }catch(e){} const g=t('band.neu'); let i=1; while(l.includes(g+(i>1?' '+i:''))) i++; return g+(i>1?' '+i:''); }
const nsStueck=(titel,block)=>({art:'band-stueck',format:1,id:uid(),rev:0,titel,block,zeiten:null,spuren:[],dauer:null});
function nsNamenFeld(wert,fn){ const i=bdEl('input','bname'); i.id='bNsName'; i.placeholder=t('neu.name'); i.setAttribute('aria-label',t('neu.nameK')); i.maxLength=60; i.value=wert||''; i.oninput=()=>fn(i.value); i.addEventListener('keydown',e=>{ if(e.key==='Enter') i.blur(); }); return i; }

// ---- Startfenster ----
function nsStart(wieder){ if(wieder!==true) NS.name=''; bdFenster(t('band.neu'),k=>{ k.append(nsNamenFeld(NS.name,v=>NS.name=v)); const w=(id,key,fn)=>{ const b=bdEl('button','bzeile bweg'); b.id=id; b.append(bdEl('b','',t(key)),bdEl('span','',t(key+'Info'))); b.onclick=fn; k.append(b); };
  w('bNsSpiel','neu.spielen',()=>nsSpielFenster({frei:true})); w('bNsDatei','neu.datei',()=>$('#bNsF').click()); w('bNsVorlage','neu.vorlage',()=>{ bdFensterZu(); bdBlockAuf(null); }); w('bNsLeer','neu.leer',()=>slLeer(NS.name)); }); }

// ---- Weg 1: erste Spur ohne vorhandene Aufnahme ----
// o: {frei: neues Stück, Akkorde schreibt die App; sonst hat das offene Stück schon einen Block, w: Klick, Tempo und Taktart vom letzten Versuch}
function nsSpielFenster(o){ const zu=!!BD.st&&!o.frei, K=zu?BD.B.kopf:null, m=bdE().neu||{}, w=o.w||{klick:zu?!!K.tempo:!!m.klick,bpm:zu&&K.tempo||m.bpm||80,nb:zu?K.nb:m.nb||4}; if(zu) w.nb=K.nb;
  bdFenster(t('neu.spielen'),k=>{ k.append(bsGeraetZeile()); const h=bdEl('div'), info=bdEl('p'), tipp=bdEl('button','bzeile bmitt',t('band.messen')); tipp.id='bNsMess'; tipp.onclick=()=>bsMessFenster(()=>nsSpielFenster(Object.assign({},o,{w}))); k.append(h,info,tipp); const bau=()=>{ h.textContent=''; bdZeileF(h,'bNsKlick',t('band.klick'),[[false,t('neu.ohneKlick')],[true,t('neu.mitKlick')]],()=>w.klick,v=>{ w.klick=v; bau(); });
      if(w.klick){ const u=bdZahlF(h,'bNsBpm',t('band.tempo'),'−','+',()=>fmtNum(w.bpm)+' BPM',d=>{ w.bpm=clamp(Math.round(w.bpm)+d,30,240); u(); }); if(!zu) bdZeileF(h,'bNsTakt',t('neu.taktart'),[[3,'3/4'],[4,'4/4'],[6,'6/8']],()=>w.nb,v=>w.nb=v); h.append(klickRegler(nsKlickProbe)); }
      info.textContent=t(w.klick?(zu?'neu.infoVorlage':'neu.infoKlick'):zu?'neu.infoVorlageFrei':'neu.infoFrei'); tipp.style.display=w.klick&&bsLaufwert(bsWelches().g)==null?'':'none'; }; bau();
    const u=bdEl('div','breihe bfest'), a=bdEl('button','',t('band.abbrechen')), g=bdEl('button','haupt rec',t('band.aufLos')); a.onclick=bdFenWeg; g.onclick=()=>{ if(!zu) bdSetze({neu:{klick:w.klick,bpm:w.bpm,nb:w.nb}}); nsAufnehmen(Object.assign({},o,{w})); }; u.append(a,g); k.append(u); }); if(o.frei) bdFenVor=()=>nsStart(true); }
// Beim ersten Einspielen klickt es hoch (4/3,2 kHz) wie in Akkorde: Die Erkennung hört darunter, ein Klick ohne Kopfhörer stört sie kaum
const nsTon=(z,eins)=>klickPiep(UHR.ctx,z,BD.aus,eins?4000:3200,eins?.5:.32);
function nsKlickProbe(){ const c=UHR.audio(); if(!c||BD.an) return; c.resume(); bsAusgang(); [0,1,2,3].forEach(k=>nsTon(c.currentTime+.08+k*.35,!k)); }
// Der Player läuft dabei auf Stille: So gelten Vorzähler, Uhr, Laufzeit, Pegel und Stopp wie bei jeder anderen Spur
async function nsAufnehmen(o){ if(BD.auf||bsAufStart.w) return; const weg=nsMerk(); if(!await slVerlasse()) return; NS.weg=weg; NS.mikro=null; const w=o.w, c=UHR.audio(); if(!c) return; bdStopp(); const neu=!BD.st;
  if(neu){ const n=await nsName(NS.name); if(BD.st||BD.auf) return; BD.st=nsStueck(n,nsLeer(n,NS.MAX,w.bpm,w.nb)); BD.solo=null; BD.sb={}; }
  if(o.frei){ BD.B=bbLesen(nsLeer(BD.st.titel,NS.MAX,w.bpm,w.nb)); BD.S=bbBauen(BD.B); bdBlatt(); } const S0=BD.S, n=o.frei?Math.floor(NS.MAX*w.bpm/60/w.nb)*w.nb:Math.ceil(S0.schlaege/S0.nb)*S0.nb+S0.nb;
  BD.rate=1; BD.loop=null; BD.Z=w.klick?bbZeitenAusTempo(1,w.bpm,n):null; BD.buf=c.createBuffer(1,Math.ceil((w.klick?BD.Z[n]+.5:NS.MAX)*8000),8000); BD.pos=w.klick?BD.Z[0]:0;
  $('#band').classList.toggle('erst',!!o.frei); bdZeige('spiel'); bdKnoepfe(); bdMale(true); bdWelleNeu(); bdMeld('');
  await bsAufStart({typ:'frei',erst:o,frei:true,gefragt:true}); if(BD.auf) return; const m=NS.mikro; NS.mikro=null; await nsAb(); if(m) bsMikroFehler(m.e,()=>nsAufnehmen(o),true); }
// Was war offen, als „Neues Stück“ begann? Bricht man ab, liegt es wieder unter der Liste (2.10.1)
function nsMerk(){ if(SL.her==='stk'&&BD.st) return {st:BD.st.id,BD:{st:BD.st,buf:BD.buf,sb:BD.sb,pos:BD.pos,solo:BD.solo,rate:BD.rate,loop:BD.loop},sc:SL.sc}; return SL.her==='akk'?{akk:true,id:NF.cur()}:null; }
async function nsWieder(){ const w=NS.weg; NS.weg=null; if(w&&w.BD){ Object.assign(BD,w.BD); bdBauen(); SL.her='stk'; SL.sc=w.sc; SL.gr=''; bdZeige('liste'); return slMale(); }
  if(w&&w.st){ await bdOeffne(w.st); return slStk(); } if(!w) return bdListe(); bdZeige('liste'); bandZu(); NF.ohne=true; startChords(); if(w.id) await KS.open(w.id,true); return slAuf(); }
// Abgebrochen: neues Stück weg, vorhandenes wieder wie vorher
function nsAb(){ $('#band').classList.remove('erst'); BD.letzt=null; const st=BD.st; BD.buf=null; if(st&&st.rev){ NS.weg=null; return bdOeffne(st.id); } BD.st=null; return nsWieder(); }
function nsMale(){ const o=BD.auf.o.erst, vor=BD.vor&&UHR.ctx.currentTime<BD.startCtx-.02; let g=t('neu.los'), k=t('neu.stopp'); if(vor){ g=String(clamp(Math.floor((UHR.ctx.currentTime-BD.vor.ab)/BD.vor.d)+1,1,BD.vor.nb)); } else if(o.w.klick){ const q=bbPos(BD.Z,bdJetzt()||0)+.004; g=t('band.taktN',{n:Math.max(1,Math.floor(q/BD.S.nb)+1)}); } else if(!BD.an){ g=' '; }
  const G=$('#bErstG'), K=$('#bErstK'); if(G.textContent!==g) G.textContent=g; if(K.textContent!==k) K.textContent=k; }
// Stopp (aus bsAufStopp): Klang ab Stückzeit 0 zusammensetzen, sichern, dann erst rechnen
async function nsKlang(A,G,sr,zeit,ende){ const o=A.o.erst, w=o.w, st=BD.st; $('#band').classList.remove('erst'); BD.letzt=null; const o0=Math.round((0-zeit(0))*sr), von=w.klick?Math.max(0,A.von-.6):0; let len=Math.floor(ende*sr); if(len<(A.von+2)*sr){ await nsAb(); bdFenster(t('band.zuKurz'),k=>nsOk(k)); return; }
  const Z=w.klick&&!o.frei?BD.Z.slice(0,Math.ceil(BD.S.schlaege)+1):null, ganz=Z?Math.max(len,Math.ceil((Z[Z.length-1]+.5)*sr)):len, d=new Float32Array(ganz); for(let i=Math.round(von*sr);i<len;i++) d[i]=G[i+o0]||0; const f=Math.min(400,len>>1), i0=Math.round(von*sr); for(let i=0;i<f;i++){ d[i0+i]*=i/f; d[len-1-i]*=i/f; }
  const p={id:uid(),typ:'band-aufnahme',name:t('neu.spur')+'.wav',bez:t('neu.spur'),mime:'audio/wav'}, alt=st.spuren.find(q=>q.typ==='band-aufnahme');
  try{ await BA.put('klang:'+p.id,bsWav([d],sr)); }catch(e){ await nsAb(); return nsFehler('band.speicherFehler'); }
  if(alt) (st.papier=st.papier||[]).push(nsAlt(alt)); st.spuren=[p].concat(st.spuren.filter(q=>q!==alt)); st.dauer=Math.round(ganz/sr); st.zeiten=Z; if(o.frei) st.block=nsLeer(st.titel,ganz/sr,w.klick?w.bpm:100,w.nb); else if(w.klick&&BD.B.kopf.tempo!==w.bpm) st.block=nsZeile(st.block,'Tempo',w.bpm);
  await bdSichern(); NS.weg=null; nsBleib(); await bdOeffne(st.id); if(!BD.st||BD.st.id!==st.id||!BD.buf) return; if(!o.frei) return nsFertigFenster(o,A);
  await nsPruefe({o,A,Z:w.klick?bbZeitenAusTempo(1,w.bpm,Math.ceil(ganz/sr*w.bpm/60)+w.nb):null,nb:w.nb,bpm:w.bpm}); }
const nsAlt=p=>({id:p.id,typ:'frei',name:bsName(p),mime:p.mime,t0:0,versatz:0,laut:1,stumm:false,rev:1,wann:new Date().toISOString(),weg:new Date().toISOString(),...(p.tab?{tab:p.tab}:{})});
const nsBleib=()=>{ try{ navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{}); }catch(e){} };
const nsOk=k=>{ const r=bdEl('div','breihe'), b=bdEl('button','haupt','OK'); b.onclick=bdFensterZu; r.append(b); k.append(r); };
function nsFehler(key){ bdFenster(t(key),nsOk); }

// ---- Weg 2: Aufnahme wählen ----
const nsLaenge=f=>new Promise(ok=>{ const a=new Audio(), u=URL.createObjectURL(f), z=v=>{ clearTimeout(tm); URL.revokeObjectURL(u); a.removeAttribute('src'); ok(v); }, tm=setTimeout(()=>z(null),4000); a.preload='metadata'; a.onloadedmetadata=()=>z(isFinite(a.duration)?a.duration:null); a.onerror=()=>z(null); a.src=u; });
async function nsDatei(f){ if(!f) return; const n=(NS.name||'').trim(); nsWarte('band.laedt'); const len=await nsLaenge(f); if(len>NS.lang) return nsFehler('neu.zuLang');
  const titel=await nsName(n||f.name.replace(/\.[^.]+$/,'').replace(/_/g,' ')), st=nsStueck(titel,nsLeer(titel,len||60,100,4)), p={id:uid(),typ:'band-aufnahme',name:f.name,mime:f.type||'audio/mpeg'}; st.spuren=[p];
  try{ await BA.put('klang:'+p.id,new Blob([await f.arrayBuffer()],{type:p.mime})); st.rev=1; st.geaendert=new Date().toISOString(); await BA.put('stueck:'+st.id,st); }catch(e){ await BA.del('klang:'+p.id).catch(()=>{}); return nsFehler('band.speicherFehler'); }
  const weg=nsMerk(); if(weg) delete weg.BD; if(!await slVerlasse()) return bdEndgueltig(st); // erst jetzt das offene Stück verlassen: Mit der Datei ist bis hier alles gut gegangen
  nsBleib(); await bdOeffne(st.id); if(!BD.st||BD.st.id!==st.id) return; if(!BD.buf){ await bdEndgueltig(st); NS.weg=weg; await nsWieder(); return nsFehler('band.klangFehler'); } await nsPruefe({nb:4}); }
function nsWarte(key){ bdFenster(t(key),k=>{ const b=bdEl('div','bwart'); b.append(bdEl('i')); k.append(b); }); $('#bFen').dataset.wart='1'; const z=bdFenZu; bdFenZu=()=>{ delete $('#bFen').dataset.wart; if(z) z(); }; }

// ---- Hören und kurz prüfen: Tempo, Taktart und die Eins lassen sich gleich umstellen, solange noch nichts anderes daran hängt ----
async function nsPruefe(v){ const st=BD.st, b=BD.buf; bdMeld(''); nsWarte('neu.hoert'); await new Promise(r=>setTimeout(r,60)); let R=null; try{ const l=b.getChannelData(0), r=b.numberOfChannels>1?b.getChannelData(1):null, x=r?l.map((q,i)=>(q+r[i])/2):l; let hz=null; if(!v.o){ try{ hz=(await bdKammerton(b)).hz; }catch(e){} } R=nsHoere(x,b.sampleRate,{a4:hz||S.a4,Z:v.Z,nb:v.nb}); if(R&&!R.C.some(c=>!c.quiet)) R=null; }catch(e){ R=null; }
  if(BD.st!==st) return; const w={f:1,nb:v.nb,v:0}; if(R&&!R.fest){ const m=60/R.P; if(S.tempoPref==='half'&&m>90) w.f=.5; else if(S.tempoPref==='double'&&m<80) w.f=2; }
  const setz=()=>{ const Q=nsRaster(R,w); if(R.fest) Q.bpm=v.bpm; const bl=nsBlock(st.titel,Q,w.nb), B=bbLesen(bl); if(!B.ok||bbBauen(B).schlaege!==Q.n) return false; st.block=bl; st.zeiten=Q.Z; delete st.akk; bdBauen(); bdKnoepfe(); bdMale(true); return true; };
  if(R&&!setz()) R=null; await bdSichern(); if(BD.st!==st) return; BD.pos=R?Math.max(0,BD.Z[0]-.3):0; bdMale(true); nsFertigFenster(v.o,v.A,{R,w,setz}); }
function nsFertigFenster(o,A,p){ const st=BD.st, R=p&&p.R, nochNeu=!o||o.frei; let an=false; bdFenster(t(o?'neu.da':'neu.dateiDa'),k=>{ if(nochNeu) k.append(nsNamenFeld(NS.name.trim()||!o?st.titel:'',v=>{ const n=v.trim()||NS.ersatz; if(!n) return; st.titel=n; st.block=nsZeile(st.block,'Titel',n); BD.B.kopf.titel=n; $('#bTitel').textContent=n; bsMerke(); })); NS.ersatz=st.titel;
    const info=bdEl('p'), h=bdEl('div'), ui=()=>{ const A2=[...new Set(BD.S.segs.filter(s=>s.c).map(s=>bdName(s.c)))]; info.textContent=t(p?(R?'neu.erkannt':'neu.nichts'):BD.Z?'neu.sitzt':'neu.nochEinsen',{takte:t(BD.T.length===1?'neu.takt1':'neu.takte',{n:fmtNum(BD.T.length)}),akk:A2.slice(0,8).join(', ')+(A2.length>8?' …':'')}); }; ui(); const wl=bsWelle(bsHaupt()); wl.id='bNsWelle'; k.append(info,wl); if(A){ bsHinweise(k,A,true); if(o.w.klick&&bsLaufwert(A.M&&A.M.g_)==null) k.append(bdEl('p','',t('neu.versatz'))); }
    if(R){ const neu=()=>{ const x=BD.an, pos=BD.pos; p.setz(); bsMerke(); ui(); if(x) hoer(true); };
      if(!R.fest){ bdZeileF(h,'bNsTempo',t('band.tempo'),[.5,1,2].map(f=>[f,fmtNum(Math.round(60/R.P*f))]),()=>p.w.f,f=>{ p.w.f=f; p.w.v=0; neu(); }); bdZeileF(h,'bNsTaktart',t('neu.taktart'),[[3,'3/4'],[4,'4/4'],[6,'6/8']],()=>p.w.nb,n=>{ p.w.nb=n; p.w.v=0; neu(); }); bdZahlF(h,'bNsEins',t('neu.eins'),'−','+',()=>t('neu.einsWie'),d=>{ p.w.v+=d; neu(); }); } k.append(h,bdEl('p','',t(o?'neu.pruefen':'neu.pruefenDatei'))); }
    const hb=bdEl('button','bzeile bmitt',t('neu.anhoeren')), hoer=x=>{ an=x; if(x){ BD.pruef=!!BD.Z; bdSpiel(BD.an?bdJetzt():Math.max(0,(BD.Z?BD.Z[0]:0)-.3),true); } else bdStopp(); hb.textContent=t(x?'band.stopp':BD.Z?'neu.anhoeren':'band.anhoeren'); }; hb.id='bNsHoer'; hb.onclick=()=>hoer(!BD.an); hb.textContent=t(BD.Z?'neu.anhoeren':'band.anhoeren'); k.append(hb);
    const u=bdEl('div','breihe bfest'), x=(key,fn,cls)=>{ const q=bdEl('button',cls||'',t(key)); q.onclick=fn; u.append(q); }; x('band.verwerfen',()=>nsVerwerfen(o)); if(o) x('band.nochmal',()=>{ bdFensterZu(); bdMeld(''); nsAufnehmen(Object.assign({},o)); }); x('neu.passt',()=>bdFensterZu(),'haupt'); k.append(u); });
  bdFenZu=()=>{ BD.pruef=false; if(an) bdStopp(); bsMerkFertig(); if(BD.st!==st||BD.auf) return; setTimeout(()=>{ if(BD.st!==st||BD.auf||BD.v!=='spiel'||$('#bFen').classList.contains('on')) return; bdHinweis(); if(R&&BD.Z&&!S.nsHilfe){ S.nsHilfe=1; save(); bdSag(t('neu.weiter')); } },50); }; }
async function nsVerwerfen(o){ const st=BD.st; bdFensterZu(); bdStopp(); if(!o||o.frei){ st.weg=new Date().toISOString(); await bdSichern(); return bdListe(); } const p=st.spuren.find(q=>q.typ==='band-aufnahme'); if(p){ st.spuren=st.spuren.filter(q=>q!==p); (st.papier=st.papier||[]).push(nsAlt(p)); } st.zeiten=null; st.dauer=null; await bdSichern(); return bdOeffne(st.id); }

// ---- Sprache (im geöffneten Stück) ----
function nsBefehl(r){ if(/^\W*(öffne |ein )?(neues )?leere[sn]? (blatt|stück)\W*$/.test(r)){ BV.weiter=false; setTimeout(async()=>{ await bdListe(); slLeer(''); },350); return t('neu.leer'); }
  if(/^\W*(zeig |zeige |öffne )?(mir )?(die |meine |alle )?(stücke|stückliste|lieder|songs)( zeigen| öffnen| anzeigen)?\W*$|^\W*(anderes )?(stück|lied|song) (wechseln|öffnen)\W*$/.test(r)){ BV.weiter=false; setTimeout(slStk,350); return t('stuecke.titel'); }
  if(!/(^|\s)(ein )?neue[sn]? (stück|lied|song)\b/.test(r)) return null; BV.weiter=false; const spiel=/einspiel|aufnehm|erste spur/.test(r), vor=/vorlage|block/.test(r); setTimeout(async()=>{ await slStk(); nsStart(); if(spiel) nsSpielFenster({frei:true}); else if(vor) $('#bNsVorlage').click(); },350); return t('band.neu'); }

$('#bNsF').onchange=e=>{ const f=e.target.files[0]; e.target.value=''; nsDatei(f); };
