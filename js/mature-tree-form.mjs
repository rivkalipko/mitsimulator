// Mature broadleaf allee silhouette, restricted to existing Killian scale
// band. MIT identifies the Killian allees as protected vegetation; this is a
// representative oak-like habit, not a species-by-species tree inventory.
export function matureAllee(x,z){
  const side=Math.abs((x-10)*.912-(z+15)*.410);
  const along=(x-10)*.410+(z+15)*.912;
  return side<44&&along>40&&along<193;
}
export function matureBranchPlan(seed,h,bare=false){
  let state=seed;
  const rnd=()=>{state=state*16807%2147483647;return state/2147483647;};
  const trunk=[
    [0,-.2,0,.24],[.015,.22,.012,.21],[.03,h*.31,-.04,.19],
    [-.09,h*.68,.06,.155],[.08,h,.04,.12],[.12,h+1.05,-.03,.055],[.22,h+1.65,.05,.013]
  ];
  const branches=[],tips=[];
  const n=bare?7:5;
  for(let i=0;i<n;i++){
    const a=i*2.399+rnd()*.43,y=h*(.48+.47*i/(n-1));
    const spread=1.9+rnd()*.76, rise=1.65+rnd()*1.05;
    const dx=Math.cos(a),dz=Math.sin(a),cross=-dz,across=dx;
    const root=[0,y,0,.12-.03*i/n];
    const mid=[dx*spread*.47+cross*.12,y+rise*.38,dz*spread*.47+across*.12,.080];
    const fork=[dx*spread*.78,y+rise*.68,dz*spread*.78,.047];
    const tip=[dx*spread,y+rise,dz*spread,.012];
    branches.push([root,mid,fork,tip]);
    if(bare)for(const sign of [-1,1]){
      const b=[...mid];b[3]=.046;
      const p=[fork[0]+cross*sign*.32,fork[1]+.24,fork[2]+across*sign*.32,.025];
      const q=[tip[0]*.89+cross*sign*.85,tip[1]+.66+rnd()*.35,tip[2]*.89+across*sign*.85,.009];
      branches.push([b,p,q]);tips.push({from:p,to:q,angle:a+sign*.8});
    }
    if(bare)tips.push({from:fork,to:tip,angle:a});
  }
  return {trunk,branches,tips};
}
