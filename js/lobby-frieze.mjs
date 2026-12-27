// Lobby 7's historical charter frieze, simplified to the four modeled walls.
// MIT's archive records the full inscription:
// https://hacks.mit.edu/Hacks/by_year/1994/entertainment_and_hacking/
// The words "FOR" face the Infinite Corridor in period photographs:
// https://devjoe.appspot.com/hunt96
// Retain the existing north/south fragments; east and west complete the
// sequence. Placement of the charter date is representative, not surveyed.
export const LOBBY_FRIEZE = Object.freeze([
  Object.freeze({ wall:'east', text:'ESTABLISHED FOR ADVANCEMENT', x:21.68, z:0, rotation:-Math.PI/2, width:20.7 }),
  Object.freeze({ wall:'north', text:'AND DEVELOPMENT OF SCIENCE', x:5, z:-10.46, rotation:0, width:30 }),
  Object.freeze({ wall:'west', text:'ITS APPLICATION TO INDVSTRY', x:-11.68, z:0, rotation:Math.PI/2, width:20.7 }),
  Object.freeze({ wall:'south', text:'THE ARTS AGRICVLTVRE AND COMMERCE · CHARTER MDCCCLXI', x:5, z:10.46, rotation:Math.PI, width:30 }),
]);
export const LOBBY_FRIEZE_Y=14.84, LOBBY_FRIEZE_HEIGHT=.63;
// Render a shallow cut in limestone rather than opaque applied lettering.
// One canvas per wall; scale to the available width and keep shared letter height.
export function paintLobbyFrieze(g,w,h,text) {
  g.textAlign='center';
  g.textBaseline='middle';
  g.font='64px Georgia, serif';
  const maxWidth=w-24, cx=w/2, cy=h/2;
  g.fillStyle='#ede0c4';
  g.fillText(text,cx,cy+1.5,maxWidth);
  g.fillStyle='#806b50';
  g.fillText(text,cx,cy-1,maxWidth);
}
