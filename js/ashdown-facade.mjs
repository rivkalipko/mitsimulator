// Ashdown (NW35) is a series of connected 3–5-storey brick and aluminum
// buildings with two courtyards. Per-piece material tags already describe
// the actual wings; never alternate colors by polygon edge index.
// MIT Facilities: https://web.mit.edu/facilities/construction/completed/ashdown.html
// MIT List Visual Arts Center: https://listart.mit.edu/art-artists/ashdown-house-2008
// MIT Graduate Housing exterior photos: https://graduatehousing.mit.edu/ashdown-house/
// Mapped heights 10.8/18 m correspond to the reported three/five storeys;
// the exact window dimensions and aluminum shades remain representative.
export function ashdownFacade(src) {
 const role=src.mat==='brick'?'brick':src.mat==='glass'?'glass':'aluminum';
 if(role==='brick') return {role,floorH:3.6,bayW:2.8,winW:.56,winH:.65,frame:'#686d70',wall:'#b46d52',smoothTurn:.32};
 if(role==='glass') return {role,floorH:3.6,bayW:1.5,winW:1,winH:1,frame:'#9faab0',wall:'#8c9aa0',smoothTurn:.12};
 return {role,floorH:3.6,bayW:2.8,winW:.65,winH:.71,frame:'#869093',wall:src.h<=13&&src.m>=10.8?'#d4d6d9':'#d3d5d6',smoothTurn:.32};
}
