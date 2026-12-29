// =================== Verbundene Takte (2.6, Manu 26.12.): „Takt 5 bis 8 ist wie Takt 1 bis 4“ ===================
// Dauerhaft verbunden. Nach einer Korrektur fragt die App, ob sie an den verbundenen Stellen auch gelten soll; ungefragt ändert sich nichts.
// CH.verb=[{id,soll:{k:Inhalt},orte:[{a,b,t:{k:Zeit},w:{k:1},h:[gehörte Zeiten]}]}] – eine Gruppe je Takt. a/b = Blattzeiten, nicht Taktnummern: übersteht Tempo ÷2/×2, neue Nummern und Verschieben.
// e.vk = gemeinsame Kennung eines Tons/Akkords an allen Stellen, e.vn = bewusst nur hier. w = Kennungen, die an diesem Ort abweichen dürfen (Variation, wird nie überschrieben).
// Weicht ein Ort vom gemeinsamen Inhalt (soll) ab, ohne in w zu stehen, ist die Frage offen. Das steht in den Daten selbst, übersteht also auch Neuladen.
CH.verb=[];
const VB={frage:null,ab:0,alt:new Map(),vor:null,tm:0};
const VB_TOL=.02, VB_R=.36; // R: höchstens so viele Schläge darf ein gehörter Anschlag neben der erwarteten Stelle liegen
const vbKopie=V=>JSON.parse(JSON.stringify(V||[]));
const vbNr=()=>Math.random().toString(36).slice(2,9);
// Aus Datei oder Speicher: nur Gültiges, Zeiten um d verschoben
function vbLese(V,d){ d=d||0; const z=x=>typeof x==='number'&&isFinite(x), ok=k=>/^[a-z0-9]{1,16}$/.test(k); if(!Array.isArray(V)) return []; const L=[];
  V.slice(0,2000).forEach(g=>{ if(!g||typeof g.soll!=='object'||!g.soll||!Array.isArray(g.orte)) return; const soll={}; Object.keys(g.soll).forEach(k=>{ if(ok(k)) soll[k]=String(g.soll[k]).slice(0,80); });
    const orte=g.orte.filter(o=>o&&z(o.a)&&z(o.b)&&o.b>o.a).map(o=>{ const t={}, w={}; Object.keys(o.t||{}).forEach(k=>{ if(ok(k)&&z(o.t[k])) t[k]=o.t[k]+d; }); Object.keys(o.w||{}).forEach(k=>{ if(ok(k)) w[k]=1; }); return {a:o.a+d,b:o.b+d,t,w,h:(Array.isArray(o.h)?o.h:[]).filter(z).slice(0,400).map(x=>x+d)}; });
    if(orte.length>1) L.push({id:String(g.id||vbNr()).slice(0,20),soll,orte}); }); return L; }
// Für die Datei: auf Zehntel-Millisekunden, Zeiten ab d
function vbRaus(d){ const r=x=>Math.round((x-(d||0))*1e4)/1e4; return CH.verb.map(g=>({id:g.id,soll:g.soll,orte:g.orte.map(o=>({a:r(o.a),b:r(o.b),t:Object.fromEntries(Object.entries(o.t).map(([k,x])=>[k,r(x)])),w:o.w,h:o.h.map(r)}))})); }

// ---- Vergleichen ----
const vbInhalt=e=>e.type==='note'?['n',e.s,e.f,e.art||'pick'].join(','):[e.type,e.r,e.qi??'',e.bass??'',(e.f||[]).join('.')].concat(e.nm||[]).join(',');
const vbZaehlt=e=>!(CH.spur&&e.echo&&!spFest(e)); // gezeigte Echos einer Band-Spur gehören nicht zum Inhalt
const vbDrin=(o,ev)=>ev.filter(e=>e.t>=o.a-VB_TOL&&e.t<o.b-VB_TOL&&vbZaehlt(e));
// Was ist an diesem Ort anders als gemeinsam festgelegt?
function vbAnders(g,o,ev){ const D={neu:[],weg:[],inhalt:[],zeit:[]}, da=new Set(); vbDrin(o,ev).forEach(e=>{ if(e.vn) return; if(!e.vk||g.soll[e.vk]==null||da.has(e.vk)){ D.neu.push(e); return; } da.add(e.vk); if(o.w[e.vk]) return;
    if(vbInhalt(e)!==g.soll[e.vk]) D.inhalt.push(e); else if(o.t[e.vk]!=null&&Math.abs(e.t-o.t[e.vk])>VB_TOL) D.zeit.push(e); });
  for(const k in g.soll) if(!da.has(k)&&!o.w[k]) D.weg.push(k); D.n=D.neu.length+D.weg.length+D.inhalt.length+D.zeit.length; return D; }
const vbSig=D=>[D.neu.map(e=>e.t.toFixed(2)+vbInhalt(e)),D.weg,D.inhalt.map(e=>e.vk+vbInhalt(e)),D.zeit.map(e=>e.vk+e.t.toFixed(2))].join('|');
// Überall gleich geändert (z. B. „im ganzen Stück ändern“) oder niemand mehr da, den es betrifft: ohne Frage merken
function vbGlatt(){ CH.verb.forEach(g=>{ const O=g.orte.map(o=>{ const m=new Map(); vbDrin(o,CH.ev).forEach(e=>{ if(e.vk&&!e.vn) m.set(e.vk,e); }); return {o,m}; });
    for(const k of Object.keys(g.soll)){ const B=O.filter(x=>!x.o.w[k]); if(!B.length) continue; const E=B.map(x=>x.m.get(k)); if(E.every(e=>!e)){ vbStreiche(g,k); continue; } if(E.some(e=>!e)) continue;
      const s=vbInhalt(E[0]); if(E.every(e=>vbInhalt(e)===s)) g.soll[k]=s; if(E.every((e,i)=>B[i].o.t[k]==null||Math.abs(e.t-B[i].o.t[k])>VB_TOL)) E.forEach((e,i)=>B[i].o.t[k]=e.t); } }); }
