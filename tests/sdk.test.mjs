import test from 'node:test';
import assert from 'node:assert/strict';
import { install } from '../src/controller.js';
import { KEY, CONTROL } from '../src/core.js';
import { createMock, tick } from './mock-obr.mjs';
const base = 'https://yitzhakb.github.io/owlbear-miniatures-3d/background.html';
async function fixture(t) {
  const mock = createMock();
  const app = await install(mock.obr, mock.builders, base);
  t.after(() => app.dispose());
  await app.addMiniature(); await tick(70);
  return { mock, app, mini: mock.shared[0], knob: mock.local.find(i => i.metadata[CONTROL]?.part === 'handle') };
}
test('a toolbar click adds one miniature, without switching the active tool or opening a panel', async t => {
  const m = createMock(); const app = await install(m.obr,m.builders,base); t.after(() => app.dispose());
  assert.equal(await m.tool.onClick(), false);
  assert.equal(m.shared.length,1);
  assert.equal(m.shared[0].image.url,'https://yitzhakb.github.io/owlbear-miniatures-3d/frames/warrior-00.png');
  assert.deepEqual(m.shared[0].position,{x:500,y:400});
});
test('selection creates a pass-through ring and a local draggable knob; deselection cleans both up', async t => {
  const {mock,mini,knob} = await fixture(t);
  const ring = mock.local.find(i => i.metadata[CONTROL].part === 'ring');
  assert.equal(ring.disableHit,true); assert.equal(ring.locked,true); assert.equal(ring.fillOpacity,0);
  assert.equal(knob.disableHit,false); assert.equal(mock.shared.length,1);
  await mock.obr.player.select([knob.id]); await tick(60); assert.equal(mock.local.length,2);
  await mock.obr.player.select([mini.id]); await mock.move(mini.id,{x:200,y:300}); await tick(60);
  assert.deepEqual(mock.local.find(i => i.id === ring.id).position,{x:200,y:300});
  await mock.obr.player.select([]); await tick(60); assert.equal(mock.local.length,0);
});
test('dragging the ring knob changes the 3D view while preserving position, size and flat map orientation', async t => {
  const {mock,mini,knob} = await fixture(t);
  await mock.obr.player.select([knob.id]);
  await mock.drag(knob.id,{x:mini.position.x+108,y:mini.position.y}); await tick(80);
  const rotated = mock.shared[0]; assert.equal(rotated.metadata[KEY].yaw,90);
  assert.ok(rotated.image.url.endsWith('warrior-18.png')); assert.equal(rotated.rotation,0);
  assert.deepEqual(rotated.position,mini.position); assert.deepEqual(rotated.scale,mini.scale);
  await tick(300); const count = mock.local.length; await tick(100); assert.equal(mock.local.length,count);
});
test('native rotation wraps through 360 once and ignores changes made by another client', async t => {
  const {mock,mini} = await fixture(t);
  await mock.rotate(mini.id,315); await tick(240);
  assert.equal(mock.shared[0].metadata[KEY].yaw,315); assert.equal(mock.shared[0].rotation,0);
  await mock.rotate(mini.id,90); await tick(240); assert.equal(mock.shared[0].metadata[KEY].yaw,45);
  await mock.rotate(mini.id,90,'someone-else'); await tick(240); assert.equal(mock.shared[0].metadata[KEY].yaw,45);
});
test('scene unload cancels queued rotation and reload recreates only the current selection controls', async t => {
  const {mock,mini} = await fixture(t);
  await mock.rotate(mini.id,50); mock.ready(false); await tick(240);
  assert.equal(mock.shared[0].metadata[KEY].yaw,0); assert.equal(mock.local.length,0);
  await mock.rotate(mini.id,0); mock.ready(true); await tick(100); assert.equal(mock.local.length,2);
});
test('deleted miniatures, locked miniatures and owner-only restrictions leave no active ring', async t => {
  const {mock,mini} = await fixture(t);
  mock.permissions({role:'PLAYER',canUpdate:false}); await tick(70); assert.equal(mock.local.length,0);
  mock.permissions({role:'GM'}); await tick(70); assert.equal(mock.local.length,2);
  await mock.obr.scene.items.deleteItems([mini.id]); await tick(70); assert.equal(mock.local.length,0);
});

