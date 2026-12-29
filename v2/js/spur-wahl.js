// =================== Spur in Edit wechseln und Spuren sperren (2.14, Freigabe Manu 29.12.) ===================
// Wechseln: Name oben in Edit (#cspur) → Liste (#cspurL). Eigener Weg ohne Umweg über Play: sichern, leeren, Neues zeigen; Stelle und sichtbarer Takt bleiben, die Tab-Auswahl in Play auch (CH.spur.gew).
// Sperren: p.zu=1 an der Spur, wandert in Stück- und Spur-Datei mit. An der Hauptaufnahme gilt es für „Akkorde (Stück)“: Block und ihr Tab zusammen.
// Geprüft wird an zwei Stellen: in Edit swFest() (vor openEdit, Ziehen, Ändern-Modus, leerer Stelle, Knöpfen SW_TABU und Sprache), überall sonst swDarf(p), das fragt und auf Wunsch entsperrt.
const SW={tm:0,neu:false};
const SW_ZU='<path d="M6.5 11h11v8.5h-11z"/><path d="M8.8 11V8a3.2 3.2 0 0 1 6.4 0v3"/>', SW_AUF='<path d="M6.5 11h11v8.5h-11z"/><path d="M8.8 11V7a3.2 3.2 0 0 1 6.2-1.1"/>';
const swBild=zu=>`<svg viewBox="0 0 24 24" aria-hidden="true">${zu?SW_ZU:SW_AUF}</svg>`;
function swSchloss(){ const s=bdEl('span','bschl'); s.innerHTML=swBild(true); return s; }
const swSpur=()=>CH.spur?CH.spur.p:CH.stk?esHaupt()||null:null; // was Edit gerade zeigt
function swFest(){ const p=swSpur(); return !!p&&!!p.zu; }
const swName=p=>!p||p.typ==='band-aufnahme'?t('sperre.stueck'):bsName(p);
const swIst=(p,zu=!!p.zu)=>p.typ==='band-aufnahme'?t(zu?'sperre.istStueck':'sperre.offenStueck'):t(zu?'sperre.ist':'sperre.offen',{n:bsName(p)});

// ---- Sperren und entsperren ----
// Vor dem Sperren wird gesichert, danach schreibt Edit an dieser Spur nichts mehr
async function swSperre(p,zu){ if(!p||!!p.zu===!!zu) return true; if(zu&&swSpur()===p){ closeEdit(); setEditMode(false); if((CH.spur?await spSichern():await esSichern())===false) return false; } if(zu) p.zu=1; else delete p.zu; await bdSichern(); swUI(); if(swSpur()===p){ if(zu){ VB.frage=null; vbFrageUI(); } else vbPlan(); } return true; }
// Darf diese Spur geändert werden? Gesperrt: fragen, „Entsperren“ entsperrt und macht weiter
async function swDarf(p){ if(!p||!p.zu) return true; const st=BD.st; if(!await swHuelle(()=>bdFrage(swIst(p),t('sperre.auf')))||BD.st!==st) return false; return swSperre(p,false); }
// Fenster der Band über Edit zeigen: #band liegt so lange durchsichtig darüber
async function swHuelle(fn){ const b=$('#band'); if(b.classList.contains('on')) return fn(); b.classList.add('on','huelle'); try{ return await fn(); } finally{ b.classList.remove('on','huelle'); } }
// Schalter unter „Mehr ⋯“
function swSchalter(p){ const b=bdEl('button','bzeile bmb'), s=bdEl('span','bschl'), i=bdEl('p','bschi',t(p.typ==='band-aufnahme'?'sperre.infoStueck':'sperre.info')), ui=()=>{ s.innerHTML=swBild(!!p.zu); b.setAttribute('aria-pressed',!!p.zu); }; b.id='bSperre'; b.append(bdEl('span','',t('sperre.schalter')),s); b.onclick=async()=>{ await swSperre(p,!p.zu); ui(); }; ui(); return [b,i]; }

