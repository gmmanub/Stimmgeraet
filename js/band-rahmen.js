// =================== Band: der Rahmen um das Blatt (Manu 25.12.): Griffleiste, Fußleiste, Fenster „Ansicht“ und „Üben“ ===================
// Die Griffleiste liegt über dem Blatt. Das Blatt hält oben immer so viel Platz frei (bdRolle), deshalb steht die laufende Zeile bei Play und Pause an derselben Stelle.
const RI={play:'<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M8.5 6v12M15.5 6v12" stroke-width="3.4"/></svg>'};
const bdProz=()=>t('tempo.prozent',{p:fmtNum(Math.round(BD.rate*100))});

// ---- Griffleiste: Akkorde des laufenden Teils; kommt als Nächstes einer von außerhalb, steht er hinten dran ----
const bdLeiAn=()=>!!BD.S&&bdE().griffe!=='nie'&&!BD.buehne&&!bdE().karaoke;
const bdLeiH=()=>bdLeiAn()?BD.leiH||0:0;
function bdLeiste(zeig,n){ const L=$('#bLei'), {segs,teile}=BD.S; if(!bdLeiAn()) return bdLeiUI(); const A=[], C=[], rein=c=>{ const x=c&&bdName(c); if(x&&!A.includes(x)){ A.push(x); C.push(c); } }; const tl=zeig?zeig.teil:teile.length-1; segs.forEach(s=>{ if(s.teil===tl) rein(s.c); }); if(n) rein(n.c);
  const j=zeig&&zeig.c?bdName(zeig.c):'', w=n&&n.c?bdName(n.c):'', key=A.join('|')+'#'+C.join('|'); if(L.key!==key){ L.key=key; L.textContent=''; A.forEach((x,i)=>{ const b=bdEl('button'), f=bdGriff(C[i]); b.innerHTML=`<svg viewBox="8 0 84 100" aria-hidden="true">${bdGriffBild(f)}</svg>`; b.append(bdEl('span','',x)); b.dataset.n=x; b.onclick=()=>bdGriffGross(C[i]); L.append(b); }); }
  let el=null; [...L.children].forEach(b=>{ const an=b.dataset.n===j; b.classList.toggle('j',an); b.classList.toggle('n',!an&&b.dataset.n===w); if(an) el=b; }); bdLeiUI(); if(el&&L.scrollWidth>L.clientWidth) L.scrollLeft=el.offsetLeft-L.clientWidth/2+el.offsetWidth/2; }
function bdLeiUI(){ const L=$('#bLei'), an=bdLeiAn(); L.style.display=an?'':'none'; L.classList.toggle('weg',!!(BD.tipp||BD.auf||(BD.an&&bdE().griffe!=='immer'))); const h=an?L.offsetHeight:0; if(h!==BD.leiH||BD.leiA!==an){ if(h||!an) { BD.leiH=h; BD.leiA=an; $('#bBlatt').style.setProperty('--leih',h+'px'); BD.ziel=null; } } }
function bdGriffGross(c){ const f=bdGriff(c); bdFenster(bdName(c),k=>{ if(!f) return k.append(bdEl('p','',t('band.keinGriff'))); const d=bdEl('div','bgross2'); d.innerHTML=`<svg viewBox="0 0 92 100" role="img" aria-label="${t('band.griffbild')}">${bdGriffBild(f)}</svg>`; k.append(d); }); }

// ---- Fußleiste ----
function bdFuss(){ const e=bdE(), p=$('#bPlay'), an=!!BD.an; if(p.an!==an||!p.firstChild){ p.an=an; p.innerHTML=an?RI.pause:RI.play; } p.setAttribute('aria-label',t(an?'band.pauseKnopf':'band.play')); const u=$('#bUeben'); u.lastElementChild.textContent=t('band.loop')+(Math.abs(BD.rate-1)>1e-3?' '+bdProz():''); u.classList.toggle('an',!!BD.loop); u.setAttribute('aria-pressed',!!BD.loop); bdLeiUI(); }

