import { KEY, frameIndex, isMini } from './core.js';

export async function applyRotation(obr, token, angle, url) {
  if(!await obr.scene.isReady())throw Error('Abre una escena para girar la miniatura.');
  try {
    await obr.scene.items.updateItems([token],drafts=>{for(const item of drafts){
      if(!isMini(item)||item.locked)throw Error('La miniatura no se puede editar.');
      item.metadata[KEY]={...item.metadata[KEY],yaw:angle,version:4};
      item.image={...item.image,url};item.rotation=0;
    }});
  } catch(error) {
    // A failed acknowledgement does not prove the host rejected the change.
    // Confirm all fields before treating an already-applied angle as success.
    try {
      const [item]=await obr.scene.items.getItems([token]);
      if(isMini(item)&&frameIndex(Number(item.metadata[KEY].yaw))===frameIndex(angle)
        &&item.image.url===url&&Math.abs(item.rotation)<.001)return;
    } catch { /* Preserve the original update failure. */ }
    throw error;
  }
}
