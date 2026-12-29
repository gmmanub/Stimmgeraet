// =================== Abspielen: Aufnahmen und geladene Mitschnitte, Balken läuft im Blatt mit (Roadmap A4) ===================
// Quellen: jede Aufnahme (Rohklang der Takterkennung) und jeder Abschnitt eines geladenen Mitschnitts, je mit Blattzeit t0 des ersten Samples.
// Uhr: die gemeinsame Taktquelle js/uhr.js (UHR): Blattzeit = Startzeit + (AudioContext-Zeit − Start − Ausgabe-Latenz) × Tempo. Tempo bleibt 1, bis die Zeitdehnung kommt (Loop/Langsamer: nächster Schritt).
const PL={loop:null,src:[],on:false,ctx:null,gain:null,nodes:[],startCtx:0,startT:0,pos:null,end:null,raf:0,follow:true,userT:0,rate:1,progScroll:0,hint:false};
function plAddJob(job){ if(!job||!job.n) return; const s={t0:job.t0,sr:job.sr,n:job.n,chunks:job.chunks,buf:null}; PL.src.push(s); PL.src.sort((a,b)=>a.t0-b.t0); return s; }
// Geladener Mitschnitt: Abschnitte aus der WAV (Int16) mit ihrer Blattzeit
function plFromCap(){ PL.src=PL.src.filter(s=>!s.cap); if(!CAP.n) return; const segs=(CAP.segs||[]).filter(x=>x&&x.ctxStart!=null&&x.offset!=null&&x.wavStart!=null).sort((a,b)=>a.wavStart-b.wavStart);
  segs.forEach((seg,k)=>{ const a=Math.round(seg.wavStart*CAP.sr), b=k+1<segs.length?Math.round(segs[k+1].wavStart*CAP.sr):CAP.n; if(b-a<CAP.sr*0.2) return;
    PL.src.push({cap:1,t0:seg.ctxStart+seg.offset,sr:CAP.sr,n:b-a,a,buf:null}); });
  PL.src.sort((x,y)=>x.t0-y.t0); }
function plSamples(s){ const x=new Float32Array(s.n); if(s.pcm){ for(let i=0;i<s.n;i++) x[i]=s.pcm[i]/32768; return x; } if(s.cap){ let o=0, i=0; for(const c of CAP.chunks){ const L=c.length; if(o+L>s.a){ const from=Math.max(0,s.a-o), to=Math.min(L,s.a+s.n-o); for(let j=from;j<to;j++) x[i++]=c[j]/32768; } o+=L; if(o>=s.a+s.n) break; } }
  else { let o=0; for(const c of s.chunks){ x.set(c.subarray(0,Math.min(c.length,s.n-o)),o); o+=c.length; if(o>=s.n) break; } } return x; }
// Zeitleiste: alle Quellen in einem Puffer (Lücken = Stille). Blattzeit = T0 + Pufferzeit. Bei 100 % unverfälscht abgespielt, Loop nahtlos über loopStart/loopEnd.
function plTL(){ const sig=PL.src.map(x=>x.t0.toFixed(3)+':'+x.n+':'+x.sr).join(','); if(PL.tl&&PL.tl.sig===sig) return PL.tl;
  const sr=PL.src[0].sr, T0=PL.src[0].t0, n=Math.ceil((plEndT()-T0)*sr)+1, d=new Float32Array(n);
  PL.src.forEach(x=>{ let y=plSamples(x); if(x.sr!==sr){ const r=x.sr/sr, m=Math.floor(y.length/r), z=new Float32Array(m); for(let i=0;i<m;i++){ const q=i*r, k=Math.floor(q), f=q-k; z[i]=y[k]*(1-f)+(y[k+1]||0)*f; } y=z; }
    const o=Math.max(0,Math.round((x.t0-T0)*sr)); d.set(y.subarray(0,Math.max(0,Math.min(y.length,n-o))),o); });
  PL.tl={sig,sr,T0,data:d,buf:null}; return PL.tl; }
function plTLBuf(tl){ if(!tl.buf){ const b=PL.ctx.createBuffer(1,tl.data.length,tl.sr); b.copyToChannel(tl.data,0); tl.buf=b; } return tl.buf; }
// Zeitdehnung ohne Tonhöhenänderung: Signalsmith Stretch (MIT, lib/signalsmith-stretch.js, siehe LIZENZEN.md) – erst geladen, wenn das Tempo ≠ 100 % ist
async function plStretch(tl){ if(!PL.ss){ const m=await import('../lib/signalsmith-stretch.js'); PL.ss=await m.default(PL.ctx); PL.ss.connect(PL.gain); }
  if(PL.ss.tlSig!==tl.sig){ PL.ss.dropBuffers(); await PL.ss.addBuffers([plResample(tl.data,tl.sr,PL.ctx.sampleRate)]); PL.ss.tlSig=tl.sig; } return PL.ss; }
// Die Zeitdehnung erwartet die Abtastrate des Browsers (sonst klingt es z. B. bei 48 kHz-Aufnahme und 44,1 kHz-Ausgabe 8 % zu tief)
function plResample(x,from,to){ if(Math.abs(from-to)<1) return x; const r=from/to, m=Math.floor(x.length/r), y=new Float32Array(m); for(let i=0;i<m;i++){ const q=i*r, k=Math.floor(q), f=q-k; y[i]=x[k]*(1-f)+(x[k+1]||0)*f; } return y; }
function plNow(){ if(!PL.on||!PL.ctx) return PL.pos; return UHR.jetzt(PL.looping&&PL.loop); }
function plEndT(){ let e=0; PL.src.forEach(s=>e=Math.max(e,s.t0+s.n/s.sr)); return e; }
function plFirstT(){ const s=PL.src[0]; if(!s) return 0; const e0=CH.ev.length?CH.ev[0].t:s.t0; return Math.max(s.t0,Math.min(e0-0.4,s.t0+s.n/s.sr)); }
// Start: markierte Takte → erster markierter; sonst die Stelle, an der zuletzt gestoppt wurde; sonst der Anfang
function plStartT(){ if(CH.sel.size){ let m=1e9; CH.sel.forEach(e=>m=Math.min(m,e.t)); const B=sheetBars(), bb=B.find(b=>m>=b.a-1e-3&&m<b.b); return bb&&CH.selBars.size?bb.a:m; }
  if(PL.pos!=null&&PL.pos<plEndT()-0.2) return PL.pos; return plFirstT(); }
