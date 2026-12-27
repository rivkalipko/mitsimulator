// Hayden Library's 2021 courtyard renovation added a nine-tree woodland
// garden and paved perimeter seating areas.
// https://news.mit.edu/2021/renovated-hayden-library-and-courtyard-open-0907
// https://www.stimsonstudio.com/mit-hayden-library
// https://www.scup.org/award-winner/mit-hayden-library-lipchitz-courtyard/
// Planting positions and bed outline are schematic reconstructions within
// the mapped courtyard, not a survey of the actual nine Katsura trunks.
const local = (u, v) => [234.5 + .912*u + .410*v, 42.2 - .410*u + .912*v];
export const HAYDEN_BED = [
  [-6.8,-8],[5.5,-8],[7.8,-5.5],[7.9,5.8],
  [5.4,8.2],[-5.9,8.2],[-8,6],[-8,-5.6],
].flatMap(([u,v]) => local(u,v));
export const HAYDEN_TREES = [-5,0,5].flatMap(v => [-5,0,5].flatMap(u => local(u,v)));

export function haydenGarden(data) {
  const outer = data.A?.find(a => a.n === 'Lipchitz Courtyard')?.p;
  if (!outer || outer.length !== 12 || !outer.every(Number.isFinite)) return null;
  const same = (a,b) => a.length === b.length && a.every((x,i) => x === b[i]);
  if (!data.G?.some(r => same(r,outer) || same(r,HAYDEN_BED))) return null;
  return { outer, bed: HAYDEN_BED };
}
export function prepareHaydenGarden(data) {
  const g = haydenGarden(data);
  if (!g) return;
  const index = data.G.findIndex(r => r.length === g.outer.length && r.every((x,i) => x === g.outer[i]));
  if (index < 0) return;
  // Retain the named map area and replace only its grass polygon. That
  // keeps the grass sampler and ground-type raster consistent with paving.
  data.G[index] = [...g.bed];
  data.T.push(...HAYDEN_TREES);
}
