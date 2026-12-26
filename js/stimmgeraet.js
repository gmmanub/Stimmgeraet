// ---------- Pitch detection (YIN) ----------
const yinBuf=new Float32Array(4096);
function yin(buf,sr){
  const W=Math.floor(buf.length/2);
  const tauMin=Math.floor(sr/1100), tauMax=Math.min(W-1,Math.floor(sr/62));
  const d=yinBuf;
  for(let tau=1;tau<=tauMax;tau++){let s=0;for(let i=0;i<W;i++){const x=buf[i]-buf[i+tau];s+=x*x;}d[tau]=s;}
  let run=0;
  for(let tau=1;tau<=tauMax;tau++){run+=d[tau];d[tau]=run?d[tau]*tau/run:1;}
  let tau=-1;
  for(let t=Math.max(2,tauMin);t<tauMax;t++){
    if(d[t]<0.13){while(t+1<tauMax&&d[t+1]<d[t])t++;tau=t;break;}
  }
  if(tau<0) return null;
  const x0=d[tau-1],x1=d[tau],x2=d[tau+1];
  const den=x0+x2-2*x1, shift=den?0.5*(x0-x2)/den:0;
  return sr/(tau+clamp(shift,-1,1));
}
// Feinmessung (Manu 25.12.): Steife Stahlsaiten haben leicht zu hohe Obertöne, die YIN um bis zu 3 Cent hochziehen.
// Darum den Grundton freistellen (Tiefpass bei 1,5 × Ton, zweimal) und die Periode nur in der Nähe (±3 %) genau suchen. x: 8192 Werte, die erste Hälfte dient dem Einschwingen.
const feinA=new Float32Array(8192);
function fein(x,sr,f){
  const n=x.length, y=feinA, w=2*Math.PI*1.5*f/sr, c=Math.cos(w), al=Math.sin(w)/Math.SQRT2, a0=1+al, b0=(1-c)/2/a0, a1=-2*c/a0, a2=(1-al)/a0;
  y.set(x);
  for(let q=0;q<2;q++){ let x1=0,x2=0,y1=0,y2=0; for(let i=0;i<n;i++){ const v=y[i], o=b0*(v+2*x1+x2)-a1*y1-a2*y2; x2=x1; x1=v; y2=y1; y1=o; y[i]=o; } }
  // Normierte Übereinstimmung zweier gleich langer Stücke im Abstand tau: unabhängig vom Ausklingen der Saite
  const W=2048, o=n-4096, T=sr/f, v=Math.max(2,Math.floor(T*.97)-1), b=Math.min(2046,Math.ceil(T*1.03)+1), g=t=>{ let s=0,p=0,q=0; for(let i=o;i<o+W;i++){ const u=y[i], z=y[i+t]; s+=u*z; p+=u*u; q+=z*z; } return s/Math.sqrt(p*q+1e-20); };
  let best=-1, bw=-2; const G=[]; for(let t=v;t<=b;t++){ const k=g(t); G.push(k); if(k>bw){ bw=k; best=t; } }
  const i=best-v; if(bw<.8||i<1||i>=G.length-1) return f;
  const den=G[i-1]+G[i+1]-2*G[i]; return sr/(best+(den?clamp(.5*(G[i-1]-G[i+1])/den,-1,1):0));
}
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1];};

// ---------- State ----------
let running=false, raf=0, last=0, lastAna=0, source='demo', audio=null, wake=null;
const sig={f:0,level:0,lastSeen:-1e9};
const view={target:null,idx:-1,cents:0,pos:0,vel:0,ph:0,act:0,lvl:0,lockT:0,locked:false,noteKey:'',flat:false,fest:-1,ort:{s:-1,f:0},ok:[0,0,0,0,0,0].map(()=>false),okT:0,saiKey:''};
let hist=[], pend=0, pendF=0;

function accept(f,now){
  if(now-sig.lastSeen>400) hist=[];
  if(hist.length){
    const med=median(hist), dc=1200*Math.log2(f/med);
    if(Math.abs(dc)>60){
      if(pendF&&Math.abs(1200*Math.log2(f/pendF))<60) pend++; else pend=1;
      pendF=f;
      if(pend<3) return;
      hist=[f]; pend=0; pendF=0;
    } else { pend=0; pendF=0; hist.push(f); if(hist.length>7) hist.shift(); }
  } else hist=[f];
  sig.f=median(hist); sig.lastSeen=now;
}
function analyse(now){
  const {an,buf,ctx}=audio;
  an.getFloatTimeDomainData(buf);
  const jung=buf.subarray(buf.length-4096);
  let s=0; for(let i=0;i<4096;i++) s+=jung[i]*jung[i];
  const rms=Math.sqrt(s/4096);
  sig.level=clamp((Math.sqrt(rms)-0.05)*3.2,0,1);
  if(rms<0.004) return;
  const f=yin(jung,ctx.sampleRate);
  if(f&&f>60&&f<1100) accept(fein(buf,ctx.sampleRate,f),now);
}