function plUI(){ if(typeof cLeiUI==='function') cLeiUI(); ['#cplayb','#cedPlay'].forEach(id=>{ const b=$(id); if(!b) return; b.classList.toggle('on',PL.on); b.setAttribute('aria-pressed',PL.on?'true':'false'); 
  const p=Math.round((PL.rate||1)*100); b.innerHTML=(PL.on?'<svg viewBox="0 0 24 24"><path d="M8 5.5v13M16 5.5v13" stroke-width="3"/></svg>':'<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg>')+(p!==100?'<span class="plbadge">'+fmtNum(p)+'</span>':'');
  b.setAttribute('aria-label',(PL.on?tx('play.pause'):tx('play.knopf'))+(p!==100?' · '+tx('tempo.prozent',{p:fmtNum(p)}):'')); }); }
async function plPlay(t,end){ if(!PL.src.length) return cMsg('Nichts zum Abspielen · erst aufnehmen oder einen Mitschnitt laden'), false;
  plStop(true); if(t==null) t=plStartT(); const E=plEndT(); if(t>=E-0.05) t=plFirstT();
  if(!PL.ctx||PL.ctx.state==='closed'){ try{ PL.ctx=UHR.audio(); if(!PL.ctx) throw 0; PL.gain=PL.ctx.createGain(); PL.gain.connect(PL.ctx.destination); }catch(e){ PL.ctx=null; return cMsg('Abspielen geht in diesem Browser nicht'), false; } }
  try{ await PL.ctx.resume(); }catch(e){}
  const c=PL.ctx, tl=plTL(), rate=PL.rate||1, L=PL.loop&&t>=PL.loop.a-1e-3&&t<PL.loop.e?PL.loop:null; let now; PL.gain.gain.cancelScheduledValues(0); PL.gain.gain.value=1;
  if(Math.abs(rate-1)<1e-3){ now=c.currentTime+0.06; const n=c.createBufferSource(); n.buffer=plTLBuf(tl); n.connect(PL.gain); if(L){ n.loop=true; n.loopStart=L.a-tl.T0; n.loopEnd=L.e-tl.T0; } try{ n.start(now,Math.max(0,t-tl.T0)); }catch(e){} PL.nodes.push(n); }
  else { let ss=null; try{ ss=await plStretch(tl); }catch(e){ ss=null; } if(!ss){ PL.rate=1; plUI(); cMsg(tx('tempo.fehler')); return plPlay(t,end); }
    let lat=0; try{ lat=Number(ss.latency&&ss.latency()); }catch(e){} if(!isFinite(lat)||lat<0) lat=0.1; now=c.currentTime+Math.max(0.12,lat+0.06); ss.schedule({output:now,active:true,input:Math.max(0,t-tl.T0),rate,semitones:0,loopStart:L?L.a-tl.T0:0,loopEnd:L?L.e-tl.T0:0}); PL.ssOn=true; }
  PL.looping=!!L;
  PL.startCtx=now; PL.startT=t; UHR.setze(t,now,rate); PL.end=L?null:(end!=null?end:null); PL.on=true; PL.follow=true; plWach(true); plUI();
  if(CH.mic&&!PL.hint){ PL.hint=true; cMsg('Abspielen läuft · der Lautsprecher kommt ins Mikro'); }
  cancelAnimationFrame(PL.raf); const tick=()=>{ if(!PL.on) return; const tn=plNow(); if((PL.end!=null&&tn>=PL.end)||(!PL.looping&&tn>=E+0.05)){ plStop(); if(PL.end==null) PL.pos=null; plStrich(); return; } plDraw(tn); PL.raf=requestAnimationFrame(tick); }; PL.raf=requestAnimationFrame(tick);
  return true; }
function plStop(keep){ const was=PL.on; if(was) PL.pos=plNow(); PL.nodes.forEach(n=>{ try{ n.stop(); }catch(e){} try{ n.disconnect(); }catch(e){} }); PL.nodes=[]; if(PL.ss&&PL.ssOn){ try{ PL.ss.schedule({active:false}); }catch(e){} PL.ssOn=false; } PL.on=false; UHR.halt(); PL.looping=false; cancelAnimationFrame(PL.raf);
  if(!keep){ plWach(false); plUI(); plDraw(null); if(was&&PL.pos!=null){ const B=sheetBars(), k=B.findIndex(b=>PL.pos>=b.a-1e-3&&PL.pos<b.b); if(k>=0&&!VOX.active) cMsg('Pause · Takt '+(k+1)); } } }
// Bildschirm bleibt beim Abspielen an. Der Browser gibt ihn im Hintergrund von selbst frei, darum beim Zurückkommen neu anfordern.
function plWach(an){ if(!an){ if(PL.wake) PL.wake.release().catch(()=>{}); PL.wake=null; return; } if((PL.wake&&!PL.wake.released)||!('wakeLock' in navigator)) return;
  navigator.wakeLock.request('screen').then(w=>{ if(PL.on&&(!PL.wake||PL.wake.released)) PL.wake=w; else w.release().catch(()=>{}); }).catch(()=>{}); }
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'&&PL.on) plWach(true); });
function plSelRange(){ if(!CH.sel.size) return null; const B=sheetBars(); let m0=1e9,m1=-1e9; CH.sel.forEach(x=>{ m0=Math.min(m0,x.t); m1=Math.max(m1,x.t); });
  const k0=B.findIndex(b=>m0>=b.a-1e-3&&m0<b.b), k1=B.findIndex(b=>m1>=b.a-1e-3&&m1<b.b); if(k0<0) return null;
  return {a:B[k0].a,e:(B[k1<0?k0:k1]).b,txt:k1>k0?(k0+1)+' bis '+(k1+1):String(k0+1)}; }
function plToggle(){ if(PL.on){ plStop(); return; }
  // Markierte Takte gewinnen gegen einen alten Loop (Manu 14.11.): der Loop wandert auf die Markierung
  if(PL.loop){ const r=plSelRange(); if(r&&(Math.abs(r.a-PL.loop.a)>1e-3||Math.abs(r.e-PL.loop.e)>1e-3)){ PL.loop={a:r.a,e:r.e,txt:r.txt}; cMsg('Loop Takt '+r.txt); plPlay(r.a,r.e); return; } } if(!S.plHelp&&PL.src.length){ S.plHelp=1; save(); cMsg('Abspielen · Tipp: Taktnummer antippen springt dorthin'); } if(PL.loop){ const p=PL.pos; plPlay(p!=null&&p>=PL.loop.a&&p<PL.loop.e?p:PL.loop.a,PL.loop.e); return; } plPlay(); }