// ---- Fenster: eine Zeile mit Auswahl ----
function bdZeileF(k,id,name,O,get,set){ const z=bdEl('div','bzf'), s=bdEl('div','bzs'); z.id=id; z.append(bdEl('span','bzn',name),s); s.setAttribute('role','group'); s.setAttribute('aria-label',name); const ui=()=>{ const w=get(); [...s.children].forEach((b,i)=>b.setAttribute('aria-pressed',O[i][0]===w)); }; O.forEach(([v,x])=>{ const b=bdEl('button','',x); b.onclick=()=>{ set(v); if(z.isConnected) ui(); }; s.append(b); }); ui(); k.append(z); return ui; }
// Wie bdZeileF, aber mehrere gleichzeitig: jeder Knopf schaltet nur sich selbst
function bdMehrF(k,id,name,O,ist,set){ bdZeileF(k,id,name,O,()=>NaN,()=>{}); const B=[...k.lastElementChild.lastElementChild.children], mal=()=>B.forEach((b,i)=>b.setAttribute('aria-pressed',ist(O[i][0]))); B.forEach((b,i)=>b.onclick=()=>{ set(O[i][0],!ist(O[i][0])); mal(); }); mal(); return mal; }
function bdZahlF(k,id,name,m,p,get,set){ const z=bdEl('div','bzf'), s=bdEl('div','bzs bstell'), a=bdEl('button','',m), n=bdEl('div','bzahl'), b=bdEl('button','',p), ui=()=>n.textContent=get(); z.id=id; a.setAttribute('aria-label',name+' '+m); b.setAttribute('aria-label',name+' '+p); a.onclick=()=>set(-1); b.onclick=()=>set(1); s.append(a,n,b); z.append(bdEl('span','bzn',name),s); ui(); k.append(z); return ui; }
const bdNeuBild=()=>{ BD.ziel=null; BD.cs=null; bdMale(true); };
function bdAnsicht(){ bdFenster(t('band.ansicht'),k=>{ const an=t('band.zeigen'), aus=t('band.aus');
  bdZeileF(k,'bsBlatt',t('band.blattArt'),[['blatt',t('band.blatt')],['karaoke',t('band.karaoke')],['buehne',t('band.buehneKurz')]],()=>bdE().karaoke?'karaoke':'blatt',v=>{ if(v==='buehne'){ bdFensterZu(); return bdBuehne(true); } bdSetze({karaoke:v==='karaoke'}); bdNeuBild(); });
  const M=spMit(); if(M.length) bdMehrF(k,'bsTab',t('band.tabVon'),M.map(p=>[p.id,bsName(p)]),id=>spAn().some(p=>p.id===id),(id,an)=>spZeigen(id,an)); else if(bsExtra().some(spKann)) bdZeileF(k,'bsTab',t('band.tabVon'),[[1,t('band.tabErkennen')]],()=>0,()=>bdTabWahl(bdAnsicht));
  bdZeileF(k,'bsGriffe',t('band.griffe'),[['pause',t('band.griffePause')],['immer',t('band.griffeImmer')],['nie',t('band.griffeNie')]],()=>bdE().griffe,bdGriffeArt);
  bdZeileF(k,'bsText',t('band.text'),[[true,an],[false,t('band.nurAkkorde')]],()=>!!bdE().text,v=>{ bdSetze({text:v}); bdNeuBild(); });
  if(BD.B.kopf.kapo) bdZeileF(k,'bsCapo',t('band.akkorde'),[[true,'Capo '+BD.B.kopf.kapo],[false,'No Capo']],()=>!!bdE().capo,v=>{ bdSetze({capo:v}); bdNamenNeu(); });
  if(bdNotizen().length) bdZeileF(k,'bsNotiz',t('band.kommentare'),[[true,an],[false,aus]],()=>!!bdE().notizen,v=>{ bdSetze({notizen:v}); bdNotizBild(); bdNeuBild(); });
  bdZeileF(k,'bsRoll',t('band.scrollen'),[[false,t('band.rollZeilen')],[true,t('band.rollSanft')]],()=>!!bdE().gleiten,v=>{ bdSetze({gleiten:v}); BD.ziel=null; }); }); }