test('native control rotation changes the model even when the control stays in the same position', async t => {
  const {mock,mini,knob} = await fixture(t);
  await mock.obr.player.select([knob.id]);
  await mock.rotateHandle(knob.id,90); await tick(100);
  assert.equal(mock.shared[0].metadata[KEY].yaw,90);
  assert.ok(mock.shared[0].image.url.endsWith('warrior-18.png'));
  assert.deepEqual(mock.shared[0].position,mini.position);
  await tick(300);
  assert.equal(mock.local.find(i => i.id === knob.id).rotation,0);
  assert.equal(mock.shared[0].metadata[KEY].yaw,90);
});
test('a native drag with no local change event is still applied to the model', async t => {
  const {mock,mini,knob} = await fixture(t);
  await mock.obr.player.select([knob.id]);
  mock.nativeDrag(knob.id,{x:mini.position.x+108,y:mini.position.y});
  await tick(350);
  assert.equal(mock.shared[0].metadata[KEY].yaw,90);
  assert.ok(mock.shared[0].image.url.endsWith('warrior-18.png'));
  assert.deepEqual(mock.shared[0].position,mini.position);
});

test('dragging the large screen-space knob directly rotates the miniature without native item changes', async t => {
  const {mock,mini,knob} = await fixture(t);
  assert.equal(knob.type,'BILLBOARD');assert.equal(knob.image.width,48);assert.equal(knob.image.height,48);
  assert.ok(knob.position.y < mini.position.y-mini.grid.offset.y/mini.grid.dpi*150);
  assert.equal(knob.position.x,mini.position.x);
  assert.equal(knob.locked,false);assert.equal(mock.activeMode,`${KEY}/rotate`);
  const event=pointerPosition=>({pointerPosition});
  mock.mode.onToolDown({}, {target:knob,pointerPosition:knob.position});
  mock.mode.onToolDragStart({},event(knob.position));
  await mock.mode.onToolDragMove({},event({x:knob.position.x+120,y:knob.position.y}));
  assert.equal(mock.shared[0].metadata[KEY].yaw,90);
  assert.ok(mock.shared[0].image.url.endsWith('warrior-18.png'));
  assert.deepEqual(mock.shared[0].position,mini.position);
  await mock.mode.onToolUp({},event({x:knob.position.x+240,y:knob.position.y}));
  assert.equal(mock.shared[0].metadata[KEY].yaw,180);
  assert.equal(mock.shared.length,1);
});
test('canceling a direct rotation restores the original orientation', async t => {
  const {mock,mini,knob}=await fixture(t);
  mock.mode.onToolDown({}, {target:knob,pointerPosition:knob.position});
  await mock.mode.onToolDragMove({}, {pointerPosition:{x:knob.position.x+120,y:knob.position.y}});
  assert.equal(mock.shared[0].metadata[KEY].yaw,90);
  await mock.mode.onToolDragCancel();
  assert.equal(mock.shared[0].metadata[KEY].yaw,0);
});
test('the rotation mode leaves normal items to native movement and preserves empty-space map panning', async t => {
  const {mock,mini,knob}=await fixture(t);
  assert.equal(mock.mode.onToolClick({}, {target:knob}),false);
  assert.equal(mock.mode.onToolClick({}, {target:mini}),true);
  const filter=mock.mode.preventDrag.target[0];
  assert.equal(filter.operator,'!=');assert.equal(filter.value,'handle');
  mock.mode.onToolDragStart({}, {pointerPosition:{x:100,y:100}});
  await mock.mode.onToolDragMove({}, {pointerPosition:{x:180,y:140}});
  await mock.mode.onToolDragEnd({}, {pointerPosition:{x:180,y:140}});
  assert.deepEqual(mock.viewportPosition,{x:80,y:40});
  assert.deepEqual(mock.shared[0].position,mini.position);
  assert.equal(mock.shared[0].metadata[KEY].yaw,0);
});
