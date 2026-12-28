export const KEY = 'dnd.miniatures3d/v1';
export const CONTROL = 'dnd.miniatures3d/control';
export const normalize = d => ((d % 360) + 360) % 360;
export const frameIndex = d => Math.round(normalize(d) / 5) % 72;
export const DEFAULT_MODEL = 'chibi';
export const framePath = (d,model='warrior') => `${model==='chibi'?'frames/chibi/chibi':'frames/warrior'}-${String(frameIndex(d)).padStart(2, '0')}.png`;
export const isMini = item => item?.type === 'IMAGE' && !!item.metadata?.[KEY];
export function tokenPatch(item, delta, origin) {
  const yaw = normalize((Number(item.metadata?.[KEY]?.yaw) || 0) + delta);
  return { yaw, url: new URL(framePath(yaw,item.metadata?.[KEY]?.model), origin).href };
}
export function ringGeometry(item, gridDpi, viewScale = 1) {
  const radius = Math.max(12, 0.72 * gridDpi * Math.max(Math.abs(item.scale.x), Math.abs(item.scale.y)));
  // The image anchor sits at the feet. Place the knob above the entire image,
  // with a screen-space gap, so the character cannot steal its pointer hits.
  const top = (item.grid?.offset?.y ?? 389) / (item.grid?.dpi || 206) * gridDpi * Math.abs(item.scale.y);
  return { radius, center: { ...item.position }, handle: {
    x: item.position.x,
    y: item.position.y - top - 32 / Math.max(.05,viewScale),
  }};
}
export function pointerYaw(center, pointer) {
  return normalize(Math.atan2(pointer.x - center.x, center.y - pointer.y) * 180 / Math.PI);
}