function bdGriffeArt(v){ bdSetze({griffe:v}); bdNeuBild(); if(typeof chordsUI==='function') cLeiUI(); return t('band.griffe')+' '+t(v==='immer'?'band.griffeImmer':v==='nie'?'band.griffeNie':'band.griffePause'); }
function bdUeben(){ bdFenster(t('band.ueben'),k=>{ const h=bdEl('div'); k.append(h); const bau=()=>{ h.textContent='';
  if(BD.Z){ const n=Math.max(0,BD.ck==null?0:BD.ck), p=BD.S.teile[BD.cs>=0&&BD.cs!=null?BD.S.segs[BD.cs].teil:0], T=bdTeilTakte(p), art=()=>!BD.loop?'aus':BD.loop.k0===BD.loop.k1&&BD.loop.k0===n?'takt':BD.loop.k0===T[0]&&BD.loop.k1===T[1]?'teil':'';
    bdZeileF(h,'bsLoop',t('band.loop'),[['aus',t('band.aus')],['takt',t('band.taktN',{n:n+1})],['teil',p.name]],art,v=>{ if(v==='aus') bdLoopAus(); else bdLoopSetze(...(v==='takt'?[n,n]:T)); bau(); });
    if(BD.loop){ const L=BD.T.length-1, V=[BD.loop.k0,BD.loop.k1], alle=()=>{ u1(); u2(); nachHalt('loop',()=>{ bdLoopSetze(...V); if(h.isConnected) $('#bsLoop').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',['aus','takt','teil'][i]===art())); }); }; const u1=bdZahlF(h,'bsVon',t('band.von'),'−','+',()=>t('band.taktN',{n:V[0]+1}),d=>{ V[0]=clamp(V[0]+d,0,L); V[1]=Math.max(V[1],V[0]); alle(); }), u2=bdZahlF(h,'bsBis',t('band.bis'),'−','+',()=>t('band.taktN',{n:V[1]+1}),d=>{ V[1]=clamp(V[1]+d,0,L); V[0]=Math.min(V[0],V[1]); alle(); }); } }
  let ut; const uz=bdZahlF(h,'bsTempo',t('band.tempo'),'−5','+5',bdProz,d=>{ bdRate(BD.rate+d*.05); uz(); ut(); }); ut=bdZeileF(h,'bsTempoW','',[.5,.75,.9,1].map(r=>[r,t('tempo.prozent',{p:fmtNum(r*100)})]),()=>BD.rate,r=>{ bdRate(r); uz(); });
  if(BD.Z){ bdZeileF(h,'bsKlick',t('band.klick'),[[false,t('band.aus')],[true,t('band.an')]],()=>!!bdE().klick,v=>{ bdSetze({klick:v}); if(BD.gain) bsPegelNeu(); bau(); });
    if(bdE().klick){ bdZeileF(h,'bsKlickMal',t('band.klickZaehlt'),[[.5,t('band.klickHalb')],[1,t('band.klickNormal')],[2,t('band.klickDoppelt')]],()=>BD.st.klickMal||1,bdKlickMal); bdZeileF(h,'bsVor',t('band.vorKurz'),[[true,t('band.einTakt')],[false,t('band.aus')]],()=>!!bdE().vor,v=>bdSetze({vor:v})); h.append(klickRegler(bdKlickProbe)); } }
  else { const b=bdEl('button','bzeile',t('band.anlegen')); b.onclick=()=>{ bdFensterZu(); bdHinweis(); }; h.append(bdEl('p','',t('band.hinweisZeiten')),b); }
  const m=bdEl('button','bzeile bmitt',t('band.metroOhne')); m.id='bsMetro'; m.onclick=()=>bdMetronom(null,false,bdUeben); h.append(m); }; bau(); }); }

// ---- Liedleiste: Blase über dem Finger ----
function bdBlase(x){ const b=$('#bBla'), W=$('#bWelle'); if(x==null||!BD.buf){ b.style.display='none'; return; } let s=bdZ(x); if(BD.Z){ const q=bbPos(BD.Z,x)+.004, g=q>=0&&BD.S.segs.find(z=>q<z.b+z.l); if(g) s=BD.S.teile[g.teil].name+', '+t('band.taktN',{n:Math.floor(q/BD.S.nb)+1})+(g.c?', '+bdName(g.c):''); } b.textContent=s; b.style.display='block'; const w=b.offsetWidth/2+6, B=W.clientWidth; b.style.left=clamp(x/bdEnde()*B,w-6,B-w+6)+W.offsetLeft+'px'; }

{ const an=(id,fn)=>$(id).addEventListener('click',fn); an('#bSicht',bdAnsicht); an('#bUeben',bdLoopKnopf);
  // Abkürzungen: lange auf „Ansicht“ = Tab an/aus, lange auf „Loop“ (oder Rechtsklick) = Fenster Loop, Tempo und Klick
  langDruck($('#bSicht'),()=>{ if(!spSpur()) return bdSag(t('tab.nochKeiner')); bdSetze({tab:!bdE().tab}); bdTabBild(); bdNeuBild(); bdSag(t('tab.knopf')+' '+spNamen()); }); { let zu=0; const auf=()=>{ if(Date.now()-zu<800) return; zu=Date.now(); bdSag(''); bdUeben(); }; langDruck($('#bUeben'),auf); $('#bUeben').addEventListener('contextmenu',e=>{ if(e.pointerType!=='touch') auf(); }); }
  // Laptop: Leertaste = Play/Pause
  document.addEventListener('keydown',e=>{ if(e.key!==' '||e.repeat||BD.v!=='spiel'||!$('#band').classList.contains('on')||$('#bFen').classList.contains('on')||$('#tuner').classList.contains('on')||document.querySelector('#hf.on,#hfBuch.on,#sheet.on')||BD.tipp||BD.auf||e.target.closest('input,textarea,select')) return; e.preventDefault(); $('#bPlay').click(); }); }
