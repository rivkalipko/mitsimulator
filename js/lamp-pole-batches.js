// Static streetlight poles share one geometry and material, but large campus
// bounds shouldn't force every pole into local shadow and reflection passes.
export function lampPoleBatches(points, count, bounds, quality) {
  if (!count) return [];
  if (quality === 'low') return [Array.from({length:count}, (_,i)=>i)];
  const mx=(bounds.x0+bounds.x1)/2, mz=(bounds.z0+bounds.z1)/2;
  const bins=Array.from({length:4},()=>[]);
  for (let i=0;i<count;i++) {
    const sector=(points[i*2]>=mx?1:0)+(points[i*2+1]>=mz?2:0);
    bins[sector].push(i);
  }
  return bins.filter(indices=>indices.length);
}
export function lampPoleSlots(batches, count) {
  const result=new Array(count);
  for(let b=0;b<batches.length;b++)
    for(let i=0;i<batches[b].length;i++) result[batches[b][i]]=[b,i];
  return result;
}
