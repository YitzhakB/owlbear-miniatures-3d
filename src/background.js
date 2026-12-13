import OBR, { buildImage, buildShape } from '@owlbear-rodeo/sdk';
import { install } from './controller.js';
OBR.onReady(() => {
  install(OBR, { buildImage, buildShape }, location.href).catch(error => {
    console.error('Miniatures 3D:', error);
    void OBR.notification.show('No se pudo iniciar Miniatures 3D.', 'ERROR');
  });
});