// Aus dem gemeinsamen Inhalt nehmen; wo er als Variation noch steht, gehört er ab jetzt nur dorthin
function vbStreiche(g,k){ delete g.soll[k]; g.orte.forEach(o=>{ vbDrin(o,CH.ev).forEach(e=>{ if(e.vk===k) e.vn=1; }); delete o.w[k]; delete o.t[k]; }); }
// Zeiten bzw. alles so annehmen, wie es jetzt ist, ohne Frage (nach „Ausrichten“ und nach einer neuen Erkennung)
function vbAnnehmen(nurZeit){ CH.verb.forEach(g=>g.orte.forEach(o=>{ const D=vbAnders(g,o,CH.ev); D.zeit.forEach(e=>o.t[e.vk]=e.t); if(nurZeit) return; vbNurHier(o,D); })); }
function vbNurHier(o,D){ D.neu.forEach(e=>{ e.vn=1; }); D.weg.forEach(k=>o.w[k]=1); D.inhalt.concat(D.zeit).forEach(e=>{ o.w[e.vk]=1; o.t[e.vk]=e.t; }); }
const vbOffen=(ev,V)=>V.some(g=>g.orte.some(o=>vbAnders(g,o,ev).n));

// ---- Takte und Namen ----
const vbTakt=(o,B)=>{ const m=(o.a+o.b)/2, i=B.findIndex(b=>m<b.b); return i<0?B.length:i+1; };
function vbListe(N){ N=[...new Set(N)].sort((a,b)=>a-b); const R=[]; N.forEach(n=>{ const l=R[R.length-1]; if(l&&n===l[1]+1) l[1]=n; else R.push([n,n]); }); const T=R.flatMap(([a,b])=>b>a+1?[t('verb.bis',{a,b})]:b>a?[String(a),String(b)]:[String(a)]); return T.length>1?t('verb.und',{a:T.slice(0,-1).join(', '),b:T[T.length-1]}):T[0]||''; }
const vbBereich=(k,n)=>n>1?t('verb.strich',{a:k+1,b:k+n}):String(k+1);
// Zu Takt i: welche Takte sind mit ihm verbunden? (auch nach Tempo ÷2/×2, darum über die Stelle innerhalb des Orts)
function vbPartner(i,B){ const bb=B[i], m=(bb.a+bb.b)/2, N=[]; CH.verb.forEach(g=>{ const o=g.orte.find(o=>m>=o.a&&m<o.b); if(!o) return; const fr=(m-o.a)/(o.b-o.a); g.orte.forEach(q=>{ if(q===o) return; const mq=q.a+fr*(q.b-q.a), k=B.findIndex(b=>mq<b.b); if(k>=0&&k!==i) N.push(k+1); }); }); return [...new Set(N)].sort((a,b)=>a-b); }
// Kettchen unter der Taktnummer, nur solange „Ändern“ an ist (Manu 26.12.: keine Linie, beim Spielen und Lesen nichts)
function vbZeichen(bi,B,x,y,w,fs){ if(!CH.edm||!CH.verb.length) return ''; const N=vbPartner(bi,B); if(!N.length) return ''; const k=fs/20, max=Math.max(1,Math.floor((w-fs*2)/(fs*.62))); let s='= '+N.join(', '); if(s.length>max){ let q=N.length; do{ q--; s='= '+N.slice(0,q).join(', ')+' …'; } while(q>1&&s.length>max); if(s.length>max) s=''; }
  return `<g class="vkette" pointer-events="none"><g transform="translate(${x.toFixed(1)} ${(y-fs*.95).toFixed(1)}) scale(${k.toFixed(3)})" fill="none" stroke="var(--acc)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a3.500 3.500 0 0 0 5 0l4-4a3.500 3.500 0 0 0-5-5l-.5.5"/><path d="M14 10a3.500 3.500 0 0 0-5 0l-4 4a3.500 3.500 0 0 0 5 5l.5-.5"/></g><text x="${(x+fs*1.35).toFixed(1)}" y="${y.toFixed(1)}" font-size="${fs.toFixed(1)}" fill="var(--acc)">${s}</text></g>`; }

