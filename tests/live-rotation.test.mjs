import test from 'node:test';import assert from 'node:assert/strict';
import {createLiveRotation} from '../src/live-rotation.js';
test('the live writer applies angles before pointer release without any debounce',async()=>{const applied=[];const live=createLiveRotation(async yaw=>{applied.push(yaw);});const first=live.set(10);assert.deepEqual(applied,[10]);await first;await live.set(45);await live.set(90);assert.deepEqual(applied,[10,45,90]);});
test('rapid movement coalesces delayed host writes and always reaches the final angle',async()=>{const applied=[];let release;const live=createLiveRotation(async yaw=>{applied.push(yaw);if(applied.length===1)await new Promise(r=>release=r);});const first=live.set(5);live.set(40);live.set(80);const final=live.set(125);assert.deepEqual(applied,[5]);release();await Promise.all([first,final]);assert.deepEqual(applied,[5,125]);assert.equal(live.busy,false);});
test('cancellation restores the starting view after an in-flight angle finishes',async()=>{const applied=[];let release;const live=createLiveRotation(async yaw=>{applied.push(yaw);if(applied.length===1)await new Promise(r=>release=r);});const pending=live.set(90);const cancel=live.set(0);release();await Promise.all([pending,cancel]);assert.deepEqual(applied,[90,0]);await live.set(360);assert.deepEqual(applied,[90,0]);});
test('a failed preview does not discard the newer final angle',async()=>{
  let fail;const applied=[];
  const live=createLiveRotation(async yaw=>{applied.push(yaw);if(applied.length===1)await new Promise((_,reject)=>fail=reject);});
  const preview=live.set(10);const final=live.set(90);fail(Error('preview failed'));
  await Promise.all([preview,final]);assert.deepEqual(applied,[10,90]);assert.equal(live.busy,false);
});
test('a real final failure rejects once and a later gesture can retry',async()=>{
  let fails=true;const live=createLiveRotation(async()=>{if(fails)throw Error('permission denied');});
  await assert.rejects(live.set(90),/permission denied/);assert.equal(live.busy,false);
  fails=false;await live.set(90);
});
