// =================== Band-Stücke: Aufnahme + Block (Akkorde, Griffe, Text) laufen zusammen (Roadmap 0.1) ===================
// Eigener Bereich mit eigener Ablage (IndexedDB „gitarre-band“): 'stueck:<id>' = Stück ohne Klang, 'klang:<spur-id>' = Blob der Aufnahme.
// Stück: {art:'band-stueck',format:1,id,rev,titel,block,zeiten:[s je Schlag]|null,spuren:[{id,typ:'band-aufnahme',name,mime}],dauer,geaendert}
// Datei zum Weitergeben: dasselbe als JSON, der Klang steckt je Spur als base64 in spur.daten. Uhr: gemeinsame Taktquelle js/uhr.js.
const BD={v:'',st:null,B:null,S:null,Z:null,buf:null,an:false,pos:0,rate:1,loop:null,nodes:[],gain:null,raf:0,gen:0,cs:null,ck:null,cz:null,ziel:null,userT:0,wake:null,planer:null,vorAb:0,tipp:null,db:null,neu:null,ladeId:0};
const bdE=()=>Object.assign({text:true,karaoke:false,klick:false,vor:true,capo:true},S.band||{});
function bdSetze(o){ S.band=Object.assign(bdE(),o); save(); bdKnoepfe(); }
const bdEl=(tag,cls,txt)=>{ const e=document.createElement(tag); if(cls) e.className=cls; if(txt!=null) e.textContent=txt; return e; };
const bdZ=s=>{ s=Math.max(0,Math.floor(s)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); };