// ---- Ans Gehörte anpassen ----
function vbGehoert(a,b,extra){ const L=voxOnsets().concat(plAnschlaege(),extra||[]).filter(x=>x>=a&&x<=b).sort((x,y)=>x-y); return L.filter((x,i)=>!i||x-L[i-1]>.04); }
const vbHeard=E=>[...new Set(E.filter(e=>!e.vk&&(e.tr!=null||!e.added)).map(e=>e.tr??e.t))]; // was die App dort selbst gehört hat
// Sitzt der Anschlag fast auf dem Raster, gilt das Raster (wie beim Ziehen, snapAkkord). In einer Band-Spur stehen alle Töne, wie sie gespielt sind.
function vbRast(x,soll){ if(CH.spur||!CH.grids.length) return x; const r=snapT(x,2); if(Math.abs(r-x)<=.05) return r; if(Math.abs(x-soll)<=.05&&[4,3].some(d=>Math.abs(snapT(soll,d)-soll)<.012)) return soll; const q=[snapT(x,4),snapT(x,3)].sort((a,b)=>Math.abs(a-x)-Math.abs(b-x))[0]; return Math.abs(q-x)<=.03?q:x; }
const vbName=e=>e.type==='note'?'n'+e.m:'c'+e.r;
// Gruppen der Vorlage (gleichzeitig Angeschlagenes) der Reihe nach den Anschlägen am Ziel zuordnen: jeder höchstens einmal, Reihenfolge bleibt.
// Ein Durchgang liegt manchmal einen halben oder ganzen Schlag neben dem Taktstrich, darum wird ein Versatz um ±½ und ±1 Schlag mitgesucht (±1 seit 2.6.2, gemessen an den Strophen von „don’t“).
// Nur soweit die Töne dann noch in einem Takt des Blatts liegen, sonst wären sie unsichtbar.
function vbLege(G,Z,T,E){ const nurAkk=g=>!!CH.stk&&g.L.every(x=>x.e.type!=='note'); if(G.every(nurAkk)) T=[]; /* Band-Stück: Akkorde liegen musikalisch, nicht auf dem Schlagzeug */ const nb=Z[0].g.beats, zeit=p=>{ let i=Math.floor(p/nb+1e-6); i=clamp(i,0,Z.length-1); const b=Z[i]; return b.a+(p-i*nb)/nb*(b.b-b.a); }, pos=x=>{ let i=Z.findIndex(b=>x<b.b); if(i<0) i=Z.length-1; return i*nb+(x-Z[i].a)/(Z[i].b-Z[i].a)*nb; };
  const O=T.map(x=>({t:x,p:pos(x),n:new Set(E.filter(e=>Math.abs((e.tr??e.t)-x)<.09).map(vbName))})), N=G.length, M=O.length;
  const lauf=v=>{ const C=[new Float64Array(M+1)], W=[]; for(let i=1;i<=N;i++){ const g=G[i-1], c=C[i]=new Float64Array(M+1), w=W[i]=new Uint8Array(M+1), a=Math.floor(g.p/nb+1e-6)*nb; c[0]=i; for(let j=1;j<=M;j++){ let k=c[j-1], q=1; if(C[i-1][j]+1<k){ k=C[i-1][j]+1; q=2; } const x=O[j-1].p-v, d=Math.abs(x-g.p); // nur Anschläge im selben Takt
          if(d<=VB_R&&x>=a-.15&&x<a+nb-.05){ let y=C[i-1][j-1]+d/VB_R*d/VB_R; if(g.n.some(s=>O[j-1].n.has(s))) y-=.6; if(y<k){ k=y; q=3; } } c[j]=k; w[j]=q; } }
    const m=new Array(N).fill(-1); let i=N, j=M; while(i>0){ if(!j||W[i][j]===2){ i--; continue; } if(W[i][j]===3){ m[i-1]=j-1; i--; } j--; } return {k:C[N][M]+(v?3:0),m,v}; };
  const R=sheetGrids().map(g=>[g.lines[0],gridBis(g)]), geht=v=>!v||[G[0],G[N-1]].every(g=>{ const x=zeit(g.p+v); return R.some(q=>x>=q[0]-1e-3&&x<q[1]-.03); }), best=[0,-.5,.5,-1,1].filter(geht).map(lauf).reduce((a,b)=>b.k<a.k-1e-9?b:a), v=best.v; let vor=-1e9;
  G.forEach((g,i)=>{ const s=zeit(g.p+v), i0=Math.floor(g.p/nb+1e-6), a=zeit(i0*nb+v), e=zeit((i0+1)*nb+v)-VB_TOL-.01, o=best.m[i]>=0&&!nurAkk(g)?O[best.m[i]].t:null; let x=o!=null?vbRast(o,s):s; if(x<vor+.02&&o!=null) x=o; g.t=clamp(Math.max(x,vor+.02),CH.spur?a-.15*(e-a)/nb:a,Math.max(a,e)); /* Band-Spur: ein zu früh gespielter erster Ton bleibt, wo er ist */ g.fehlt=o==null&&!nurAkk(g); vor=g.t; }); return {v,zeit}; }
// Einzelner Ton/Akkord von Ort A nach B: zwischen seinen Nachbarn, dort auf den gehörten Anschlag
function vbZeitFuer(x,A,B){ if(CH.stk&&x.type!=='note'){ const q=bbPos(BD.Z,x.t)-bbPos(BD.Z,A.a)+bbPos(BD.Z,B.a), r=Math.round(q*2)/2; return {t:bbZeit(BD.Z,Math.abs(q-r)<.12?r:q)}; } const beat=(B.b-B.a)/(vbSchlaege(B)||4), D=vbDrin(B,CH.ev), at=k=>D.find(e=>e.vk===k), F=vbDrin(A,CH.ev).filter(e=>e!==x&&e.vk&&!e.vn&&at(e.vk)); const zu=F.find(e=>Math.abs(e.t-x.t)<.03); if(zu) return {t:at(zu.vk).t};
  let l=[A.a,B.a], r=[A.b,B.b]; F.forEach(e=>{ const q=[e.t,at(e.vk).t]; if(e.t<x.t&&q[1]>=l[1]) l=q; }); F.forEach(e=>{ const q=[e.t,at(e.vk).t]; if(e.t>x.t&&e.t<r[0]&&q[1]>l[1]) r=q; });
  const s=l[1]+(r[0]-l[0]>1e-6?(x.t-l[0])/(r[0]-l[0])*(r[1]-l[1]):0), von=l[0]===A.a?B.a-.05:l[1]+.04, bis=r[0]===A.b?B.b-.05:r[1]-.04, H=vbGehoert(von,bis,B.h); let o=null, bd=Math.min(VB_R*beat,.3); H.forEach(h=>{ const d=Math.abs(h-s); if(d<bd){ bd=d; o=h; } });
  if(o!=null) return {t:clamp(vbRast(o,s),B.a,B.b-VB_TOL-.01)}; const q=CH.spur||!CH.grids.length?s:snapT(s,4); return {t:clamp(Math.abs(q-s)<=.06?q:s,B.a,B.b-VB_TOL-.01),fehlt:vbKlang(B.a,B.b)}; }
