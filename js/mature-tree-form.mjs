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
  const trunk=[[0,-.2,0,.24],[.015,.25,.025,.22],[.08,1.7,-.04,.19],
    [-.16,2.9,.10,.155],[-.04,4.5,-.11,.11],[.26,6.4,-.18,.067],[.47,8.3,.08,.016]];
  const branches=[],tips=[];
  for(let i=0;i<7;i++){
    const a=i*2.399+rnd()*.65,dx=Math.cos(a),dz=Math.sin(a),sx=-dz,sz=dx;
    const y=2.9+i*.34+rnd()*.28,spread=3.4+rnd()*1.25,rise=4.5+rnd()*1.55;
    const bend=(rnd()-.5)*1.3;
    const point=(s,t,r)=>[dx*spread*s+sx*bend*Math.sin(s*Math.PI),y+rise*t,dz*spread*s+sz*bend*Math.sin(s*Math.PI),r];
    const root=[-.1,y,.04,.135-i*.006],mid=point(.16,.30,.098-i*.004),
      fork=point(.43,.57,.065-i*.003),upper=point(.74,.82,.038),tip=point(1,1,.011);
    branches.push([root,mid,fork,upper,tip]);
    // Uneven side branches emerge at two different heights, diverge and
    // recur upward. Tips have small further forks instead of parallel spokes.
    for(const sign of [-1,1]){
      const from=sign<0?mid:fork;
      const b=[...from];b[3]=sign<0?.043:.036;
      const reach=.83+rnd()*.12, spreadSide=.70+rnd()*.48;
      const p=[dx*spread*.58+sx*sign*spreadSide*.6,y+rise*.71,dz*spread*.58+sz*sign*spreadSide*.6,.029];
      const q=[dx*spread*reach+sx*sign*spreadSide,y+rise*.95+.22,dz*spread*reach+sz*sign*spreadSide,.017];
      const end=[q[0]+sx*sign*.39,q[1]+.55+rnd()*.27,q[2]+sz*sign*.39,.008];
      branches.push([b,p,q,end]);
      if(bare){
        tips.push({from:q,to:end,angle:a+sign*.9});
        const sideStart=[...p];sideStart[3]=.016;
        const elbow=[q[0]-sx*sign*.26,q[1]+.17,q[2]-sz*sign*.26,.011];
        const sideEnd=[q[0]-sx*sign*.74,q[1]+.8,q[2]-sz*sign*.74,.005];
        branches.push([sideStart,elbow,sideEnd]);
        tips.push({from:elbow,to:sideEnd,angle:a-sign*.7});
      }
    }
    if(bare)tips.push({from:upper,to:tip,angle:a});
  }
  return {trunk,branches,tips};
}
