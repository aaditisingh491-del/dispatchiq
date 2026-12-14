/** Serialize refreshes and commit only the newest complete snapshot. */
export function createRefreshCoordinator({load,commit,onError}) {
  let revision=0, inFlight=null;
  function request() {
    revision++;
    if (!inFlight) {
      inFlight=(async()=>{
        let started;
        do {
          started=revision;
          try {
            const snapshot=await load();
            if(started===revision) commit(snapshot);
          } catch(error) {
            if(started===revision) onError(error);
          }
        } while(started!==revision);
      })().finally(()=>{inFlight=null});
    }
    return inFlight;
  }
  return {request};
}