const vbSchlaege=o=>{ const m=(o.a+o.b)/2, b=sheetBars().find(b=>m<b.b); return b?b.g.beats*(o.b-o.a)/(b.b-b.a):4; };
const vbKlang=(a,b)=>PL.src.some(s=>s.t0<b&&s.t0+s.n/s.sr>a)||(CH.onsets||[]).some(x=>x>=a&&x<b); // ohne Aufnahme gibt es nichts zu hören, also auch nichts zu prüfen
const vbPruefen=e=>{ e.chk=true; e.chkWhy=t('verb.keinAnschlag'); };
function vbNeuer(e,x){ const n=JSON.parse(JSON.stringify(e)); ['tr','learned','lid','eid','part','abPass','ab','chk','chkWhy','echo','la','lm','lk','lg','orig','origM','sid'].forEach(k=>delete n[k]); if(n.type!=='note') Object.assign(n,{orig:null,cn:null,pf:null}); return Object.assign(n,{t:x,edited:true,added:true}); }
const VB_FELD=['type','s','f','m','key','art','r','qi','bass','voiSet','vi','nm','roh','rk','an'];
function vbInhaltNach(e,z){ VB_FELD.forEach(k=>{ if(e[k]===undefined) delete z[k]; else z[k]=Array.isArray(e[k])?e[k].slice():e[k]; }); if(z.type!=='note'){ z.cn=null; z.pf=null; } z.edited=true; }

