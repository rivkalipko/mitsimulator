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

// The retained mature elms in the central East Campus lawn (not the newer
// foundation plantings). The surveyed ground plan already has these trees.
// MIT completed the courtyard renovation in 2025; reference photo 2026-11-08:
// https://capitalprojects.mit.edu/62-64-renovation
// https://pineandswallow.com/wp/project/mit-east-campus-parallel-dormitories/
// https://commons.wikimedia.org/wiki/File:East_Campus_20261108.jpg
export function eastCampusElm(x,z){
  const u=(x-300)*.410+(z+105)*.912, v=(x-300)*.912-(z+105)*.410;
  return u>10&&u<73&&v>-9&&v<5;
}
// Representative American elm vase form: multiple long, rising limbs from
// an open fork, narrower below and spreading out toward the crown.
export function elmBranchPlan(seed,bare=false){
  let state=seed;
  const rnd=()=>{state=state*16807%2147483647;return state/2147483647;};
  const trunk=[[0,-.2,0,.24],[0,.25,0,.22],[.025,1.7,-.04,.19],
    [-.09,2.9,.06,.155],[.11,4.5,-.11,.11],[.19,6.4,-.12,.067],[.31,8.3,.08,.016]];
  const branches=[],tips=[];
  for(let i=0;i<7;i++){
    const a=i*2.399+rnd()*.48,dx=Math.cos(a),dz=Math.sin(a),sx=-dz,sz=dx;
    const y=3.1+i*.32+rnd()*.3,spread=3.5+rnd()*1.4,rise=5+rnd()*1.7;
    const root=[0,y,0,.13-i*.009],mid=[dx*.34,y+rise*.31,dz*.34,.087],
      fork=[dx*spread*.53+sx*.11,y+rise*.70,dz*spread*.53+sz*.11,.045],
      tip=[dx*spread,y+rise,dz*spread,.01];
    branches.push([root,mid,fork,tip]);
    for(const sign of [-1,1]){
      const b=[...mid];b[3]=.048;
      const p=[fork[0]+sx*sign*.45,fork[1]+.28,fork[2]+sz*sign*.45,.027];
      const q=[tip[0]*.92+sx*sign*.94,tip[1]+.5+rnd()*.45,tip[2]*.92+sz*sign*.94,.009];
      if(bare||sign===1)branches.push([b,p,q]);
      if(bare)tips.push({from:p,to:q,angle:a+sign*.9});
    }
    if(bare)tips.push({from:fork,to:tip,angle:a});
  }
  return {trunk,branches,tips};
}
