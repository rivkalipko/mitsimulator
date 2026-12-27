// Portable soccer goals are representative equipment, not permanent surveyed
// fixtures. MIT DAPER identifies Briggs Field as a soccer recreation space:
// https://daper.mit.edu/location/briggs-field/
// Use regulation 7.32 x 2.44 m mouth dimensions (IFAB Law 1):
// https://www.theifab.com/laws/latest/the-field-of-play/
// and the existing pitch lines. Back net frame/depth are generic approximations.
export function soccerGoalLayout(halfLength, halfWidth) {
  if (!Number.isFinite(halfLength) || !Number.isFinite(halfWidth) || halfLength < 15 || halfWidth < 4) return [];
  const half = 3.66, height = 2.44, tube = .10, depth = Math.min(1.8, halfLength * .1);
  return [-1, 1].map(sign => ({
    sign, u: sign * halfLength, rear: sign * (halfLength + depth), half, height, tube,
  }));
}

// Back and side netting only: the goal mouth stays open, including for walking.
export function soccerGoalNet(goal, quality) {
  const {u,rear,half,height}=goal, lines=[];
  const backTop=u+(rear-u)*.42, bottom=.06;
  const add=(a,b)=>lines.push(a,b);
  const columns=quality==='low'?12:24, rows=quality==='low'?5:10, sides=quality==='low'?3:6;
  const point=(t,y,v)=>[u+(rear+(backTop-rear)*y-u)*t,bottom+(height-bottom)*y,v];
  for(let i=0;i<=columns;i++){
    const v=-half+2*half*i/columns;
    add(point(1,0,v),point(1,1,v));
    add(point(0,1,v),point(1,1,v));
  }
  for(let j=0;j<=rows;j++){
    const y=j/rows;
    add(point(1,y,-half),point(1,y,half));
    for(const v of [-half,half])add(point(0,y,v),point(1,y,v));
  }
  for(let i=1;i<=sides;i++){
    const t=i/sides;
    add(point(t,1,-half),point(t,1,half));
    for(const v of [-half,half])add(point(t,0,v),point(t,1,v));
  }
  return lines;
}
