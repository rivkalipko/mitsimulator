// MIT's duPont facilities list twelve outdoor courts. Nets are representative
// regulation geometry, not a survey of actual fixtures.
// https://mitathletics.com/sports/2021/4/20/information-facilities-tennisvenues.aspx
// ITF Rules of Tennis, rule 1 (center 0.914m, posts 1.07m; posts 0.914m outside doubles).
// https://www.itftennis.com/media/7221/2024-rules-of-tennis-english.pdf
export function tennisNetLayout(p) {
  if (!Array.isArray(p)||p.length!==8||!p.every(Number.isFinite))return null;
  const a=Math.hypot(p[2]-p[0],p[3]-p[1]),b=Math.hypot(p[4]-p[2],p[5]-p[3]);
  const span=Math.min(a,b),length=Math.max(a,b);
  if(span<9||span>12||length<20||length>26)return null;
  const i=a<b?0:2,j=(i+2)%8;
  const ux=(p[j]-p[i])/span,uz=(p[j+1]-p[i+1])/span;
  const x=(p[0]+p[4])/2,z=(p[1]+p[5])/2,half=span/2+.914;
  const at=(u,v=0)=>[x+ux*u-uz*v,z+uz*u+ux*v];
  // Keep the exact marked-court alignment; use a gentle sag from posts to center.
  const height=u=>.914+.156*(u/half)**2;
  return {at,half,height,ux,uz,x,z};
}
export function tennisNetSegments(layout,quality) {
  const {half,height}=layout,n=quality==='low'?24:48, rows=quality==='low'?3:6;
  const out=[];
  const line=(a,b,c,d)=>out.push(a,b,c,d);
  // Coordinates alternate width and elevation; no generated texture.
  for(let i=0;i<n;i++){
    const a=-half+2*half*i/n,b=-half+2*half*(i+1)/n;
    for(let j=0;j<=rows;j++)line(a,.04+(height(a)-.04)*j/rows,b,.04+(height(b)-.04)*j/rows);
  }
  for(let i=0;i<=n;i++){
    const u=-half+2*half*i/n;line(u,.04,u,height(u));
  }
  return out;
}
