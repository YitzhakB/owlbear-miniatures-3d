import './style.css';
import { makeFrameStage } from './frame-stage.js';
import { DEFAULT_MODEL, normalize, pointerYaw } from './core.js';
const $ = id => document.getElementById(id), stage = makeFrameStage($('mini'),DEFAULT_MODEL);
let yaw = 0, zoom = 1, px = 0, py = 0, panX = 0, panY = 0, drag = null, selected = true;
function place() {
  const board = $('board'), x = board.clientWidth / 2 + panX + px * zoom, y = board.clientHeight / 2 + panY + py * zoom;
  $('piece').style.left = `${x}px`; $('piece').style.top = `${y}px`;
  $('piece').style.width = $('piece').style.height = `${360 * zoom}px`;
  $('ring').style.left = `${x}px`; $('ring').style.top = `${y}px`;
  $('ring').style.width = $('ring').style.height = `${207 * zoom}px`;
  $('ring').hidden = !selected;
  const r = 103.5 * zoom;
  $('knob').style.left = `${r+(drag?.kind==='turn'?drag.offset||0:0)}px`; $('knob').style.top = `${r-360*389/512*zoom-32}px`;
  $('grid').style.backgroundSize = `${144 * zoom}px ${144 * zoom}px`;
  $('grid').style.backgroundPosition = `${panX}px ${panY}px`;
  stage.size(360 * zoom, 360 * zoom); stage.render(yaw);
  $('piece').setAttribute('aria-label', `Chibi 3D, orientación ${Math.round(yaw)} grados`);
}
new ResizeObserver(place).observe($('board'));
$('board').addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const turn = !!e.target.closest('#knob'), piece = !!e.target.closest('#piece');
  selected = turn || piece;
  drag = { x: e.clientX, y: e.clientY, px, py, panX, panY, yaw, kind: turn ? 'turn' : piece ? 'piece' : 'pan' };
  $('board').setPointerCapture(e.pointerId); place();
});
$('board').addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (drag.kind === 'turn') {
    drag.offset=dx; yaw=normalize(Math.round((drag.yaw+dx*.75)/5)*5);
  } else if (drag.kind === 'piece') { px = drag.px + dx/zoom; py = drag.py + dy/zoom; }
  else { panX = drag.panX + dx; panY = drag.panY + dy; }
  place();
});
for (const event of ['pointerup','pointercancel','lostpointercapture']) $('board').addEventListener(event,()=>{drag=null;place();});
$('piece').addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){e.preventDefault();selected=!selected;place();} });
$('knob').addEventListener('keydown', e => { if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();yaw=normalize(yaw+(e.key==='ArrowRight'?5:-5));place();} });
$('board').addEventListener('wheel',e=>{
  e.preventDefault(); const rect=$('board').getBoundingClientRect(),x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2,next=Math.max(.5,Math.min(2.5,zoom*Math.exp(-e.deltaY*.001)));
  panX=x-(x-panX)*next/zoom; panY=y-(y-panY)*next/zoom; zoom=next; place();
},{passive:false});
place();

window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==$('knob').contentWindow||event.data?.type!=='miniatures-live-angle')return;if(event.data.phase==='move')$('piece').dataset.liveUpdates=String((Number($('piece').dataset.liveUpdates)||0)+1);yaw=normalize(Number(event.data.yaw)||0);place();});