// ---- Edit: Schloss oben, Zeile unten ----
function swUI(){ const p=swSpur(), zu=swFest(), b=$('#csperr'), n=$('#cspur'), geht=swGeht(), w=$('#cspurW'); w.hidden=!(CH.stk&&CH.stk.von==='akk'); b.hidden=!p; b.classList.toggle('on',zu); b.setAttribute('aria-pressed',zu); b.setAttribute('aria-label',t(zu?'sperre.auf':'sperre.zu')); b.title=t(zu?'sperre.auf':'sperre.zu'); b.innerHTML=swBild(zu); $('#chords').classList.toggle('fest',zu); n.classList.toggle('wahl',geht); n.disabled=!geht; n.title=geht?t('wechsel.titel'):''; if(!zu) swZeigAus(); swListe(false); }
function swZeigAus(){ clearTimeout(SW.tm); $('#csperrz').classList.remove('on'); }
function swZeig(){ const p=swSpur(); if(!p||!p.zu) return; $('#cbanner').classList.remove('on'); $('#csperrTxt').textContent=swIst(p); $('#csperrz').classList.add('on'); clearTimeout(SW.tm); SW.tm=setTimeout(swZeigAus,8000); }
$('#csperr').addEventListener('click',async()=>{ const p=swSpur(); if(!p||ES.laeuft) return; const zu=!p.zu; if(await swSperre(p,zu)) cMsg(swIst(p)); else cMsg(t('speichern.fehler')); });
$('#csperrAuf').addEventListener('click',async()=>{ const p=swSpur(); if(p&&await swSperre(p,false)) cMsg(swIst(p)); });
const SW_TABU='#cundo,#credo,#cSayUndo,#calign,#cmChk,#cedit,#cspLage button,#cspEchoK,#cverb button,#chalf,#cdouble,#cbigName';
$('#chords').addEventListener('click',e=>{ if(!swFest()||!e.target.closest(SW_TABU)) return; e.preventDefault(); e.stopImmediatePropagation(); closeCMenu(); swZeig(); },true);
{ const o=openEdit; openEdit=function(){ if(swFest()) return swZeig(); return o.apply(this,arguments); };
  const m=setEditMode; setEditMode=function(an){ if(an&&swFest()) return swZeig(); return m.apply(this,arguments); };
  const z=emptyTap; emptyTap=function(act){ return z.call(this,act&&swFest()?swZeig:act); };
  const d=pressStart; pressStart=function(){ if(!swFest()) return d.apply(this,arguments); }; }

// ---- Spur wechseln ----
const swGeht=()=>!!(CH.spur||CH.stk), swKnopf=()=>CH.stk&&CH.stk.von==='akk'?$('#cspurW'):$('#cspur'); // direkt in Edit geöffnet: Der Name führt zu „Stücke“, daneben steht „Akkorde“ (2.14.1, Manu 29.12.)
function swListe(an){ const L=$('#cspurL'); if(an==null) an=!L.classList.contains('on'); an=an&&swGeht(); L.classList.toggle('on',an); swKnopf().setAttribute('aria-expanded',an); if(!an) return; closeCPops(); closeCMenu(); closeEdit(); L.textContent='';
  [null].concat(bsExtra().filter(spKann)).forEach(p=>{ const b=bdEl('button'), s=bdEl('span'), da=!p||!!p.tab, q=p||esHaupt(); b.setAttribute('role','menuitem'); b.append(bdEl('b','',swName(p)),s); if(!da){ b.classList.add('leer'); s.textContent=t('tab.nochKeiner'); } if(q&&q.zu){ const x=swSchloss(); x.setAttribute('aria-label',t('sperre.gesperrt')); s.append(x); } if(p?CH.spur&&CH.spur.p===p:!!CH.stk) b.setAttribute('aria-current','true'); b.onclick=()=>{ swListe(false); swWechsel(p); }; L.append(b); }); const r=swKnopf().getBoundingClientRect(), o=$('#chords').getBoundingClientRect(); L.style.left=clamp(r.left-o.left,8,Math.max(8,o.width-L.offsetWidth-8))+'px'; }
