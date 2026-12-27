// A representative corridor-facing Breakerspace exhibit, not a surveyed
// interior or a claim that lab doors are open. MIT reports a glass-enclosed
// materials exploration lab in 8-102 plus corridor atomic-resolution images:
// https://news.mit.edu/2023/breakerspace-illuminates-mysteries-materials-1208
// https://dmse.mit.edu/news/coming-soon-to-the-infinite-corridor-a-space-to-explore-the-infinitesimal/
// Images below are hand-generated illustrations, never actual measurement data.
export const BREAKERSPACE_CASE = Object.freeze([206,215]);
export const BREAKERSPACE_PANELS = Object.freeze([
  { label:'OPTICAL MICROSCOPY', subtitle:'Illustration · woven fibres', type:'fibres' },
  { label:'ELECTRON MICROSCOPY', subtitle:'Illustration · crystal lattice', type:'lattice' },
  { label:'MATERIALS TESTING', subtitle:'Illustration · metal fracture', type:'fracture' }
]);
export function breakerStations(left,right) {
  const width=(right-left)/3;
  return BREAKERSPACE_PANELS.map((panel,i)=>({...panel,x:left+(i+.5)*width,width:width-.35}));
}
export function drawBreakerPanel(g,w,h,panel) {
  g.fillStyle='#f5f3ed';g.fillRect(0,0,w,h);
  g.fillStyle='#a31f34';g.fillRect(0,0,w,12);
  g.fillStyle='#313537';g.font='bold 30px Arial';g.textAlign='left';
  g.fillText(panel.label,26,52,w-52);
  g.fillStyle='#30383b';g.fillRect(26,76,w-52,h-150);
  g.save();g.beginPath();g.rect(26,76,w-52,h-150);g.clip();
  const l=26,r=w-26,t=76,b=h-74;
  if(panel.type==='fibres') {
    for(let x=l-20;x<r+20;x+=38) {
      g.strokeStyle='#cf9868';g.lineWidth=19;g.beginPath();
      g.moveTo(x,t);g.bezierCurveTo(x+25,t+80,x-30,b-80,x+5,b);g.stroke();
      g.strokeStyle='#f9d4a4';g.lineWidth=2;g.stroke();
    }
    for(let y=t+16;y<b;y+=29)for(let x=l;x<r;x+=76) {
      g.strokeStyle='#79aab9';g.lineWidth=16;g.beginPath();
      g.moveTo(x-18,y+4);g.lineTo(x+17,y-4);g.stroke();
    }
  } else if(panel.type==='lattice') {
    for(let j=0;j<12;j++)for(let i=0;i<22;i++){
      const x=l+20+i*25+(j%2)*12.5,y=t+12+j*24;
      const alpha=.55+.35*Math.sin(i*1.6+j*2.3);
      g.fillStyle='rgba(173,225,208,'+alpha.toFixed(2)+')';
      g.beginPath();g.arc(x,y,6+(i+j)%3,0,Math.PI*2);g.fill();
    }
  } else {
    for(let i=0;i<20;i++){
      const x=l+i*(r-l)/20;
      g.fillStyle=i%2?'#888d91':'#bfc1bf';
      g.beginPath();g.moveTo(x,t);g.lineTo(x+22,t);g.lineTo(x+6+18*Math.sin(i*2.8),(t+b)/2);g.lineTo(x+32,b);g.lineTo(x+9,b);g.closePath();g.fill();
    }
    g.strokeStyle='#e4c39d';g.lineWidth=3;g.beginPath();g.moveTo(l,(t+b)/2);
    for(let i=0;i<=30;i++)g.lineTo(l+(r-l)*i/30,(t+b)/2+16*Math.sin(i*2.4));g.stroke();
  }
  g.restore();g.fillStyle='#474c50';g.font='22px Arial';g.fillText(panel.subtitle,26,h-30,w-52);
}
export function drawBreakerHeader(g,w,h) {
  g.fillStyle='#25292c';g.fillRect(0,0,w,h);
  g.fillStyle='#a31f34';g.fillRect(0,0,24,h);
  g.fillStyle='#f6f1eb';g.font='bold 56px Arial';g.fillText('DMSE BREAKERSPACE',56,64,w-96);
  g.font='27px Arial';g.fillText('8-102   /   Explore materials at every scale',56,108,w-96);
}