// ---- Verbinden: n Takte ab Takt z sind wie die n Takte ab Takt q (0 = erster) ----
function vbVerbinde(z,q,n){ const B=sheetBars(), Z=B.slice(z,z+n), Q=B.slice(q,q+n); if(Z.length<n||Q.length<n||z<0||q<0) return {ok:0,txt:t('verb.gibtsNicht')}; if(z<q+n&&q<z+n) return {ok:0,txt:t('verb.ueberschneidet')};
  const nb=Q[0].g.beats; if(Q.concat(Z).some(b=>b.g.beats!==nb)) return {ok:0,txt:t('verb.taktart')};
  // Vorlage: schon verbundene Takte über ihren Ort (er kann einen halben Schlag versetzt liegen), sonst der Takt selbst
  const ort=b=>{ const m=(b.a+b.b)/2; for(const g of CH.verb) for(const o of g.orte) if(m>=o.a&&m<o.b&&Math.abs((o.b-o.a)-(b.b-b.a))<(b.b-b.a)*.3) return {g,o}; return null; };
  const V=Q.map(b=>{ const da=ort(b); return da||{g:null,o:{a:b.a,b:b.b,t:{},w:{},h:[]}}; }), weg=new Set(), L=[]; V.forEach((v,i)=>vbDrin(v.o,CH.ev).forEach(e=>{ if(!weg.has(e)){ weg.add(e); L.push({e,i,p:(i+clamp((e.t-v.o.a)/(v.o.b-v.o.a),0,.9999))*nb}); } }));
  if(!L.length) return {ok:0,txt:t('verb.leer',{t:vbBereich(q,n)})}; L.sort((a,b)=>a.p-b.p);
  const G=[]; L.forEach(x=>{ const l=G[G.length-1]; if(l&&x.p-l.p<.06&&x.i===l.i) l.L.push(x); else G.push({p:x.p,i:x.i,L:[x]}); }); G.forEach(g=>g.n=g.L.map(x=>vbName(x.e)));
  const a0=Z[0].a, e0=Z[n-1].b, beat=(e0-a0)/n/nb, nahe=CH.ev.filter(e=>e.t>=a0-beat*1.5&&e.t<e0+beat*1.5&&!e.vk&&!e.added&&vbZaehlt(e)), altH=CH.verb.flatMap(g=>g.orte.filter(o=>o.a<e0&&o.b>a0).flatMap(o=>o.h));
  const M=vbLege(G,Z,vbGehoert(a0-beat*1.4,e0+beat*1.4,vbHeard(nahe).concat(altH)),nahe), O=Z.map((b,i)=>({a:M.zeit(i*nb+M.v),b:M.zeit((i+1)*nb+M.v),t:{},w:{}}));
  // Raus muss alles, was an den Zielstellen steht; von Hand Korrigiertes nur nach Rückfrage. Reicht der Versatz in einen nicht gewählten Takt, fällt dort nur weg, was ein gehörter neuer Ton ersetzt
  const draussen=x=>x<a0-VB_TOL||x>=e0-VB_TOL, gleich=(x,e)=>e.type==='note'?x.type==='note'&&(x.s===e.s||x.m===e.m):x.type!=='note', da=CH.ev.filter(e=>draussen(e.t)&&vbZaehlt(e)&&!weg.has(e)); G.forEach(g=>{ const N=da.filter(e=>Math.abs(e.t-g.t)<beat*.3); g.aus=draussen(g.t)&&N.some(e=>g.L.some(x=>gleich(x.e,e)))&&(g.fehlt||!N.some(e=>g.n.includes(vbName(e)))); }); // aus: Im Nachbartakt steht dort schon etwas anderes, das bleibt
  O.forEach((o,i)=>{ const f=G.find(g=>g.i===i); if(f&&f.t<o.a){ o.a=f.t+.005; if(i) O[i-1].b=o.a; } }); const drin=G.filter(g=>!g.aus).map(g=>g.t); if(M.v>0) O[n-1].b=Math.min(O[n-1].b,Math.max(e0,...drin.map(x=>x+.05))); if(M.v<0) O[0].a=Math.max(O[0].a,Math.min(a0,...drin)); // in den Nachbartakt nur so weit wie nötig
  const ersetzt=e=>G.some(g=>!(g.fehlt&&draussen(g.t))&&g.L.some(x=>gleich(x.e,e))&&Math.abs(g.t-e.t)<beat*.3), rand=e=>draussen(e.t)&&!ersetzt(e), bleibt=[];
  const raus=new Set(CH.ev.filter(e=>e.t>=O[0].a-VB_TOL&&e.t<O[n-1].b-VB_TOL&&vbZaehlt(e)&&!weg.has(e)).filter(e=>{ if(!rand(e)) return true; bleibt.push(e); return false; })), hand=[...raus].filter(e=>CH.spur?spFest(e)&&!e.vk:(e.edited||e.added)&&(!e.vk||e.vn)).length;
  if(hand&&!confirm(t(hand>1?'verb.handFrage':'verb.handFrage1',{n:hand,t:vbBereich(z,n)}))) return {ok:0,txt:t('verb.nichts'),still:1};
  snap(); const eng=vbPlatz(O,V); O.forEach(o=>o.h=vbHeard([...raus].filter(e=>e.t>=o.a-VB_TOL&&e.t<o.b)).concat(altH.filter(x=>x>=o.a-.05&&x<o.b)).sort((x,y)=>x-y));
  const klang=vbKlang(a0,e0), neu=[]; let fehlt=0; V.forEach((v,i)=>{ let g=v.g&&CH.verb.includes(v.g)?v.g:null; if(!g){ g={id:vbNr(),soll:{},orte:[v.o]}; CH.verb.push(g); const E=vbDrin(v.o,CH.ev).filter(e=>weg.has(e)); v.o.h=vbHeard(E); E.forEach(e=>{ delete e.vn; e.vk=vbNr(); g.soll[e.vk]=vbInhalt(e); v.o.t[e.vk]=e.t; }); } O[i].w=Object.assign({},v.o.w); g.orte.push(O[i]); });
  G.forEach(g=>{ g.L.forEach(({e,i,p})=>{ if(!CH.ev.includes(e)) return; if(g.aus){ if(e.vk) O[i].w[e.vk]=1; return; } const x=clamp(g.t+(CH.spur?(p-g.p)*beat:0),O[i].a-.01,O[i].b-VB_TOL-.01), k=vbNeuer(e,x); if(g.fehlt&&klang){ vbPruefen(k); fehlt++; } if(k.vk&&!k.vn) O[i].t[k.vk]=x; neu.push(k); }); });
  // Liedteil-Namen („Refrain 2“) bleiben an ihrer Stelle
  [...raus].filter(e=>e.part||e.abPass!=null).forEach(e=>{ let b=null, bd=beat*.8; neu.forEach(k=>{ const d=Math.abs(k.t-e.t); if(k.type!=='note'&&d<bd){ bd=d; b=k; } }); if(b){ if(e.part) b.part=e.part; if(e.abPass!=null) b.abPass=e.abPass; } });
  bleibt.forEach(e=>{ if(O.some(o=>vbDrin(o,[e]).length)){ delete e.vk; e.vn=1; } }); CH.ev=CH.ev.filter(e=>!raus.has(e)).concat(neu).sort((a,b)=>a.t-b.t); eng.forEach(([g,o])=>vbNurHier(o,vbAnders(g,o,CH.ev))); vbGlatt(); CH.stripKey=''; CH.key=''; undoUI(); return {ok:1,n:neu.length,fehlt,v:M.v,txt:t('verb.fertig',{a:vbBereich(z,n),b:vbBereich(q,n)})+(M.v?', '+t(M.v===.5?'verb.halbSpaeter':M.v===-.5?'verb.halbFrueher':M.v>0?'verb.spaeter':'verb.frueher'):'')+(fehlt?' · '+t(fehlt>1?'verb.pruefen':'verb.pruefen1',{n:fehlt}):'')}; }
// Orte dürfen sich nie überlappen (Versatz um ½ Schlag, Taktstriche an der Nahtstelle zweier Aufnahmen): Neues geht vor, ein Nachbar wird gekürzt, größtenteils Verdecktes fällt aus seiner Gruppe. Gibt die gekürzten zurück
function vbPlatz(O,V){ const alt=V.filter(v=>v.g).map(v=>v.o), N=O.concat(V.filter(v=>!v.g).map(v=>v.o)), eng=[], lap=(o,n)=>Math.min(o.b,n.b)-Math.max(o.a,n.a), kurz=(o,n)=>{ if(o.a<n.a) o.b=Math.min(o.b,n.a); else o.a=Math.max(o.a,n.b); }; const S=N.concat(alt).sort((a,b)=>a.a-b.a); S.forEach((o,i)=>{ const n=S[i+1]; if(n&&n.a<o.b){ if(N.includes(o)) o.b=n.a; else n.a=o.b; } });
  CH.verb.forEach(g=>{ g.orte=g.orte.filter(o=>{ if(alt.includes(o)) return true; const T=N.filter(n=>lap(o,n)>VB_TOL); if(!T.length) return true; if(T.some(n=>lap(o,n)>(o.b-o.a)*.4||(n.a>o.a&&n.b<o.b))){ vbDrin(o,CH.ev).forEach(e=>{ delete e.vk; delete e.vn; }); return false; } T.forEach(n=>kurz(o,n)); eng.push([g,o]); return true; }); }); vbAufraeumen(); return eng.filter(([g,o])=>CH.verb.includes(g)); }
