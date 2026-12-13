import OBR, { buildImage, buildShape, buildBillboard } from '@owlbear-rodeo/sdk';
import { install } from './controller.js';
const status=document.createElement('output');
status.id='miniatures-runtime';
status.textContent='Miniatures 3D 0.3.1 · starting';
document.body.append(status);
OBR.onReady(() => {
  install(OBR, { buildImage, buildShape, buildBillboard }, location.href).then(()=>{
    status.textContent='Miniatures 3D 0.3.1 · ready';
  }).catch(error => {
    status.textContent='Miniatures 3D 0.3.1 · error: '+error.message;
    console.error('Miniatures 3D:', error);
    void OBR.notification.show('No se pudo iniciar Miniatures 3D.', 'ERROR');
  });
});
