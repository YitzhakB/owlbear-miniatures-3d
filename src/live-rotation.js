import { frameIndex, normalize } from './core.js';

// Start the first frame immediately and coalesce rapid input while a host write
// is pending. The latest angle is always committed, including pointer-up/cancel.
export function createLiveRotation(write) {
  let pending=null, running=null, applied=null;
  function flush() {
    if(running)return running;
    running=(async()=>{while(pending!==null){const yaw=pending;pending=null;if(applied===frameIndex(yaw))continue;try{await write(yaw);applied=frameIndex(yaw);}catch(error){if(pending===null)throw error;}}})().finally(()=>{running=null;});
    return running;
  }
  return {set(yaw){pending=normalize(Math.round(yaw/5)*5);return flush();},get busy(){return !!running;}};
}
