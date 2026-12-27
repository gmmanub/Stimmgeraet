// =================== Band-Stücke: Befehlsblock v2 lesen (BEFEHLE.md „Version 2“) ===================
// Reine Rechenfunktionen ohne Oberfläche (laufen auch in Node für die Tests).
// bbLesen(text)  → {ok, zeilen:[{nr,txt,ok,grund}], kopf, teile, folge, texte, griffe}   prüft jede Zeile einzeln (✓/✗ mit Grund als Textschlüssel)
// bbBauen(block) → {segs, teile, zeilen, nb, schlaege}   ausgeschriebenes Stück: ein Eintrag je Akkord mit Schlagposition
const BB_TEILE=['Intro','Strophe','Pre-Chorus','Refrain','Bridge','Solo','Zwischenteil','Outro','Teil A','Teil B','Teil C'];
const BB_AKK=/^([A-H])([#b♯♭]?)([^\s,?/]*)(?:\/([A-H])([#b♯♭]?))?$/;
const BB_PC={C:0,D:2,E:4,F:5,G:7,A:9,B:11,H:11};
const bbKlein=x=>x.trim().toLowerCase().replace(/[\s-]+/g,' ');
function bbTeil(n){ const k=bbKlein(n).replace('chorus','refrain').replace('pre refrain','pre chorus'); return BB_TEILE.find(t=>bbKlein(t)===k)||null; }
const bbVz=v=>v==='#'||v==='♯'?1:v==='b'||v==='♭'?-1:0;
// Akkordname zerlegen: {pc,art,bass} (Tonklassen 0–11), null = kein Akkordname
function bbAkkord(n){ const m=BB_AKK.exec(n); if(!m) return null; return {pc:(BB_PC[m[1]]+bbVz(m[2])+12)%12,art:m[3],bass:m[4]?(BB_PC[m[4]]+bbVz(m[5])+12)%12:null}; }
function bbGriff(x){ const o=[]; let r=x.trim(); while(r){ let m=/^x/i.exec(r); if(m) o.push(-1); else if((m=/^\((\d{1,2})\)/.exec(r))) o.push(+m[1]); else if((m=/^\d/.exec(r))) o.push(+m[0]); else return null; r=r.slice(m[0].length); }
  return o.length===6&&o.some(f=>f>=0)?o:null; }
function bbFolge(rest,nb){ // „G 2, Em/A 2?, mal 4“ → [{c,d,u}]
  const aus=[], gr=[]; let ab=0; // gr = „mal n“: {i: erste Stelle, l: Stellen je Durchlauf, n}
  for(const roh of rest.split(',')){ const s=roh.trim(); if(!s) continue; let m=/^(?:mal|x)\s*(\d+)$/i.exec(s)||/^(\d+)\s*(?:mal|x)$/i.exec(s);
    if(m){ const n=+m[1]; if(n<1||n>64||aus.length===ab) return {grund:'band.f.mal',wert:s}; const st=aus.slice(ab); for(let i=1;i<n;i++) st.forEach(q=>aus.push(Object.assign({},q))); if(n>1) gr.push({i:ab,l:st.length,n}); ab=aus.length; continue; }
    m=/^(\S+)\s+(\d+(?:[.,]5)?|\?)\s*(takte?)?\s*(\??)$/i.exec(s);
    if(!m){ const eng=/^([A-H][#b]?m?)(\d+)$/.test(s); return {grund:/^\S+$/.test(s)?(eng?'band.f.leerzeichen':'band.f.zahl'):'band.f.unklar',wert:s}; }
    const pause=/^(pause|n\.?c\.?)$/i.test(m[1]); if(!pause&&!bbAkkord(m[1])) return {grund:'band.f.akkord',wert:m[1]};
    const offen=m[2]==='?', d=offen?nb:parseFloat(m[2])*(m[3]?nb:1); if(!(d>0&&d<=128)) return {grund:'band.f.zahl',wert:s};
    aus.push({c:pause?null:m[1],d,u:offen||!!m[4]}); }
  aus.gr=gr; return aus.length?{aus}:{grund:'band.f.leer',wert:''}; }
function bbLesen(text){
  const B={ok:false,zeilen:[],kopf:{titel:'',tempo:null,takt:'4/4',nb:4,kapo:0,griff:false},teile:{},varianten:{},folge:null,texte:{},griffe:{}};
  const Z=String(text||'').replace(/\r/g,'').split('\n').map((t,i)=>({nr:i+1,txt:t.trim()})).filter(z=>z.txt&&!/^```/.test(z.txt)&&z.txt[0]!=='#');
  const err=(z,g,w)=>{ z.ok=false; z.grund=g; z.wert=w==null?'':w; };
  Z.forEach(z=>z.ok=true); B.zeilen=Z; if(!Z.length) return B;
  if(!/^befehle\s+v2$/i.test(Z[0].txt)) err(Z[0],'band.f.version',Z[0].txt.slice(0,30));
  // Erst der Kopf (Taktart wird für „Takte“ und „?“ gebraucht), dann Teile, dann Ablauf, Text und Griffe
  const teil=z=>{ const i=z.txt.indexOf(':'); return i<0?null:[z.txt.slice(0,i).trim(),z.txt.slice(i+1).trim()]; };
  const rest=[]; const K=B.kopf;
  Z.slice(/^befehle/i.test(Z[0].txt)?1:0).forEach(z=>{ const p=teil(z); if(!p) return err(z,'band.f.doppelpunkt',z.txt.slice(0,30)); const k=bbKlein(p[0]), v=p[1];
    if(k==='titel'){ K.titel=v; } else if(k==='tempo'){ if(v==='?'){ K.tempo=null; } else { const n=parseFloat(v.replace(',','.')); if(n>=20&&n<=300) K.tempo=n; else err(z,'band.f.tempo',v); } }
    else if(k==='taktart'){ if(v!=='?'){ const m=/^(\d{1,2})\s*\/\s*(2|4|8|16)$/.exec(v); if(m&&+m[1]>0&&+m[1]<=16){ K.takt=m[1]+'/'+m[2]; K.nb=+m[1]; } else err(z,'band.f.taktart',v); } }
    else if(k==='kapo'||k==='capo'){ if(v!=='?'){ const n=/^\d{1,2}$/.test(v)?+v:-1; if(n>=0&&n<=12) K.kapo=n; else err(z,'band.f.kapo',v); } }
    else if(k==='akkorde'){ const g=bbKlein(v); if(g==='griff'||g==='capo') K.griff=true; else if(g==='klingend'||g==='no capo') K.griff=false; else err(z,'band.f.akkorde',v); }
    else rest.push([z,p[0],v]); });
  const spaet=[], vz=[];
  rest.forEach(([z,k,v])=>{ const n=bbTeil(k); if(n){ const r=bbFolge(v,K.nb); if(r.aus) B.teile[n]=r.aus; else err(z,r.grund,r.wert); return; }
    const m=/^(.+?)\s+(\d{1,2})$/.exec(k), vn=m&&bbTeil(m[1]); if(vn){ const r=bbFolge(v,K.nb); if(r.aus){ B.varianten[vn+' '+(+m[2])]=r.aus; vz.push([z,vn,+m[2]]); } else err(z,r.grund,r.wert); return; } // „Strophe 2: …“ = dieser Durchgang hat andere Akkorde (seit 2.7)
    spaet.push([z,k,v]); });
  spaet.forEach(([z,k,v])=>{ if(bbKlein(k)!=='ablauf') return; const f=[]; for(const roh of v.split(',')){ let s=roh.trim(), n=1; if(!s) continue; const m=/^(.*?)\s+(?:mal|x)\s*(\d+)$/i.exec(s); if(m){ s=m[1]; n=+m[2]; }
      const name=bbTeil(s); if(!name) return err(z,'band.f.teil',s); if(!B.teile[name]) return err(z,'band.f.teilFehlt',name); for(let i=0;i<Math.min(n,32);i++) f.push(name); } if(f.length) B.folge=f; else err(z,'band.f.leer',''); });
  if(!B.folge) B.folge=BB_TEILE.filter(n=>B.teile[n]).sort((a,b)=>Object.keys(B.teile).indexOf(a)-Object.keys(B.teile).indexOf(b));
  vz.forEach(([z,n,nr])=>{ if(!B.teile[n]) err(z,'band.f.teilFehlt',n); else if(nr<1||B.folge.filter(x=>x===n).length<nr) err(z,'band.f.durchgang',n+' '+nr); });
  spaet.forEach(([z,k,v])=>{ if(bbKlein(k)==='ablauf') return; let m;
    if((m=/^text\s+(.+?)(?:\s+(\d+))?$/i.exec(k))){ const n=bbTeil(m[1]), nr=+(m[2]||1); if(!n) return err(z,'band.f.teil',m[1]); if(!B.teile[n]) return err(z,'band.f.teilFehlt',n);
      if(B.folge.filter(x=>x===n).length<nr) return err(z,'band.f.durchgang',n+' '+nr);
      const st=[]; const re=/\[([^\]]*)\]([^\[]*)/g; let q; while((q=re.exec(v))) st.push([q[1].trim(),q[2]]); const vor=v.split('[')[0];
      const soll=(B.varianten[n+' '+nr]||B.teile[n]).filter(s=>s.c); if(st.length!==soll.length) return err(z,'band.f.anzahl',st.length+' / '+soll.length);
      const i=st.findIndex((s,j)=>s[0]!==soll[j].c); if(i>=0) return err(z,'band.f.textAkkord',(i+1)+': '+st[i][0]+' ≠ '+soll[i].c);
      if(vor.trim()) st[0][1]=vor+st[0][1]; B.texte[n+' '+nr]=st.map(s=>s[1]); return; }
    if((m=/^griff\s+(\S+)$/i.exec(k))){ if(v==='?') return; const g=bbGriff(v); if(!bbAkkord(m[1])) return err(z,'band.f.akkord',m[1]); if(!g) return err(z,'band.f.griff',v); B.griffe[m[1]]=g; return; }
    err(z,'band.f.befehl',k.slice(0,30)); });
  B.ok=Z.every(z=>z.ok)&&B.folge.length>0; return B; }
// Ausschreiben. segs: {i,teil,c,b,l,u,t,zl} – b/l in Schlägen, t = Text der Stelle, zl = Nummer der Textzeile am Anfang der Stelle
// zeilen: Textzeilen für Karaoke: {b,e,st:[{b,t}]}
function bbBauen(B){ const nb=B.kopf.nb, segs=[], teile=[], zeilen=[], zahl={}, wie={}; B.folge.forEach(n=>zahl[n]=(zahl[n]||0)+1); let b=0;
  B.folge.forEach(n=>{ wie[n]=(wie[n]||0)+1; const nr=wie[n], name=n+(zahl[n]>1?' '+nr:''), tx=B.texte[n+' '+nr], P={name,art:n,nr,b,l:0}; teile.push(P); let j=0, z=null;
    (B.varianten[n+' '+nr]||B.teile[n]).forEach(q=>{ const s={i:segs.length,teil:teile.length-1,c:q.c,b,l:q.d,u:q.u,t:''}; segs.push(s);
      if(tx&&q.c){ const roh=tx[j++]; const st=roh.split('/'); s.t=roh.replace(/\s*\/\s*/g,' ').trim(); // Silben getrennt: „with|in“ bekommt einen Bindestrich
        if(j<tx.length&&/\p{L}$/u.test(roh)&&/^\p{L}/u.test(tx[j])) s.t+='-';
        st.forEach((x,k)=>{ if(k>0) z=null; if(!x.trim()) return; if(!z){ z={b,st:[]}; zeilen.push(z); } z.st.push({b,t:x}); }); }
      b+=q.d; }); P.l=b-P.b; });
  zeilen.forEach((z,i)=>{ const T=teile.find(p=>z.b>=p.b&&z.b<p.b+p.l), n=zeilen[i+1]; z.e=n&&n.b<T.b+T.l?n.b:T.b+T.l; const l=z.st.length-1; z.st[0].t=z.st[0].t.trimStart(); z.st[l].t=z.st[l].t.trimEnd(); });
  return {nb,segs,teile,zeilen,schlaege:b}; }
// ---- Zurück in den Block (Ein Stück, zwei Ansichten, 2.7): geänderte Akkorde je Durchgang → neuer Block-Text ----
// E = [{q: Schlagposition, c: Akkordname, u, sid: Nummer der ursprünglichen Stelle}], S = bbBauen(B) vom Öffnen. Ergebnis {P: [{art,nr,b,l,segs:[{b,c,d,u,t}]}], weg: Akkorde hinter dem Ende}
// Teile, Längen und Ablauf bleiben, wie sie sind. Akkorde liegen auf Achteln (halben Schlägen). Der Liedtext wandert mit seinem Akkord, kein Wort geht verloren.
function bbAusAkkorden(B,S,E){ const n=S.schlaege, L=[], weg=[]; let vor=-1;
  E.slice().sort((a,b)=>a.q-b.q).forEach(e=>{ let b=Math.max(0,Math.round(e.q*2)/2); if(b<=vor) b=vor+.5; if(b>=n-1e-6){ weg.push(e); return; } vor=b; e.b=b; L.push({b,c:e.c,u:!!e.u,sid:e.sid}); });
  S.segs.forEach(s=>{ if(!s.c&&!L.some(x=>x.b>=s.b-1e-6&&x.b<s.b+s.l-1e-6)) L.push({b:s.b,c:null,u:!!s.u}); }); L.sort((a,b)=>a.b-b.b);
  let last=null; const P=S.teile.map((p,k)=>{ const I=L.filter(x=>x.b>=p.b-1e-6&&x.b<p.b+p.l-1e-6).map(x=>Object.assign({},x,{t:null})); if(!I.length||I[0].b>p.b+1e-6) I.unshift({b:p.b,c:last,u:false,t:null}); // der vorige Akkord klingt in den Teil hinein
    I.forEach((x,i)=>x.d=(i+1<I.length?I[i+1].b:p.b+p.l)-x.b); last=I[I.length-1].c;
    const tx=B.texte[p.art+' '+p.nr], A=I.filter(x=>x.c); if(!tx) return {art:p.art,nr:p.nr,b:p.b,l:p.l,segs:I}; A.forEach(x=>x.T=[]);
    // Der Text geht mit seinem Akkord (sid). Überholt ein Akkord einen anderen, bleibt trotzdem die Reihenfolge der Worte (längste aufsteigende Folge), der Rest geht zur nächsten freien Stelle
    const alt=S.segs.filter(s=>s.teil===k&&s.c), Z=alt.map(s=>{ let z=-1; A.forEach((x,i)=>{ if(x.sid===s.i&&(z<0||Math.abs(x.b-s.b)<Math.abs(A[z].b-s.b))) z=i; }); return z; }), len=[], vor=[]; let ende=-1; Z.forEach((z,j)=>{ len[j]=z<0?0:1; vor[j]=-1; if(z<0) return; for(let i=0;i<j;i++) if(Z[i]>=0&&Z[i]<z&&len[i]+1>len[j]){ len[j]=len[i]+1; vor[j]=i; } if(ende<0||len[j]>len[ende]) ende=j; });
    const fest=new Set(); for(let j=ende;j>=0;j=vor[j]) fest.add(j); let lo=-1; alt.forEach((s,j)=>{ let z=Z[j]; if(!fest.has(j)){ let hi=A.length; for(let i=j+1;i<alt.length;i++) if(fest.has(i)){ hi=Z[i]; break; } z=-1; for(let i=lo+1;i<hi;i++) if(Math.abs(A[i].b-s.b)<=1&&(z<0||Math.abs(A[i].b-s.b)<Math.abs(A[z].b-s.b))) z=i; if(z<0){ z=Math.max(0,lo); while(z+1<hi&&A[z+1].b<=s.b+1e-6) z++; } } if(A[z]) A[z].T.push(tx[j]); lo=Math.max(lo,z); });
    A.forEach(x=>{ x.t=x.T.join(''); delete x.T; }); return {art:p.art,nr:p.nr,b:p.b,l:p.l,segs:I}; });
  return {P,weg}; }
// Innere Wiederholungen eines Teils in Schlägen: [{off,l,ab:[Beginn je Durchlauf],bis:[gültige Länge]}]. Aus „mal n“, sonst wenn sich der Anfang Stelle für Stelle wiederholt.
// Ein angefangener letzter Durchlauf („mal 3, Em9 4, C2 2“) zählt mit, soweit er gleich ist
function bbInnen(F){ const k=F.map(q=>(q.c||'')+' '+q.d), P=[0]; F.forEach(q=>P.push(P[P.length-1]+q.d)); let gr=F.gr||[]; if(!gr.length){ const w=bbAnfang(k); if(w.n>1&&w.l>1) gr=[{i:0,l:w.l,n:w.n}]; }
  return gr.map(({i,l,n})=>{ const o={off:P[i],l:P[i+l]-P[i],ab:[],bis:[]}; for(let j=0;j<n;j++){ o.ab.push(P[i+j*l]); o.bis.push(o.l); } const e=i+n*l; let m=0; while(m<l&&e+m<k.length&&k[e+m]===k[i+m]) m++; if(m){ o.ab.push(P[e]); o.bis.push(P[e+m]-P[e]); } return o; }); }
// Wie oft wiederholt sich der Anfang der Liste? l Stellen, n-mal
function bbAnfang(T){ let L=0, n=1, g=1; for(let l=1;l<=T.length/2;l++){ let k=1; while((k+1)*l<=T.length&&T.slice(0,l).every((x,i)=>x===T[k*l+i])) k++; k=Math.min(k,64); if(k>1&&l*(k-1)>g){ g=l*(k-1); L=l; n=k; } } return {l:L,n}; }
const bbStelle=s=>(s.c||'Pause')+' '+String(+s.d.toFixed(2))+(s.u?'?':'');
// Folge als Zeile: Wiederholt sich der Anfang, steht „mal n“ da, der Rest ausgeschrieben
function bbZeile(segs){ const T=segs.flatMap(s=>{ const o=[]; let d=s.d; while(d>128){ o.push(bbStelle({c:s.c,d:128,u:s.u})); d-=128; } o.push(bbStelle({c:s.c,d,u:s.u})); return o; }); const {l:L,n}=bbAnfang(T); return n>1?T.slice(0,L).concat('mal '+n,T.slice(L*n)).join(', '):T.join(', '); }
const bbGriffTxt=f=>f.map(v=>v<0?'x':v>9?'('+v+')':v).join('');
// Schreibt die Durchgänge P in den Block. Unveränderte Zeilen, Reihenfolge und Kommentare bleiben. Weicht ein Durchgang ab, bekommt er eine eigene Zeile („Strophe 2: …“).
function bbSchreiben(text,P,griffe){ const B=bbLesen(text), key=L=>L.map(s=>[s.c||'',s.d,s.u?1:0].join('|')).join(';'), D={}, aus=[], fertig=new Set(), G=Object.assign({},griffe||{});
  P.forEach(p=>{ const k=key(p.segs), d=D[p.art]||(D[p.art]={alt:key(B.teile[p.art]),n:{},p:[]}); d.p.push({nr:p.nr,k,segs:p.segs}); d.n[k]=(d.n[k]||0)+1; });
  Object.values(D).forEach(d=>{ d.k=d.n[d.alt]?d.alt:Object.keys(d.n).reduce((a,b)=>d.n[b]>d.n[a]?b:a); d.segs=(d.p.find(q=>q.k===d.k)||d.p[0]).segs; });
  const Z=String(text).replace(/\r/g,'').split('\n'), teil=z=>{ const i=z.indexOf(':'); return z.trim()[0]==='#'||i<0?null:[z.slice(0,i).trim(),z.slice(i+1).trim()]; }, vari=k=>{ const m=/^(.+?)\s+(\d{1,2})$/.exec(k), n=m&&bbTeil(m[1]); return n?n+' '+(+m[2]):null; }, altV={}; Z.forEach(z=>{ const p=teil(z), v=p&&vari(p[0]); if(v) altV[v]=z; });
  Z.forEach(z=>{ const p=teil(z); if(!p) return aus.push(z); const n=bbTeil(p[0]), v=n?null:vari(p[0]); if(v) return;
    if(n){ const d=D[n]; if(!d) return aus.push(z); aus.push(d.k===d.alt?z:p[0]+': '+bbZeile(d.segs)); if(fertig.has(n)) return; fertig.add(n); d.p.forEach(q=>{ if(q.k===d.k) return; const w=n+' '+q.nr; aus.push(altV[w]&&B.varianten[w]&&key(B.varianten[w])===q.k?altV[w]:w+': '+bbZeile(q.segs)); }); return; }
    let m=/^text\s+(.+?)(?:\s+(\d+))?$/i.exec(p[0]); const tn=m&&bbTeil(m[1]); if(tn){ const nr=+(m[2]||1), q=P.find(q=>q.art===tn&&q.nr===nr), alt=B.texte[tn+' '+nr], soll=q&&q.segs.filter(s=>s.c); if(!q||!alt) return aus.push(z); const vorher=(B.varianten[tn+' '+nr]||B.teile[tn]).filter(s=>s.c); if(soll.length===alt.length&&soll.every((s,i)=>s.c===vorher[i].c&&s.t===alt[i])) return aus.push(z); return soll.length?aus.push(p[0]+': '+soll.map(s=>'['+s.c+']'+(s.t||'')).join('').trim()):0; }
    m=/^griff\s+(\S+)$/i.exec(p[0]); if(m&&G[m[1]]){ const f=G[m[1]]; delete G[m[1]]; return aus.push(B.griffe[m[1]]&&B.griffe[m[1]].join()===f.join()?z:p[0]+': '+bbGriffTxt(f)); } aus.push(z); });
  while(aus.length&&!aus[aus.length-1].trim()) aus.pop(); Object.keys(G).forEach(c=>aus.push('Griff '+c+': '+bbGriffTxt(G[c]))); return aus.join('\n'); }
// Akkordname um n Halbtöne verschieben; flach = mit ♭ schreiben
const BB_S=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'], BB_F=['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
function bbName(c,n,flach,h){ const a=bbAkkord(c); if(!a) return c; const N=pc=>{ let x=(flach?BB_F:BB_S)[((pc+n)%12+12)%12]; if(h) x=x==='B'?'H':x==='B♭'?'B':x; return x; };
  if(!n){ const v=x=>{ let y=x.replace('#','♯').replace(/^([A-H])b/,'$1♭').replace('H','B'); if(h) y=y==='B'?'H':y==='B♭'?'B':y; return y; }; const m=BB_AKK.exec(c); return v(m[1]+m[2])+m[3]+(m[4]?'/'+v(m[4]+m[5]):''); }
  return N(a.pc)+a.art+(a.bass==null?'':'/'+N(a.bass)); }
// ♭ oder ♯: nach dem ersten Akkord des Stücks (F, B♭, E♭, A♭, D♭ und Dm, Gm, Cm, Fm, B♭m → ♭)
function bbFlach(c,n){ const a=c&&bbAkkord(c); if(!a) return false; const pc=((a.pc+n)%12+12)%12, moll=/^m(?!aj)/.test(a.art); return (moll?[2,7,0,5,10]:[5,10,3,8,1]).includes(pc); }
// Zeiten je Schlag: aus angetippten Einsen (je Takt eine Zeit, k = Taktnummer ab 0), geglättet; davor/danach mit dem Tempo am Rand fortgesetzt
function bbZeitenAusEinsen(eins,nb,n){ const E=eins.slice().sort((a,b)=>a.k-b.k); if(E.length<2) return null;
  const g=E.map((e,i)=>{ const W=E.slice(Math.max(0,i-2),i+3); const mk=W.reduce((s,x)=>s+x.k,0)/W.length, mt=W.reduce((s,x)=>s+x.t,0)/W.length; let a=0,c=0; W.forEach(x=>{ a+=(x.k-mk)*(x.t-mt); c+=(x.k-mk)**2; }); return {k:e.k,t:mt+(c?a/c:0)*(e.k-mk)}; });
  const st=(i,j)=>(g[j].t-g[i].t)/(g[j].k-g[i].k), L=g.length-1, v=st(0,Math.min(L,4)), h=st(Math.max(0,L-4),L); if(!(v>0&&h>0)) return null;
  const T=[]; for(let q=0;q<=n;q++){ const k=q/nb; let t; if(k<=g[0].k) t=g[0].t+(k-g[0].k)*v; else if(k>=g[L].k) t=g[L].t+(k-g[L].k)*h; else { let i=0; while(g[i+1].k<k) i++; t=g[i].t+(k-g[i].k)*st(i,i+1); } T.push(Math.round(t*1000)/1000); }
  return T; }
function bbZeitenAusTempo(t0,bpm,n){ const T=[]; for(let q=0;q<=n;q++) T.push(Math.round((t0+q*60/bpm)*1000)/1000); return T; }
// Schlagposition ↔ Zeit (Z = Zeiten je Schlag, aufsteigend)
function bbPos(Z,t){ const L=Z.length-1; if(L<1) return 0; if(t<Z[0]) return (t-Z[0])/(Z[1]-Z[0]); if(t>=Z[L]) return L+(t-Z[L])/(Z[L]-Z[L-1]); let a=0,b=L; while(b-a>1){ const m=(a+b)>>1; if(Z[m]<=t) a=m; else b=m; } return a+(t-Z[a])/(Z[b]-Z[a]); }
function bbZeit(Z,q){ const L=Z.length-1; if(q<=0) return Z[0]+q*(Z[1]-Z[0]); if(q>=L) return Z[L]+(q-L)*(Z[L]-Z[L-1]); const i=Math.floor(q); return Z[i]+(q-i)*(Z[i+1]-Z[i]); }
if(typeof module!=='undefined') module.exports={bbLesen,bbBauen,bbAkkord,bbGriff,bbName,bbFlach,bbZeitenAusEinsen,bbZeitenAusTempo,bbPos,bbZeit,bbAusAkkorden,bbSchreiben,bbZeile,bbInnen};
