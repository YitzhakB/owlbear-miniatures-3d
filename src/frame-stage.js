import { framePath, frameIndex } from './core.js';

// Preview exactly the same transparent, textured views used on the Owlbear map.
export function makeFrameStage(canvas,model){
  const ctx=canvas.getContext('2d'),images=new Map();
  let angle=0,width=360,height=360;
  function paint(){const image=images.get(frameIndex(angle));ctx.clearRect(0,0,width,height);if(image?.complete&&image.naturalWidth)ctx.drawImage(image,0,0,width,height);}
  function load(index){
    if(images.has(index))return images.get(index);
    const image=new Image();images.set(index,image);
    image.onload=()=>{if(index===frameIndex(angle))paint();};
    image.src=new URL(framePath(index*5,model),location.href).href;
    return image;
  }
  load(0);
  // Let the first view appear before warming the rest of the turntable.
  images.get(0).addEventListener('load',()=>{for(let i=1;i<72;i++)load(i);},{once:true});
  return {size(w,h){width=w;height=h;canvas.width=Math.round(w);canvas.height=Math.round(h);paint();},render(value){angle=value;load(frameIndex(value));paint();}};
}