$('#cspur').addEventListener('click',()=>swListe()); $('#cspurW').addEventListener('click',()=>swListe());
document.addEventListener('click',e=>{ if($('#cspurL').classList.contains('on')&&!e.target.closest('#cspurL,#cspur,#cspurW')) swListe(false); },true);
// Der oberste sichtbare Takt steht nach dem Wechsel wieder an derselben Stelle auf dem Bildschirm
function swAnker(){ const c=$('#cbody'), o=c.getBoundingClientRect().top; if(c.scrollTop<4) return {k:0,oben:true}; for(const e of document.querySelectorAll('#cstrip [data-barno]')){ const y=e.getBoundingClientRect(); if(y.bottom>o+40) return {k:+e.dataset.barno,y:y.top-o}; } return null; }
function swAnkerZu(a){ if(!a) return; const c=$('#cbody'), e=document.querySelector(`#cstrip [data-barno="${a.k}"]`); if(a.oben) c.scrollTop=0; else if(e) c.scrollTop+=e.getBoundingClientRect().top-c.getBoundingClientRect().top-a.y; }
function swStelle(pos){ BD.pos=clamp(pos,0,Math.max(0,bdEnde()-.1)); if(BD.loop&&(BD.pos<BD.loop.a-.01||BD.pos>=BD.loop.e)){ BD.loop=null; bdLoopBild(); bdKnoepfe(); } }
// p = Spur, null = „Akkorde (Stück)“
async function swWechsel(p){ const st=BD.st; if(!st||ES.laeuft||!swGeht()) return false; if(p?CH.spur&&CH.spur.p===p:!!CH.stk) return true; ES.laeuft=true;
  try{ if(PL.on) plStop(); closeEdit(); setEditMode(false);
    if(p){ const erst=!p.tab, an=bdE().tab?spAn().map(q=>q.id):[]; if(!await swHuelle(async()=>(!erst||await bdFrage(t('wechsel.frage',{n:bsName(p)}),t('tab.erkennen')))&&await spHole(p))||BD.st!==st||!swGeht()) return false; if(erst&&an.length) spMerk(an); } // ein neuer Tab drängt sich in Play nicht vor
    const anker=swAnker(), K=CH.stk, von=K?K.von:CH.spur.von||'band', lied=K?CH.song:CH.spur.lied, pos=PL.pos!=null?PL.pos:CH.spur?CH.spur.pos:null; if((K?await esSichern():await spSichern())===false){ cMsg(t('speichern.fehler')); return false; }
    if(pos!=null) BD.pos=clamp(pos,0,Math.max(0,bdEnde()-.1)); CH.spur=CH.stk=null; $('#chords').classList.remove('spur','stk','vband'); blattLeeren(); CH.song=null; if(K&&K.neu){ bdBauen(); SW.neu=true; } // SW.neu: Play muss das Blatt noch einmal zeichnen, sobald es zu sehen ist
    if(p){ await spZeige(p,{pos}); if(CH.spur){ Object.assign(CH.spur,{von,lied}); if(von==='akk'){ SW.neu=true; $('#cclose').setAttribute('aria-label',t('band.zurueck')); } } } else { ES.laeuft=false; if(von==='akk') ES.lied=lied; if(!await esAuf(von)){ esBandZeigen(); stopChords(); return false; } } swAnkerZu(anker); return true; } finally{ ES.laeuft=false; } }

// ---- Dateien ----
// Unterscheidet sich die Fassung q aus der Datei von der gesperrten Spur p?
const swAnders=(p,q)=>{ const tb=x=>JSON.stringify((spPruef(x.tab)||{}).toene||null); return (p.rev||0)!==(+q.rev||0)||bsStart(p)!==bsStart(q)||tb(p)!==tb(q); };
// Stück-Datei über ein vorhandenes Stück: Set mit den gesperrten Spuren, die bleiben sollen, null = abgebrochen
async function swLadeFrage(alt,o,eigene,nur){ const L=alt.spuren.filter(p=>{ if(!p.zu) return false; const q=eigene.find(z=>z.id===p.id), haupt=p.typ==='band-aufnahme'; if(nur) return !haupt&&!!q&&q.rev>p.rev; return !q||swAnders(p,q)||(haupt&&(o.block!==alt.block||JSON.stringify(o.zeiten||null)!==JSON.stringify(alt.zeiten||null)||JSON.stringify(esRein(o.akk))!==JSON.stringify(esRein(alt.akk)))); }); if(!L.length) return new Set();
  const w=await bdWahl(t('sperre.ladeFrage',{n:L.map(swName).join(', ')}),[['sperre.behalten','alt','haupt'],['sperre.ersetzen','neu','gefahr'],['band.abbrechen',null]]); return w==='alt'?new Set(L.map(p=>p.id)):w==='neu'?new Set():null; }

