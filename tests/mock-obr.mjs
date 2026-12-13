import { randomUUID } from 'node:crypto';
export function createMock() {
  let sceneReady = true, shared = [], local = [], selection = [], tool;
  let popover=null, opens=0, closes=0;
  let mode, activeMode, activeTool = 'rodeo.owlbear.tool/move', viewportPosition = {x:0,y:0};
  let role = 'GM', ownerOnly = false, canUpdate = true;
  const events = { shared: new Set(), local: new Set(), player: new Set(), ready: new Set(), grid: new Set(), tool: new Set() };
  const subscribe = key => cb => { events[key].add(cb); return () => events[key].delete(cb); };
  const emit = key => { const value = key === 'shared' ? shared : key === 'local' ? local : key === 'ready' ? sceneReady : { role, selection }; for (const cb of events[key]) cb(structuredClone(value)); };
  const api = key => ({
    getItems: async ids => structuredClone((key === 'shared' ? shared : local).filter(i => !ids || ids.includes(i.id))),
    addItems: async values => { (key === 'shared' ? shared : local).push(...structuredClone(values)); emit(key); },
    updateItems: async (ids, update) => {
      if (!sceneReady) throw Error('scene not ready');
      const values = key === 'shared' ? shared : local;
      const drafts = values.filter(i => ids.includes(i.id));
      update(drafts); drafts.forEach(i => i.lastModifiedUserId = 'me');
      emit(key);
    },
    deleteItems: async ids => { if (key === 'shared') shared = shared.filter(i => !ids.includes(i.id)); else local = local.filter(i => !ids.includes(i.id)); emit(key); },
    onChange: subscribe(key),
  });
  const obr = {
    player: { id: 'me', getSelection: async () => selection, getRole: async () => role,
      hasPermission: async p => p === 'CHARACTER_OWNER_ONLY' ? ownerOnly : canUpdate,
      select: async ids => { selection = ids; emit('player'); }, onChange: subscribe('player') },
    scene: { isReady: async () => sceneReady, onReadyChange: subscribe('ready'),
      grid: { getDpi: async () => 150, onChange: subscribe('grid') }, items: api('shared'), local: api('local') },
    tool: { create: async v => { tool = v; }, remove: async () => { tool = null; },
      createMode: async v => { mode=v; }, removeMode: async () => { mode=null; },
      getActiveTool:async()=>activeTool,getActiveToolMode:async()=>activeMode,
      activateMode:async(toolId,modeId)=>{activeTool=toolId;activeMode=modeId;},onToolChange:subscribe('tool') },
    viewport: { getWidth: async () => 1000, getHeight: async () => 800, inverseTransformPoint: async p => p, transformPoint:async p=>p,getScale:async()=>1,getPosition:async()=>({...viewportPosition}),setPosition:async p=>{viewportPosition={...p};} },
    popover:{open:async value=>{popover=structuredClone(value);opens++;},close:async()=>{popover=null;closes++;}},
    notification: { show: async message => { throw Error(message); } },
  };
  function builder(type, image, grid) {
    const item = { id: randomUUID(), type, image, grid, metadata: {}, scale: {x:1,y:1}, position: {x:0,y:0}, rotation: 0, createdUserId:'me', lastModifiedUserId:'me', visible:true, locked:false };
    const proxy = new Proxy({}, { get: (_, key) => key === 'build' ? () => structuredClone(item) : value => { item[key] = value; return proxy; } });
    return proxy;
  }
  return { obr, builders: { buildImage: (image, grid) => builder('IMAGE',image,grid), buildShape: () => builder('SHAPE'), buildBillboard: (image,grid) => builder('BILLBOARD',image,grid) },
    get popover(){return structuredClone(popover);},get opens(){return opens;},get closes(){return closes;},
    get mode(){return mode;},get activeMode(){return activeMode;},get viewportPosition(){return viewportPosition;},
    get shared() { return structuredClone(shared); }, get local() { return structuredClone(local); }, get tool() { return tool; },
    nativeDrag(id, pos) { local.find(i => i.id === id).position = structuredClone(pos); },
    async rotateHandle(id, rotation) { await obr.scene.local.updateItems([id], drafts => drafts.forEach(d => d.rotation = rotation)); },
    async drag(id, pos) { await obr.scene.local.updateItems([id], drafts => drafts.forEach(d => d.position = pos)); },
    async move(id, pos) { await obr.scene.items.updateItems([id], drafts => drafts.forEach(d => d.position = pos)); },
    async rotate(id, angle, user = 'me') { const item = shared.find(i => i.id === id); item.rotation = angle; item.lastModifiedUserId = user; emit('shared'); },
    ready(value) { sceneReady = value; if (!value) local = []; emit('ready'); },
    permissions(values) { ({ role = role, ownerOnly = ownerOnly, canUpdate = canUpdate } = values); emit('player'); },
  };
}
export const tick = ms => new Promise(resolve => setTimeout(resolve, ms));
