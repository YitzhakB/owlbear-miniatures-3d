import OBR, { buildImage, buildShape } from '@owlbear-rodeo/sdk';
import { install } from './controller.js';
const status=document.createElement('output');
status.id='miniatures-runtime';
status.textContent='Miniatures 3D 0.4.0 · starting';
document.body.append(status);
OBR.onReady(() => {
  install(OBR, { buildImage, buildShape }, location.href).then(()=>{
    status.textContent='Miniatures 3D 0.4.0 · ready';
  }).catch(error => {
    status.textContent='Miniatures 3D 0.4.0 · error: '+error.message;
    console.error('Miniatures 3D:', error);
    void OBR.notification.show('No se pudo iniciar Miniatures 3D.', 'ERROR');
  });
});