// Demo: simulated string being tuned (used when the microphone is blocked)
const demo={i:5,phase:'pause',t:0.5,start:0};
function demoStep(dt,now){
  const T=tuning(), strings=(T.m||TUNINGS[0].m);
  demo.t+=dt;
  if(demo.phase==='pause'){
    sig.level*=Math.exp(-dt*3);
    if(demo.t>1.4){demo.phase='tune';demo.t=0;demo.i=(demo.i+1)%6;demo.start=(Math.random()<.5?-1:1)*(14+Math.random()*30);}
    return;
  }
  const t=demo.t;
  const c=t<3.4?demo.start*Math.exp(-t*1.25)+Math.sin(t*7)*0.8:Math.sin(t*5)*0.5;
  const off=SWEET[effSweet()][demo.i];
  const f=tuA4()*Math.pow(2,(strings[demo.i]-69)/12)*Math.pow(2,(c+off)/1200);
  sig.level=0.95*Math.exp(-t*0.42);   // ein Anschlag, klingt vollständig aus
  sig.f=f;
  if(sig.level>0.05) sig.lastSeen=now; // leise Saite wird nicht mehr erkannt
  if(t>9){demo.phase='pause';demo.t=0;}
}

// Auf ein Lied stimmen (Manu 25.12.): aus der Band geöffnet, gilt der Kammerton der Aufnahme. S.a4 (ganze App) bleibt unberührt.
const TL={hz:null,an:false};
const tuA4=()=>TL.an&&TL.hz?TL.hz:S.a4;
function tuLied(hz){ TL.hz=hz||null; TL.an=!!hz; tuLiedUI(); }
function tuLiedUI(){ const d=$('#tlied'); d.classList.toggle('on',!!TL.hz); if(TL.hz){ const [a,b]=d.children; a.textContent=tx('stimm.lied',{hz:fmtNum(Math.round(TL.hz))}); b.textContent=tx('stimm.normal',{hz:fmtNum(S.a4)}); a.setAttribute('aria-pressed',TL.an); b.setAttribute('aria-pressed',!TL.an); } $('#tchip').textContent=TL.hz?tuning().name:`${tuning().name}, ${S.a4} Hz`; }
[...$('#tlied').children].forEach((b,i)=>b.addEventListener('click',()=>{ TL.an=i===0; view.ok.fill(false); view.locked=false; view.lockT=0; tuLiedUI(); }));

function computeTarget(f){
  const T=tuning();
  const mf=69+12*Math.log2(f/tuA4());
  view.heard=Math.round(mf);
  if(T.m){
    let best=0,bd=1e9;
    T.m.forEach((m,i)=>{const d=Math.abs(mf-m);if(d<bd){bd=d;best=i;}});
    let idx=-1;
    // Kontinuität: beim Hoch-/Runterstimmen an der Saite bleiben
    if(view.fest>=0) idx=view.fest; // Saite angetippt: nur mit ihr vergleichen
    else if(view.idx>=0&&view.contAge<0.6&&Math.abs(mf-T.m[view.idx])<3&&Math.abs(mf-view.lastMf)<0.7) idx=view.idx;
    // Genau auf einem Halbton (±20 Cent) neben der leeren Saite = gegriffen (B-Saite, Bund 1 = C); dazwischen = verstimmte leere Saite (Manu 24.12.)
    else if(bd<=1.5&&!(bd>0.6&&Math.abs(mf-Math.round(mf))<=0.2)) idx=best;
    else if(mf<T.m[0]) idx=0;   // tiefer als die tiefste Saite: lockere Saite
    if(idx>=0){ view.idx=idx; view.target=T.m[idx]; view.flat=!!T.flat; }
    else { view.idx=-1; view.target=view.heard; view.flat=!!T.flat; } // gegriffener Ton
  } else { view.idx=-1; view.target=view.heard; view.flat=false; }
  view.lastMf=mf; view.contAge=0;
  view.cents=(mf-view.target)*100-(view.idx>=0?SWEET[effSweet()][view.idx]:0);
}

function onLock(){
  if(S.haptic&&navigator.vibrate){try{navigator.vibrate(14);}catch(e){}}
}

