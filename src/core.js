export const KEY = 'dnd.miniatures3d/v1';
export const CONTROL = 'dnd.miniatures3d/control';
export const normalize = d => ((d % 360) + 360) % 360;
export const frameIndex = d => Math.round(normalize(d) / 5) % 72;
export const framePath = d => `frames/warrior-${String(frameIndex(d)).padStart(2, '0')}.png`;
export const isMini = item => item?.type === 'IMAGE' && !!item.metadata?.[KEY];
export function tokenPatch(item, delta, origin) {
  const yaw = normalize((Number(item.metadata?.[KEY]?.yaw) || 0) + delta);
  return { yaw, url: new URL(framePath(yaw), origin).href };
}
export function ringGeometry(item, gridDpi) {
  const radius = Math.max(12, 0.72 * gridDpi * Math.max(Math.abs(item.scale.x), Math.abs(item.scale.y)));
  const yaw = normalize(Number(item.metadata[KEY].yaw) || 0);
  const angle = yaw * Math.PI / 180;
  return { radius, center: { ...item.position }, handle: {
    x: item.position.x + Math.sin(angle) * radius,
    y: item.position.y - Math.cos(angle) * radius,
  }};
}
export function pointerYaw(center, pointer) {
  return normalize(Math.atan2(pointer.x - center.x, center.y - pointer.y) * 180 / Math.PI);
}