// Orte an diesen Zeiten aus ihren Gruppen nehmen; bleibt einer allein, ist die Verbindung weg. Die Töne bleiben stehen.
function vbLoese(mitten){ let n=0; CH.verb.forEach(g=>{ g.orte=g.orte.filter(o=>{ if(!mitten.some(m=>m>=o.a&&m<o.b)) return true; n++; vbDrin(o,CH.ev).forEach(e=>{ delete e.vk; delete e.vn; }); return false; }); }); vbAufraeumen(); return n; }
function vbAufraeumen(){ CH.verb=CH.verb.filter(g=>{ if(g.orte.length>1) return true; g.orte.forEach(o=>vbDrin(o,CH.ev).forEach(e=>{ delete e.vk; delete e.vn; })); return false; }); }
function vbLoeseTakte(K){ const B=sheetBars(), M=[]; K.forEach(i=>{ const b=B[i]; if(b) CH.verb.forEach(g=>g.orte.forEach(o=>{ const m=(o.a+o.b)/2, mb=(b.a+b.b)/2; if((m>=b.a&&m<b.b)||(mb>=o.a&&mb<o.b)) M.push(m); })); }); if(!M.length) return {ok:0,txt:t('verb.keine')}; snap(); vbLoese(M); CH.stripKey=''; undoUI(); edUI(); return {ok:1,txt:t('verb.geloest',{t:vbListe(K.map(i=>i+1))})}; }
// Ganze Takte verschoben: Die Verbindung wandert mit, was am Ziel verbunden war, ist ersetzt. zu(p) = neue Zeit zur alten
function vbWandert(O,zu){ const alt=CH.verb.flatMap(g=>g.orte).filter(o=>!O.includes(o)); O.forEach(o=>{ o.a=zu(o.a); o.b=zu(o.b); o.h=[]; vbDrin(o,CH.ev).forEach(e=>{ if(e.vk&&o.t[e.vk]!=null) o.t[e.vk]=e.t; }); }); const M=O.map(o=>(o.a+o.b)/2), weg=alt.filter(o=>M.some(m=>m>=o.a&&m<o.b)); if(weg.length){ CH.verb.forEach(g=>g.orte=g.orte.filter(o=>!weg.includes(o))); vbAufraeumen(); } }

// ---- Nachfrage ----
const vbStumm=()=>!!(ED.ev||CH.edm||CH.mic||DR.active||swFest()); // gesperrt: nichts fragen, nichts angleichen
function vbPlan(){ if(!CH.verb.length&&!VB.frage) return; clearTimeout(VB.tm); VB.tm=setTimeout(vbPruef,40); }
function vbPruef(){ if(vbStumm()){ VB.frage=null; return vbFrageUI(); } if(CH.verb.length) vbGlatt(); const F=[], neu=new Map(); CH.verb.forEach(g=>{ const P=[]; g.orte.forEach(o=>{ const D=vbAnders(g,o,CH.ev); if(!D.n) return; const s=vbSig(D); neu.set(o,s); P.push({g,o,D,frisch:VB.alt.get(o)!==s}); }); if(P.length) F.push(P.find(p=>p.frisch)||P[0]); }); VB.alt=neu;
  const L=[]; F.forEach(p=>{ p.ziel=p.g.orte.filter(o=>o!==p.o&&vbBetrifft(p,o)); if(p.ziel.length) L.push(p); else vbUebernimm([p]); }); vbAufraeumen(); VB.frage=L.length?L:null; vbFrageUI(); }
// Gibt es an diesem Ort etwas zu übernehmen? Variationen bleiben, wie sie sind
const vbBetrifft=(p,o)=>p.D.neu.length>0||p.D.weg.some(k=>!o.w[k])||p.D.inhalt.concat(p.D.zeit).some(e=>!o.w[e.vk]);
function vbFrageUI(){ const F=VB.frage, el=$('#cverb'); el.classList.toggle('on',!!F); if(!F) return; const B=sheetBars(), s=t('verb.frage',{a:vbListe(F.map(p=>vbTakt(p.o,B))),b:vbListe(F.flatMap(p=>p.ziel.map(o=>vbTakt(o,B))))}); if($('#cverbTxt').textContent!==s) $('#cverbTxt').textContent=s; }
// Änderungen eines Orts zum gemeinsamen Inhalt machen und an die anderen Orte bringen
function vbUebernimm(F){ let fehlt=0; const hat=(q,k)=>vbDrin(q,CH.ev).find(e=>e.vk===k&&!e.vn), pruef=(e,z)=>{ if(z.fehlt){ vbPruefen(e); fehlt++; } }; F.forEach(({g,o,D,ziel})=>{
    D.weg.forEach(k=>{ const raus=new Set(ziel.filter(q=>!q.w[k]).map(q=>hat(q,k))); CH.ev=CH.ev.filter(e=>!raus.has(e)); vbStreiche(g,k); });
    D.inhalt.concat(D.zeit).forEach(e=>{ const k=e.vk, bewegt=o.t[k]!=null&&Math.abs(e.t-o.t[k])>VB_TOL, neu=vbInhalt(e)!==g.soll[k]; g.soll[k]=vbInhalt(e); ziel.forEach(q=>{ const z=!q.w[k]&&hat(q,k); if(!z) return; if(neu) vbInhaltNach(e,z); if(bewegt){ const n=vbZeitFuer(e,o,q); z.t=q.t[k]=n.t; z.edited=true; pruef(z,n); } }); o.t[k]=e.t; });
    D.neu.sort((a,b)=>a.t-b.t).forEach(e=>{ e.vk=vbNr(); g.soll[e.vk]=vbInhalt(e); o.t[e.vk]=e.t; ziel.forEach(q=>{ const n=vbZeitFuer(e,o,q), beat=(q.b-q.a)/vbSchlaege(q), da=vbAnders(g,q,CH.ev).neu.find(x=>vbInhalt(x)===vbInhalt(e)&&Math.abs(x.t-n.t)<beat*.4); // dort schon von Hand gesetzt: nicht doppeln
        if(da){ da.vk=e.vk; q.t[e.vk]=da.t; return; } const x=vbNeuer(e,n.t); pruef(x,n); CH.ev.push(x); q.t[e.vk]=n.t; }); }); }); CH.ev.sort((a,b)=>a.t-b.t); return fehlt; }
