import test from 'node:test';import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';import {normalize,frameIndex,tokenPatch,KEY} from '../src/core.js';
test('ángulos cruzan 0° y 360° en ambas direcciones',()=>{assert.equal(normalize(-45),315);assert.equal(normalize(720),0);assert.equal(frameIndex(359),0);assert.equal(frameIndex(-5),71);for(let n=-1440;n<1440;n++)assert.ok(frameIndex(n)>=0&&frameIndex(n)<72)});
test('el giro se acumula sobre el eje vertical y conserva la ruta de la extensión',()=>{const item={metadata:{[KEY]:{yaw:350}}};assert.deepEqual(tokenPatch(item,20,'https://example.org/addon/background.html'),{yaw:10,url:'https://example.org/addon/frames/warrior-02.png'});assert.equal(tokenPatch(item,-360,'http://localhost:5173/').yaw,350)});
test('cada miniatura conserva las vistas de su propio modelo',()=>{
  const chibi={metadata:{[KEY]:{yaw:350,model:'chibi'}}};
  assert.deepEqual(tokenPatch(chibi,20,'https://example.org/addon/background.html'),{yaw:10,url:'https://example.org/addon/frames/chibi/chibi-02.png'});
  assert.match(tokenPatch({metadata:{[KEY]:{yaw:0}}},90,'https://example.org/addon/').url,/frames\/warrior-18\.png$/);
});
test('el chibi tiene 72 ángulos distintos en PNG con transparencia',async()=>{
  const names=(await readdir('public/frames/chibi')).filter(n=>n.endsWith('.png'));assert.equal(names.length,72);
  const hashes=new Set();for(const n of names){const b=await readFile(`public/frames/chibi/${n}`);assert.equal(b.readUInt32BE(16),512);assert.equal(b.readUInt32BE(20),512);assert.equal(b[25],6);hashes.add(b.toString('base64'));}assert.equal(hashes.size,72);
});
test('72 imágenes PNG únicas y GLB 2.0 válido',async()=>{const names=(await readdir('public/frames')).filter(n=>n.endsWith('.png'));assert.equal(names.length,72);const hashes=new Set();for(const n of names){const b=await readFile(`public/frames/${n}`);assert.equal(b.subarray(1,4).toString(),'PNG');assert.equal(b.readUInt32BE(16),512);assert.equal(b.readUInt32BE(20),512);hashes.add(b.toString('base64'))}assert.equal(hashes.size,72);const glb=await readFile('public/guerrero-prueba.glb');assert.equal(glb.subarray(0,4).toString(),'glTF');assert.equal(glb.readUInt32LE(4),2);assert.equal(glb.readUInt32LE(8),glb.length);const jsonSize=glb.readUInt32LE(12);const doc=JSON.parse(glb.subarray(20,20+jsonSize).toString());assert.ok(doc.meshes.length>10);assert.ok(!doc.animations)});
