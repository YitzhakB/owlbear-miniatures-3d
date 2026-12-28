import test from 'node:test';
import assert from 'node:assert/strict';
import { applyRotation } from '../src/apply-rotation.js';
import { KEY } from '../src/core.js';

function host({apply=true,reject=true,readFails=false}={}) {
  const item={type:'IMAGE',metadata:{[KEY]:{yaw:0}},image:{url:'old.png'},rotation:0};
  const failure={message:'host acknowledgement failed'};
  return {item,failure,scene:{isReady:async()=>true,items:{
    updateItems:async(ids,update)=>{if(apply)update([item]);if(reject)throw failure;},
    getItems:async()=>{if(readFails)throw Error('read failed');return [item];}
  }}};
}
test('an applied update with a rejected acknowledgement does not produce a false error',async()=>{
  const obr=host();await applyRotation(obr,'mini',90,'90.png');
  assert.equal(obr.item.metadata[KEY].yaw,90);assert.equal(obr.item.image.url,'90.png');
});
test('real failures remain errors when the angle or image was not applied',async()=>{
  for(const options of [{apply:false},{apply:false,readFails:true}]){
    const obr=host(options);await assert.rejects(applyRotation(obr,'mini',90,'90.png'),error=>error===obr.failure);
  }
  const obr=host({apply:false});obr.item.metadata[KEY].yaw=90;
  await assert.rejects(applyRotation(obr,'mini',90,'90.png'));
});
test('successful updates do not require an extra read',async()=>{
  const obr=host({reject:false,readFails:true});await applyRotation(obr,'mini',45,'45.png');
  assert.equal(obr.item.metadata[KEY].yaw,45);
});
