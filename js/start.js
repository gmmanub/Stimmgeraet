refresh();
// Vollbild beim Öffnen von Stimmgerät, Akkorde und Band (Manu 25.12.). Nur mit Finger- oder Mausklick erlaubt; geht es nicht, bleibt alles wie bisher.
// Beim Zurückgehen zum Start bleibt es an (sonst blendet Android jedes Mal seinen Hinweis ein). Beenden: Vollbild-Knopf oder Zurück-Geste.
{ const voll=()=>{ const d=document, el=d.documentElement, f=el.requestFullscreen||el.webkitRequestFullscreen; if(!f||d.fullscreenElement||d.webkitFullscreenElement) return; try{ const p=f.call(el,{navigationUI:'hide'}); if(p&&p.catch) p.catch(()=>{}); }catch(e){} };
  ['#launch','#launchChords','#launchBand'].forEach(id=>$(id).addEventListener('click',voll)); }
