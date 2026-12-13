import OBR from '@owlbear-rodeo/sdk';
import { KEY, framePath, normalize, isMini } from './core.js';
import { createLiveRotation } from './live-rotation.js';
const params=new URLSearchParams(location.search), token=params.get('token'), demo=params.get('demo')==='1';
const button=document.getElementById('rotor'), output=document.getElementById('angle');
let yaw=0, drag=null, connected=demo;
const frame=angle=>new URL(framePath(angle),location.href).href;
const images=new Map();
function preload(angle) {
  const url=frame(angle);if(images.has(url))return images.get(url);
  const image=new Image();image.crossOrigin='anonymous';image.src=url;
  const task=image.decode().catch(()=>{});images.set(url,task);return task;
}
async function warm() {
  const angles=Array.from({length:72},(_,i)=>i*5);let next=0;
  await Promise.all(Array.from({length:4},async()=>{while(next<angles.length)await preload(angles[next++]);}));
}
function display(value) {yaw=normalize(value);output.textContent=`${Math.round(yaw)}°`;button.setAttribute('aria-label',`Girar personaje 3D en vivo, ${Math.round(yaw)} grados`);button.querySelector('img').style.transform=`rotate(${yaw}deg)`;}
function report(error){console.error('Miniatures live rotation:',error);if(OBR.isAvailable)void OBR.notification.show(error.message||'No se pudo aplicar el giro.','ERROR');}
const live=createLiveRotation(async angle=>{
  if(demo){parent.postMessage({type:'miniatures-live-angle',yaw:angle,phase:drag?'move':'commit'},location.origin);return;}
  await preload(angle);
  if(!connected||!await OBR.scene.isReady())throw Error('Abre una escena para girar la miniatura.');
  await OBR.scene.items.updateItems([token],drafts=>{for(const item of drafts){
    if(!isMini(item)||item.locked)throw Error('La miniatura no se puede editar.');
    item.metadata[KEY]={...item.metadata[KEY],yaw:angle,version:4};item.image={...item.image,url:frame(angle)};item.rotation=0;
  }});
});
button.addEventListener('pointerdown',event=>{
  if(event.button!==0||!connected)return;event.preventDefault();button.setPointerCapture(event.pointerId);
  drag={id:event.pointerId,x:event.screenX,yaw};
});
function move(event){if(!drag||event.pointerId!==drag.id)return;display(drag.yaw+(event.screenX-drag.x)*.75);void live.set(yaw).catch(report);}
button.addEventListener('pointermove',move);
button.addEventListener('pointerup',event=>{if(!drag||event.pointerId!==drag.id)return;move(event);drag=null;void live.set(yaw).catch(report);});
button.addEventListener('pointercancel',()=>{if(!drag)return;const initial=drag.yaw;drag=null;display(initial);void live.set(initial).catch(report);});
button.addEventListener('keydown',event=>{if(!connected||!['ArrowLeft','ArrowRight'].includes(event.key))return;event.preventDefault();display(yaw+(event.key==='ArrowRight'?5:-5));void live.set(yaw).catch(report);});
if(OBR.isAvailable&&!demo)OBR.onReady(async()=>{
  try {const [mini]=await OBR.scene.items.getItems([token]);if(!isMini(mini))throw Error('Selecciona una miniatura 3D.');display(Number(mini.metadata[KEY].yaw)||0);connected=true;
    OBR.scene.items.onChange(items=>{const item=items.find(i=>i.id===token);if(item&&!drag&&!live.busy)display(Number(item.metadata[KEY]?.yaw)||0);});
    void warm();
  }catch(error){report(error);}
});
if(demo)void warm();
