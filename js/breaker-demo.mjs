// Small original educational model inspired by the actual Breakerspace,
// 8-102. Not a virtual instrument, scanned sample, or measurement data.
// https://dmse.mit.edu/news/dmse-breakerspace-illuminates-the-mysteries-of-materials/
// https://dmse.mit.edu/education/dmse-breakerspace/
import { BREAKERSPACE_CASE,breakerStations } from './breaker-exhibit.mjs';
export const DEMOS=Object.freeze([
  {id:'fibres',title:'Woven fibres',tab:'Optical microscope',control:'Illustrated magnification',min:1,max:8,default:2,step:1,
   summary:'Visible light resolves features in a sample. Increasing magnification reveals smaller details only if the optics can resolve them.'},
  {id:'lattice',title:'Electron contrast',tab:'Electron microscope',control:'Illustrated contrast',min:1,max:10,default:5,step:1,
   summary:'A scanning electron microscope scans a focused beam across a surface. Detector signals can show topography and material contrast; they are not simply ordinary photographs.'},
  {id:'fracture',title:'Pulling a specimen',tab:'Tensile test',control:'Illustrated strain',min:0,max:30,default:4,step:1,
   summary:'A tensile test pulls a specimen and records force and extension. Some ductile metals yield, neck and eventually fracture. Actual curves depend on material and specimen.'}
]);
export function breakerDemoNear(player){
  if(!player||!player.onGround||Math.abs(player.y)>.35||player.z>-.55||player.z< -1.85)return null;
  const [left,right]=BREAKERSPACE_CASE;
  if(player.x<left+.12||player.x>right-.12)return null;
  const stations=breakerStations(left,right);
  const i=stations.reduce((best,s,i)=>Math.abs(s.x-player.x)<Math.abs(stations[best].x-player.x)?i:best,0);
  return DEMOS[i];
}
export function demoValue(id,value){
  const d=DEMOS.find(d=>d.id===id);
  if(!d)return null;
  return Math.max(d.min,Math.min(d.max,Number.isFinite(+value)?+value:d.default));
}
// Dimensionless, schematic engineering stress. The curve is deliberately
// not labelled in MPa; it depicts one possible ductile material response.
export function tensileStress(strain){
  const e=Math.max(0,Math.min(.30,strain));
  if(e>=.28)return 0;
  if(e<=.025)return e/.025*.60;
  if(e<=.18)return .60+.36*(1-Math.exp(-(e-.025)/.053));
  return .60+.36*(1-Math.exp(-.155/.053))*(1-.58*((e-.18)/.10)**2);
}
export function demoReading(id,raw){
  const value=demoValue(id,raw);
  if(value===null)return '';
  if(id==='fibres')return value+'× view · smaller field of view, not higher optical resolution';
  if(id==='lattice')return 'Contrast '+value+' / 10 · surface signals shown as brightness';
  return value+'% illustrative strain · '+(value>=28?'fracture':value>=18?'necking':value>=3?'plastic deformation':'elastic region');
}
const fract=x=>x-Math.floor(x);
const rand=i=>fract(Math.sin(i*194.77+31)*43758.5453);
export function drawBreakerDemo(g,w,h,id,raw){
  const value=demoValue(id,raw);
  g.clearRect(0,0,w,h);
  g.fillStyle='#20282b';g.fillRect(0,0,w,h);
  g.save();
  if(id==='fibres'){
    // Woven fibres with finer strand details. Increasing the view scale
    // changes the crop of the same deterministic sample, not the sample.
    const zoom=value/2;
    g.translate(w/2,h/2);g.scale(zoom,zoom);g.translate(-w/2,-h/2);
    g.fillStyle='#121a20';g.fillRect(-w,-h,3*w,3*h);
    for(let i=-12;i<24;i++){
      const x=i*43+rand(i)*6;
      g.strokeStyle='#9c7147';g.lineWidth=26;g.beginPath();g.moveTo(x,-h);
      g.bezierCurveTo(x+15,0,x-14,h*.5,x+10,2*h);g.stroke();
      for(let j=-4;j<=4;j++){g.strokeStyle=j%2?'#d8b783':'#c19562';g.lineWidth=1.8;g.beginPath();g.moveTo(x+j*2.6,-h);g.bezierCurveTo(x+15+j*2.6,0,x-14+j*2.6,h*.5,x+10+j*2.6,2*h);g.stroke();}
    }
    for(let j=-8;j<16;j++)for(let i=-12;i<24;i++)if((i+j)%2===0){
      const x=i*43,y=j*36;
      g.strokeStyle='#608c9d';g.lineWidth=23;g.beginPath();g.moveTo(x-23,y);g.lineTo(x+22,y+3);g.stroke();
      for(let k=-3;k<=3;k++){g.strokeStyle='#99c1c7';g.lineWidth=1.2;g.beginPath();g.moveTo(x-22,y+k*2.8);g.lineTo(x+22,y+k*2.8+3);g.stroke();}
    }
  } else if(id==='lattice'){
    // Synthetic rounded surface islands and edge-bright detector response.
    for(let i=0;i<78;i++){
      const x=rand(i*7)*w,y=rand(i*7+1)*h,r=10+rand(i*7+2)*45;
      const light=Math.round(120+(rand(i*7+3)-.5)*value*22);
      const grad=g.createRadialGradient(x-r*.28,y-r*.25,1,x,y,r);
      grad.addColorStop(0,'rgb('+light+','+light+','+light+')');
      const dark=Math.max(0,light-45);grad.addColorStop(.75,'rgb('+dark+','+dark+','+dark+')');
      grad.addColorStop(.94,'rgb('+Math.min(255,light+70)+','+Math.min(255,light+70)+','+Math.min(255,light+70)+')');
      grad.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=grad;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    }
  } else if(id==='fracture'){
    const x0=w*.09,x1=w*.91,mid=h*.26,elong=value/100,neck=1-Math.max(0,(value-18)/10)*.65;
    g.fillStyle='#62787d';g.fillRect(x0-10,mid-38,30,76);g.fillRect(x1-20,mid-38,30,76);
    const left=x0+20-elong*12,right=x1-20+elong*12,center=(left+right)/2;
    g.strokeStyle='#d8be91';g.lineWidth=15;
    g.beginPath();g.moveTo(left,mid);g.lineTo(center-42,mid);g.stroke();
    g.beginPath();g.moveTo(center+42,mid);g.lineTo(right,mid);g.stroke();
    g.fillStyle='#d8be91';g.fillRect(center-42,mid-7*neck,value<28?84:28,14*neck);if(value>=28)g.fillRect(center+14,mid-7*neck,28,14*neck);
    const l=w*.12,r=w*.92,t=h*.5,b=h*.89,point=e=>[l+(r-l)*e/.30,b-(b-t)*tensileStress(e)];
    g.strokeStyle='#84999e';g.lineWidth=2;g.beginPath();g.moveTo(l,t);g.lineTo(l,b);g.lineTo(r,b);g.stroke();
    g.strokeStyle='#e3b36c';g.lineWidth=3;g.beginPath();
    for(let i=0;i<=120;i++){const p=point(i*.30/120);i?g.lineTo(...p):g.moveTo(...p);}g.stroke();
    const [mx,my]=point(value/100);g.fillStyle='#ffffff';g.beginPath();g.arc(mx,my,5,0,Math.PI*2);g.fill();
    g.fillStyle='#e1e9e9';g.font='14px sans-serif';g.fillText('Relative stress',l,t-7);g.fillText('Illustrative strain →',r-132,b+19);
  }
  g.restore();
  g.fillStyle='#ffffff';g.font='bold 13px sans-serif';g.fillText('SIMULATED ILLUSTRATION',12,19);
}
