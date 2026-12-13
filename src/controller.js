import { KEY, CONTROL, normalize, frameIndex, framePath, isMini, tokenPatch, ringGeometry, pointerYaw } from './core.js';

// All artwork is a view of the same static GLB. Only the orientation is shared;
// the selection ring and its draggable handle exist on the current client.
export async function install(obr, { buildImage, buildShape, buildBillboard }, base) {
  let ready = false, epoch = 0, items = [], selection = [], dpi = 150;
  let role = 'PLAYER', canUpdate = false, ownerOnly = true, viewScale=1;
  let control = null, syncing = false, stopped = false, busyAdding = false;
  let syncTimer, settleTimer, pendingYaw = null, writingYaw = null, polling = false;
  let gesture = null, panGesture = null;
  const MOVE = 'rodeo.owlbear.tool/move', ROTATE = `${KEY}/rotate`;
  const nativeTimers = new Map(), subscriptions = [];
  const url = path => new URL(path, base).href;
  const report = e => {
    console.error('Miniatures 3D:', e);
    void obr.notification.show(e.message || 'No se pudo actualizar la miniatura.', 'ERROR');
  };
  const safe = fn => (...args) => Promise.resolve(fn(...args)).catch(report);
  const editable = item => !item.locked && (role === 'GM' || (canUpdate && (!ownerOnly || item.createdUserId === obr.player.id)));
  const selectedMini = () => {
    const ids = selection.filter(id => id !== control?.ringId && id !== control?.handleId);
    if (!ids.length && selection.includes(control?.handleId)) return items.find(i => i.id === control.miniId);
    return ids.length === 1 ? items.find(i => i.id === ids[0] && isMini(i)) : undefined;
  };
  const isActive = () => ready && !stopped;

  async function clearControls() {
    clearTimeout(settleTimer);
    const old = control;
    control = null;
    gesture = panGesture = null;
    pendingYaw = null;
    if (old && ready) await obr.scene.local.deleteItems([old.ringId, old.handleId]);
  }

  function shape(name, size, position) {
    return buildShape().name(name).shapeType('CIRCLE').width(size).height(size)
      .position(position).layer('CONTROL').disableAutoZIndex(true).zIndex(1000);
  }

  async function syncControls() {
    if (!isActive() || syncing) return;
    syncing = true;
    const version = epoch;
    try {
      const mini = selectedMini();
      if (!mini || !editable(mini) || mini.visible === false) { await clearControls(); return; }
      viewScale=await obr.viewport.getScale();
      const geo = ringGeometry(mini, dpi, viewScale);
      if (control?.miniId !== mini.id) {
        await clearControls();
        if (!isActive() || epoch !== version) return;
        const ring = shape('Aro de orientación 3D', geo.radius * 2, geo.center)
          .fillOpacity(0).strokeColor('#e8bb72').strokeWidth(2).strokeOpacity(.85)
          .locked(true).disableHit(true).metadata({ [CONTROL]: { miniId: mini.id, part: 'ring' } }).build();
        const handle = buildBillboard({url:url('rotate.svg'),width:48,height:48,mime:'image/svg+xml'},
          {dpi,offset:{x:24,y:24}}).name('Arrastra a los lados para girar la miniatura')
          .position(geo.handle).layer('CONTROL').disableAutoZIndex(true).zIndex(1001)
          .locked(false).disableHit(false).metadata({ [CONTROL]: { miniId: mini.id, part: 'handle' } }).build();
        await activateRotationMode();
        control = { miniId: mini.id, ringId: ring.id, handleId: handle.id, expected: geo.handle, expectedRotation: 0, rotationAnchor: null, dragging: false };
        await obr.scene.local.addItems([ring, handle]);
        if (epoch !== version) return;
      } else {
        await activateRotationMode();
        const current = control;
        // Selection changes can arrive before the native drag's change event.
        // Observe the host position before syncing, or this refresh would put
        // the knob back at the old angle and erase the user's drag.
        const local = await obr.scene.local.getItems([current.handleId]);
        if (control !== current || !isActive() || epoch !== version) return;
        if (!gesture) handleControls(local);
        // While the small knob is being dragged, its position belongs to Owlbear.
        // Do not fight its native drag operation with programmatic pointer moves.
        if (!current.dragging) { current.expected = geo.handle; current.expectedRotation = 0; current.rotationAnchor = null; }
        await obr.scene.local.updateItems([current.ringId, current.handleId], drafts => {
          for (const d of drafts) {
            if (d.id === current.ringId) { d.position = geo.center; d.width = d.height = geo.radius * 2; }
            else if (!current.dragging) { d.position = geo.handle; d.rotation = 0; d.grid.dpi = dpi; }
          }
        });
      }
    } finally { syncing = false; }
  }
  function scheduleControls() {
    clearTimeout(syncTimer);
    if (isActive()) syncTimer = setTimeout(safe(syncControls), 30);
  }

  function flushYaw() {
    if (writingYaw) return writingYaw;
    writingYaw = (async () => {
      while (pendingYaw && isActive()) {
        const { id, yaw, version } = pendingYaw;
        pendingYaw = null;
        const mini = items.find(i => i.id === id);
        if (version !== epoch || !isMini(mini) || !editable(mini)) continue;
        if (frameIndex(mini.metadata[KEY].yaw) === frameIndex(yaw) && mini.rotation === 0) continue;
        await obr.scene.items.updateItems([id], drafts => {
          if (version !== epoch) return;
          for (const d of drafts) {
            if (!isMini(d) || !editable(d)) continue;
            d.metadata[KEY] = { ...d.metadata[KEY], yaw: normalize(Math.round(yaw / 5) * 5), version: 3 };
            d.image = { ...d.image, url: url(framePath(yaw)) };
            d.rotation = 0;
          }
        });
      }
    })().finally(() => { writingYaw = null; });
    return writingYaw;
  }

  async function activateRotationMode() {
    if (await obr.tool.getActiveTool() === MOVE && await obr.tool.getActiveToolMode() !== ROTATE) {
      await obr.tool.activateMode(MOVE, ROTATE);
    }
  }
  function beginRotation(event) {
    if (!isActive() || !control || event.target?.id !== control.handleId) return false;
    const mini = items.find(i => i.id === control.miniId);
    if (!mini || !editable(mini)) return false;
    clearTimeout(settleTimer);
    gesture = { miniId:mini.id, initialYaw:Number(mini.metadata[KEY].yaw)||0, startPointer:{...event.pointerPosition}, startHandle:{...control.expected}, viewScale, version:epoch };
    control.dragging = true;
    return true;
  }
  async function rotatePointer(event) {
    const drag = gesture, current = control;
    if (!drag || !current || drag.version !== epoch) return;
    const mini = items.find(i => i.id === drag.miniId);
    if (!mini || !editable(mini)) return;
    const distance = (event.pointerPosition.x-drag.startPointer.x)*drag.viewScale;
    const yaw = normalize(drag.initialYaw + distance*.75);
    const point = {x:drag.startHandle.x+event.pointerPosition.x-drag.startPointer.x,y:drag.startHandle.y};
    current.expected=point; current.expectedRotation=0;
    pendingYaw={id:mini.id,yaw,version:epoch};
    // Pointer events directly change the model. The knob is visual feedback;
    // it is never moved by the native item transformer.
    await Promise.all([
      flushYaw(),
      obr.scene.local.updateItems([current.handleId],drafts=>{for(const d of drafts){d.position=point;d.rotation=0;}}),
    ]);
  }
  async function endRotation(event, cancel=false) {
    const drag=gesture;
    if (!drag) return;
    if(cancel) {pendingYaw={id:drag.miniId,yaw:drag.initialYaw,version:drag.version};await flushYaw();}
    else if(event) await rotatePointer(event);
    if(gesture!==drag) return;
    gesture=null;
    if(control) control.dragging=false;
    scheduleControls();
  }
  // Empty-space drags retain map panning if the host routes them to this mode.
  async function panPointer(event) {
    const pan=panGesture;
    if(!pan) return;
    const start=await pan.start;
    const point=await obr.viewport.transformPoint(event.pointerPosition);
    if(pan!==panGesture) return;
    await obr.viewport.setPosition({x:start.position.x+point.x-start.pointer.x,y:start.position.y+point.y-start.pointer.y});
  }
  await obr.tool.createMode({
    id:ROTATE,
    icons:[{icon:url('icon.svg'),label:'Mover y girar miniaturas 3D',filter:{activeTools:[MOVE]}}],
    // Everything except our own knob uses Owlbear's normal move/rotate behavior.
    preventDrag:{target:[{key:['metadata',CONTROL,'part'],value:'handle',operator:'!='}]},
    cursors:[{cursor:'ew-resize',filter:{target:[{key:['metadata',CONTROL,'part'],value:'handle'}]}}],
    onToolClick:(_,event)=>event.target?.id===control?.handleId ? false : true,
    onToolDown:(_,event)=>{beginRotation(event);},
    onToolDragStart:(_,event)=>{
      if(gesture || beginRotation(event)) return;
      if(!event.target) panGesture={start:Promise.all([obr.viewport.getPosition(),obr.viewport.transformPoint(event.pointerPosition)]).then(([position,pointer])=>({position,pointer}))};
    },
    onToolDragMove:safe(async(_,event)=>{if(gesture) await rotatePointer(event);else await panPointer(event);}),
    onToolDragEnd:safe(async(_,event)=>{if(gesture) await endRotation(event);else {await panPointer(event);panGesture=null;}}),
    onToolUp:safe(async(_,event)=>{if(gesture) await endRotation(event);}),
    onToolDragCancel:safe(async()=>{await endRotation(null,true);panGesture=null;}),
    onDeactivate:safe(async()=>{await endRotation(null,true);panGesture=null;}),
  });
  subscriptions.push(obr.tool.onToolChange(()=>scheduleControls()));

  function handleControls(local) {
    if (!isActive() || !control || gesture) return;
    const knob = local.find(i => i.id === control.handleId);
    const mini = items.find(i => i.id === control.miniId);
    if (!knob || !mini || !editable(mini)) return;
    const moved = Math.hypot(knob.position.x - control.expected.x, knob.position.y - control.expected.y) >= .25;
    const rotation = Number(knob.rotation) || 0;
    const turned = Math.abs(rotation - control.expectedRotation) >= .01;
    if (!moved && !turned) return;
    let yaw;
    if (turned) {
      control.rotationAnchor ||= { yaw: Number(mini.metadata[KEY].yaw) || 0, rotation: control.expectedRotation };
      yaw = normalize(control.rotationAnchor.yaw + rotation - control.rotationAnchor.rotation);
    }
    control.expected = { ...knob.position };
    control.expectedRotation = rotation;
    control.dragging = true;
    const geo = ringGeometry(mini, dpi);
    if (moved && Math.hypot(knob.position.x - mini.position.x, knob.position.y - mini.position.y) > geo.radius * .12) {
      control.rotationAnchor = null;
      yaw = pointerYaw(mini.position, knob.position);
    }
    if (yaw !== undefined) {
      pendingYaw = { id: mini.id, yaw, version: epoch };
      void flushYaw().catch(report);
    }
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      if (control) control.dragging = false;
      scheduleControls();
    }, 350);
  }
  subscriptions.push(obr.scene.local.onChange(handleControls));

  // Native drag previews can update controls between SDK change notifications.
  // Read the host's current control state while a miniature is selected, without
  // capturing pointer events or replacing Owlbear's movement/panning tools.
  const pollTimer = setInterval(() => {
    if (!isActive() || !control || gesture || syncing || polling) return;
    polling = true;
    const version = epoch, handleId = control.handleId;
    obr.scene.local.getItems([handleId]).then(local => {
      if (version === epoch && control?.handleId === handleId) handleControls(local);
    }).catch(report).finally(() => { polling = false; });
  }, 120);

  function handleItems(next) {
    items = next;
    const ids = new Set(next.map(i => i.id));
    for (const [id, timer] of nativeTimers) if (!ids.has(id)) { clearTimeout(timer); nativeTimers.delete(id); }
    for (const item of next) {
      // Only the client which made a native rotation converts it. Remote clients
      // observe the resulting view; they never add the same angle a second time.
      if (!isActive() || !isMini(item) || item.lastModifiedUserId !== obr.player.id || Math.abs(item.rotation) < .001) continue;
      if (nativeTimers.has(item.id)) continue;
      const version = epoch;
      nativeTimers.set(item.id, setTimeout(safe(async () => {
        nativeTimers.delete(item.id);
        if (!isActive() || epoch !== version) return;
        await obr.scene.items.updateItems([item.id], drafts => {
          if (epoch !== version) return;
          for (const d of drafts) {
            if (!isMini(d) || d.lastModifiedUserId !== obr.player.id || Math.abs(d.rotation) < .001) continue;
            const patch = tokenPatch(d, d.rotation, base);
            d.metadata[KEY] = { ...d.metadata[KEY], yaw: patch.yaw, version: 2 };
            d.image = { ...d.image, url: patch.url };
            d.rotation = 0;
          }
        });
      }), 180));
    }
    scheduleControls();
  }
  subscriptions.push(obr.scene.items.onChange(handleItems));
  subscriptions.push(obr.player.onChange(safe(async player => {
    selection = player.selection || [];
    role = player.role;
    canUpdate = await obr.player.hasPermission('CHARACTER_UPDATE');
    ownerOnly = await obr.player.hasPermission('CHARACTER_OWNER_ONLY');
    scheduleControls();
  })));

  async function sceneReady(value) {
    epoch++;
    clearTimeout(syncTimer); clearTimeout(settleTimer);
    for (const timer of nativeTimers.values()) clearTimeout(timer);
    nativeTimers.clear();
    // If a scene is being unloaded its local items disappear automatically.
    if (!value) { ready = false; control = null; gesture=panGesture=null; items = []; pendingYaw = null; return; }
    ready = true;
    const version = epoch;
    const result = await Promise.all([
      obr.scene.grid.getDpi(), obr.player.getSelection(), obr.scene.items.getItems(),
      obr.player.getRole(), obr.player.hasPermission('CHARACTER_UPDATE'), obr.player.hasPermission('CHARACTER_OWNER_ONLY'),
    ]);
    if (version !== epoch || !isActive()) return;
    [dpi, selection, items, role, canUpdate, ownerOnly] = result;
    selection ||= [];
    handleItems(items);
  }
  subscriptions.push(obr.scene.onReadyChange(safe(sceneReady)));
  subscriptions.push(obr.scene.grid.onChange(grid => { dpi = grid.dpi; scheduleControls(); }));

  async function addMiniature() {
    if (busyAdding) return;
    busyAdding = true;
    try {
      if (!isActive() || !await obr.scene.isReady()) throw Error('Abre una escena primero.');
      if (role !== 'GM' && !await obr.player.hasPermission('CHARACTER_CREATE')) throw Error('No tienes permiso para añadir personajes.');
      const version = epoch;
      const center = await obr.viewport.inverseTransformPoint({ x: (await obr.viewport.getWidth()) / 2, y: (await obr.viewport.getHeight()) / 2 });
      if (version !== epoch || !isActive()) return;
      const mini = buildImage({ url: url(framePath(0)), width: 512, height: 512, mime: 'image/png' },
        { dpi: 206, offset: { x: 256, y: 389 } })
        .name('Guerrero 3D').description('Miniatura 3D. Selecciónala y arrastra el botón situado arriba hacia los lados para girarla.')
        .position(center).layer('CHARACTER').metadata({ [KEY]: { yaw: 0, version: 2 } }).build();
      await obr.scene.items.addItems([mini]);
      await obr.player.select([mini.id]);
    } finally { busyAdding = false; }
  }

  await obr.tool.create({
    id: `${KEY}/add`, icons: [{ icon: url('icon.svg'), label: 'Añadir miniatura 3D' }],
    onClick: async () => { await safe(addMiniature)(); return false; },
  });
  await sceneReady(await obr.scene.isReady());
  return { addMiniature, async dispose() {
    stopped = true;
    clearInterval(pollTimer);
    epoch++;
    clearTimeout(syncTimer); clearTimeout(settleTimer);
    for (const t of nativeTimers.values()) clearTimeout(t);
    subscriptions.forEach(unsubscribe => unsubscribe());
    await clearControls();
    await obr.tool.remove(`${KEY}/add`);
    await obr.tool.removeMode(ROTATE);
  }};
}