function update(dt,now){
  const age=(now-sig.lastSeen)/1000;
  const present=age<0.25;
  view.contAge=(view.contAge||0)+dt;
  if(age<1.8) computeTarget(sig.f); else {view.target=null;view.idx=-1;}
  const actT=present?1:(age<1.8?0.5:0);
  view.act+=(actT-view.act)*Math.min(1,dt*(actT>view.act?14:2.2));
  view.lvl+=(sig.level-view.lvl)*Math.min(1,dt*(sig.level>view.lvl?5:3)); // weicher Anstieg bei neuem Anschlag
  if(!present) view.lvl*=Math.exp(-dt*1.5);

  // Zeiger wie bei einem echten VU-Meter: rund 0,3 s bis zum Ziel, kaum Überschwingen; ohne Ton sinkt er langsam nach links
  const da=view.target!=null, goal=da?clamp(view.cents,-56,56):-62, k=da?182:9, c=da?21.9:7.7;
  for(let i=0;i<4;i++){ view.vel+=((goal-view.pos)*k-view.vel*c)*dt/4; view.pos+=view.vel*dt/4; }
  view.ort=tuOrt();

  // Stimmt-Zustand bleibt beim Verklingen bestehen und dimmt nur ab;
  // aufgehoben wird er erst durch einen neuen Ton, der nicht stimmt, oder eine andere Saite.
  if(view.locked){
    if(present&&(Math.abs(view.cents)>4||view.target!==view.lockTarget)){view.locked=false;view.lockT=0;}
  } else if(present&&Math.abs(view.cents)<2){
    view.lockT+=dt; if(view.lockT>0.2){view.locked=true;view.lockTarget=view.target;if(view.idx>=0) view.ok[view.idx]=true;onLock();}
  } else view.lockT=0;
  // Saite wieder verstimmt (0,5 s lang mehr als 5 Cent daneben): Haken weg
  if(present&&view.idx>=0&&view.ok[view.idx]&&Math.abs(view.cents)>5){ view.okT+=dt; if(view.okT>.5){ view.ok[view.idx]=false; view.okT=0; } } else view.okT=0;
}

// ---------- Drawing ----------
const cvM=$('#meter');
function rr(c,x,y,w,h,r){c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}