// ---- Sprache: „Gitarre 1 sperren“, „entsperren“, in Edit auch „zu Gitarre 1 wechseln“ und „zu den Akkorden wechseln“ ----
const swNorm=s=>' '+s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(' ').map(w=>({eins:1,zwei:2,zwo:2,drei:3,vier:4,fünf:5,sechs:6})[w]??w).join(' ')+' ';
const SW_WAUF=/ (ent ?sperr\p{L}*|auf ?sperr\p{L}*|freigeben|frei geben|freigabe|nicht mehr sperren|sperre (auf|aufheben|weg|lösen|lösch\p{L}*|aus)|schloss (auf|weg|öffnen|lösch\p{L}*)) /u, SW_WZU=/ ((zu|ab|ver)?sperr(e|en|t)?|gesperrt|(zu |ab )sperren|abschließen|verriegeln|schloss (zu|an)) /u, SW_WW=/ (wechsel|wechsle|wechseln|wechselt|zu|zur|zum|rüber|öffne|öffnen) /;
function swFinde(s){ const H=esHaupt(), L=bsExtra().slice().sort((a,b)=>bsName(b).length-bsName(a).length), n=L.find(p=>s.includes(swNorm(bsName(p)))); if(n) return n; if(H&&(/ (akkorde?n?|akkordansicht|stück|hauptaufnahme|bandaufnahme) /.test(s)||s.includes(swNorm(bsName(H))))) return H;
  const z=(/ (\d+) /.exec(s)||[])[1], nr=l=>l.length<2||!z?l[0]:l.find(p=>swNorm(bsName(p)).endsWith(' '+z+' '))||(z==='1'?l.find(p=>!/\d/.test(bsName(p))):null); const T=BS_TYP.filter(x=>x!=='frei').find(x=>s.includes(x)), M=T?bsExtra().filter(p=>p.typ===T):/gitarre/.test(s)?bsExtra().filter(spKann):[]; return nr(M)||null; }
function swSprache(txt){ if(!BD.st) return null; const s=swNorm(txt), edit=!!(CH.spur||CH.stk), auf=SW_WAUF.test(s), zu=!auf&&SW_WZU.test(s); const r=(ok,x)=>({ok:ok?1:0,txt:x,nosnap:1});
  if(auf||zu){ if(!edit&&!$('#band').classList.contains('on')) return null; const p=swFinde(s)||(edit?swSpur():null); if(!p){ if(edit) return null; bsFenster(); return r(1,t('band.spuren')); } swSperre(p,zu); return r(1,swIst(p,zu)); }
  if(!edit||!SW_WW.test(s)||/ (takt|bund|saite|play|band|tune|edit|echos?|loop) | s\d /.test(s)||/verschieb|kopier|lösch|markier/.test(s)) return null; const p=swFinde(s); if(!p) return null; const ziel=p===esHaupt()?null:p; if(!ziel&&/ stück /.test(s)) return null; if(ziel&&!spKann(ziel)) return r(0,t('tab.nurGitarre')); setTimeout(()=>swWechsel(ziel),300); return r(1,t('wechsel.zu',{n:swName(ziel)})); }
// Gesperrt: In Edit gehen nur noch Befehle, die nichts ändern (Abspielen und Loop prüft voxDo schon vorher)
const SW_FREI=/GEHZU|ZOOM|MET(AN|AUS)|WELLE(AN|AUS)|STIMMGERAET|HILFE|BEFLISTE|STUECKE|NEUSTUECK|LEERBLATT|SPEICHER|EDITAUS|(^| )(band|player)( |$)/;
function swVerbot(x){ if(!swFest()) return null; if(x&&(mcBefehl(x)||(SW_FREI.test(x)&&!/verbind|verbund|verknüpf|koppel|trenn/.test(x)))) return null; swZeig(); return {ok:0,txt:swIst(swSpur()),nosnap:1}; }
