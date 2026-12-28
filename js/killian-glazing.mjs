// Building 10, Killian Court southern glazed entrance. MIT close photographs:
// https://news.mit.edu/2021/thirty-eight-extraordinary-mit-students-named-burchard-scholars-0601
// https://bcs.mit.edu/news/four-mit-elected-american-academy-arts-and-sciences-2019
// Five tall glazed bays, narrower split outer lights, and three richly
// wooden doors inside dark bronze architraves. Illustrative dimensions
// follow the existing mapped portico; no change to passage/collision.
export const KILLIAN_DOOR={width:2.44,height:3.40,crestHeight:3.94};
export function killianSashBays(pitch,bottom,top) {
  if(!(pitch>3 && top-bottom>10))return [];
  const bays=[];
  for(let i=-4;i<=4;i++){
    const t=pitch*i,wide=Math.abs(i)<3,door=Math.abs(i)<2;
    const width=wide?pitch-.40:pitch-1.58;
    const ranges=wide?[[bottom+.08,top-.55,6,15]]:[[bottom+.55,top-5.28,5,10],[top-3.15,top-1.04,5,2]];
    for(const [lo,hi,cols,rows] of ranges) {
      const left=t-width/2,right=t+width/2,dx=width/cols,dy=(hi-lo)/rows;
      const panes=[];
      for(let row=0;row<rows;row++) for(let col=0;col<cols;col++) {
        const x0=left+col*dx+.029,x1=left+(col+1)*dx-.029;
        const y0=lo+row*dy+(row%3===0?.047:.029),y1=lo+(row+1)*dy-.029;
        const doorHalf=1.39, doorTop=bottom+KILLIAN_DOOR.crestHeight;
        // Clip panes around the full opaque architrave footprint, so no
        // metal grid or night backing can be seen through the door.
        const push=(a,b,c,d)=>{if(b>a+.012 && d>c+.012)panes.push({left:a,right:b,bottom:c,top:d,row,col})};
        if(door && y0<doorTop && x1>t-doorHalf && x0<t+doorHalf) {
          push(x0,Math.min(x1,t-doorHalf),y0,y1);
          push(Math.max(x0,t+doorHalf),x1,y0,y1);
          push(Math.max(x0,t-doorHalf),Math.min(x1,t+doorHalf),Math.max(y0,doorTop),y1);
        } else push(x0,x1,y0,y1);
      }
      bays.push({i,t,width,lo,hi,cols,rows,door,panes});
    }
  }
  return bays;
}

// Fade the fine 3-D metal grid once individual bars are subpixel. A
// continuous reflective surface beneath it keeps the bay from breaking up.
export const KILLIAN_GRID_NEAR=24, KILLIAN_GRID_FAR=54;
export function killianGridOpacity(distance) {
  const u=Math.max(0,Math.min(1,(distance-KILLIAN_GRID_NEAR)/(KILLIAN_GRID_FAR-KILLIAN_GRID_NEAR)));
  return 1-u*u*(3-2*u);
}
export function killianGlassSurface(bay,bottom) {
  const {t,width,lo,hi,door}=bay,left=t-width/2,right=t+width/2;
  if(!door)return [{left,right,bottom:lo,top:hi}];
  const cut=1.39,crest=bottom+KILLIAN_DOOR.crestHeight;
  return [
    {left,right:t-cut,bottom:lo,top:hi},
    {left:t+cut,right,bottom:lo,top:hi},
    {left:t-cut,right:t+cut,bottom:Math.max(lo,crest),top:hi}
  ].filter(p=>p.right>p.left&&p.top>p.bottom);
}