function plSeek(t){ if(PL.loop&&(t<PL.loop.a-1e-3||t>=PL.loop.e)){ PL.loop=null; cMsg('Loop aus'); } if(PL.on) plPlay(t,PL.end!=null&&t<PL.end?PL.end:null); else PL.pos=t; }
// Lautheit der Aufnahme für die Wellenform im Blatt: ein Wert je 10 ms (0–1), aus den Quellen gerechnet und bis zur nächsten Änderung gemerkt
function plHuelle(){ if(!PL.src.length) return null; const sig=PL.src.map(x=>x.t0.toFixed(3)+':'+x.n).join(','); if(PL.hu&&PL.hu.sig===sig) return PL.hu; const T0=PL.src[0].t0, E=new Float32Array(Math.ceil((plEndT()-T0)*100)+2);
  PL.src.forEach(s=>{ const st=s.sr/100, o=Math.round((s.t0-T0)*100), T=s.pcm?[s.pcm]:s.chunks?s.chunks:[plSamples(s)], f=s.pcm?1/32768:1; let i=0,k=0,sum=0,nx=st; for(const c of T){ for(let j=0;j<c.length&&i<s.n;j++,i++){ const v=c[j]*f; sum+=v*v; if(i>=nx){ if(o+k>=0&&o+k<E.length) E[o+k]=Math.sqrt(sum/st); sum=0; k++; nx+=st; } } } });
  const q=Array.from(E).filter(x=>x>1e-5).sort((a,b)=>a-b), mx=q[Math.floor(q.length*.985)]||0; for(let i=0;i<E.length;i++) E[i]=mx?Math.min(1.15,Math.pow(E[i]/mx,.8)):0; return PL.hu={sig,T0,E}; }
// Ausschlag zwischen zwei Blattzeiten (der höchste, damit beim Rauszoomen kein Anschlag verloren geht)
function plAusschlag(H,a,b){ let i=Math.max(0,Math.floor((a-H.T0)*100)), e=Math.min(H.E.length,Math.max(i+1,Math.floor((b-H.T0)*100))), m=0; if(b<H.T0) return 0; for(;i<e;i++) if(H.E[i]>m) m=H.E[i]; return m; }
// Anschläge, wie man sie in der Wellenform sieht (Blattzeiten): 60 ms danach im Mittel deutlich lauter als 80 ms davor. Mittelwerte, damit das Schwingen tiefer Saiten nicht zählt.
function plAnschlaege(){ const H=plHuelle(); if(!H) return []; if(H.an) return H.an; const E=H.E, n=E.length, S1=new Float64Array(n+1), D=new Float32Array(n), V=new Float32Array(n), A=[]; for(let i=0;i<n;i++) S1[i+1]=S1[i]+E[i]; const mi=(a,b)=>{ a=Math.max(0,a); b=Math.min(n,b); return b>a?(S1[b]-S1[a])/(b-a):0; };
  for(let i=0;i<n;i++){ V[i]=mi(i-8,i); D[i]=mi(i,i+6)-V[i]; }
  for(let i=0;i<n;i++){ if(D[i]<.1||D[i]<V[i]*.3) continue; let gr=true; for(let j=Math.max(0,i-8);j<=Math.min(n-1,i+8);j++) if(D[j]>D[i]||(D[j]===D[i]&&j<i)){ gr=false; break; } if(gr) A.push(H.T0+i/100); }
  return H.an=A; }
function plReset(){ plStop(); PL.hu=null; PL.loop=null; PL.src=[]; PL.tl=null; PL.pos=null; plDraw(null); }
// Abspielen (Manu 25.12.): laufender Takt zart hinterlegt (#plFl), unten springt eine Linie je Schlag weiter (#plHead). Pause: dünner Strich an der Stelle, an der es weitergeht (#plStrich, wie der Abspielkopf in After Effects).
const plNeu=(n,at,ab)=>{ const e=document.createElementNS('http://www.w3.org/2000/svg',n); for(const k in at) e.setAttribute(k,at[k]); if(ab) ab.appendChild(e); return e; };
function plDraw(t){ const svg=$('#cstrip svg'); if(!svg) return; const weg=()=>svg.querySelectorAll('#plFl,#plHead').forEach(e=>e.remove()); if(t==null||!inSheetView()||!SHEET.geo.length){ weg(); plStrich(); return; }
  const alt=svg.querySelector('#plStrich'); if(alt) alt.remove(); const g=SHEET.geo.find(q=>t>=q.a-1e-3&&t<q.b); if(!g){ weg(); return; }
  let fl=svg.querySelector('#plFl'), r=svg.querySelector('#plHead'); if(!r){ weg(); fl=plNeu('rect',{id:'plFl','pointer-events':'none',rx:8},svg); r=plNeu('rect',{id:'plHead','pointer-events':'none',height:3},svg); fl.k=''; }
  const nb=SHEET.geo.nb||4, f=clamp((t-g.a)/Math.max(1e-6,g.b-g.a),0,1), x=g.x0+f*g.w, s=Math.min(nb,Math.floor(f*nb+1e-3)+1), ks=g.a+'|'+s;
  if(fl.k!==ks){ fl.k=ks; const w=g.xr-g.xl; [['x',g.xl],['y',g.y0+3],['width',w],['height',g.y1-g.y0-4]].forEach(q=>fl.setAttribute(...q)); r.setAttribute('x',g.xl+3); r.setAttribute('y',g.y1-4); r.setAttribute('width',((w-6)*s/nb).toFixed(1)); }
  if(!PL.on) return; if(!PL.follow&&performance.now()-PL.userT>3000) PL.follow=true; if(!PL.follow) return;
  const sc=$('#cbody'), rr=svg.getBoundingClientRect(), k=rr.width/Math.max(1,SHEET.w), y0=rr.top+g.y0*k, y1=rr.top+g.y1*k, br=sc.getBoundingClientRect(), lh=parseFloat(sc.style.getPropertyValue('--leih'))||0;
  if(y0<br.top+8+lh||y1>br.bottom-br.height*0.3){ const z=y0-(br.top+Math.max(lh+8,br.height*0.18)); if(Math.abs(z)>1){ PL.progScroll=performance.now(); sc.scrollTop+=z; } }
  const st=$('#cstrip'); if(st.scrollWidth>st.clientWidth+2){ const sx=rr.left+x*k, sr=st.getBoundingClientRect(); if(sx<sr.left+20||sx>sr.right-40){ CH.progScroll=true; st.scrollLeft+=sx-(sr.left+sr.width*0.3); } } }
