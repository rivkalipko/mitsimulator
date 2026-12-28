// Original fictional poster graphics for the existing Infinite Corridor
// bulletin boards; no real event, dates, people or claims about current flyers.
// Physical inspiration: https://www.mit.edu/visitmit/
// https://www.gensler.com/blog/building-a-better-academic-workplace
// MIT display rules/dimensions (not exact in-game placement):
// https://studentlife.mit.edu/policies-and-resources/promotion-and-publicity/
// https://studentlife.mit.edu/campus-communities/events/promoting-events/poster-booth-and-table-promotions/
export function posterRandom(seed) {
  let n=131+seed*271;
  return ()=>{n=n*16807%2147483647;return n/2147483647;};
}
export const BOARD_PROFILES=Object.freeze([
  {width:3.24,height:1.25}, {width:2.42,height:1.12},
  {width:3.09,height:1.22}, {width:1.74,height:1.12}
].map(Object.freeze));
export function boardProfile(index,side) {
  const h=Math.sin(index*197.5+side*17.92)*43758.5453;
  return Math.floor((h-Math.floor(h))*BOARD_PROFILES.length);
}
export function boardPosterLayout(seed) {
  const random=posterRandom(seed);
  if(seed===3)return [{x:.50,y:.5,w:.87,h:.84,angle:0,design:5,ink:2,paper:1}];
  const n=seed===1?14:seed===2?23:25, rows=seed===1?3:4;
  const out=[];
  // A mix of letter sheets, landscape cards and a few larger notices.
  // Mostly aligned, with occasional modest overlap within the board.
  for(let j=0;j<n;j++){
    const col=j%Math.ceil(n/rows),row=Math.floor(j/Math.ceil(n/rows));
    const cols=Math.ceil(n/rows),wide=random()<.27;
    const w=(wide?.16:.095)+random()*.046,h=(wide?.19:.25)+random()*.095;
    const minX=w/2+.015,maxX=1-minX,minY=h/2+.025,maxY=1-minY;
    const x=Math.max(minX,Math.min(maxX,(col+.5)/cols+(random()-.5)*.075));
    const y=Math.max(minY,Math.min(maxY,(row+.5)/rows+(random()-.5)*.063));
    out.push({x,y,w,h,angle:(random()-.5)*.075,design:Math.floor(random()*6),ink:Math.floor(random()*7),paper:Math.floor(random()*5)});
  }
  // Larger offset sheets give the wall a varied hierarchy, not a uniform grid.
  if(seed!==1)for(const [x,y,w,h] of [[.24,.32,.19,.44],[.73,.66,.22,.38]]) {
    out.push({x,y,w,h,angle:(random()-.5)*.05,design:Math.floor(random()*6),ink:Math.floor(random()*7),paper:Math.floor(random()*5)});
  }
  return out;
}
const inks=['#8d343f','#244968','#b56b3c','#3f6b60','#513f60','#ba9b45','#29393f'];
const papers=['#f3f0e8','#deded7','#f0e6cf','#e4ebe6','#ede2e0'];
const titles=['MAKING','IDEAS','MUSIC','DESIGN','RESEARCH','COMMUNITY'];
export function paintBoard(ctx,w,h,seed) {
  const random=posterRandom(seed+38);
  ctx.fillStyle=['#9a8b73','#9d927d','#aa9e89','#7a776c'][seed];
  ctx.fillRect(0,0,w,h);
  for(let i=0;i<1200;i++){
    ctx.fillStyle=random()<.6?'rgba(65,51,35,.05)':'rgba(235,230,217,.08)';
    ctx.fillRect(random()*w,random()*h,2+random()*4,.9+random()*2);
  }
  for(const p of boardPosterLayout(seed)) {
    const pw=p.w*w,ph=p.h*h,ink=inks[p.ink],paper=papers[p.paper],dark=p.design===2||p.design===5;
    ctx.save();ctx.translate(w*p.x,h*p.y);ctx.rotate(p.angle);
    ctx.fillStyle='rgba(45,39,32,.35)';ctx.fillRect(-pw/2+1,-ph/2+2,pw,ph);
    ctx.translate(-pw/2,-ph/2);
    ctx.fillStyle=dark?ink:paper;ctx.fillRect(0,0,pw,ph);
    const fg=dark?'#f6ead9':ink,margin=Math.max(2,pw*.075);
    const lines=(top,count,step)=>{
      ctx.fillStyle=dark?'#e8e1d5':'#77746d';
      for(let j=0;j<count;j++)ctx.fillRect(margin,top+j*step,(pw-2*margin)*(.55+random()*.45),Math.max(.9,ph*.017));
    };
    // Graphic design motifs only: abstract shapes, headlines by topic,
    // no imitation of real notices, dates, organizers, URLs or contact info.
    ctx.fillStyle=fg;ctx.font='700 '+Math.max(7,Math.min(pw*.17,ph*.19))+'px Arial';
    ctx.textBaseline='top';ctx.fillText(titles[p.design],margin,margin,pw-2*margin);
    if(p.design===0){
      for(let i=0;i<5;i++){ctx.fillStyle=i%2?ink:'#abbab3';ctx.fillRect(margin+i*pw*.15,ph*.31,pw*.10,ph*(.12+random()*.30));}
    }else if(p.design===1){
      ctx.strokeStyle=fg;ctx.lineWidth=Math.max(1,pw*.014);
      for(let i=0;i<4;i++){ctx.beginPath();ctx.ellipse(pw*.49,ph*.46,pw*(.09+i*.055),ph*.16,.55*i,0,Math.PI*2);ctx.stroke();}
    }else if(p.design===2){
      ctx.strokeStyle='#d4cbb7';ctx.lineWidth=pw*.025;
      ctx.beginPath();for(let i=0;i<=12;i++){const x=margin+(pw-2*margin)*i/12,y=ph*.45+Math.sin(i*.91)*(ph*.08+i%3);i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();
    }else if(p.design===3){
      for(let i=0;i<3;i++)for(let j=0;j<2;j++){ctx.fillStyle=(i+j)%2?ink:'#b4b2a4';ctx.fillRect(margin+i*pw*.29,ph*.28+j*ph*.16,pw*.22,ph*.12);}
    }else if(p.design===4){
      ctx.fillStyle=ink;ctx.beginPath();ctx.arc(pw*.46,ph*.48,Math.min(pw*.28,ph*.22),0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#c9c4af';ctx.fillRect(pw*.38,ph*.30,pw*.21,ph*.31);
    }else{
      ctx.fillStyle='#e7d9ad';ctx.fillRect(margin,ph*.31,pw-2*margin,ph*.22);
      ctx.fillStyle=ink;for(let i=0;i<5;i++)ctx.fillRect(margin+pw*.15*i,ph*.35,pw*.07,ph*.14);
    }
    lines(ph*.72,3,ph*.06);
    ctx.fillStyle=fg;ctx.fillRect(margin,ph*.93,pw*.26,Math.max(1,ph*.021));
    // restrained pushpin: subtle, visible at close walking distance
    if(seed!==3&&random()<.45){ctx.fillStyle='#676157';ctx.beginPath();ctx.arc(pw*.51,ph*.025,Math.max(1,ph*.012),0,Math.PI*2);ctx.fill();}
    ctx.restore();
  }
}
