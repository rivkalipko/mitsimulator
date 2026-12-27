// Distant office occupancy is illustrative, not a surveyed building schedule.
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t); };

// The skyline evening atlas blends toward a subset of the same offices.
// The schedule crosses midnight continuously and returns to evening before dawn.
export function skylineLateMix(minutes) {
  const hour = ((minutes / 60 - 12) % 24 + 24) % 24 + 12;
  return smooth(20.5, 25.5, hour) * (1 - smooth(29.5, 32, hour));
}

// Office suites retain colour/brightness and share the same late-night switch.
export function skylineSuites(hash, size=64) {
  const rows = [];
  for (let floor=0; floor<size; floor++) {
    const occupancy=.08 + .46*hash(floor+.7);
    for (let bay=0; bay<size;) {
      const key=floor*size+bay, count=1+Math.floor(hash(key+.1)*3);
      if(hash(key+.2)<occupancy) {
        const tone=Math.floor(hash(key+.3)*5);
        const level=.36 + .62*hash(key+.4);
        const late=hash(key+17.53)<.28;
        const panes=[];
        for(let i=0;i<count&&bay+i<size;i++) panes.push({bay:bay+i,alpha:level*(.64+.36*hash(key+i+.5))});
        rows.push({floor,tone,late,panes});
      }
      bay+=count;
    }
  }
  return rows;
}
export const skylineLateUniform={value:0};
