// Simulator wayfinding, not a survey of real MIT sign fixtures.
// The corridor's actual sequence and endpoints are documented by MIT:
// https://web.mit.edu/planning/www/mithenge.html
// https://esp.mit.edu/learn/whereisesp.html
// https://news.mit.edu/2003/mithenge
// The game simplifies the 251m spine to one floor; signs reference only modeled destinations.
export const CORRIDOR_SIGN_STATIONS = [
  { x: 29, east: 'Lobby 10  /  Building 8', west: 'Lobby 7  /  Mass. Ave.' },
  { x: 87, east: 'Lobby 10  /  Building 8', west: 'Lobby 7  /  Mass. Ave.' },
  { x: 132, east: 'Building 8  /  Eastman Court', west: 'Lobby 10  /  Lobby 7' },
  { x: 228, east: 'Building 8  /  Eastman Court', west: 'Lobby 10  /  Lobby 7' },
];
export const SIGN_WIDTH = 2.5, SIGN_HEIGHT = .36, SIGN_BOTTOM = 2.99;
export function corridorSignFaces(stations = CORRIDOR_SIGN_STATIONS) {
  return stations.flatMap(({x,east,west},i) => [
    {x:x-.018, y:SIGN_BOTTOM+SIGN_HEIGHT/2, rotation:-Math.PI/2, text:east, facing:'west', row:i, col:0},
    {x:x+.018, y:SIGN_BOTTOM+SIGN_HEIGHT/2, rotation: Math.PI/2, text:west, facing:'east', row:i, col:1},
  ]);
}
export function signAtlasUV(face,u,v) {
  // Two equal 512 x 96 tiles per row with gutters, flip texture V for canvas.
  return [(face.col*512+4+u*504)/1024, 1-(face.row*96+4+(1-v)*88)/384];
}
export function drawCorridorSignAtlas(canvas, ctx, faces = corridorSignFaces()) {
  canvas.width=1024; canvas.height=384;
  ctx.fillStyle='#454745'; ctx.fillRect(0,0,1024,384);
  for(const f of faces) {
    const x=f.col*512+4, y=f.row*96+4;
    ctx.fillStyle='#353d3d'; ctx.fillRect(x,y,504,88);
    ctx.fillStyle='#aeb4ae'; ctx.fillRect(x+5,y+5,494,1);ctx.fillRect(x+5,y+82,494,1);
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillStyle='#d5dad6';ctx.font='bold 13px sans-serif';
    ctx.fillText('INFINITE CORRIDOR  •  '+(f.facing==='west'?'EASTBOUND':'WESTBOUND'),x+252,y+21,472);
    ctx.font='bold 29px sans-serif';ctx.fillStyle='#f6f5ef';
    ctx.fillText(f.text,x+252,y+59,470);
  }
}