// ---------- Zeichnen: analoge Skala (Manu 24.12.: eckig, hell) und sechs Saiten ----------
// Fest gezeichnet (Gehäuse, Zifferblatt, Glas) wird nur bei neuer Größe oder Farbe; jedes Bild kommen Schatten, Zeiger, Licht und Saiten dazu.
const SK={H:300,B:340,h:246,R:194,A:38*Math.PI/180,S0:9,SA:190,key:'',st:null,licht:.16,glut:0,bund:0,og:[0,0,0,0,0,0]};
const skWin=c=>Math.asinh(clamp(c,-62,62)/SK.S0)/Math.asinh(50/SK.S0); // Mitte gespreizt: ±10 Cent nehmen rund 40 % der Skala ein
const skKorn=(()=>{const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d'),d=x.createImageData(160,160);for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=16;}x.putImageData(d,0,0);return c;})();
function skVerlauf(x,a,stufen){const q=x.createLinearGradient(...a);stufen.forEach(([p,f])=>q.addColorStop(p,f));return q;}
function skFeld(x,g,e){x.beginPath();rr(x,g.x+15-e,g.y+15-e,g.w-30+2*e,g.h-30+2*e,9+e);}
function skBogen(x,g,a,b){x.beginPath();x.arc(g.px,g.py,g.R-5.5,-Math.PI/2+skWin(a)*g.A,-Math.PI/2+skWin(b)*g.A);x.stroke();}
function skSkala(x,g){
  const P=(c,r)=>{const a=skWin(c)*g.A;return [g.px+Math.sin(a)*r,g.py-Math.cos(a)*r];};
  x.strokeStyle=x.fillStyle='#1b232b'; x.lineWidth=1.3; x.beginPath(); x.arc(g.px,g.py,g.R,-Math.PI/2-g.A,-Math.PI/2+g.A); x.stroke();
  for(let c=-50;c<=50;c++){ const b=Math.abs(c); if(!(b<=10||(b<=20&&b%2===0)||(b>20&&b%5===0))) continue;
    const gr=[0,5,10,20,50].includes(b), p=P(c,g.R), q=P(c,g.R+(gr?15:b%5===0?11:7)); x.lineWidth=gr?2.1:1; x.beginPath(); x.moveTo(...p); x.lineTo(...q); x.stroke(); }
  x.textAlign='center'; x.textBaseline='middle'; x.font='700 14px '+MONO;
  for(const c of [-50,-20,-10,-5,0,5,10,20,50]){ const [a,b]=P(c,g.R+26); x.save(); x.translate(a,b); x.rotate(skWin(c)*g.A); x.fillText(Math.abs(c),0,0); x.restore(); }
  x.font='500 25px '+MONO; const s=Math.sin(g.A)*g.R*.784, y=g.py-Math.cos(g.A)*g.R*.742; x.fillText('♭',g.px-s,y); x.fillText('♯',g.px+s,y);
  x.strokeStyle='#2f7fb8'; x.lineWidth=5; skBogen(x,g,-2,2);
}
// Größe: 1 = Handy (340 breit); auf größeren Bildschirmen wächst die Skala mit, auf niedrigen schrumpft sie
function skMass(){ const r=cvM.getBoundingClientRect(), u=Math.max(.4,Math.min((r.width-28)/SK.B,r.height/SK.H)), d=Math.min(2.5,window.devicePixelRatio||1);
  return {b:r.width,h:r.height,u,D:d*u,W:r.width/u,H:r.height/u,pw:Math.max(1,Math.round(r.width*d)),ph:Math.max(1,Math.round(r.height*d))}; }
function skBau(m){
  const {D,W,H,pw,ph}=m, neu=()=>{const c=document.createElement('canvas');c.width=pw;c.height=ph;const x=c.getContext('2d');x.scale(D,D);return [c,x];};
  const g={x:(W-SK.B)/2,y:12,w:SK.B,h:SK.h,px:W/2,py:SK.h+14,R:SK.R,A:SK.A}, [a,x]=neu(), [b,y]=neu(), [c,z]=neu(), V=(o,s)=>skVerlauf(x,[0,g.y+o,0,g.y+g.h-o],s);
  const korn=q=>{q.save();q.setTransform(1,0,0,1,0,0);q.fillStyle=q.createPattern(skKorn,'repeat');q.fillRect(0,0,pw,ph);q.restore();};
  // Gehäuse
  const hau=()=>{x.beginPath();rr(x,g.x,g.y,g.w,g.h,20);};
  x.save(); x.shadowColor='rgba(0,0,0,.6)'; x.shadowBlur=22*D; x.shadowOffsetY=9*D; x.fillStyle=V(0,[[0,'#46515d'],[.06,'#2f3842'],[.55,'#20262d'],[1,'#14181c']]); hau(); x.fill(); x.restore();
  x.save(); hau(); x.clip(); korn(x); x.restore();
  x.strokeStyle=V(0,[[0,'rgba(210,228,245,.5)'],[.25,'rgba(210,228,245,.08)'],[1,'rgba(210,228,245,.12)']]); x.lineWidth=1.2; x.beginPath(); rr(x,g.x+.6,g.y+.6,g.w-1.2,g.h-1.2,19.4); x.stroke();
  x.fillStyle=V(10,[[0,'#07090b'],[.7,'#12161a'],[1,'#4a5663']]); skFeld(x,g,4); x.fill();
  // Zifferblatt
  x.save(); skFeld(x,g,0); x.clip(); const q=x.createRadialGradient(g.px,g.py-30,10,g.px,g.py-30,235); [[0,'#eaf3fa'],[.35,'#cfdeea'],[.72,'#a3b8ca'],[1,'#728ba2']].forEach(([p,f])=>q.addColorStop(p,f));
  x.fillStyle=q; x.fillRect(0,0,W,H); korn(x); skSkala(x,g); x.restore();
  // Mitte leuchtend (nur beim Treffer eingeblendet)
  y.save(); skFeld(y,g,0); y.clip(); y.shadowColor=rgba(COL.tune,1); y.shadowBlur=12*D; y.strokeStyle=rgba(COL.tune,1); y.lineWidth=6; skBogen(y,g,-2,2); skBogen(y,g,-2,2); y.restore();
  // Achse, Innenschatten, Glas
  z.save(); skFeld(z,g,0); z.clip(); const kx=g.px, ky=g.py-4, kr=43; z.shadowColor='rgba(0,0,0,.55)'; z.shadowBlur=9*D; z.shadowOffsetY=2*D;
  const k=z.createRadialGradient(kx-kr*.35,ky-kr*.62,1,kx,ky,kr); [[0,'#5a6672'],[.3,'#262d34'],[1,'#0a0d10']].forEach(([p,f])=>k.addColorStop(p,f)); z.fillStyle=k; z.beginPath(); z.arc(kx,ky,kr,0,7); z.fill();
  z.shadowColor='rgba(0,0,0,.85)'; z.shadowBlur=14*D; z.shadowOffsetY=5*D; z.strokeStyle='#05070a'; z.lineWidth=5; skFeld(z,g,2); z.stroke(); z.shadowColor='transparent';
  // Reflex: Der Verlauf steht senkrecht zur schrägen Kante (oben 60 %, unten 24 % der Breite) und läuft dort weich aus, sonst entsteht ein Knick
  { const kx=-.36*g.w, l=Math.hypot(kx,g.h), d=1.07*.6*g.w*g.h/l; z.fillStyle=skVerlauf(z,[g.x,g.y,g.x+g.h/l*d,g.y-kx/l*d],[[0,'rgba(255,255,255,.19)'],[.6,'rgba(255,255,255,.09)'],[.86,'rgba(255,255,255,.055)'],[.94,'rgba(255,255,255,.025)'],[1,'rgba(255,255,255,0)']]); z.fillRect(g.x,g.y,g.w,g.h); }
  z.fillStyle=skVerlauf(z,[0,g.y+15,0,g.y+42],[[0,'rgba(255,255,255,.17)'],[1,'rgba(255,255,255,0)']]); z.fillRect(0,g.y+15,W,28); z.restore();
  SK.st={g,a,b,c};
}
function skZeiger(x,g,dx,dy,f){ const L=g.R+9; x.save(); x.translate(g.px+dx,g.py+dy); x.rotate(skWin(view.pos)*g.A); x.fillStyle=f; x.beginPath(); x.moveTo(-1.9,0); x.lineTo(1.9,0); x.lineTo(.65,-L); x.lineTo(-.65,-L); x.fill(); x.restore(); }
function drawMeter(dt){
  const m=skMass(), key=[m.pw,m.ph,COL.tune].join('|'); if(cvM.width!==m.pw||cvM.height!==m.ph){cvM.width=m.pw;cvM.height=m.ph;} if(key!==SK.key){SK.key=key;skBau(m);}
  const x=cvM.getContext('2d'), {D,W,H}=m, {g,a,b,c}=SK.st, lvl=view.lvl, da=view.target!=null&&lvl>.05;
  const zg=view.locked&&view.target!=null?clamp(lvl*2.2,0,1):0, zl=da?.42+.18*lvl+.4*zg:.16;
  SK.glut+=(zg-SK.glut)*Math.min(1,dt*(zg>SK.glut?3.2:1.8)); SK.licht+=(zl-SK.licht)*Math.min(1,dt*(zl>SK.licht?4:1.6)); const G=SK.glut;
  $('#tschein').style.opacity=G.toFixed(3);
  x.setTransform(1,0,0,1,0,0); x.clearRect(0,0,m.pw,m.ph); x.drawImage(a,0,0); x.setTransform(D,0,0,D,0,0);
  x.save(); skFeld(x,g,0); x.clip(); x.fillStyle=`rgba(9,15,22,${((1-SK.licht)*.64).toFixed(3)})`; x.fillRect(0,0,W,H);
  if(G>.01){ const my=g.py-g.R*.55, q=x.createRadialGradient(g.px,my,5,g.px,my,g.R*1.15), T=COL.tune; q.addColorStop(0,rgba(mix(T,COL.core,.45),.95*G)); q.addColorStop(.5,rgba(mix(T,[0,60,130],.3),.8*G)); q.addColorStop(1,rgba(mix(T,[0,40,100],.65),.6*G));
    x.globalCompositeOperation='overlay'; x.fillStyle=q; x.fillRect(0,0,W,H); x.globalCompositeOperation='source-over'; x.globalAlpha=G; x.setTransform(1,0,0,1,0,0); x.drawImage(b,0,0); x.setTransform(D,0,0,D,0,0); x.globalAlpha=1; }
  x.save(); x.shadowColor='rgba(0,0,0,.5)'; x.shadowBlur=4*D; skZeiger(x,g,4+view.pos*.03,6,'rgba(0,0,0,.3)'); x.restore(); skZeiger(x,g,0,0,'#0f1418'); x.restore();
  x.setTransform(1,0,0,1,0,0); x.drawImage(c,0,0); x.setTransform(D,0,0,D,0,0);
  if(G>.01){ x.save(); x.globalCompositeOperation='lighter'; x.lineWidth=2; x.strokeStyle=rgba(COL.tune,.5*G); x.shadowColor=rgba(COL.tune,1); x.shadowBlur=12*D; skFeld(x,g,3); x.stroke(); x.restore(); }
  drawSaiten(dt);
}
// Saiten: die klingende schwingt (Schalter in den Einstellungen), gestimmte bleiben blau, unter dem Namen steht bei gegriffenen Tönen der Bund
const cvS=$('#tsaiten');
function drawSaiten(dt){
  const {c:y,w}=fit(cvS), h=SK.SA, day=S.theme==='day', B=w/6, dick=[5.4,4.4,3.5,2.8,2.1,1.6], d1=cvS.width/Math.max(1,w), {s:akt,f}=view.ort, G=SK.glut, an=akt>=0&&view.target!=null;
  SK.bund+=((an&&f>0?1:0)-SK.bund)*Math.min(1,dt*6); y.clearRect(0,0,w,h);
  const lo=day?[[96,106,116],[150,160,170],[104,114,124]]:[[44,52,60],[176,190,204],[52,60,70]], hi=mix(COL.tune,COL.core,.35);
  for(let i=0;i<6;i++){ SK.og[i]+=(Math.max(view.ok[i]?.35:0,an&&i===akt?G:0)-SK.og[i])*Math.min(1,dt*3); const X=B*(i+.5), d=dick[i], o=SK.og[i], amp=S.wave!==false&&an&&i===akt?view.lvl*7:0, n=amp>.3?7:1;
    const q=skVerlauf(y,[X-d/2,0,X+d/2,0],[[0,rgba(mix(lo[0],hi,o*.8),1)],[.4,rgba(mix(lo[1],hi,o*.8),1)],[1,rgba(mix(lo[2],hi,o*.8),1)]]);
    y.strokeStyle=q; y.lineWidth=d; if(o>.05){y.shadowColor=rgba(COL.tune,o);y.shadowBlur=10*d1;} y.globalAlpha=n>1?.42:1;
    for(let j=0;j<n;j++){ const v=n>1?Math.sin(view.ph*8+j*.9)*amp:0; y.beginPath(); y.moveTo(X,0); y.quadraticCurveTo(X+v*2,70,X,h); y.stroke(); }
    y.globalAlpha=1; y.shadowColor='transparent';
    if(i<4&&n===1){ y.strokeStyle='rgba(12,16,20,.42)'; y.lineWidth=.7; y.beginPath(); for(let v=0;v<h;v+=2.2){ y.moveTo(X-d/2,v+1.1); y.lineTo(X+d/2,v); } y.stroke(); } }
  y.globalCompositeOperation='destination-out'; y.fillStyle=skVerlauf(y,[0,0,0,60],[[0,'#000'],[1,'rgba(0,0,0,0)']]); y.fillRect(0,0,w,60);
  if(SK.bund>.01&&akt>=0){ y.fillStyle=`rgba(0,0,0,${SK.bund.toFixed(3)})`; y.fillRect(B*akt+4,h-40,B-8,40); } y.globalCompositeOperation='source-over';
}
// ---------- DOM read-outs ----------
const tuBasis=()=>tuning().m||TUNINGS[0].m;
// Wo liegt der Ton? Leere Saite: sie selbst. Gegriffen: die Stelle mit dem tiefsten Bund (die App hört den Ton, nicht die Saite).
function tuOrt(){ if(view.target==null) return {s:-1,f:0}; if(view.idx>=0) return {s:view.idx,f:0}; let o={s:-1,f:99}; tuBasis().forEach((m,i)=>{const f=view.target-m; if(f>=0&&f<=15&&f<o.f) o={s:i,f};}); return o.s<0?{s:-1,f:0}:o; }
function tuSaitenUI(){ $('#tsr').innerHTML=tuBasis().map((m,i)=>{ const n=noteName(m,tuning().flat), kl=i===5&&n===noteName(tuBasis()[0],tuning().flat)?n.toLowerCase():n; return `<button data-s="${i}"><b>${kl}</b><em></em></button>`; }).join(''); view.saiKey=''; }
function updateDOM(){
  const n=$('#note'), weit=view.target!=null&&view.idx>=0&&Math.abs(view.cents)>50&&view.heard!==view.target;
  const key=view.target==null?'idle':`${view.target}|${S.notation}|${view.flat}|${weit?view.heard:''}`;
  if(key!==view.noteKey){ view.noteKey=key;
    if(view.target==null) n.innerHTML='<span>–</span>';
    else { const nm=noteName(view.target,view.flat); n.innerHTML=`${weit?`<span class="heard">${noteName(view.heard,view.flat)} →</span>`:''}<span>${nm[0]}</span><span class="acc">${nm.slice(1)}</span>`; } }
  n.classList.toggle('idle',view.target==null||view.act<0.3); n.classList.toggle('lock',view.locked&&view.target!=null);
  const {s,f}=view.ort, sk=[s,f,view.fest,view.locked,view.ok.map(x=>x?1:0).join('')].join('|');
  if(sk!==view.saiKey){ view.saiKey=sk; document.querySelectorAll('#tsr button').forEach((b,i)=>{ b.classList.toggle('an',i===s); b.classList.toggle('ok',view.ok[i]); b.classList.toggle('fest',i===view.fest); b.setAttribute('aria-pressed',i===view.fest);
    b.setAttribute('aria-label',tx('stimm.saite',{n:6-i,ton:b.firstChild.textContent})+(view.ok[i]?', '+tx('stimm.gestimmt'):'')); const e=b.lastChild; if(i===s&&f>0) e.textContent=f; e.classList.toggle('an',i===s&&f>0); e.classList.toggle('t',view.locked); }); }
}
// Saite antippen = festhalten: das Stimmgerät vergleicht nur noch mit ihr. Nochmal tippen = wieder automatisch.
$('#tsr').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b||!tuning().m) return; const i=+b.dataset.s; view.fest=view.fest===i?-1:i; view.idx=-1; view.locked=false; view.lockT=0; view.contAge=9; $('#tfest').textContent=view.fest<0?'':tx('stimm.fest',{ton:b.firstChild.textContent}); });

