// Map trips are session-local. A recent item is a waypoint suggestion,
// never an automatic teleport or a change to game progress.
const valid = p => p && Number.isFinite(p.x) && Number.isFinite(p.z);
const close = (a,b) => Math.hypot(a.x-b.x,a.z-b.z) < 6;
function copy(p) {
  const {x,z,name,lookX,lookZ,ref,entry} = p;
  return {x,z,name:name || 'Map waypoint',lookX,lookZ,ref,entry:entry ? {...entry} : undefined,preserveLanding:true};
}
export function createMapTripHistory(limit=5) {
  let previous=null, recent=[];
  return {
    record(origin,destination) {
      if (!valid(destination)) return;
      previous=valid(origin) && !close(origin,destination)
        ? {x:origin.x,z:origin.z,name:'Previous outdoor stop',preserveLanding:true} : null;
      // The previous stop is a transient return shortcut, not a named trip.
      // Returning through it must not create another identically labeled row
      // or replace a known destination (and lose its entrance metadata).
      const fromReturn = destination.name === 'Previous outdoor stop';
      const next = fromReturn ? recent.find(p=>close(p,destination)) : copy(destination);
      if (next) recent=[next,...recent.filter(p=>!close(p,next))].slice(0,limit);
    },
    options() {
      return [...(previous ? [{label:'Previous outdoor stop',place:copy(previous)}] : []),
        ...recent.map(p=>({label:p.name,place:copy(p)}))];
    }
  };
}
export function bindMapTrips(select,history,pick,returnToMap=()=>{}) {
  let items=[];
  function refresh() {
    items=history.options();
    const doc=select.ownerDocument;
    const placeholder=doc.createElement('option');
    placeholder.value=''; placeholder.textContent='Recent map trips…';
    select.replaceChildren(placeholder);
    items.forEach(({label},i)=>{
      const option=doc.createElement('option'); option.value=String(i); option.textContent=label;
      select.append(option);
    });
    select.value=''; select.hidden=!items.length;
  }
  select.addEventListener('change',()=>{
    const i=select.value;
    if(i==='' || !items[Number(i)]) return;
    const {place}=items[Number(i)];
    select.value='';
    pick(place);
    returnToMap();
  });
  refresh();
  return refresh;
}