// ---- Ablage ----
const BA={open(){ if(BD.db) return Promise.resolve(BD.db); return new Promise((ok,no)=>{ const r=indexedDB.open('gitarre-band',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv'); r.onsuccess=()=>{ BD.db=r.result; ok(BD.db); }; r.onerror=()=>no(r.error); }); },
  async tu(modus,fn){ const db=await this.open(); return new Promise((ok,no)=>{ const x=db.transaction('kv',modus), q=fn(x.objectStore('kv')); x.oncomplete=()=>ok(q&&q.result); x.onerror=x.onabort=()=>no(x.error); }); },
  get(k){ return this.tu('readonly',s=>s.get(k)); }, put(k,v){ return this.tu('readwrite',s=>s.put(v,k)); }, del(k){ return this.tu('readwrite',s=>s.delete(k)); },
  async liste(){ const l=await this.tu('readonly',s=>s.getAll(IDBKeyRange.bound('stueck:','stueck:\uffff'))); return (l||[]).sort((a,b)=>String(b.geaendert).localeCompare(String(a.geaendert))); } };
async function bdSichern(){ const s=BD.st; if(!s) return; s.rev=(s.rev||0)+1; s.geaendert=new Date().toISOString(); try{ await BA.put('stueck:'+s.id,s); }catch(e){ bdMeld(t('band.speicherFehler')); } }

// ---- Fenster von unten (auch Rückfragen; kein confirm, damit es überall gleich aussieht) ----
let bdFenZu=null;
function bdFenster(titel,bau){ bdFensterZu(); const f=$('#bFen'), k=f.firstElementChild; k.textContent=''; k.append(bdEl('h2','',titel)); bau(k); f.classList.add('on'); }
function bdFensterZu(){ const f=$('#bFen'); if(!f.classList.contains('on')) return false; f.classList.remove('on'); const z=bdFenZu; bdFenZu=null; if(z) z(); return true; }
function bdFrage(text,ja,gefahr){ return new Promise(ok=>{ let a=false; bdFenster(text,k=>{ const r=bdEl('div','breihe'), n=bdEl('button','',t('band.abbrechen')), j=bdEl('button',gefahr?'gefahr':'haupt',ja); n.onclick=bdFensterZu; j.onclick=()=>{ a=true; bdFensterZu(); }; r.append(n,j); k.append(r); }); bdFenZu=()=>ok(a); }); }
function bdMeld(text,knopf,fn){ const m=$('#bMeld'); clearTimeout(bdMeld.t); m.textContent=''; if(!text){ m.classList.remove('on'); return; } m.append(bdEl('span','',text)); if(knopf){ const b=bdEl('button','',knopf); b.onclick=fn; m.append(b); } m.classList.add('on'); if(!knopf) bdMeld.t=setTimeout(()=>{ m.classList.remove('on'); bdHinweis(); },4000); }

// ---- Ansichten ----
function bdZeige(v){ BD.v=v; $('#band').dataset.v=v; }
function bandAuf(){ if(PL.on) plStop(); if(typeof CH!=='undefined'&&CH.mic) chordMicOff(); $('#band').classList.add('on'); bdListe(); }
function bandZu(){ bdStopp(); BD.buf=null; BD.st=null; $('#band').classList.remove('on'); }
// Zurück-Taste: nur die oberste Ebene schließen
function bandZurueck(){ if(!$('#band').classList.contains('on')) return false; if(bdFensterZu()) return true; if(BV.an){ bdHoerAus(); return true; } if(BD.tipp){ bdTippEnde(false); return true; }
  if(BD.v==='block'){ BD.st?bdZeige('spiel'):bdListe(); return true; } if(BD.v==='spiel'){ if(BD.an){ bdStopp(); return true; } bdListe(); return true; } bandZu(); return true; }
async function bdListe(){ bdStopp(); BD.st=null; BD.buf=null; bdZeige('liste'); const L=$('#bListe'); let l=[]; try{ l=await BA.liste(); }catch(e){} L.textContent='';
  if(!l.length){ L.append(bdEl('p','bleer',t('band.leer'))); return; }
  l.forEach(s=>{ const b=bdEl('button','bstueck'), B=bbLesen(s.block); b.append(bdEl('b','',s.titel||t('band.ohneTitel'))); const i=[]; if(B.kopf.tempo) i.push(fmtNum(B.kopf.tempo)+' BPM'); if(B.kopf.kapo) i.push('Capo '+B.kopf.kapo); if(s.dauer) i.push(bdZ(s.dauer)); if(!s.zeiten) i.push(t('band.nichtAngelegt')); if(!s.spuren.length) i.push(t('band.ohneAufnahme'));
    b.append(bdEl('span','',i.join(' · '))); b.onclick=()=>bdOeffne(s.id); L.append(b); }); }

// ---- Block eingeben ----
function bdBlockAuf(st){ BD.neu={datei:null}; $('#bText').value=st?st.block:''; $('#bBTitel').textContent=t(st?'band.blockAendern':'band.neu'); bdZeige('block'); bdPruefe(); }
function bdPruefe(){ const x=$('#bText').value, B=bbLesen(x), P=$('#bPruef'); P.textContent=''; if(x.trim()){ const f=B.zeilen.filter(z=>!z.ok); if(B.ok){ const S0=bbBauen(B); P.append(bdEl('p','','✓ '+t('band.blockOk',{z:B.zeilen.length,takte:Math.ceil(S0.schlaege/S0.nb)}))); }
    f.slice(0,12).forEach(z=>P.append(bdEl('p','x','✗ '+t('band.zeile',{n:z.nr})+': '+t(z.grund,{w:z.wert})))); if(f.length>12) P.append(bdEl('p','x',t('band.weitere',{n:f.length-12}))); if(!f.length&&!B.ok) P.append(bdEl('p','x',t('band.f.leer'))); }
  const s=BD.st, a=BD.neu&&BD.neu.datei?BD.neu.datei.name:s&&s.spuren[0]?s.spuren[0].name:null; $('#bKlangN').textContent=a?t('band.aufnahme',{n:a}):t('band.keineAufnahme'); $('#bFertig').disabled=!B.ok; return B; }
async function bdBlockFertig(){ const B=bdPruefe(); if(!B.ok) return; const block=$('#bText').value.trim(), neu=!BD.st, S1=bbBauen(B); const s=BD.st||{art:'band-stueck',format:1,id:uid(),rev:0,titel:'',block:'',zeiten:null,spuren:[],dauer:null};
  if(s.zeiten&&S1.schlaege+1!==s.zeiten.length){ const Z=s.zeiten; s.zeiten=Array.from({length:Math.ceil(S1.schlaege)+1},(_,i)=>i<Z.length?Z[i]:Math.round(bbZeit(Z,i)*1000)/1000); }
  s.block=block; s.titel=B.kopf.titel||s.titel||t('band.ohneTitel'); const f=BD.neu.datei;
  if(f){ const id=uid(); try{ await BA.put('klang:'+id,new Blob([await f.arrayBuffer()],{type:f.type||'audio/mpeg'})); }catch(e){ $('#bPruef').append(bdEl('p','x',t('band.speicherFehler'))); return; } for(const p of s.spuren.filter(p=>p.typ==='band-aufnahme')) await BA.del('klang:'+p.id).catch(()=>{}); s.spuren=s.spuren.filter(p=>p.typ!=='band-aufnahme').concat({id,typ:'band-aufnahme',name:f.name,mime:f.type||'audio/mpeg'}); if(!neu) s.zeiten=s.zeiten||null; }
  BD.st=s; await bdSichern(); try{ navigator.storage&&navigator.storage.persist&&navigator.storage.persist(); }catch(e){} bdOeffne(s.id); }

// ---- Stück öffnen ----
async function bdOeffne(id){ bdStopp(); const nr=++BD.ladeId; let s=null; try{ s=await BA.get('stueck:'+id); }catch(e){} if(!s||nr!==BD.ladeId) return; BD.st=s; BD.buf=null; BD.pos=0; BD.rate=1; BD.loop=null; bdBauen(); bdZeige('spiel'); bdKnoepfe(); $('#bBlatt').scrollTop=0; BD.ziel=null; bdMeld(''); bdMale(true);
  const sp=s.spuren.find(p=>p.typ==='band-aufnahme'); if(!sp){ bdHinweis(); return; } $('#bWo').textContent=t('band.laedt');
  try{ const b=await BA.get('klang:'+sp.id); if(!b) throw 0; const c=UHR.audio(); const buf=await c.decodeAudioData(await b.arrayBuffer()); if(nr!==BD.ladeId) return; BD.buf=buf; if(s.dauer!==Math.round(buf.duration)){ s.dauer=Math.round(buf.duration); BA.put('stueck:'+s.id,s).catch(()=>{}); } }
  catch(e){ if(nr===BD.ladeId){ bdKnoepfe(); bdMeld(t('band.klangFehler'),t('band.blockAendern'),()=>bdBlockAuf(BD.st)); } return; }
  bdKnoepfe(); bdMale(true); bdHinweis(); }
function bdBauen(){ BD.B=bbLesen(BD.st.block); BD.S=bbBauen(BD.B); BD.Z=BD.st.zeiten; bdBlatt(); }
function bdHinweis(){ if(BD.v!=='spiel'||!BD.st) return; if(!BD.buf&&!BD.st.spuren.length) return bdMeld(t('band.hinweisKlang'),t('band.klangWaehlen'),()=>bdBlockAuf(BD.st)); if(BD.buf&&!BD.Z) bdMeld(t('band.hinweisZeiten'),t('band.anlegen'),()=>bdTippStart(0)); }

// ---- Namen und Griffe: Capo = Griffe mit Kapo, No Capo = echte (klingende) Akkorde ----
function bdName(c){ if(!c) return '–'; const K=BD.B.kopf, capo=bdE().capo||!K.kapo, n=capo?(K.griff?0:-K.kapo):(K.griff?K.kapo:0), e=BD.S.segs.find(s=>s.c); return bbName(c,n,n?bbFlach(e&&e.c,n):false,S.notation==='H'); }
function bdGriff(c){ if(!c) return null; const K=BD.B.kopf, capo=bdE().capo||!K.kapo; if(capo&&BD.B.griffe[c]) return BD.B.griffe[c]; const a=bbAkkord(c); if(!a||a.bass!=null) return null; const qi=QUAL.findIndex(q=>q.id===a.art); if(qi<0) return null;
  const n=capo?(K.griff?0:-K.kapo):(K.griff?K.kapo:0), v=voicings(((a.pc+n)%12+12)%12,qi)[0]; return v?v.f:null; }
function bdGriffBild(f){ if(!f) return ''; const p=f.filter(x=>x>0), hi=p.length?Math.max(...p):0, st=hi<=4?1:Math.min(...p), R=Math.max(4,hi-st+1), dy=72/R, X=i=>22+i*12, Y=i=>18+i*dy; let h='';
  for(let i=0;i<6;i++) h+=`<path d="M${X(i)} ${Y(0)}V${Y(R)}" stroke="var(--muted)"/>`; for(let i=0;i<=R;i++) h+=`<path d="M22 ${Y(i)}H82" stroke="var(--muted)" stroke-width="${i===0&&st===1?4:1}"/>`;
  f.forEach((v,i)=>{ h+=v>0?`<circle cx="${X(i)}" cy="${Y(v-st)+dy/2}" r="5" fill="var(--text)"/>`:`<text x="${X(i)}" y="12" font-size="12" text-anchor="middle" fill="var(--text)">${v<0?'x':'o'}</text>`; });
  if(st>1) h+=`<text x="16" y="${Y(0)+13}" font-size="11" text-anchor="end" fill="var(--text)">${st}fr</text>`; return h; }

// ---- Blatt: Takte als Flächen; lange Akkorde werden am Taktstrich fortgesetzt („–“) ----
function bdBlatt(){ const E=$('#bBlatt'), {segs,teile,nb,schlaege}=BD.S, T=[]; E.textContent=''; BD.cs=BD.ck=null;
  segs.forEach(s=>{ let b=s.b; const e=s.b+s.l; while(b<e-1e-6){ const k=Math.floor(b/nb+1e-6), x=Math.min(e,(k+1)*nb); (T[k]=T[k]||[]).push({s,l:x-b,w:b>s.b}); b=x; } });
  const kopf={}; teile.forEach(p=>{ const k=Math.ceil(p.b/nb-1e-6); (kopf[k]=kopf[k]||[]).push(p.name); }); let g=null;
  T.forEach((bs,k)=>{ if(kopf[k]||!g){ if(kopf[k]) E.append(bdEl('h2','',kopf[k].join(' · '))); g=bdEl('div','bg'); E.append(g); }
    const d=bdEl('div','bt'); d.dataset.k=k; d.append(bdEl('small','',k+1)); let frei=nb; bs.forEach(x=>{ const c=bdEl('div','bs'+(x.s.u?' u':'')+(x.w?' w':'')); c.dataset.i=x.s.i; c.style.flex=x.l+' 1 0'; c.append(bdEl('b','',x.w?'–':bdName(x.s.c))); if(!x.w&&x.s.t) c.append(bdEl('span','',x.s.t)); d.append(c); frei-=x.l; });
    if(frei>1e-6){ const c=bdEl('div','bs'); c.style.flex=frei+' 1 0'; if(k===T.length-1) d.append(c); else d.prepend(c); } g.append(d); });
  BD.T=[...E.querySelectorAll('.bt')]; BD.Q={}; E.querySelectorAll('.bs[data-i]').forEach(c=>(BD.Q[c.dataset.i]=BD.Q[c.dataset.i]||[]).push(c)); bdLoopBild(); }
function bdNamenNeu(){ Object.entries(BD.Q).forEach(([i,l])=>l.forEach(c=>{ if(!c.classList.contains('w')) c.firstChild.textContent=bdName(BD.S.segs[i].c); })); BD.cs=null; bdMale(true); }

// ---- Uhr und Abspielen ----
function bdJetzt(){ return BD.an?UHR.jetzt(BD.loop):BD.pos; }
function bdEnde(){ return BD.buf?BD.buf.duration:0; }
async function bdStretch(){ if(!BD.ss){ const m=await import('../lib/signalsmith-stretch.js'); BD.ss=await m.default(UHR.audio()); } BD.ss.connect(BD.gain); if(BD.ssBuf!==BD.buf){ BD.ss.dropBuffers(); await BD.ss.addBuffers(Array.from({length:BD.buf.numberOfChannels},(_,i)=>BD.buf.getChannelData(i))); BD.ssBuf=BD.buf; } return BD.ss; }
function bdKlickTon(z,eins){ const c=UHR.ctx, o=c.createOscillator(), g=c.createGain(); o.frequency.value=eins?1760:1175; g.gain.setValueAtTime(.0001,z); g.gain.exponentialRampToValueAtTime(eins?.5:.32,z+.002); g.gain.exponentialRampToValueAtTime(.0001,z+.055); o.connect(g); g.connect(BD.aus); o.start(z); o.stop(z+.07); }
async function bdSpiel(x,ohneVor){ if(!BD.buf) return; const gen=++BD.gen; bdAus(); const c=UHR.audio(); if(!c) return; try{ await c.resume(); }catch(e){} if(gen!==BD.gen) return;
  if(!BD.gain||BD.gain.context!==c){ BD.aus=c.createGain(); BD.aus.connect(c.destination); BD.gain=c.createGain(); BD.gain.connect(BD.aus); BD.ss=null; BD.ssBuf=null; }
  if(BD.loop&&(x<BD.loop.a-.01||x>=BD.loop.e-.05)) x=BD.loop.a; if(x>=bdEnde()-.05) x=0; const r=BD.rate, L=BD.loop, E=bdE(); BD.gain.gain.value=E.klick?.75:1;
  let ss=null, vorlauf=.08; if(Math.abs(r-1)>1e-3){ try{ ss=await bdStretch(); }catch(e){ BD.rate=1; bdKnoepfe(); bdMeld(t('band.tempoFehler')); return bdSpiel(x,ohneVor); } if(gen!==BD.gen) return; let l=0; try{ l=Number(ss.latency()); }catch(e){} vorlauf=Math.max(.12,(isFinite(l)&&l>0?l:.1)+.06); }
  let start=c.currentTime+vorlauf; const nb=BD.S.nb; BD.vor=null;
  if(E.vor&&E.klick&&!ohneVor&&BD.Z){ const q=bbPos(BD.Z,x), d=(bbZeit(BD.Z,Math.max(0,q)+1)-bbZeit(BD.Z,Math.max(0,q)))/r, v0=start+.05; const naechst=q<0?0:(Math.ceil(q-1e-3)-q)*d; for(let i=0;i<nb;i++) bdKlickTon(v0+naechst%d+i*d,i===0); start=v0+naechst%d+nb*d-naechst; BD.vor={ab:v0+naechst%d,d,nb}; if(start<c.currentTime+vorlauf) start=c.currentTime+vorlauf; }
  if(ss){ ss.schedule({output:start,active:true,input:x,rate:r,semitones:0,loopStart:L?L.a:0,loopEnd:L?L.e:0}); BD.ssAn=true; }
  else { const n=c.createBufferSource(); n.buffer=BD.buf; if(L){ n.loop=true; n.loopStart=L.a; n.loopEnd=L.e; } n.connect(BD.gain); n.start(start,x); BD.nodes.push(n); }
  UHR.setze(x,start,r); BD.startCtx=start; BD.an=true; BD.userT=0; BD.ziel=null;
  BD.planer=UHR.planer((von,bis)=>{ if(!bdE().klick||!BD.Z) return; const a=UHR.anker, f=z=>a.t+(z-a.ctx)*a.rate, tv=Math.max(f(von),a.t-1e-4), tb=f(bis); if(tb<=tv) return; const q=n=>a.ctx+(n-a.t)/a.rate, LL=BD.loop;
    if(!LL){ let n=Math.max(0,Math.ceil(bbPos(BD.Z,tv)-1e-6)); for(;n<BD.Z.length-1&&BD.Z[n]<tb;n++) if(BD.Z[n]>=tv) bdKlickTon(q(BD.Z[n]),n%nb===0); return; }
    const len=LL.e-LL.a; BD.Z.forEach((z,n)=>{ if(z<LL.a-.02||z>=LL.e-.02) return; for(let w=Math.max(0,Math.ceil((tv-z)/len));z+w*len<tb;w++) bdKlickTon(q(z+w*len),n%nb===0); }); });
  if(!BD.wake&&'wakeLock' in navigator) navigator.wakeLock.request('screen').then(w=>{ if(BD.an) BD.wake=w; else w.release(); }).catch(()=>{});
  bdKnoepfe(); cancelAnimationFrame(BD.raf); const lauf=()=>{ if(!BD.an) return; if(!BD.loop&&bdJetzt()>=bdEnde()-.02){ bdStopp(); BD.pos=0; bdMale(true); return; } bdMale(); BD.raf=requestAnimationFrame(lauf); }; lauf(); }
function bdAus(){ if(BD.an) BD.pos=bdJetzt(); BD.nodes.forEach(n=>{ try{ n.stop(); }catch(e){} n.disconnect(); }); BD.nodes=[]; if(BD.aus){ try{ BD.aus.disconnect(); }catch(e){} const c=UHR.ctx; BD.aus=c.createGain(); BD.aus.connect(c.destination); BD.gain.disconnect(); BD.gain.connect(BD.aus); } if(BD.ssAn){ try{ BD.ss.schedule({active:false}); }catch(e){} BD.ssAn=false; } if(BD.planer){ BD.planer.stop(); BD.planer=null; } if(BD.an) UHR.halt(); BD.an=false; BD.vor=null; cancelAnimationFrame(BD.raf); }
function bdStopp(){ BD.gen++; const w=BD.an; bdAus(); if(BD.wake){ BD.wake.release().catch(()=>{}); BD.wake=null; } if(w){ bdKnoepfe(); if(BD.v==='spiel') bdMale(true); } }
function bdSprung(x){ x=clamp(x,0,Math.max(0,bdEnde()-.1)); if(BD.loop&&(x<BD.loop.a-.01||x>=BD.loop.e)){ BD.loop=null; bdLoopBild(); bdKnoepfe(); } if(BD.an) bdSpiel(x,true); else { BD.pos=x; BD.userT=0; BD.ziel=null; bdMale(true); } }
function bdTakt(k){ if(BD.Z) bdSprung(bbZeit(BD.Z,k*BD.S.nb)+.001); }

// ---- Zeichnen: läuft bei jedem Bild, ändert aber nur, was sich geändert hat ----
function bdMale(ganz){ if(BD.v!=='spiel'||!BD.S) return; const x=bdJetzt()||0, {segs,teile,nb}=BD.S; if(!$('#bZeit').matches(':active')) $('#bZeit').value=x; $('#bZeit').max=bdEnde()||1;
  const q=BD.Z?bbPos(BD.Z,x)+.004:-1; let i=-1; if(BD.Z&&q>=0&&q<BD.S.schlaege){ i=segs.findIndex(s=>q<s.b+s.l); } const k=i<0?-1:Math.floor(q/nb);
  const zeig=i<0?(q>=BD.S.schlaege?null:segs[0]):segs[i];
  if(i!==BD.cs||ganz){ (BD.Q[BD.cs]||[]).forEach(c=>c.classList.remove('on')); (BD.Q[i]||[]).forEach(c=>c.classList.add('on')); BD.cs=i; $('#bAk').textContent=zeig?bdName(zeig.c):t('band.schluss'); $('#bGr').innerHTML=zeig?bdGriffBild(bdGriff(zeig.c)):''; let n=zeig&&segs[zeig.i+1]; $('#bNx').textContent=n?t('band.danach',{a:n.c?bdName(n.c):t('band.pause')}):''; }
  if(k!==BD.ck||ganz){ if(BD.T[BD.ck]) BD.T[BD.ck].classList.remove('on'); if(BD.T[k]) BD.T[k].classList.add('on'); BD.ck=k; }
  let wo; if(BD.vor&&UHR.ctx.currentTime<BD.startCtx-.02){ const n=clamp(Math.floor((UHR.ctx.currentTime-BD.vor.ab)/BD.vor.d)+1,1,BD.vor.nb); wo=t('band.vorzaehler',{n}); } else if(!BD.Z) wo=bdZ(x)+' / '+bdZ(bdEnde()); else if(q<0) wo=t('band.vorlauf',{n:Math.max(1,Math.ceil(BD.Z[0]-x))}); else if(i<0) wo=t('band.schluss'); else wo=t('band.wo',{teil:teile[segs[i].teil].name,n:k+1});
  if(wo!==BD.wo||ganz){ BD.wo=wo; $('#bWo').textContent=wo; }
  const sl=i<0?-1:Math.floor(q)%nb; if(sl!==BD.sl||ganz){ BD.sl=sl; const e=$('#bSchl'); if(e.childElementCount!==nb){ e.textContent=''; for(let j=0;j<nb;j++) e.append(bdEl('i')); } [...e.children].forEach((d,j)=>d.classList.toggle('a',j===sl)); }
  if(bdE().karaoke) bdKaraoke(q,k,ganz); if(BD.Z&&(BD.an||ganz)) bdRolle(q,ganz&&!BD.an); }
// Das Feld ist so hoch wie die längste Zeile, damit das Blatt darunter nicht springt.
// Karaoke, Takt für Takt: Zeile groß, der laufende Takt farbig, darunter die nächste Zeile. Nächste Zeile erscheint einen Takt vor ihrem Einsatz groß.
function bdKaHoch(){ const A=$('#bKa'); if(BD.kaS===BD.S&&BD.kaB===A.clientWidth) return; if(!A.clientWidth) return; BD.kaS=BD.S; BD.kaB=A.clientWidth; A.style.setProperty('--kah','0px'); let h=62; BD.S.zeilen.forEach(z=>{ A.textContent=z.st.map(x=>x.t).join(''); h=Math.max(h,A.offsetHeight); }); A.style.setProperty('--kah',h+'px'); BD.cz=null; }
function bdKaraoke(q,k,ganz){ bdKaHoch(); const Z=BD.S.zeilen, nb=BD.S.nb; let i=Z.findIndex(z=>q<z.e); const key=i+'|'+(i>=0&&q>=Z[i].b-nb?k:'w'+Math.ceil((i>=0?Z[i].b-q:0)/nb)); if(key===BD.cz&&!ganz) return; BD.cz=key; const A=$('#bKa'), N=$('#bKn'); A.textContent='';
  if(!Z.length){ A.textContent=t('band.keinText'); N.textContent=''; return; } if(i<0){ A.textContent=t('band.schluss'); N.textContent=''; return; } const z=Z[i], warten=q<z.b-nb;
  if(warten){ A.textContent=(w=>t(w===1?'band.nochTakt':'band.nochTakte',{n:fmtNum(w)}))(Math.max(1,Math.ceil((z.b-q)/nb))); N.textContent=z.st.map(s=>s.t).join(''); return; }
  z.st.forEach(s=>{ const kk=Math.floor(s.b/nb+1e-6); A.append(bdEl('span',kk===k&&q>=z.b-1e-6?'j':kk<k?'w':'',s.t)); }); const n=Z[i+1]; N.textContent=n?n.st.map(s=>s.t).join(''):''; }
// Mitscrollen: weich (Beginn und Ende sanft), startet einen Schlag vor dem Zeilenwechsel, damit die Augen folgen können. Nach eigenem Scrollen 4 s Pause.
function bdRolle(q,sofort){ if(Date.now()-BD.userT<4000) return; const E=$('#bBlatt'), k=clamp(Math.floor((q+1)/BD.S.nb),0,BD.T.length-1), d=BD.T[k]; if(!d) return; const vor=d.parentElement.previousElementSibling, erste=d.parentElement.firstElementChild.offsetTop===d.offsetTop;
  const y=clamp(d.offsetTop-(erste&&vor&&vor.tagName==='H2'?34:0)-Math.round(E.clientHeight*.14),0,Math.max(0,E.scrollHeight-E.clientHeight)); if(BD.ziel===y) return; BD.ziel=y; cancelAnimationFrame(BD.rollRaf); const y0=E.scrollTop, w=y-y0; if(Math.abs(w)<2) return;
  if(sofort||matchMedia('(prefers-reduced-motion:reduce)').matches){ E.scrollTop=y; return; } const t0=performance.now(), D=clamp(700+Math.abs(w)*1.5,900,1500); const f=n=>{ if(Date.now()-BD.userT<4000) return; const p=clamp((n-t0)/D,0,1), e=p*p*p*(p*(p*6-15)+10); E.scrollTop=y0+w*e; if(p<1) BD.rollRaf=requestAnimationFrame(f); }; BD.rollRaf=requestAnimationFrame(f); }

// ---- Knöpfe ----
function bdKnoepfe(){ const e=bdE(), an=(id,x)=>$(id).setAttribute('aria-pressed',x?'true':'false'), B=$('#band'); $('#bPlay').textContent=t(BD.an?'band.pauseKnopf':'band.play'); $('#bPlay').disabled=!BD.buf; an('#bTxt',e.text); an('#bKarK',e.karaoke); an('#bKlick',e.klick); an('#bLoop',!!BD.loop); $('#bTempo').textContent=t('tempo.prozent',{p:fmtNum(Math.round(BD.rate*100))}); an('#bTempo',Math.abs(BD.rate-1)>1e-3);
  B.classList.toggle('kar',e.karaoke); B.classList.toggle('ohne',!e.text); const K=BD.B&&BD.B.kopf.kapo; $('#bCapo').style.display=K?'':'none'; if(K) $('#bCapo').textContent=e.capo?'Capo '+K:'No Capo'; if(BD.st) $('#bTitel').textContent=BD.st.titel; }
function bdRate(r){ BD.rate=clamp(Math.round(r*20)/20,.4,1.25); bdKnoepfe(); if(BD.an) bdSpiel(bdJetzt(),true); }
function bdTempoFenster(){ bdFenster(t('band.tempo'),k=>{ const z=bdEl('div','bzahl'), r=bdEl('div','breihe bstell'), q=bdEl('div','breihe'), zeig=()=>{ z.textContent=t('tempo.prozent',{p:fmtNum(Math.round(BD.rate*100))}); }; const m=bdEl('button','','−5'), p=bdEl('button','','+5'); m.onclick=()=>{ bdRate(BD.rate-.05); zeig(); }; p.onclick=()=>{ bdRate(BD.rate+.05); zeig(); }; r.append(m,z,p);
  [50,75,90,100].forEach(n=>{ const b=bdEl('button','',t('tempo.prozent',{p:n})); b.onclick=()=>{ bdRate(n/100); zeig(); }; q.append(b); }); zeig(); k.append(r,q,bdEl('p','',t('band.tempoInfo'))); }); }
function bdLoopSetze(k0,k1){ const nb=BD.S.nb; if(!BD.Z) return false; k0=clamp(k0,0,BD.T.length-1); k1=clamp(k1,k0,BD.T.length-1); const a=Math.max(0,bbZeit(BD.Z,k0*nb)), e=Math.min(bdEnde(),bbZeit(BD.Z,(k1+1)*nb)); if(e-a<.3) return false; BD.loop={a,e,k0,k1}; bdLoopBild(); bdKnoepfe(); if(BD.an) bdSpiel(bdJetzt(),true); else { BD.pos=a; BD.ziel=null; bdMale(true); } return true; }
function bdLoopAus(){ if(!BD.loop) return; const x=bdJetzt(); BD.loop=null; bdLoopBild(); bdKnoepfe(); if(BD.an) bdSpiel(x,true); }
function bdLoopBild(){ (BD.T||[]).forEach((d,k)=>d.classList.toggle('lo',!!BD.loop&&k>=BD.loop.k0&&k<=BD.loop.k1)); }
function bdTeilTakte(p){ const nb=BD.S.nb, k0=Math.ceil(p.b/nb-1e-6); return [k0,Math.max(k0,Math.ceil((p.b+p.l)/nb-1e-6)-1)]; }
function bdLoopFenster(){ if(!BD.Z) return bdHinweis(); const k=Math.max(0,BD.ck==null?0:BD.ck), p=BD.S.teile[BD.cs>=0&&BD.cs!=null?BD.S.segs[BD.cs].teil:0]; let v=BD.loop?BD.loop.k0:bdTeilTakte(p)[0], b=BD.loop?BD.loop.k1:bdTeilTakte(p)[1];
  bdFenster(t('band.loop'),f=>{ const r=bdEl('div','breihe'), T1=bdEl('button','',t('band.loopTeil',{teil:p.name})), T2=bdEl('button','',t('band.loopTakt',{n:k+1})); T1.onclick=()=>{ bdLoopSetze(...bdTeilTakte(p)); bdFensterZu(); }; T2.onclick=()=>{ bdLoopSetze(k,k); bdFensterZu(); }; r.append(T1,T2); f.append(r);
    const reihe=(name,get,set)=>{ const z=bdEl('div','breihe bstell'), n=bdEl('div','bzahl'), m=bdEl('button','','−'), q=bdEl('button','','+'); const s=()=>n.textContent=t(name,{n:get()+1}); m.onclick=()=>{ set(get()-1); alle(); }; q.onclick=()=>{ set(get()+1); alle(); }; z.append(m,n,q); f.append(z); return s; }; const L=BD.T.length-1;
    const a1=reihe('band.vonTakt',()=>v,x=>{ v=clamp(x,0,L); b=Math.max(b,v); }), a2=reihe('band.bisTakt',()=>b,x=>{ b=clamp(x,0,L); v=Math.min(v,b); }), alle=()=>{ a1(); a2(); }; alle();
    const u=bdEl('div','breihe'), aus=bdEl('button','',t('band.loopAus')), an=bdEl('button','haupt',t('band.loopAn')); aus.disabled=!BD.loop; aus.onclick=()=>{ bdLoopAus(); bdFensterZu(); }; an.onclick=()=>{ bdLoopSetze(v,b); bdFensterZu(); }; u.append(aus,an); f.append(u); }); }
function bdMenue(){ bdFenster(BD.st.titel,k=>{ const m=(key,fn,cls)=>{ const b=bdEl('button',cls||'',t(key)); b.style.cssText='display:block;width:100%;text-align:left;margin-bottom:8px'; b.onclick=()=>{ bdFensterZu(); fn(); }; k.append(b); };
  const e=bdE(), v=bdEl('button','',t('band.vorKnopf')); v.style.cssText='display:block;width:100%;text-align:left;margin-bottom:8px'; v.setAttribute('aria-pressed',e.vor); v.onclick=()=>{ bdSetze({vor:!bdE().vor}); v.setAttribute('aria-pressed',bdE().vor); }; k.append(v);
  m('band.zeitenKnopf',bdZeitFenster); m('band.blockAendern',()=>{ bdStopp(); bdBlockAuf(BD.st); }); m('band.teilen',bdTeilen); m('band.befehle',()=>bdFenster(t('band.befehle'),q=>{ const u=bdEl('ul'); u.style.cssText='padding-left:20px;line-height:1.7'; tList('band.sprachliste').forEach(x=>u.append(bdEl('li','',x))); q.append(u); }));
  m('band.loeschen',async()=>{ if(!await bdFrage(t('band.loeschenFrage',{n:BD.st.titel}),t('band.loeschen'),true)) return; const s=BD.st; bdStopp(); for(const p of s.spuren) await BA.del('klang:'+p.id).catch(()=>{}); await BA.del('stueck:'+s.id).catch(()=>{}); bdListe(); },'gefahr'); }); }

// ---- Zeiten: anlegen durch Antippen der Einsen, Versatz, einzelnen Takt rücken ----
function bdZeitFenster(){ bdStopp(); const tempo=BD.B.kopf.tempo; bdFenster(t('band.zeitenKnopf'),k=>{ const nb=BD.S.nb, n0=Math.ceil(BD.S.schlaege)+1; let takt=Math.max(0,BD.ck||0);
    const neu=bdEl('button','haupt',t('band.anlegen')); neu.onclick=()=>{ bdFensterZu(); bdTippStart(0); }; const r=bdEl('div','breihe'); r.append(neu); k.append(bdEl('p','',t('band.anlegenInfo')),r);
    if(BD.Z&&takt>0){ const ab=bdEl('button','',t('band.anlegenAb',{n:takt+1})); ab.onclick=()=>{ bdFensterZu(); bdTippStart(takt); }; r.append(ab); }
    if(!BD.Z&&tempo){ const h=bdEl('button','',t('band.taktEinsHier',{b:fmtNum(tempo)})); h.onclick=async()=>{ BD.st.zeiten=BD.Z=bbZeitenAusTempo(BD.pos,tempo,n0-1); await bdSichern(); bdFensterZu(); bdMeld(''); bdMale(true); }; r.append(h); }
    if(BD.Z){ const zeile=(key,fn)=>{ const z=bdEl('div','breihe bstell'), n=bdEl('div','bzahl'); [-50,-10].forEach(d=>{ const b=bdEl('button','',String(d).replace('-','−')); b.onclick=()=>fn(d/1000); z.append(b); }); n.textContent=key; z.append(n); [10,50].forEach(d=>{ const b=bdEl('button','','+'+d); b.onclick=()=>fn(d/1000); z.append(b); }); return z; };
      const r3=x=>Math.round(x*1000)/1000; k.append(bdEl('p','',t('band.versatzInfo')),zeile(t('band.alles'),async d=>{ BD.st.zeiten=BD.Z=BD.Z.map(z=>r3(z+d)); BD.loop=null; bdLoopBild(); await bdSichern(); bdMale(true); }),
        zeile(t('band.nurTakt',{n:takt+1}),async d=>{ const Z=BD.Z.slice(), m=takt*nb, L=Z.length-1, a=Math.max(0,m-nb), e=Math.min(L,m+nb); if(!bdRuecke(Z,m,a,e,d)) return; BD.st.zeiten=BD.Z=Z.map(r3); await bdSichern(); bdMale(true); })); } }); }
// Schlag m um d verschieben, bis a und e linear auslaufend; nie die Reihenfolge verletzen
function bdRuecke(Z,m,a,e,d){ const o=Z.slice(); for(let i=a;i<=e;i++){ const g=i===m?1:i<m?(m===a?1:(i-a)/(m-a)):(e===m?1:(e-i)/(e-m)); Z[i]=o[i]+d*g; } for(let i=1;i<Z.length;i++) if(Z[i]-Z[i-1]<.05){ for(let j=0;j<Z.length;j++) Z[j]=o[j]; return false; } return true; }
function bdTippStart(k){ if(!BD.buf) return; bdStopp(); BD.loop=null; bdLoopBild(); BD.tipp={k0:k,e:[],alt:BD.Z}; $('#band').classList.add('tipp'); bdMeld(''); bdTippText(); const x=k>0&&BD.Z?Math.max(0,bbZeit(BD.Z,(k-2)*BD.S.nb)):0; bdSpiel(x,true); }
function bdTippText(){ const T=BD.tipp, n=T.k0+T.e.length; $('#bTippTxt').textContent=t(T.e.length?'band.tippWeiter':'band.tippStart',{n:n+1,alle:BD.T.length}); $('#bEins').textContent=n+1; $('#bTippOk').disabled=T.e.length<4; }
function bdTippTakt(){ const T=BD.tipp; if(!T||!BD.an) return; const x=bdJetzt(), l=T.e[T.e.length-1]; if(l&&x-l.t<.4) return; T.e.push({k:T.k0+T.e.length,t:x}); if(S.haptic&&navigator.vibrate) navigator.vibrate(12); if(T.k0+T.e.length>=BD.T.length) bdTippEnde(true); else bdTippText(); }
async function bdTippEnde(ok){ const T=BD.tipp; BD.tipp=null; $('#band').classList.remove('tipp'); bdStopp(); if(!ok||!T||T.e.length<4){ bdMale(true); bdHinweis(); return; } const nb=BD.S.nb, n=Math.ceil(BD.S.schlaege); let eins=T.e; if(T.alt&&T.k0>0){ const v=[]; for(let k=0;k<T.k0;k++) v.push({k,t:T.alt[k*nb]}); eins=v.concat(eins); }
  const Z=bbZeitenAusEinsen(eins,nb,n); if(!Z) return bdHinweis(); const kl=T.k0+T.e.length-1, q=kl*nb; if(T.alt&&q<n){ const d=Z[q]-T.alt[q]; for(let i=q;i<=n;i++) Z[i]=Math.round((T.alt[i]+d)*1000)/1000; } if(T.alt&&T.k0>0) for(let i=0;i<(T.k0-1)*nb;i++) Z[i]=T.alt[i];
  for(let i=1;i<Z.length;i++) if(Z[i]<=Z[i-1]) Z[i]=Z[i-1]+.05; BD.st.zeiten=BD.Z=Z; await bdSichern(); BD.pos=Math.max(0,Z[T.k0*nb]-.5); BD.ziel=null; bdMale(true); bdMeld(t('band.angelegt')); }

// ---- Datei: weitergeben und laden ----
const bdB64=b=>new Promise((ok,no)=>{ const r=new FileReader(); r.onload=()=>ok(String(r.result).split(',')[1]||''); r.onerror=no; r.readAsDataURL(b); });
async function bdDatei(st){ const o=JSON.parse(JSON.stringify(st)); for(const p of o.spuren){ const b=await BA.get('klang:'+p.id); if(b) p.daten=await bdB64(b); } return new Blob([JSON.stringify(o)],{type:'application/json'}); }
async function bdTeilen(){ bdStopp(); let b; try{ b=await bdDatei(BD.st); }catch(e){ return bdMeld(t('band.speicherFehler')); } const n=(BD.st.titel||'Stueck').replace(/[^\p{L}\p{N} _-]/gu,'').trim()+'.band.json', f=new File([b],n,{type:'application/json'});
  bdFenster(t('band.teilen'),k=>{ k.append(bdEl('p','',t('band.teilenInfo',{n,mb:fmtNum(b.size/1e6,1)}))); const r=bdEl('div','breihe'), s=bdEl('button','',t('band.sichern')); s.onclick=()=>{ const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download=n; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),4000); bdFensterZu(); }; r.append(s);
    if(navigator.canShare&&navigator.canShare({files:[f]})){ const x=bdEl('button','haupt',t('band.senden')); x.onclick=()=>{ navigator.share({files:[f],title:BD.st.titel}).then(bdFensterZu).catch(()=>{}); }; r.append(x); } k.append(r); }); }
async function bdLade(text){ let o; try{ o=JSON.parse(text); }catch(e){ return t('band.dateiFalsch'); } if(!o||o.art!=='band-stueck'||typeof o.block!=='string'||!o.id) return t('band.dateiFalsch'); if(!(o.format<=1)) return t('band.dateiNeuer');
  const Z=Array.isArray(o.zeiten)&&o.zeiten.length>1&&o.zeiten.every((z,i,a)=>typeof z==='number'&&isFinite(z)&&(!i||z>a[i-1]))?o.zeiten:null; if(!bbLesen(o.block).ok) return t('band.dateiFalsch');
  const alt=await BA.get('stueck:'+o.id); if(alt&&!await bdFrage(t('band.ersetzenFrage',{n:alt.titel}),t('band.ersetzen'))) return null;
  const sp=[]; for(const p of Array.isArray(o.spuren)?o.spuren:[]){ if(!p||typeof p.id!=='string') continue; if(p.daten){ let b; try{ const r=atob(p.daten), u=new Uint8Array(r.length); for(let i=0;i<r.length;i++) u[i]=r.charCodeAt(i); b=new Blob([u],{type:String(p.mime||'audio/mpeg')}); }catch(e){ return t('band.dateiFalsch'); } await BA.put('klang:'+p.id,b); } sp.push({id:p.id,typ:String(p.typ||'band-aufnahme'),name:String(p.name||''),mime:String(p.mime||'audio/mpeg')}); }
  if(alt) for(const p of alt.spuren) if(!sp.some(q=>q.id===p.id)) await BA.del('klang:'+p.id).catch(()=>{});
  await BA.put('stueck:'+o.id,{art:'band-stueck',format:1,id:String(o.id),rev:+o.rev||0,titel:String(o.titel||t('band.ohneTitel')),block:o.block,zeiten:Z,spuren:sp,dauer:+o.dauer||null,geaendert:new Date().toISOString()}); return {id:String(o.id)}; }
async function bdDateiWahl(f){ if(!f) return; let r; try{ r=await bdLade(await f.text()); }catch(e){ r=t('band.speicherFehler'); } if(r&&r.id){ await bdListe(); bdOeffne(r.id); } else if(r) bdFenster(r,k=>{ const b=bdEl('button','haupt','OK'); b.onclick=bdFensterZu; k.append(b); }); }

// ---- Sprache (feste Befehle, eigene kleine Liste; Zahlwörter und Verhörer über voxNorm) ----
const BV={rec:null,an:false,weiter:false};
function bdBefehl(txt){ const x=voxNorm(txt), r=txt.toLowerCase(), aus=/(^|\s)(aus|weg|ausblenden|ausschalten|ohne|beenden|stopp|stop)(\s|$)/.test(r), zahl=re=>{ const m=re.exec(x); return m?+m[1]:null; }; if(!BD.S) return null;
  if(/no (capo|kapo)|(ohne|kein) (capo|kapo)|klingend|echte akkorde/.test(r)) return bdSetze({capo:false}), bdNamenNeu(), 'No Capo'; if(/\b(capo|kapo|griffe)\b/.test(r)) return bdSetze({capo:true}), bdNamenNeu(), 'Capo';
  if(/kara|mitsing/.test(r)){ bdSetze({karaoke:!aus}); bdMale(true); return t('band.karaoke')+' '+t(aus?'band.aus':'band.an'); } if(/nur (die )?akkorde/.test(r)){ bdSetze({text:false}); return t('band.text')+' '+t('band.aus'); } if(/\b(text|songtext|liedtext)\b/.test(r)){ bdSetze({text:!aus}); return t('band.text')+' '+t(aus?'band.aus':'band.an'); }
  if(/vorz[äa]hl|einz[äa]hl/.test(r)){ bdSetze({vor:!aus}); return t('band.vorKurz')+' '+t(aus?'band.aus':'band.an'); } if(/\b(klick|click|metronom)\b/.test(r)){ bdSetze({klick:!aus}); return t('band.klick')+' '+t(aus?'band.aus':'band.an'); }
  const bis=/takt (\d+) (?:bis|und) (?:takt )?(\d+)/.exec(x), tk=zahl(/takt (\d+)/), loop=/LOOP/.test(x); let P=null; for(const n of BB_TEILE.slice().sort((a,b)=>b.length-a.length)){ const m=new RegExp('(^|[ ])'+(n==='Strophe'?'(?:strophe|vers)':n==='Refrain'?'(?:refrain|chorus)':bbKlein(n))+'(?: (\\d+))?(?= )').exec(x.toLowerCase()); if(m){ const l=BD.S.teile.filter(p=>p.art===n); P=l[(m[2]?+m[2]:1)-1]||null; if(!P) return null; break; } }
  if(loop&&aus){ bdLoopAus(); return t('band.loopAus'); }
  if(loop){ const ok=P?bdLoopSetze(...bdTeilTakte(P)):bis?bdLoopSetze(+bis[1]-1,+bis[2]-1):tk?bdLoopSetze(tk-1,tk-1):BD.S.segs[BD.cs]?bdLoopSetze(...bdTeilTakte(BD.S.teile[BD.S.segs[BD.cs].teil])):false; if(!ok) return null; if(!BD.an) BV.weiter=true; return t('band.loopVon',{a:BD.loop.k0+1,b:BD.loop.k1+1}); }
  const pz=zahl(/(\d+) ?(?:prozent|%)/)||zahl(/(?:tempo|langsamer|schneller) (?:auf )?(\d+)/); if(pz){ bdRate(pz/100); return $('#bTempo').textContent; } if(/halbes tempo/.test(r)){ bdRate(.5); return $('#bTempo').textContent; } if(/(normales|volles|original) ?tempo/.test(r)){ bdRate(1); return $('#bTempo').textContent; } if(/langsamer/.test(r)){ bdRate(BD.rate-.05); return $('#bTempo').textContent; } if(/schneller/.test(r)){ bdRate(BD.rate+.05); return $('#bTempo').textContent; }
  if(P){ bdTakt(bdTeilTakte(P)[0]); BV.weiter=true; return P.name; } if(tk){ if(tk>BD.T.length) return null; bdTakt(tk-1); BV.weiter=true; return t('band.taktN',{n:tk}); }
  if(/STOPP/.test(x)){ BV.weiter=false; return t('band.pauseKnopf'); } if(/PLAYSTART/.test(x)){ bdSprung(0); BV.weiter=true; return t('band.vonVorn'); } if(/PLAY/.test(x)){ BV.weiter=true; return t('band.play'); } return null; }
function bdHoer(){ if(BV.an) return bdHoerAus(); const SR=voxSR(); if(!SR) return bdMeld(t('band.keineSprache')); BV.weiter=BD.an; bdStopp(); const r=new SR(); r.lang=TX.lang; r.maxAlternatives=3; let fertig=false; BV.rec=r; BV.an=true; $('#bVox').setAttribute('aria-pressed','true'); bdMeld(t('band.hoere'),t('band.abbrechen'),bdHoerAus);
  r.onresult=e=>{ if(!BV.an) return; fertig=true; const l=[...e.results[e.results.length-1]].map(a=>a.transcript); let a=null; for(const x of l){ a=bdBefehl(x); if(a) break; } bdHoerAus(); bdMeld(a||t('band.nichtVerstanden',{x:l[0]||''})); if(BV.weiter) bdSpiel(BD.pos,true); }; r.onerror=()=>{ if(!fertig&&BV.an){ bdHoerAus(); bdMeld(t('band.nichtsGehoert')); if(BV.weiter) bdSpiel(BD.pos,true); } }; r.onend=()=>{ if(!fertig&&BV.an) r.onerror(); }; try{ r.start(); }catch(e){ r.onerror(); } }
function bdHoerAus(){ BV.an=false; $('#bVox').setAttribute('aria-pressed','false'); bdMeld(''); try{ BV.rec&&BV.rec.abort(); }catch(e){} }

// ---- Verdrahten ----
{ const an=(id,fn)=>$(id).addEventListener('click',fn); an('#launchBand',bandAuf); an('#bZu',bandZu); an('#bNeu',()=>{ BD.st=null; bdBlockAuf(null); }); an('#bLaden',()=>$('#bLadeF').click()); $('#bLadeF').onchange=e=>{ const f=e.target.files[0]; e.target.value=''; bdDateiWahl(f); };
  an('#bEZu',()=>{ if(BD.st) bdOeffne(BD.st.id); else bdListe(); }); $('#bText').addEventListener('input',bdPruefe); an('#bEinf',async()=>{ try{ const x=await navigator.clipboard.readText(); if(x){ $('#bText').value=x; bdPruefe(); } }catch(e){ $('#bText').focus(); $('#bPruef').textContent=t('band.einfuegenVonHand'); } });
  an('#bKlangK',()=>$('#bKlangF').click()); $('#bKlangF').onchange=e=>{ const f=e.target.files[0]; e.target.value=''; if(f){ BD.neu.datei=f; bdPruefe(); } }; an('#bFertig',bdBlockFertig);
  an('#bPZu',bdListe); an('#bMenue',bdMenue); an('#bPlay',()=>BD.an?bdStopp():bdSpiel(BD.pos)); an('#bVox',bdHoer); an('#bLoop',bdLoopFenster); an('#bTempo',bdTempoFenster);
  an('#bTxt',()=>{ bdSetze({text:!bdE().text}); BD.ziel=null; bdMale(true); }); an('#bKarK',()=>{ bdSetze({karaoke:!bdE().karaoke}); BD.ziel=null; bdMale(true); }); an('#bKlick',()=>{ bdSetze({klick:!bdE().klick}); if(BD.gain) BD.gain.gain.value=bdE().klick?.75:1; }); an('#bCapo',()=>{ bdSetze({capo:!bdE().capo}); bdNamenNeu(); });
  $('#bZeit').addEventListener('input',e=>{ if(BD.buf) bdSprung(+e.target.value); }); $('#bBlatt').addEventListener('click',e=>{ const d=e.target.closest('.bt'); if(d&&BD.buf&&!BD.tipp) bdTakt(+d.dataset.k); });
  ['touchmove','wheel'].forEach(n=>$('#bBlatt').addEventListener(n,()=>{ BD.userT=Date.now(); BD.ziel=null; },{passive:true})); $('#bEins').addEventListener('pointerdown',e=>{ e.preventDefault(); bdTippTakt(); }); an('#bTippOk',()=>bdTippEnde(true)); an('#bTippX',()=>bdTippEnde(false));
  $('#bFen').addEventListener('click',e=>{ if(e.target.id==='bFen') bdFensterZu(); }); document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'&&BD.an&&'wakeLock' in navigator) navigator.wakeLock.request('screen').then(w=>BD.wake=w).catch(()=>{}); }); }
window.__band=BD; window.__bandBefehl=x=>{ BV.weiter=false; const a=bdBefehl(x); return [a,BV.weiter]; }; window.__bandLade=bdLade; // für Tests
