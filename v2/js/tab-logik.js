// =================== Tab zu einer Band-Spur (Manu 25.12.): erkennen, in der Akkord-Ansicht bearbeiten, im Player zeigen ===================
// Gespeichert an der Spur: p.tab={v:1,klang,toene:[{t,m,s,f,art,la,lm,lk,lg,neu,echo,vk,vn,chk}],verb} – wandert in Stück- und Spur-Datei mit. t = Sekunden ab Spuranfang (Verschieben der Spur nimmt den Tab mit).
// la/lm/lk = Saite/Bund, Ton und Spielart, wie die App sie gesetzt hat. Weicht der Ton davon ab (oder neu:1), ist er von Hand geändert und bleibt beim Umstellen der Lage stehen.
// lg = Lage („gespielt um Bund …“), echo:1 = als Echo ausgeblendet, echo:2 = Echo, aber gezeigt.
// vk/vn/verb = verbundene Takte (js/verbunden.js), chk:1 = bernstein, bitte prüfen.
// CH.spur ist gesetzt, solange die Akkord-Ansicht eine Spur zeigt; dann schreibt NF nichts in die Akkord-Stücke, gelernt wird auch nichts.

// ---- Reine Logik (auch im Test ohne Browser) ----
const SP_OFFEN=[40,45,50,55,59,64];
var spOrte=m=>SP_OFFEN.map((o,s)=>({s,f:m-o})).filter(q=>q.f>=0&&q.f<=22);
// Saiten und Bünde zur Lage L: Handbereich L−1 bis L+3. Wenig Saitenwechsel, keine zwei Töne gleichzeitig auf einer Saite. N nach Zeit sortiert, n.ort = fest vorgegeben. Ergebnis: je Ton {s,f}
function spLege(N,L){ if(!N.length) return []; const K=N.map(n=>n.ort?[n.ort]:spOrte(n.m)), aus=q=>q.f<L-1?L-1-q.f:q.f>L+3?q.f-L-3:0, eig=q=>aus(q)+Math.abs(q.f-L-1)*.04; let v=K[0].map(eig); const W=[]; let ges=0;
  for(let i=1;i<N.length;i++){ const dt=N[i].t-N[i-1].t, nah=dt<1.2?1:.25, w=[]; v=K[i].map((q,j)=>{ let b=1e9; K[i-1].forEach((p,k)=>{ const c=(v[k]??0)+(dt<.04?(p.s===q.s?60:0):(Math.abs(p.s-q.s)*.35+Math.abs(p.f-q.f)*.1)*nah+(N[i].leg&&p.s!==q.s?5:0)); if(c<b){ b=c; w[j]=k; } }); return b+eig(q); }); W[i]=w; }
  let j=v.indexOf(Math.min(...v)); ges=v[j]; const E=[]; for(let i=N.length-1;i>=0;i--){ E[i]=K[i][j]; if(i) j=W[i][j]; } E.kosten=ges; return E; }
function spBesteLage(N){ let b=null; for(let L=1;L<=15;L++){ const k=spLege(N,L).kosten+N.length*.05*L; if(!b||k<b.k-1e-6) b={L,k}; } return b?b.L:5; }
// Anschlag oder Echo? Gemessen an Manus Testspur (25.12.): echte Anschläge springen um 16 dB und mehr an, Echos höchstens um 7,4 dB und sind rund 9 dB und mehr leiser als ihr Ton.
function spMass(x,sr,t,m){ const f0=440*2**((m-69)/12), lvl=(a,b)=>{ const i0=Math.max(0,Math.floor(a*sr)), n=Math.min(x.length,Math.floor(b*sr))-i0; if(n<64) return -90; let e=0, ws=0; for(let i=0;i<n;i++) ws+=.5-.5*Math.cos(2*Math.PI*i/(n-1)); for(let h=1;h<6;h++){ let re=0, im=0; const w=2*Math.PI*f0*h/sr; for(let i=0;i<n;i++){ const v=x[i0+i]*(.5-.5*Math.cos(2*Math.PI*i/(n-1))); re+=v*Math.cos(w*i); im+=v*Math.sin(w*i); } e+=(re*re+im*im)/ws/ws*4; } return 10*Math.log10(e+1e-12); };
  const hf=(a,b)=>{ const i0=Math.max(1,Math.floor(a*sr)), i1=Math.min(x.length,Math.floor(b*sr)); let e=0; for(let i=i0;i<i1;i++){ const d=x[i]-x[i-1]; e+=d*d; } return 10*Math.log10(e/Math.max(1,i1-i0)+1e-12); }; return {laut:lvl(t+.02,t+.1),an:hf(t-.005,t+.04)-hf(t-.05,t-.01)}; }
// Rohtöne aufräumen: Doppelte (gleicher Ton in 0,12 s) weg, Echos markieren, gebundene Töne (kein Anschlag, 1–2 Halbtöne) merken
function spOrdne(R,x,sr){ const N=[]; R.filter(n=>spOrte(n.m).length).sort((a,b)=>a.t-b.t).forEach(n=>{ if(!N.some(p=>p.m===n.m&&n.t-p.t<.12)) N.push({t:n.t,m:n.m}); }); const M=N.map(n=>spMass(x,sr,n.t,n.m)), Q=N.map((_,i)=>i);
  N.forEach((n,i)=>{ if(M[i].an>=10) return; for(let j=i-1;j>=0&&n.t-N[j].t<=.5;j--){ if(n.t-N[j].t<.15||![0,12,-12].includes(n.m-N[j].m)) continue; if(M[Q[j]].laut-M[i].laut>=8.5){ Q[i]=Q[j]; n.echo=1; break; } }
    if(!n.echo){ const p=N.slice(0,i).filter(q=>!q.echo).pop(); if(p&&n.t-p.t<.6&&Math.abs(n.m-p.m)<=2&&n.m!==p.m) n.leg=1; } }); return N; }
// Tab aus einer Datei: nur bekannte Felder, nur Zahlen im gültigen Bereich
function spPruef(T){ if(!T||!Array.isArray(T.toene)) return null; const z=(v,a,b)=>typeof v==='number'&&isFinite(v)&&v>=a&&v<=b; const L=T.toene.slice(0,5000).filter(n=>n&&z(n.t,-600,7200)&&z(n.s,0,5)&&z(n.f,0,24)).map(n=>{ const s=Math.round(n.s), f=Math.round(n.f), o={t:n.t,s,f,m:SP_OFFEN[s]+f,art:['pick','slide','h','p'].includes(n.art)?n.art:'pick'}; if(/^[0-5]\/\d{1,2}$/.test(n.la)) o.la=n.la; if(z(n.lm,0,127)) o.lm=n.lm; if(['pick','slide','h','p'].includes(n.lk)) o.lk=n.lk; if(z(n.lg,0,24)) o.lg=n.lg; if(n.neu) o.neu=1; if(n.echo===1||n.echo===2) o.echo=n.echo; if(/^[a-z0-9]{1,16}$/.test(n.vk)) o.vk=n.vk; if(n.vn) o.vn=1; if(n.chk) o.chk=1; return o; }), V=typeof vbLese==='function'?vbLese(T.verb):[]; return Object.assign({v:1,klang:String(T.klang||'').slice(0,40),toene:L},V.length?{verb:V}:{}); }

if(typeof module!=='undefined') module.exports={spOrte,spLege,spBesteLage,spMass,spOrdne,spPruef};
