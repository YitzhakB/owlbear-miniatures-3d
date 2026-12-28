import { KEY, CONTROL, DEFAULT_MODEL, isMini, framePath, tokenPatch, ringGeometry } from './core.js';

// The scene only contains the miniature and a non-interactive selection ring.
// A small HTML rotor above it receives real DOM pointer events independently
// from Owlbear's native image transformer.
export async function install(obr, { buildImage, buildShape }, base) {
  const url = path => new URL(path, base).href;
  const ROTOR = `${KEY}/live-rotator`;
  let ready=false, epoch=0, items=[], selection=[], dpi=150, role='PLAYER', canUpdate=false, ownerOnly=true;
  let controls=null, syncing=false, syncTimer, adding=false, stopped=false;
  const nativeTimers=new Map(), subscriptions=[];
  const report=error=>{console.error('Miniatures 3D:',error);void obr.notification.show(error.message||'No se pudo actualizar la miniatura.','ERROR');};
  const safe=fn=>(...args)=>Promise.resolve(fn(...args)).catch(report);
  const editable=item=>!item.locked&&(role==='GM'||(canUpdate&&(!ownerOnly||item.createdUserId===obr.player.id)));
  const selectedMini=()=>selection.length===1?items.find(i=>i.id===selection[0]&&isMini(i)):undefined;

  async function clearControls() {
    const old=controls;controls=null;
    if(old&&ready) await obr.scene.local.deleteItems([old.ringId]);
    if(old) await obr.popover.close(ROTOR);
  }
  async function syncControls() {
    if(!ready||stopped||syncing) return;
    syncing=true;const version=epoch;
    try {
      const mini=selectedMini();
      if(!mini||!editable(mini)||mini.visible===false) {await clearControls();return;}
      const scale=await obr.viewport.getScale();
      const geo=ringGeometry(mini,dpi,scale);
      const anchor=await obr.viewport.transformPoint(geo.handle);
      if(version!==epoch||!ready) return;
      if(controls?.miniId!==mini.id) {
        await clearControls();if(version!==epoch||!ready)return;
        const ring=buildShape().name('Aro de orientación 3D').shapeType('CIRCLE')
          .width(geo.radius*2).height(geo.radius*2).position(geo.center).layer('CONTROL')
          .fillOpacity(0).strokeColor('#e8bb72').strokeWidth(2).strokeOpacity(.85)
          .locked(true).disableHit(true).metadata({[CONTROL]:{miniId:mini.id,part:'ring'}}).build();
        controls={miniId:mini.id,ringId:ring.id,anchor:null};
        await obr.scene.local.addItems([ring]);
      } else {
        await obr.scene.local.updateItems([controls.ringId],drafts=>{for(const d of drafts){d.position=geo.center;d.width=d.height=geo.radius*2;}});
      }
      if(version!==epoch||!controls) return;
      const previous=controls.anchor;
      // Do not reopen or move the iframe in response to angle-only updates.
      // That would break a pointer capture in the middle of a live rotation.
      if(!previous||Math.hypot(previous.x-anchor.x,previous.y-anchor.y)>.75) {
        controls.anchor={...anchor};
        const rotor=new URL('rotator.html',base);rotor.searchParams.set('token',mini.id);rotor.searchParams.set('v','0.5.0');
        await obr.popover.open({id:ROTOR,url:rotor.href,width:64,height:64,
          anchorReference:'POSITION',anchorPosition:{left:anchor.x,top:anchor.y},
          anchorOrigin:{horizontal:'CENTER',vertical:'CENTER'},transformOrigin:{horizontal:'CENTER',vertical:'CENTER'},
          hidePaper:true,disableClickAway:true,marginThreshold:4});
      }
    } finally {syncing=false;}
  }
  function schedule(){clearTimeout(syncTimer);if(ready&&!stopped)syncTimer=setTimeout(safe(syncControls),30);}
  function onItems(next) {
    items=next;
    const alive=new Set(next.map(i=>i.id));
    for(const[id,timer]of nativeTimers)if(!alive.has(id)){clearTimeout(timer);nativeTimers.delete(id);}
    // Native rotation remains a compatibility path, applied once it is committed.
    // The gold HTML rotor is the live 3D path.
    for(const item of next) {
      if(!ready||!isMini(item)||item.lastModifiedUserId!==obr.player.id||Math.abs(item.rotation)<.001||nativeTimers.has(item.id))continue;
      const version=epoch;
      nativeTimers.set(item.id,setTimeout(safe(async()=>{
        nativeTimers.delete(item.id);if(!ready||version!==epoch)return;
        await obr.scene.items.updateItems([item.id],drafts=>{for(const d of drafts){
          if(!isMini(d)||d.lastModifiedUserId!==obr.player.id||Math.abs(d.rotation)<.001)continue;
          const patch=tokenPatch(d,d.rotation,base);d.metadata[KEY]={...d.metadata[KEY],yaw:patch.yaw,version:4};
          d.image={...d.image,url:patch.url};d.rotation=0;
        }});
      }),120));
    }
    schedule();
  }
  subscriptions.push(obr.scene.items.onChange(onItems));
  subscriptions.push(obr.player.onChange(safe(async player=>{
    selection=player.selection||[];role=player.role;
    [canUpdate,ownerOnly]=await Promise.all([obr.player.hasPermission('CHARACTER_UPDATE'),obr.player.hasPermission('CHARACTER_OWNER_ONLY')]);schedule();
  })));
  subscriptions.push(obr.scene.grid.onChange(grid=>{dpi=grid.dpi;schedule();}));
  async function sceneReady(value) {
    epoch++;clearTimeout(syncTimer);for(const t of nativeTimers.values())clearTimeout(t);nativeTimers.clear();
    if(!value){ready=false;items=[];selection=[];const old=controls;controls=null;if(old)await obr.popover.close(ROTOR);return;}
    ready=true;const version=epoch;
    const state=await Promise.all([obr.scene.grid.getDpi(),obr.player.getSelection(),obr.scene.items.getItems(),obr.player.getRole(),obr.player.hasPermission('CHARACTER_UPDATE'),obr.player.hasPermission('CHARACTER_OWNER_ONLY')]);
    if(version!==epoch||!ready||stopped)return;
    [dpi,selection,items,role,canUpdate,ownerOnly]=state;selection||=[];onItems(items);
  }
  subscriptions.push(obr.scene.onReadyChange(safe(sceneReady)));
  const follow=setInterval(safe(syncControls),180);
  async function addMiniature() {
    if(adding)return;adding=true;
    try {
      if(!ready||!await obr.scene.isReady())throw Error('Abre una escena primero.');
      if(role!=='GM'&&!await obr.player.hasPermission('CHARACTER_CREATE'))throw Error('No tienes permiso para añadir personajes.');
      const version=epoch;
      const center=await obr.viewport.inverseTransformPoint({x:(await obr.viewport.getWidth())/2,y:(await obr.viewport.getHeight())/2});
      if(version!==epoch||!ready)return;
      const mini=buildImage({url:url(framePath(0,DEFAULT_MODEL)),width:512,height:512,mime:'image/png'}, {dpi:206,offset:{x:256,y:389}})
        .name('Chibi 3D').description('Arrastra el botón dorado de arriba para ver el giro 3D en vivo.')
        .position(center).layer('CHARACTER').metadata({[KEY]:{yaw:0,model:DEFAULT_MODEL,version:4}}).build();
      await obr.scene.items.addItems([mini]);await obr.player.select([mini.id]);
    }finally{adding=false;}
  }
  await obr.tool.create({id:`${KEY}/add`,icons:[{icon:url('icon.svg'),label:'Añadir miniatura 3D'}],onClick:async()=>{await safe(addMiniature)();return false;}});
  await sceneReady(await obr.scene.isReady());
  return {addMiniature,async dispose(){stopped=true;epoch++;clearInterval(follow);clearTimeout(syncTimer);for(const t of nativeTimers.values())clearTimeout(t);subscriptions.forEach(fn=>fn());await clearControls();await obr.tool.remove(`${KEY}/add`);}};
}
