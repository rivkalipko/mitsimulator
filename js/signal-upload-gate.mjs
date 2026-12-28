// Preserve the traffic simulation's shared signal clock. Only visual
// uploads are gated, not signal timing or traffic behavior.
export function signalState(t, phase) {
  const cycle = (t + phase) % 30;
  return cycle < 11 ? 'green' : cycle < 14 ? 'amber' : 'red';
}

export function signalUploadGate(heads) {
  // One fixed cache per immutable head list, created with the geometry.
  const states = new Array(heads.length);
  let ready=false;
  return t=>{
    let dirty=!ready;
    for(let i=0;i<heads.length;i++){
      const next=signalState(t,heads[i].phase);
      if(states[i]!==next){states[i]=next;dirty=true;}
    }
    ready=true;
    return dirty?states:null;
  };
}