// Korrektur und Übertragung sind ein Rückgängig-Schritt: zurück bis zum letzten Stand ohne offene Frage, höchstens bis zum Öffnen des Felds
function vbUndo(){ let i=UNDO.length-1; const ab=Math.min(VB.ab,UNDO.length); while(i>=ab&&vbOffen(UNDO[i].ev,UNDO[i].verb||[])) i--; if(i>=ab&&i>=0) UNDO.length=i+1; else snap(); REDO.length=0; undoUI(); }
function vbAntwort(ja){ const F=VB.frage; if(!F) return null; const B=sheetBars(), b=vbListe(F.flatMap(p=>p.ziel.map(o=>vbTakt(o,B)))); let s; if(ja){ vbUndo(); const n=vbUebernimm(F); s=t('verb.uebernommen',{t:b})+(n?' · '+t(n>1?'verb.pruefen':'verb.pruefen1',{n}):''); } else { F.forEach(p=>vbNurHier(p.o,p.D)); s=t('verb.variation',{t:vbListe(F.map(p=>vbTakt(p.o,B)))}); }
  VB.frage=null; vbFrageUI(); CH.stripKey=''; CH.key=''; cMsg(s); return s; }

// ---- Knöpfe unter „Ändern“ ----
const vbWahl=()=>{ const B=sheetBars(); return B.map((b,i)=>CH.selBars.has(b.a.toFixed(3))?i:-1).filter(i=>i>=0); };
const vbGanze=()=>CH.selBars.size>0&&selList().every(e=>CH.selBars.has(sheetBarKey(e.t)));
// Ähnlichste Stelle als Vorschlag für die Vorlage (gleicher Vergleich wie „Auf alle ähnlichen“)
function vbVorschlag(z,n){ const B=sheetBars(), nb=B[0].g.beats, F=B.map((_,k)=>{ const f=barFeat(k,B); return f?f.F:[]; }); let b=null; for(let s=0;s+n<=B.length;s++){ if(s<z+n&&z<s+n) continue; let sum=0, m=0; for(let i=0;i<n;i++) for(let j=0;j<nb;j++){ const x=F[z+i][j], y=F[s+i][j]; if(x&&y){ sum+=cosv(x,y); m++; } } if(m>=Math.max(2,n*nb*.35)&&sum/m>=.8&&(!b||sum/m>b.w+.005)) b={k:s,n,w:sum/m}; } return b; }
function vbStart(){ const K=vbWahl(); if(!K.length) return cMsg(t('verb.erstWaehlen')); if(K.every(i=>vbPartner(i,sheetBars()).length)) { const r=vbLoeseTakte(K); return cMsg(r.txt); } if(K[K.length-1]-K[0]!==K.length-1) return cMsg(t('verb.amStueck'));
  VB.ziel={z:K[0],n:K.length}; VB.vor=vbVorschlag(K[0],K.length); ED.tgt='wie'; CH.stripKey=''; edUI(); if(VB.vor){ renderStrip(); vbZeige(VB.vor.k); } }
const vbZeige=k=>{ const el=document.querySelector(`#cstrip [data-barno="${k}"]`), r=el&&el.getBoundingClientRect(), c=$('#cbody').getBoundingClientRect(); if(r&&(r.top<c.top+120||r.bottom>c.bottom)) el.scrollIntoView({block:'center',behavior:'smooth'}); };
function vbMit(q){ const {z,n}=VB.ziel, r=vbVerbinde(z,q,n); if(r.ok||r.still){ ED.tgt=null; VB.vor=null; CH.sel.clear(); CH.selBars.clear(); } CH.stripKey=''; edUI(); if(r.ok){ renderStrip(); vbZeige(z); } cMsg(r.txt+(r.ok?' · '+t('verb.zurueck'):'')); return r; }
function vbTipp(x){ const B=sheetBars(), k=B.findIndex(b=>x<b.b-1e-6); if(k>=0) vbMit(k); }
$('#cedWie').addEventListener('click',vbStart); $('#cedVor').addEventListener('click',()=>VB.vor&&vbMit(VB.vor.k)); $('#cedWieX').addEventListener('click',()=>{ ED.tgt=null; VB.vor=null; CH.stripKey=''; edUI(); });
$('#cverbJa').addEventListener('click',()=>vbAntwort(true)); $('#cverbNein').addEventListener('click',()=>vbAntwort(false));
{ const u=edUI; edUI=function(){ u.apply(this,arguments); const wie=ED.tgt==='wie', B=$('#cedbar'), an=CH.edm&&!ED.tgt&&!ED.prop&&vbGanze(); if(!wie) VB.vor=null; B.classList.toggle('wie',wie); if(wie) B.classList.remove('tgt'); $('#cedWie').hidden=!an;
    if(an){ const S=sheetBars(), K=vbWahl(); $('#cedWie').textContent=t(K.length&&K.every(i=>vbPartner(i,S).length)?'verb.loesen':'verb.gleichWie'); }
    if(wie){ $('#cedWieTxt').textContent=t('verb.vorlage',{t:vbBereich(VB.ziel.z,VB.ziel.n)}); $('#cedVor').hidden=!VB.vor; if(VB.vor) $('#cedVor').textContent=t('verb.takt',{t:vbBereich(VB.vor.k,VB.vor.n)}); } };
  const r=renderStrip; renderStrip=function(){ const k=CH.stripKey; r.apply(this,arguments); if(k!==CH.stripKey) vbPlan(); };
  const o=openEdit; openEdit=function(){ if(!ED.ev) VB.ab=Math.max(0,UNDO.length-(UNDO.length&&UNDO[UNDO.length-1].ev.length<CH.ev.length?1:0)); /* eben eingetragen: der Schritt gehört dazu */ const r=o.apply(this,arguments); if(VB.frage){ VB.frage=null; vbFrageUI(); } return r; }; const m=setEditMode; setEditMode=function(on){ if(on&&!CH.edm) VB.ab=UNDO.length; return m.apply(this,arguments); }; }