// Selbst scrollen/zoomen: Mitscrollen kurz aussetzen (3 s ohne Berührung, dann folgt es wieder)
['touchstart','wheel'].forEach(ev=>$('#cbody').addEventListener(ev,()=>{ if(PL.on){ PL.follow=false; PL.userT=performance.now(); } },{passive:true}));
$('#cbody').addEventListener('scroll',()=>{ if(PL.on&&performance.now()-PL.progScroll>250){ PL.follow=false; PL.userT=performance.now(); } },{passive:true});
// Während des Abspielens: irgendwo in einen Takt tippen = an den Taktanfang springen. Nichts wird ausgewählt oder bearbeitet (Manu 14.11.).
// Abgefangen vor allen anderen Bearbeitern (Finger: touchstart/touchend, Maus: click). Zwei Finger (Zoomen) und Scrollen bleiben frei.
function plTapJump(cx,cy,tg){ const B=sheetBars(); let k=-1; const bn=tg&&tg.closest&&tg.closest('[data-barno]'); // Taktnummer steht links vom Strich: sie meint ihren eigenen Takt
  if(tg&&tg.closest&&tg.closest('[data-lineal]')){ const t=sheetTimeAt(cx,cy); if(t!=null) plSetze(t); return; } // Zeitleiste: genau dorthin
  if(bn) k=+bn.dataset.barno; else { const t=sheetTimeAt(cx,cy); if(t==null) return; k=B.findIndex(b=>t>=b.a-1e-3&&t<b.b); } if(k<0||!B[k]) return; plSeek(B[k].a); cMsg('Ab Takt '+(k+1)); }
const PLT={x:0,y:0,t:0,on:false};
$('#cstrip').addEventListener('touchstart',e=>{ if(!PL.on||e.touches.length!==1) return; const t=e.touches[0]; PLT.x=t.clientX; PLT.y=t.clientY; PLT.t=performance.now(); PLT.on=true; e.stopPropagation(); },{capture:true,passive:true});
$('#cstrip').addEventListener('touchend',e=>{ if(!PLT.on) return; PLT.on=false; e.stopPropagation(); const t=e.changedTouches[0]; if(!PL.on||e.touches.length) return;
  if(Math.hypot(t.clientX-PLT.x,t.clientY-PLT.y)<12&&performance.now()-PLT.t<600){ if(e.cancelable) e.preventDefault(); plTapJump(t.clientX,t.clientY,e.target); } },{capture:true,passive:false});
$('#cstrip').addEventListener('click',e=>{ if(!PL.on) return; e.stopPropagation(); e.preventDefault(); plTapJump(e.clientX,e.clientY,e.target); },true);
['mousedown','pointerdown'].forEach(ev=>$('#cstrip').addEventListener(ev,e=>{ if(PL.on&&e.pointerType!=='touch') e.stopPropagation(); },true));
{ const b=$('#cplayb'); b.classList.remove('soon'); delete b.dataset.soon; b.setAttribute('aria-pressed','false'); b.addEventListener('click',plToggle); $('#cedPlay').addEventListener('click',plToggle); }
// Tempo und Loop per Finger: Play gedrückt halten → Pop-up (Platzierung wie die Auswahl-Pop-ups). Tempo in Prozent, Tonhöhe bleibt.
function plRatePct(){ return Math.round((PL.rate||1)*100); }
function plSetRate(p){ p=clamp(Math.round(p),25,150); const was=PL.on, at=was?plNow():null; PL.rate=p/100; plUI(); plPopUI(); if(was) plPlay(at,PL.end); return p; }
function plLoopTxt(r){ return r.txt.includes('bis')?tx('tempo.takte.markiert',{b:r.txt}):tx('tempo.takte.einer',{b:r.txt}); }
// Loop-Bereich für den Finger: markierte Takte, sonst der Takt, in dem gerade gespielt wird bzw. gestoppt wurde
function plLoopRange(){ const r=plSelRange(); if(r) return r; const B=sheetBars(), x=PL.on?plNow():PL.pos; const k=x==null?-1:B.findIndex(b=>x>=b.a-1e-3&&x<b.b); return k<0?null:{a:B[k].a,e:B[k].b,txt:String(k+1)}; }
function plPopUI(){ const P=$('#cplPop'); if(!P) return; const p=plRatePct(); $('#cplPct').textContent=tx('tempo.prozent',{p:fmtNum(p)});
  P.querySelectorAll('[data-r]').forEach(b=>{ b.textContent=tx('tempo.prozent',{p:fmtNum(+b.dataset.r)}); b.setAttribute('aria-pressed',+b.dataset.r===p?'true':'false'); });
  const L=$('#cplLoop'), r=PL.loop||plLoopRange(); L.setAttribute('aria-pressed',PL.loop?'true':'false'); L.disabled=!r; L.textContent=PL.loop?tx('tempo.loop.an',{takte:plLoopTxt(PL.loop)}):r?tx('tempo.loop.aus',{takte:plLoopTxt(r)}):tx('tempo.loop.leer');
  $('#cplHint').textContent=p<75?tx('tempo.hinweis.langsam'):''; }
