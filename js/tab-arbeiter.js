// =================== Ton-Erkennung für „Tab“ (Band) und Zupfen (Akkorde) im Hintergrund (Web Worker): guitab E25 auf ONNX Runtime ===================
// Eingang {x: Float32Array, 22 050 Hz mono}; Ausgang {art:'laden',mb,von} · {art:'rechnen',teil 0–1} · {art:'fertig',toene:[{t,m,d,p}]} (Zeit, Tonhöhe, Dauer, Sicherheit) · {art:'fehler',text}.
// Modell und Rechenkern liegen NICHT im Repo (Lizenz des Modells CC BY-NC-SA 4.0): Sie kommen beim ersten Mal vom Anbieter und bleiben dann auf dem Gerät.
// Anderes Modell einbauen: nur diese Datei ändern, der Ausgang bleibt gleich.
import * as ort from '../lib/ort/ort.wasm.bundle.min.mjs';
import {cqtFeature} from '../lib/guitab/dsp.js';
import {predict,extractNotes} from '../lib/guitab/notes.js';
const LAGER='gitarre-modelle-1', KERN='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.wasm', MODELL='https://huggingface.co/danmor/guitab/resolve/main/guitab_e25.onnx', MB={[KERN]:14.2,[MODELL]:20.1}, GES=34;
let fertigMB=0;
async function hole(url){ let c=null; try{ c=await caches.open(LAGER); const d=await c.match(url); if(d){ fertigMB+=MB[url]; return await d.arrayBuffer(); } }catch(e){}
  const r=await fetch(url); if(!r.ok) throw new Error('laden '+r.status); const l=r.body.getReader(), T=[]; let n=0, z=0; for(;;){ const {done,value}=await l.read(); if(done) break; T.push(value); n+=value.length; if(performance.now()-z>150){ z=performance.now(); postMessage({art:'laden',mb:Math.min(GES,Math.round(fertigMB+n/1048576)),von:GES}); } }
  const soll=+r.headers.get('content-length'), b=new Uint8Array(n); let o=0; T.forEach(x=>{ b.set(x,o); o+=x.length; }); if(n<1e6||(soll&&!r.headers.get('content-encoding')&&n!==soll)) throw new Error('unvollständig'); fertigMB+=MB[url];
  if(c) try{ await c.put(url,new Response(b,{headers:{'content-type':'application/octet-stream'}})); }catch(e){} return b.buffer; }
self.onmessage=async e=>{ try{ const x=e.data.x; ort.env.wasm.numThreads=1; ort.env.logLevel='error'; ort.env.wasm.wasmBinary=await hole(KERN); const s=await ort.InferenceSession.create(new Uint8Array(await hole(MODELL)),{executionProviders:['wasm']});
  const dsp=await (await fetch(new URL('../lib/guitab/dsp.json',import.meta.url))).json(), teil=p=>postMessage({art:'rechnen',teil:p}); teil(0);
  const f=cqtFeature(x,dsp,p=>teil(p*.2)), W=432, P=await predict(f.data,f.frames,dsp.n_bins,async q=>{ const o=await s.run({x:new ort.Tensor('float32',q,[1,W,dsp.n_bins])}); return {tab:o.tab.data,onset:o.onset.data}; },p=>teil(.2+p*.8),W);
  postMessage({art:'fertig',toene:extractNotes(P,{onset:.45}).map(n=>({t:n.onset,m:n.pitch,d:n.offset-n.onset,p:n.score}))}); }catch(err){ postMessage({art:'fehler',text:String(err&&err.message||err)}); } };
