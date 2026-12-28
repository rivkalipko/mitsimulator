// Read-only campus passport. No new save schema or duplicate achievements.
export const PASSPORT_TIMED = [
  ['smoot','Smoot the Bridge'],['dome','Hack the Dome'],['food','Free Food Run'],
  ['sprint','Infinite Sprint'],['bikeCircuit','Campus Bike Circuit'],
];
const bounded=(n,total)=>Number.isFinite(n)?Math.min(total,Math.max(0,Math.floor(n))):0;
const hasTime=n=>Number.isFinite(n)&&n>0;
const achieved=n=>Number.isFinite(n)&&n>0;
export function campusPassport({progress={},tour=[],fieldTotal=4,fieldCount=0,fieldNext='Answer another on-location question',rats=[],timed=PASSPORT_TIMED}={}) {
  const visited=tour.filter(s=>!!progress.tour?.[s.id]).length;
  const collected=rats.filter(r=>r.got===true).length;
  const doneTimed=timed.filter(([id])=>hasTime(progress.best?.[id]));
  const experienced=[['tim','Meet Tim the Beaver'],['mithenge','Watch MIThenge']]
    .filter(([id])=>achieved(progress.ach?.[id]));
  const rows=[
    {id:'tour',title:'Campus tour',tab:'Campus tour',count:visited,total:tour.length,next:tour.find(s=>!progress.tour?.[s.id])?.name,unit:'stops visited'},
    {id:'field',title:'Architecture field guide',tab:'Field guide',count:bounded(fieldCount,fieldTotal),total:fieldTotal,next:fieldNext,unit:'stamps'},
    {id:'rats',title:'Brass Rat journal',tab:'Brass Rats',count:collected,total:rats.length,next:'Find another hidden ring',unit:'rings collected'},
    {id:'timed',title:'Timed activities',tab:'Activities',count:doneTimed.length,total:timed.length,next:timed.find(([id])=>!hasTime(progress.best?.[id]))?.[1],unit:'distinct runs completed'},
    {id:'traditions',title:'MIT traditions',tab:'Activities',count:experienced.length,total:2,next:['tim','mithenge'].find(id=>!achieved(progress.ach?.[id]))==='tim'?'Meet Tim the Beaver':'Watch MIThenge',unit:'experiences'},
  ].map(r=>({...r,done:r.total>0&&r.count>=r.total,available:r.total>0}));
  const byId=Object.fromEntries(rows.map(r=>[r.id,r]));
  // Milestones span several activities. Thresholds use actual eligible stop counts.
  const rules=[
    {title:'First footsteps',goals:[['tour',1],['field',1]]},
    {title:'Campus regular',goals:[['tour',5],['field',2],['rats',1],['timed',1],['traditions',1]]},
    {title:'Campus all-rounder',goals:[['tour',10],['field',4],['rats',4],['timed',3],['traditions',2]]},
    {title:'Complete passport',goals:rows.map(r=>[r.id,r.total])},
  ];
  const levels=rules.map(l=>{
    const goals=l.goals.map(([id,target])=>{
      const row=byId[id],need=Math.min(target,row.total);
      return {...row,target:need,met:row.available&&row.count>=need};
    });
    return {title:l.title,goals,met:goals.every(g=>g.met)};
  });
  // Never jump over a missing prerequisite tier. An unavailable collection is
  // explicitly not complete; a player can still work on other objectives.
  let rank=-1;
  for(let i=0;i<levels.length&&levels[i].met;i++)rank=i;
  const nextLevel=levels[rank+1]||null;
  const next=nextLevel?.goals.find(g=>!g.met&&g.available)||null;
  return {rows,levels,rank,title:rank<0?'New explorer':levels[rank].title,nextLevel,next};
}