function plOpenPop(btn){ txApply($('#cplPop')); plPopUI(); toggleCPop('#cplPop',btn); }
$('#cplMinus').addEventListener('click',()=>plSetRate(plRatePct()-5));
$('#cplPlus').addEventListener('click',()=>plSetRate(plRatePct()+5));
$('#cplPop').addEventListener('click',e=>{ const b=e.target.closest('[data-r]'); if(b) plSetRate(+b.dataset.r); });
$('#cplLoop').addEventListener('click',()=>{ if(PL.loop){ PL.loop=null; if(PL.on) plPlay(plNow(),null); } else { const r=plLoopRange(); if(!r) return; PL.loop={a:r.a,e:r.e,txt:r.txt}; if(PL.on) plPlay(r.a,r.e); } plPopUI(); }); // Loop an: sofort vom Loop-Anfang (Manu 14.11.), nicht erst den laufenden Takt zu Ende
// Gedrückt halten (≈ 0,45 s) öffnet das Pop-up, kurzes Tippen bleibt Play/Pause
['#cplayb','#cedPlay'].forEach(id=>{ const b=$(id); let tm=0; b.dataset.lp='';
  b.addEventListener('pointerdown',()=>{ clearTimeout(tm); b.dataset.lp=''; tm=setTimeout(()=>{ b.dataset.lp='1'; if(navigator.vibrate) try{ navigator.vibrate(15); }catch(e){} plOpenPop(id); },450); });
  ['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,()=>clearTimeout(tm)));
  b.addEventListener('contextmenu',e=>e.preventDefault());
  b.addEventListener('click',e=>{ if(b.dataset.lp){ b.dataset.lp=''; e.stopImmediatePropagation(); e.preventDefault(); } },true); });
{ const _rs=renderStrip; renderStrip=function(){ _rs.apply(this,arguments); if(PL.on) plDraw(plNow()); else if(!LI.zieht) plStrich(); }; }
// ---- Strich bei Pause: zeigt, wo Play weitermacht. Die Zählzeile „1 2 3 4“ ist die Zeitleiste: tippen oder ziehen setzt ihn, beim Ziehen frei, beim Loslassen rastet er auf Sechzehntel ein (Manu 25.12.) ----
const LI={an:false,zieht:false,x:0,y:0,bar:-1};
const plGeo=t=>{ const G=SHEET.geo; return G.find(q=>t>=q.a-1e-3&&t<q.b-1e-4)||(t<G[0].a?G[0]:G[G.length-1]); };
function plStrich(t){ const svg=$('#cstrip svg'); if(!svg) return; let e=svg.querySelector('#plStrich'); if(PL.on||!PL.src.length||!inSheetView()||!SHEET.geo.length||(t==null&&CH.sel.size)){ if(e) e.remove(); return; }
  if(t==null) t=plStartT(); const g=plGeo(t), x=(g.x0+clamp((t-g.a)/Math.max(1e-6,g.b-g.a),0,1)*g.w).toFixed(1), h=g.y1-g.y0, k=x+'|'+g.y0+'|'+h; if(e&&e.k===k) return;
  if(!e) e=plNeu('g',{id:'plStrich','pointer-events':'none'},svg); e.k=k; e.setAttribute('transform',`translate(${x} ${g.y0})`); e.innerHTML=`<path d="M0 8V${h-16}" stroke="currentColor" stroke-width="1.4"/><path d="M0 ${h-19}l6 6v8h-12v-8z" fill="currentColor"/>`; }
function plRaste(t){ const g=plGeo(t), n=(SHEET.geo.nb||4)*4, i=Math.min(n-1,Math.max(0,Math.round((t-g.a)/(g.b-g.a)*n))); return {t:g.a+i/n*(g.b-g.a)+1e-4,takt:SHEET.geo.indexOf(g)+1,schlag:Math.floor(i/4)+1,teil:i%4}; }
function plSetze(t){ const r=plRaste(t); plSeek(r.t); if(!PL.on) plStrich(r.t); cMsg(tx('play.ab',{t:r.takt,s:r.schlag+['','e','+','a'][r.teil]})); }
{ const st=$('#cstrip'), frei=()=>!CH.edm&&!CH.mic&&inSheetView()&&PL.src.length>0, ab=(x,y,z)=>{ const l=z.closest&&z.closest('[data-lineal]'), n=z.closest&&z.closest('[data-barno]'); if(PL.on||!frei()||(!l&&!n)) return false; LI.an=true; LI.zieht=false; LI.x=x; LI.y=y; LI.bar=n?+n.dataset.barno:-1; return true; };
  // Finger senkrecht: normal scrollen. Seitlich ab 6 px: der Strich folgt frei.
  const zug=(x,y)=>{ if(!LI.zieht){ const dx=Math.abs(x-LI.x), dy=Math.abs(y-LI.y); if(dy>10&&dy>dx){ LI.an=false; return false; } if(dx<6) return false; LI.zieht=true; clearTimeout(DR.timer); DR.timer=0; } const t=sheetTimeAt(x,LI.y+(Math.abs(y-LI.y)>40?y-LI.y:0)); if(t!=null){ LI.t=t; plStrich(t); } return true; };
  const los=()=>{ LI.an=false; const z=LI.zieht; LI.zieht=false; if(z) plSetze(LI.t); else if(LI.bar>=0&&SHEET.geo[LI.bar]) plSetze(SHEET.geo[LI.bar].a); else { const t=sheetTimeAt(LI.x,LI.y); if(t!=null) plSetze(t); } };
  st.addEventListener('touchstart',e=>{ if(e.touches.length!==1){ if(LI.an){ LI.an=LI.zieht=false; plStrich(); } return; } const t=e.touches[0]; ab(t.clientX,t.clientY,e.target); },{passive:true});
  st.addEventListener('touchmove',e=>{ if(!LI.an||e.touches.length!==1) return; const t=e.touches[0]; if(zug(t.clientX,t.clientY)&&e.cancelable) e.preventDefault(); },{passive:false});
  st.addEventListener('touchend',e=>{ if(!LI.an) return; if(DR.justDragged||CH.edm){ LI.an=LI.zieht=false; return; } if(e.cancelable) e.preventDefault(); los(); },{passive:false});
  st.addEventListener('touchcancel',()=>{ if(LI.an){ LI.an=LI.zieht=false; plStrich(); } });
  st.addEventListener('mousedown',e=>{ if(e.button||!ab(e.clientX,e.clientY,e.target)) return; const m=q=>{ if(LI.an) zug(q.clientX,q.clientY); }, u=()=>{ removeEventListener('mousemove',m); removeEventListener('mouseup',u); if(LI.an&&!DR.justDragged) los(); LI.an=false; }; addEventListener('mousemove',m); addEventListener('mouseup',u); });
  st.addEventListener('click',e=>{ if(!PL.on&&frei()&&e.target.closest('[data-lineal]')){ e.stopPropagation(); e.preventDefault(); } },true); }
// =================== Zurück-Taste (Android) und Notfall-Sicherung (Manu 14.11.) ===================
// Zurück schließt nur die oberste Ebene (Pop-up → Menü/Fenster → Bearbeiten-Feld → Edit-Modus → Zuhören/Aufnahme/Play → Akkord-Ansicht).
// Chrome überspringt beim Zurück Verlaufseinträge, die ohne Berührung angelegt wurden – deshalb wird der Schutz-Eintrag bei jeder Berührung (neu) gesetzt.
const BK={armed:false};
function bkArm(){ if(BK.armed) return; try{ history.pushState({gitarre:1},''); BK.armed=true; }catch(e){} }
['pointerdown','touchstart','keydown'].forEach(ev=>document.addEventListener(ev,bkArm,{capture:true,passive:true}));
function bkOpen(sel){ const el=$(sel); return el&&el.classList.contains('on')?el:null; }
function bkStep(){
  if(typeof hilfeZurueck==='function'&&hilfeZurueck()) return true;
  if(bkOpen('#mikro')){ mikroZu(); return true; }
  if(bkOpen('#tuner')){ const s=bkOpen('#sheet'); if(s) closeSheet(); else stopTuner(); return true; }
  if(bkOpen('#sheet')){ closeSheet(); return true; }
  if(bkOpen('#nsheet')){ $('#nCancel').click(); return true; }
  if(typeof bandZurueck==='function'&&bandZurueck()) return true;
  if(typeof VOX!=='undefined'&&VOX.active){ voxFinish('Abgebrochen'); return true; }
  if(document.querySelector('#chords .cpop.on')){ closeCPops(); return true; }
  if(document.querySelector('#esheet .epop.on')){ closeEPops(); return true; }
  if(bkOpen('#cspurL')){ swListe(false); return true; }
  if(bkOpen('#cmenu')){ closeCMenu(); return true; }
  for(const s of ['#ssheet','#msheet','#sheet']){ const el=bkOpen(s); if(el){ el.classList.remove('on'); if(s==='#msheet') metPreview(false); return true; } }
  if(bkOpen('#esheet')){ closeEdit(); return true; }
  if(typeof ED!=='undefined'&&ED.tgt){ const b=$('#cedCancel'); if(b) b.click(); else ED.tgt=null; return true; }
  if(CH.edm){ const d=$('#cedDone'); if(d) d.click(); else setEditMode(false); return true; }
  if(CH.mic){ chordMicOff(); return true; }
  if(PL.on){ plStop(); return true; }
  if(bkOpen('#chords')){ stopChords(); return true; }
  return false; }
window.addEventListener('popstate',()=>{ BK.armed=false; if(bkStep()) return;
  // ganz oben: nur mit Rückfrage die App verlassen, wenn ein Blatt da ist (die Notfall-Sicherung hat es aber gespeichert)
  if((CH.ev.length||PL.src.length)&&!confirm('App verlassen? Das Blatt ist als Notfall-Sicherung gemerkt und lässt sich beim nächsten Öffnen wiederherstellen.')) return;
  NF.save(true); history.back(); });

// Notfall-Sicherung im Browser (IndexedDB, nur auf diesem Gerät), je Stück getrennt (Manu 15.11.): blatt:<id>, klang:<id>, staende:<id>.
// 'stuecke' = Liste {id,name,created,used,nA,nT,klang}, 'aktuell' = zuletzt benutztes Stück. Die Kennung ist CH.song.id (bleibt beim Umbenennen und beim Teilen gleich).
const NF={ohne:false/* true: die Akkord-Ansicht holt beim nächsten Öffnen nichts von selbst (js/stueckliste.js) */,db:null,sig:'',ksig:'',offer:null,busy:false,mig:null,
  open(){ if(this.db) return Promise.resolve(this.db); return new Promise((res,rej)=>{ try{ const r=indexedDB.open('gitarre-notfall',1); r.onupgradeneeded=()=>r.result.createObjectStore('kv'); r.onsuccess=()=>{ this.db=r.result; res(this.db); }; r.onerror=()=>rej(r.error); }catch(e){ rej(e); } }); },
  async get(k){ const db=await this.open(); return new Promise(res=>{ const q=db.transaction('kv').objectStore('kv').get(k); q.onsuccess=()=>res(q.result); q.onerror=()=>res(null); }); },
  // Schreiben wie in der Band (BA.tu): Ist der Speicher voll, bricht der Browser ab. Rückgabe true/false, ein Fehlschlag meldet sich.
  async put(k,v){ try{ await BA.tu.call(this,'readwrite',s=>s.put(v,k)); return true; }catch(e){ this.meldeFehler(); return false; } },
  async del(k){ try{ await BA.tu.call(this,'readwrite',s=>s.delete(k)); return true; }catch(e){ return false; } },
  fz:0,laeuft:0,kAb:0, // letzte Fehlermeldung, laufende Sicherungen, Klang erst dann wieder versuchen
  meldeFehler(){ if(!$('#chords').classList.contains('on')||Date.now()-this.fz<60000) return; this.fz=Date.now(); bpBanner(t('speichern.fehler'),8000); }, // höchstens einmal je Minute
  newSong(name){ return {id:uid(),created:new Date().toISOString(),name:name||'',track:{id:uid(),owner:'manu',rev:0}}; },
  ensure(){ if(!CH.song) CH.song=this.newSong(); if(CH.song.name==null) CH.song.name=''; return CH.song.id; },
  cur(){ return CH.song?CH.song.id:null; },
  counts(ev){ const nT=ev.filter(e=>e.type==='note').length; return {nA:ev.length-nT,nT}; },
  // einmalig: alte Einzel-Sicherung (blatt/klang/staende) wird zum ersten Stück „Ohne Namen“
  migrate(){ if(!this.mig) this.mig=(async()=>{ if(Array.isArray(await this.get('stuecke'))) return; const l=[], b=await this.get('blatt');
      if(b&&b.ev&&b.ev.length){ if(!b.song) b.song=this.newSong(); const id=b.song.id, k=await this.get('klang'), st=await this.get('staende');
        await this.put('blatt:'+id,b); if(k&&k.src) await this.put('klang:'+id,{codec:'pcm16',sig:id+'|'+(k.sig||''),src:k.src}); if(Array.isArray(st)) await this.put('staende:'+id,st);
        l.push(Object.assign({id,name:b.song.name||'',created:b.song.created||b.when,used:b.when,klang:!!(k&&k.src&&k.src.length)},this.counts(b.ev))); await this.put('aktuell',id); }
      await this.put('stuecke',l); await this.del('blatt'); await this.del('klang'); await this.del('staende'); })().catch(()=>{}); return this.mig; },
  async list(){ await this.migrate(); const l=await this.get('stuecke'); return Array.isArray(l)?l:[]; },
  async setEntry(e){ const l=await this.list(), i=l.findIndex(x=>x.id===e.id); if(i<0) l.push(e); else Object.assign(l[i],e); return this.put('stuecke',l); },
  rec(){ return {when:new Date().toISOString(),verb:vbKopie(CH.verb),ev:CH.ev.map(e=>Object.assign({},e)),grids:CH.grids,onsets:CH.onsets||[],beatCh:CH.beatCh||[],ablauf:S.ablauf||null,ablaufOn:S.ablaufOn!==false,tNow:CH.tNow,song:CH.song?Object.assign({},CH.song):null,play:S.play,...(!CH.ev.length||PL.src.some(s=>s.offen)?{offen:PL.src.filter(s=>s.offen).map(s=>Object.assign({t0:s.t0},s.offen))}:{})}; }, // offen: Aufnahmen, deren Auswertung noch läuft (2.10.1)
  // Fingerabdruck des Inhalts: ändert sich bei jeder Änderung am Blatt und ist bei gleichem Inhalt immer gleich, auch nach Rückgängig und Neuladen (2.5.1, vorher nur gezählt)
  abdruck(o){ let a=0xdeadbeef, b=0x41c6ce57; const s=x=>{ x=String(x)+'|'; for(let i=0;i<x.length;i++){ const c=x.charCodeAt(i); a=Math.imul(a^c,2654435761); b=Math.imul(b^c,1597334677); } };
    o.ev.forEach(e=>{ for(const k in e){ const v=e[k]; if(v==null) continue; s(k); s(typeof v!=='object'?v:Array.isArray(v)?(k==='f'?v.join():v.length):JSON.stringify(v)); } s(';'); }); s(JSON.stringify(o.grids||[])); s(JSON.stringify(o.ablauf||null)); s(o.ablaufOn!==false); if(o.verb&&o.verb.length) s(JSON.stringify(o.verb));
    return (o.song?o.song.id+(o.song.name||''):'')+':'+o.ev.length+':'+(a>>>0).toString(36)+(b>>>0).toString(36); },
  blattSig(){ return this.abdruck({verb:CH.verb,ev:CH.ev,grids:CH.grids,ablauf:S.ablauf,ablaufOn:S.ablaufOn,song:CH.song})+':'+PL.src.length+(PL.src.some(s=>s.offen)?'~':''); },
  // Rückgabe: true = liegt sicher, false = Fehlschlag, undefined = nichts zu tun
  async save(force){ if(CH.spur) return spSichern(); if(CH.stk) return esSichern(); if(this.busy) return; if(!CH.ev.length&&!PL.src.length) return; // leeres Blatt überschreibt keine Sicherung
    if(this.offer){ this.offer=null; const y=$('#nfYes'); if(y) $('#cbanner').classList.remove('on'); } // neu aufgenommen statt wiederhergestellt: die neue Sitzung wird gesichert
    const id=this.ensure(), sig=this.blattSig(); if(!force&&(this.laeuft||(sig===this.sig&&!(this.kAb&&Date.now()>this.kAb)))) return;
    // Inhalt sofort festhalten: Während geschrieben wird, kann schon ein anderes Stück offen sein
    const r=this.rec(), src=PL.src.slice(), n=this.counts(r.ev), eintrag={id,name:r.song.name||'',created:r.song.created,used:r.when,weg:false}; let ok=false; this.laeuft++;
    try{ await this.migrate(); ok=await this.put('blatt:'+id,r); if(ok&&this.cur()===id) this.sig=sig;
      // Klang mit Format-Kennzeichen (heute pcm16; später evtl. opus) und der Stück-Kennung in der Signatur, damit nie ein fremder Klang überschrieben wird
      const ks=id+'|'+src.map(s=>s.t0.toFixed(3)+':'+s.n).join(','); let kl=ks===this.ksig; if(!kl&&(force||Date.now()>=this.kAb)){ this.ksig=ks; kl=await this.put('klang:'+id,{codec:'pcm16',sig:ks,src:src.map(s=>{ const x=plSamples(s), q=new Int16Array(x.length); for(let i=0;i<x.length;i++) q[i]=Math.max(-32768,Math.min(32767,Math.round(x[i]*32767))); return {t0:s.t0,sr:s.sr,pcm:q}; })}); this.kAb=kl?0:Date.now()+60000; if(!kl&&this.ksig===ks) this.ksig=''; }
      if(kl) eintrag.klang=src.length>0; const a=await this.setEntry(Object.assign(eintrag,n)), b=!this.cur()||this.cur()===id?await this.put('aktuell',id):true; ok=ok&&kl&&a&&b; }catch(e){ ok=false; }finally{ this.laeuft--; } return ok; },
  // Zurücksetzen: nur das offene Stück leeren (Name und frühere Stände bleiben)
  async clearCur(){ const id=this.cur(); if(!id||CH.stk) return; await this.del('blatt:'+id); await this.del('klang:'+id); await this.setEntry({id,nA:0,nT:0,klang:false}); },
  async check(){ if(this.ohne){ this.ohne=false; return; } if(CH.ev.length||PL.src.length||CH.mic||CH.spur||CH.stk||bpOffen()) return nfBiete(); await this.migrate(); const id=await this.get('aktuell'); if(!id) return; { const l=await esAbgleich(), e=l.find(x=>x.id===id); if(e&&e.weg) return; if(e&&e.band&&await esLink(e)){ if(!CH.ev.length&&!CH.mic&&$('#chords').classList.contains('on')) await esOeffne(e); return; } } let b=null; try{ b=await this.get('blatt:'+id); }catch(e){}
    const e=(await this.list()).find(x=>x.id===id); if(!nfDa(b,e)){ if(e&&!CH.song){ CH.song=Object.assign(this.newSong(e.name),{id:e.id,created:e.created}); if(typeof KS!=='undefined') KS.ui(); } return; }
    this.offer=b; if(S.nfAuto!==false){ await this.restore(); const bn=$('#cbanner'); if(bn.classList.contains('on')){ const n=document.createElement('button'); n.className='mini'; n.id='nfLeer'; n.textContent=t('stuecke.leerStarten'); n.style.marginLeft='6px'; n.onclick=()=>$('#creset').click(); bn.appendChild(n); } nfBiete(); return; } // Manu 14.11.: automatisch zurückholen (kein Angebot mehr); „Leer starten“ = Reset
     const nn=this.counts(b.ev), d=new Date(b.when), w=d.toLocaleDateString('de-DE',{day:'numeric',month:'numeric'})+' '+d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
    const bn=$('#cbanner'); clearTimeout(BPB.bt); bn.textContent=t('stuecke.letzte',{w,a:nn.nA,n:nn.nT})+' '; const y=document.createElement('button'); y.className='mini'; y.id='nfYes'; y.textContent=t('stuecke.wiederherstellen'); const n=document.createElement('button'); n.className='mini'; n.id='nfNo'; n.textContent=t('stuecke.nein'); n.style.marginLeft='6px';
    bn.appendChild(y); bn.appendChild(n); bn.classList.add('on'); y.onclick=()=>this.restore().then(nfBiete); n.onclick=()=>{ this.offer=null; bn.classList.remove('on'); }; },
  // Klang nur, wenn er zu diesem Stück gehört (gleiche Kennung)
  async restore(){ const b=this.offer; this.offer=null; if(!b) return; BPB.gen++; const sid=b.song&&b.song.id; let k=null; try{ if(sid) k=await this.get('klang:'+sid); }catch(e){}
    closeEdit(); setEditMode(false); plReset(); CH.ev=b.ev.map(e=>Object.assign({},e)).sort((x,y)=>x.t-y.t); CH.grids=(b.grids||[]).map(g=>Object.assign({},g,{lines:g.lines.slice()})); CH.onsets=b.onsets||[]; CH.beatCh=b.beatCh||[]; CH.verb=vbLese(b.verb); gridsTrennen(); CH.song=b.song?Object.assign({},b.song):null;
    if(b.ablauf){ S.ablauf=b.ablauf; S.ablaufOn=b.ablaufOn; } if(b.play) S.play=b.play; save(); try{ playUI(); }catch(e){}
    const tEnd=Math.max(0,...CH.ev.map(e=>e.t),...CH.grids.map(g=>g.end||0)); CH.tNow=Math.max(b.tNow||0,tEnd+0.5); CH.tBase=CH.tNow;
    if(k&&k.src) k.src.forEach(s=>PL.src.push({t0:s.t0,sr:s.sr,n:s.pcm.length,pcm:s.pcm,buf:null})); PL.src.sort((x,y)=>x.t0-y.t0); this.ksig=k?k.sig:(sid||'')+'|';
    PL.src.forEach(s=>{ const o=Array.isArray(b.offen)?b.offen.find(x=>x&&Math.abs(x.t0-s.t0)<.002):!CH.ev.length?{pick:b.play==='pick',melody:b.play==='melody'}:null; if(o) s.offen={tBase:typeof o.tBase==='number'?o.tBase:s.t0,pick:!!o.pick,melody:!!o.melody}; }); // Stände vor 2.10.1 ohne Töne und Akkorde: auch dort fehlt die Auswertung
    UNDO.length=0; REDO.length=0; CH.rowPlan=null; CH.view='sheet'; metFollowGrid(); CH.stripKey=''; CH.key=''; CH.listKey=''; CH.bigK=null; undoUI(); chordsUI(); this.sig=this.blattSig(); if(typeof SV!=='undefined') SV.saved=this.sig; if(typeof KS!=='undefined') KS.ui();
    cMsg(t(PL.src.length?'stuecke.wiederhergestelltKlang':'stuecke.wiederhergestellt')); } };
// Steht in diesem Stand etwas? Auch nur Klang zählt: Beim Zupfen kommen die Töne erst mit der Auswertung (2.10.1)
const nfDa=(b,e)=>!!(b&&b.ev&&(b.ev.length||(e&&e.klang)));
// Die App wurde während der Auswertung beendet: anbieten, sie nachzuholen. „Später“ fragt beim nächsten Öffnen wieder
function nfBiete(){ if(CH.mic||CH.spur||CH.stk||bpOffen()||!PL.src.some(s=>s.offen)||!$('#chords').classList.contains('on')) return false; const b=$('#cbanner'); clearTimeout(BPB.bt); b.textContent=t('akk.offen')+' ';
  [['nfAus','akk.auswerten',nfAuswerten],['nfSpaeter','akk.spaeter',()=>b.classList.remove('on')]].forEach(([id,k,fn],i)=>{ const x=document.createElement('button'); x.className='mini'; x.id=id; x.textContent=t(k); if(i) x.style.marginLeft='6px'; x.onclick=fn; b.appendChild(x); }); b.classList.add('on'); return true; }
function nfAuswerten(){ if(CH.mic||CH.spur||CH.stk||bpOffen()) return false; const L=PL.src.filter(s=>s.offen); if(!L.length) return false; $('#cbanner').classList.remove('on');
  L.forEach(s=>{ const o=s.offen, a=o.tBase-.05, b=s.t0+s.n/s.sr+.5, halb=e=>e.type==='note'&&e.bp&&!e.edited&&!e.added&&e.m===e.origM&&e.t>=a&&e.t<=b; if(CH.ev.some(halb)){ snap(); CH.ev=CH.ev.filter(e=>!halb(e)); } // schon eingetragene Töne kämen sonst doppelt
    bpReihe({chunks:[plSamples(s)],n:s.n,sr:s.sr,t0:s.t0,tBase:o.tBase,pf:[],gen:BPB.gen,pick:o.pick,melody:o.melody,bp:!BPB.fail&&(o.pick||o.melody)},s); }); return true; }
setInterval(()=>NF.save(false),4000);
// Menü ⋯ / Sprache: gesicherten Stand des offenen Stücks holen (auch wenn der Hinweis verdrängt wurde); ersetzt das Blatt nur nach Rückfrage
async function nfRestoreMenu(){ await NF.migrate(); const id=NF.cur()||await NF.get('aktuell'); let b=null; try{ if(id) b=await NF.get('blatt:'+id); }catch(e){} if(!nfDa(b,(await NF.list()).find(x=>x.id===id))) return cMsg(t('stuecke.keineSicherung'));
  if(CH.mic) return cMsg(t('speichern.erstStop')); const same=b.ev.length===CH.ev.length&&NF.sig===NF.blattSig(); if(same) return cMsg(t('stuecke.schonDa'));
  if(CH.ev.length&&!confirm(t('stuecke.ersetzenFrage'))) return; NF.offer=b; await NF.restore(); nfBiete(); }
$('#cmRestore').addEventListener('click',nfRestoreMenu);
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') NF.save(true); });