// ---------- Loop ----------
function frame(now){
  if(!running) return;
  const dt=Math.min(0.05,(now-last)/1000||0.016); last=now;
  if(source==='mic'){ if(now-lastAna>18){lastAna=now;analyse(now);} }
  else demoStep(dt,now);
  update(dt,now);
  view.ph+=dt*9;
  drawMeter(dt); updateDOM();
  raf=requestAnimationFrame(frame);
}

async function getWake(){try{if('wakeLock' in navigator) wake=await navigator.wakeLock.request('screen');}catch(e){wake=null;}}
// Mikro freigeben, sobald die App nicht sichtbar ist; beim Zurückkommen ins Stimmgerät wieder einschalten
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'){ if($('#tuner').classList.contains('on')){stopTuner(); tunerResume=true;} }
  else if(tunerResume) startTuner();
});

let tunerRun=0, tunerResume=false;
async function startTuner(){
  const run=++tunerRun; tunerResume=false;
  $('#tuner').classList.add('on');
  hist=[]; sig.lastSeen=-1e9; sig.level=0; view.noteKey=''; view.locked=false; view.pos=-62; view.vel=0; view.idx=-1; view.fest=-1; view.ok.fill(false); view.okT=0; SK.glut=0; SK.licht=.16; $('#tfest').textContent=''; tuSaitenUI();
  source='demo'; let ctx=null;
  try{ctx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}
  try{
    if(!ctx||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia) throw 0;
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    if(run!==tunerRun){stream.getTracks().forEach(t=>t.stop()); try{ctx.close();}catch(_){} return;} // inzwischen geschlossen
    const src=ctx.createMediaStreamSource(stream), an=ctx.createAnalyser();
    an.fftSize=8192; src.connect(an);
    await ctx.resume();
    audio={ctx,an,stream,buf:new Float32Array(an.fftSize)}; source='mic';
  }catch(e){ if(ctx) try{ctx.close();}catch(_){}; audio=null; }
  if(run!==tunerRun) return;
  const b=$('#banner');
  b.textContent='Vorschau mit simulierter Gitarre: In dieser Ansicht ist das Mikrofon gesperrt. So siehst du Anzeige, Dämpfung und Einrasten.';
  b.classList.toggle('on',source!=='mic');
  getWake();
  running=true; last=performance.now(); cancelAnimationFrame(raf); raf=requestAnimationFrame(frame);
}
function stopTuner(){
  tunerRun++; running=false; cancelAnimationFrame(raf);
  if(audio){try{audio.stream.getTracks().forEach(t=>t.stop());audio.ctx.close();}catch(e){} audio=null;}
  if(wake){try{wake.release();}catch(e){} wake=null;}
  $('#tuner').classList.remove('on');
}