// ---- Sprache: „Takt 5 bis 8 ist genau wie Takt 1 bis 4“, „übernehmen“, „nur hier“, „Verbindung lösen“ ----
function vbTakte(x){ x=' '+x.trim()+' '; if(!/takt|ALLES/.test(x)) x=x.replace(/^ (?:der|die|den|ab|erste[nr]? )*(\d+)/,' takt $1'); const P=voxPos(x.trim()); if(!P) return null; const K=P.bars||(P.bar!=null?[P.bar]:null); return K&&K.length&&K[K.length-1]-K[0]===K.length-1?K:null; }
const VB_WIE=/ (?:(?:ist|sind|soll|sollen|sei|wird|klingt|klingen|spielt|spielen) )?(?:(?:ganz |genau |exakt |immer |auch |wieder |fast )*)(?:(?:gleich|genauso|genau so|dasselbe|das selbe|dieselben|die selben|derselbe|selbe|selben|gleiche|gleichen|identisch|identische|so) )?(?:sein |klingen )?(?:wie|mit) /;
function vbSprache(x){ const y=' '+x+' ';
  if(VB.frage&&!/LÖSCH|KOPIER|VERSCHIEB|MARKIER|PLAY|STOPP|LOOP|RÜCKGÄNGIG| bund | S\d /.test(y)&&(!/takt \d/.test(y)||/übernehm|übernimm| auch | nur /.test(y))){ if(/ (nur hier|hier nur|nur da|nur (?:in )?(?:diesem?|den|der|takt \d+)|nein|nicht|variation|lass(?:en)?|so lassen) /.test(y)) return {ok:1,txt:vbAntwort(false),nosnap:1}; if(/ (übernehmen|übernimm|übernehme|übernommen|ja|jawohl|jo|jup|ok|okay|klar|gerne|überall|auch dort|dort auch|auch da|da auch|ändern|passt) /.test(y)) return {ok:1,txt:vbAntwort(true),nosnap:1}; }
  if(!VB.frage&&/^ (?:ja )?(?:übernehmen|übernimm|übernehme|nur hier) $/.test(y)){ if(ED.prop&&!/hier/.test(y)){ $('#cedPropOk').click(); return {ok:1,txt:$('#cbanner').textContent,nosnap:1}; } return {ok:0,txt:t('verb.nichtsOffen'),nosnap:1}; }
  if(/ (?:verbindung(?:en)?|verbunden\w*|verknüpfung(?:en)?|kette|kettchen) /.test(y)&&/ (lösen|löse|löst|gelöst|auflösen|LÖSCH|auf|aufheben|trennen|trenne|weg|raus|aus|beenden|MARKWEG) /.test(y)||/ (entkoppeln|entkopple|trennen|trenne) /.test(y)){ const K=/ ALLES | alle /.test(y)?sheetBars().map((_,i)=>i):vbTakte(/takt/.test(y)?x:'')||vbWahl(); return K.length?vbLoeseTakte(K):{ok:0,txt:t('verb.welche')}; }
  const vb=/ (verbinde|verbinden|verbindet|verknüpfe|verknüpfen|kopple|koppeln) /.test(y); let z=y.replace(/ (verbinde|verbinden|verbindet|verknüpfe|verknüpfen|kopple|koppeln) /,' '); const m=VB_WIE.exec(z), gl=/ (gleich|dasselbe|identisch|gleiche|gleichen|selbe) /.test(y); if(!m){ return (vb||gl)&&(z.match(/takt \d/g)||[]).length>1?{ok:0,txt:t('verb.sagWie')}:null; } if(!vb&&!/wie $/.test(m[0])) return null;
  const Z=vbTakte(z.slice(0,m.index))||(/\d/.test(z.slice(0,m.index))?null:(k=>k.length&&k[k.length-1]-k[0]===k.length-1?k:null)(vbWahl())), Q=vbTakte(z.slice(m.index+m[0].length)); if(!Q) return vb||/takt/.test(z)?{ok:0,txt:t('verb.sagWie')}:null; if(!Z) return {ok:0,txt:t('verb.sagWie')};
  if(Q.length!==Z.length){ if(Q.length!==1) return {ok:0,txt:t('verb.ungleich',{a:vbBereich(Z[0],Z.length),n:Z.length,b:vbBereich(Q[0],Q.length),m:Q.length})}; if(!confirm(t('verb.meinst',{t:vbBereich(Q[0],Z.length)}))) return {ok:0,txt:t('verb.nichts')}; }
  return vbVerbinde(Z[0],Q[0],Z.length); }
