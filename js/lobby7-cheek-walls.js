// Photo-proportional model aligned to the existing Lobby 7 surveyed frame,
// NOT a survey of the stair masonry. The original limestone address panels
// are visible on both sides of the entrance in MIT publications:
// https://alum.mit.edu/slice/us-news-ranks-mit-no-1-graduate-engineering-school
// https://architecture.mit.edu/sites/default/files/2023-08/smallFINAL_MIT_GuideBook_Update_2023_PAGES_No%20Bleeds_0.pdf#page=67
// https://evpt.mit.edu/sites/default/files/2024%20Poster%20Session/OGCR%20Impact%20Report_2024.pdf#page=6
// No reference images are embedded or copied.
export function lobby7CheekWallPlan(halfStairWidth, run, landingHeight) {
  const t = halfStairWidth + 1.5;
  const face = run - 1.02;
  // Three courses: toe, tall engraved face, shallow stepped coping.
  const courses = [
    { width: 2.92, start: 0, end: face + 0.08, bottom: 0, top: 0.28, tone: 'base' },
    { width: 2.72, start: 0, end: face, bottom: 0.28, top: landingHeight - 0.24, tone: 'body' },
    { width: 2.86, start: 0, end: face - 0.08, bottom: landingHeight - 0.24, top: landingHeight - 0.10, tone: 'cap' },
    { width: 2.58, start: 0.12, end: face - 0.19, bottom: landingHeight - 0.10, top: landingHeight, tone: 'body' },
  ];
  const panel = { d: face + 0.012, y: (0.28 + landingHeight - 0.24) * 0.5,
    w: 2.53, h: landingHeight - 0.64 };
  return [-t, t].map(t => ({ t, courses, panel }));
}

// Carved three-line Roman capitals and paired border. One small transparent
// CanvasTexture can be shared by both faces, rather than one large texture
// for each line. Drawing the incised edges is independent of WebGL.
export function drawLobby7Address(g, width, height) {
  g.clearRect(0, 0, width, height);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const unit = width / 1024;
  for (const inset of [0.044, 0.065]) {
    const px = width * inset, py = height * inset;
    g.lineWidth = Math.max(1, 1.9 * unit);
    g.strokeStyle = 'rgba(255,249,234,0.48)';
    g.strokeRect(px + unit, py + unit, width - 2 * px, height - 2 * py);
    g.strokeStyle = 'rgba(78,70,58,0.63)';
    g.strokeRect(px, py, width - 2 * px, height - 2 * py);
  }
  const lines = [['MASSACHVSETTS', 0.32, 0.20], ['77', 0.51, 0.22], ['AVENVE', 0.70, 0.21]];
  for (const [text, y, scale] of lines) {
    let size = height * scale;
    const setFont = () => { g.font = `400 ${size}px "Times New Roman", serif`; };
    setFont();
    const measured = g.measureText(text).width;
    if (measured > width * 0.77) {
      size *= width * 0.77 / measured; setFont();
    }
    g.fillStyle = 'rgba(255,249,236,0.45)';
    g.fillText(text, width / 2 + unit * 1.4, height * y + unit * 1.4);
    g.fillStyle = 'rgba(78,70,58,0.75)';
    g.fillText(text, width / 2, height * y);
  }
}