// ---------- Settings ----------
let wheelT='acc', wheelImg=null, wheelKey='';
function buildWheel(px){
  const off=document.createElement('canvas'); off.width=off.height=px;
  const x=off.getContext('2d'), img=x.createImageData(px,px), R=px/2, L=S.theme==='day'?42:62;
  for(let j=0;j<px;j++)for(let i=0;i<px;i++){
    const dx=i+0.5-R, dy=j+0.5-R, d=Math.hypot(dx,dy)/R; if(d>1) continue;
    const h=(Math.atan2(dy,dx)*180/Math.PI+360)%360, c=hsl(h,d*100,L), k=(j*px+i)*4;
    img.data[k]=c[0];img.data[k+1]=c[1];img.data[k+2]=c[2];img.data[k+3]=d>0.985?Math.round(255*(1-d)/0.015):255;
  }
  x.putImageData(img,0,0); return off;
}
function drawWheel(){
  const cv=$('#wheel'), {c,w}=fit(cv);
  const px=cv.width, k=px+'|'+S.theme;
  if(k!==wheelKey){wheelImg=buildWheel(px);wheelKey=k;}
  c.clearRect(0,0,w,w); c.drawImage(wheelImg,0,0,w,w);
  const R=w/2;
  [['acc',S.accH,S.accS],['tune',S.tuneH,S.tuneS]].forEach(([t,h,s])=>{
    const a=h*Math.PI/180, r=s/100*R*0.985, x=R+Math.cos(a)*r, y=R+Math.sin(a)*r;
    c.beginPath(); c.arc(x,y,t===wheelT?10:6,0,Math.PI*2);
    c.lineWidth=t===wheelT?3:1.5; c.strokeStyle='#fff'; c.stroke();
    c.lineWidth=1; c.strokeStyle='rgba(0,0,0,.6)'; c.beginPath(); c.arc(x,y,(t===wheelT?10:6)+2,0,Math.PI*2); c.stroke();
  });
}
function wheelPick(e){
  const r=$('#wheel').getBoundingClientRect(), R=r.width/2;
  const dx=e.clientX-r.left-R, dy=e.clientY-r.top-R;
  S[wheelT+'H']=Math.round((Math.atan2(dy,dx)*180/Math.PI+360)%360);
  S[wheelT+'S']=Math.round(clamp(Math.hypot(dx,dy)/R,0,1)*100);
  save(); applyColors(); refreshSwatches(); drawWheel();
}
let picking=false;
$('#wheel').addEventListener('pointerdown',e=>{picking=true;$('#wheel').setPointerCapture(e.pointerId);wheelPick(e);});
$('#wheel').addEventListener('pointermove',e=>{if(picking)wheelPick(e);});
$('#wheel').addEventListener('pointerup',()=>picking=false);
$('#wheel').addEventListener('pointercancel',()=>picking=false);

function refreshSwatches(){
  document.querySelectorAll('.sw[data-farbe]').forEach(b=>{
    b.setAttribute('aria-pressed',b.dataset.farbe===wheelT);
    b.querySelector('i').style.background=b.dataset.farbe==='acc'?'var(--acc)':'var(--tune)';
  });
}
document.querySelectorAll('.sw[data-farbe]').forEach(b=>b.addEventListener('click',()=>{wheelT=b.dataset.farbe;refreshSwatches();drawWheel();}));
$('#cReset').addEventListener('click',()=>{['accH','accS','tuneH','tuneS'].forEach(k=>S[k]=DEF[k]);save();refresh();});

function setSeg(id,val){document.querySelectorAll(id+' button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===val));}
function bindSeg(id,key){document.querySelectorAll(id+' button').forEach(b=>b.addEventListener('click',()=>{S[key]=b.dataset.v;save();refresh();}));}
bindSeg('#themeSeg','theme'); bindSeg('#sweetSeg','sweet'); bindSeg('#notSeg','notation'); 

const notesOf=t=>t.m?t.m.map(m=>noteName(m,t.flat)).join(' '):'alle 12 Töne';
function buildTList(){
  $('#tlist').innerHTML=TUNINGS.map(t=>`<button data-id="${t.id}" aria-pressed="${t.id===S.tuning}">${t.name}<span>${notesOf(t)}</span></button>`).join('');
  document.querySelectorAll('#tlist button').forEach(b=>b.addEventListener('click',()=>{S.tuning=b.dataset.id;save();refresh();}));
}
const setA4=v=>{S.a4=clamp(Math.round(v),415,466);save();refresh();};
$('#aMinus').addEventListener('click',()=>setA4(S.a4-1));
$('#aPlus').addEventListener('click',()=>setA4(S.a4+1));
document.querySelectorAll('#aPre button').forEach(b=>b.addEventListener('click',()=>setA4(+b.dataset.v)));
$('#hap').addEventListener('click',()=>{S.haptic=!S.haptic;save();refresh();});
$('#cfT').addEventListener('click',()=>{S.chordFrets=S.chordFrets===false;save();refresh();CH.stripKey='';});
$('#welT').addEventListener('click',()=>welleSetze(S.welle===false));
$('#waveT').addEventListener('click',()=>{S.wave=!S.wave;save();refresh();});
$('#sweetForce').addEventListener('click',()=>{S.sweetForce=!S.sweetForce;save();refresh();});

function openSheet(scrollTo){
  $('#sheet').classList.add('on'); refreshSwatches(); requestAnimationFrame(drawWheel); bakUI();
  if(scrollTo) requestAnimationFrame(()=>$(scrollTo).scrollIntoView({block:'start'}));
}
const closeSheet=()=>{ if(asZu()) return; $('#sheet').classList.remove('on'); if($('#band').classList.contains('on')&&BD.v==='spiel'&&BD.S){ bdNamenNeu(); bdNeuBild(); bdWelleNeu(); } }; // aus der Band geöffnet: Namen und Farben gleich nachziehen
$('#homeSet').addEventListener('click',()=>openSheet());
$('#tset').addEventListener('click',()=>openSheet());
$('#tchip').addEventListener('click',()=>openSheet('#gTuning'));
$('#sclose').addEventListener('click',closeSheet);
$('#sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet();});
$('#launch').addEventListener('click',()=>{ tuLied(null); startTuner(); });
$('#close').addEventListener('click',stopTuner);
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('#hsheet').classList.contains('on'))$('#hsheet').classList.remove('on');else if($('#esheet').classList.contains('on'))closeEdit();else if($('#msheet').classList.contains('on')){$('#msheet').classList.remove('on');metPreview(false);}else if($('#sheet').classList.contains('on'))closeSheet();else if(running)stopTuner();else if(CH.running)stopChords();}});

function refresh(){ if(typeof bakUI==='function') try{ bakUI(); }catch(_){}
  root.classList.toggle('day',S.theme==='day');
  applyColors();
  setSeg('#themeSeg',S.theme); setSeg('#sweetSeg',S.sweet);
  $('#sweetInfo').textContent={none:'Jede Saite exakt auf 0 Cent. Am besten zusammen mit Klavier oder Keyboard.',sweet:'Einige Saiten um bis zu 2 Cent tiefer, damit Akkorde für das Ohr ausgewogener klingen. Werte nach Peterson „Sweetened“, gemessen von Nutzern.',buzz:'Versätze für Gitarren mit Buzz-Feiten-Sattel. Auf einer normalen Gitarre nur eine Halblösung. Werte aus Gitarrenforen.'}[S.sweet]+' Gilt nicht im chromatischen Modus. In offenen Stimmungen und DADGAD schaltet die App automatisch auf Mathematisch, weil die Werte für Standard ausgelegt sind.'; setSeg('#notSeg',S.notation); 
  buildTList();
  $('#aVal').textContent=S.a4+' Hz';
  document.querySelectorAll('#aPre button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.v===S.a4));
  $('#hap').setAttribute('aria-pressed',S.haptic);
  $('#cfT').setAttribute('aria-pressed',S.chordFrets!==false); $('#welT').setAttribute('aria-pressed',S.welle!==false);
  if(typeof playUI==='function') playUI(); if(typeof capUI==='function') capUI();
  $('#sweetForce').setAttribute('aria-pressed',S.sweetForce);
  $('#waveT').setAttribute('aria-pressed',S.wave);
  const T=tuning();
  const sw=autoMath()?' · Mathematisch (automatisch)':({none:' · Mathematisch',sweet:' · Menschlich',buzz:' · Buzz Feiten'}[effSweet()]||'');
  $('#summary').innerHTML=`<b>${T.name}</b>${T.m?sw:''}<br>${notesOf(T)} · A4 = ${S.a4} Hz`;
  tuLiedUI(); { const k=T.id+S.a4+S.notation; if(view.stKey!==k){ view.stKey=k; view.fest=-1; view.ok.fill(false); $('#tfest').textContent=''; } tuSaitenUI(); }
  view.noteKey='';
  refreshSwatches();
  if($('#sheet').classList.contains('on')) drawWheel();
}

