// Optional, untimed model-observation activity. No visit alone earns a stamp.
export const FIELD_STOPS = [
  {id:'kresge',name:'Kresge Auditorium',ref:'W16',radius:20,
    hint:'Look at the sweeping roof and glazed sides.',
    question:'Which form best describes Kresge’s roof?',
    choices:['A flat rectangular slab','A curved section of a sphere','A tall pointed pyramid'],correct:1,
    explanation:'Eero Saarinen’s thin-shell design is based on one eighth of a sphere, meeting the ground at three points.',
    source:'https://listart.mit.edu/art-artists/kresge-auditorium-1955'},
  {id:'chapel',name:'MIT Chapel',ref:'W15',radius:18,
    hint:'Look along the base of the circular brick chapel.',
    question:'What surrounds the base of the chapel?',
    choices:['A tall hedge','A ring of fountains','A shallow moat'],correct:2,
    explanation:'The moat reflects daylight through the arches into the chapel.',
    source:'https://news.mit.edu/2005/chapel-1019'},
  {id:'lobby7',name:'Lobby 7',ref:'7',landmark:'lobby7',radius:23,
    hint:'Look up from the Massachusetts Avenue entrance.',
    question:'What crowns the Rogers Building above Lobby 7?',
    choices:['The Small Dome','A pair of spires','A clock tower'],correct:0,
    explanation:'The Small Dome crowns the main entrance to Building 7, distinct from the Great Dome on Building 10.',
    source:'https://www.mit.edu/~stevenj/mitmap/little-dome.html'},
  {id:'alchemist',name:'The Alchemist',landmark:'alchemist',radius:16,
    hint:'Find the public-art landmark on the lawn near the Student Center.',
    question:'Which motifs are central to the artwork’s design?',
    choices:['Leaves and flowers','Numbers and mathematical symbols','Musical instruments'],correct:1,
    explanation:'Jaume Plensa’s work uses mathematical motifs to honor MIT’s scientific community. The simulator’s landmark is illustrative.',
    source:'https://listart.mit.edu/art-artists/alchemist-2010'},
];

// Unknown flags in old or future saves do not count toward the current guide.
export function fieldCount(stamps) {
  return FIELD_STOPS.filter(s=>stamps?.[s.id]===true).length;
}
export function fieldPlace(stop, directory, landmarks) {
  const found=stop.ref ? directory.find(p=>p.ref===stop.ref) : null;
  const point=stop.landmark ? landmarks?.[stop.landmark] : null;
  if (stop.landmark && ![point?.x,point?.z].every(Number.isFinite)) return null;
  if (found) return found;
  if (stop.ref) return null;
  return point ? {name:stop.name,ref:'',x:point.x,z:point.z} : null;
}
// The building footprint distance is more useful than its centroid for
// larger buildings. Lobby7 and the artwork use their actual model anchors.
export function fieldStatus(stop, player, context) {
  if (!context.available) return 'unavailable';
  if (!context.play || context.inside || context.flight || context.photo || context.run ||
      !player.onGround || player.swimming || player.riding || player.climbing ||
      ![player.x,player.y,player.z,context.grade].every(Number.isFinite) ||
      Math.abs(player.y-context.grade)>.9) return 'ground';
  const d=context.distance;
  return Number.isFinite(d) && d>=0 && d<=stop.radius ? 'ready' : 'nearer';
}
export function answerFieldStop(stamps, stop, choice, status) {
  if (!FIELD_STOPS.includes(stop) || status!=='ready') return 'locked';
  if (stamps[stop.id]===true) return 'already';
  if (!Number.isInteger(choice) || choice!==stop.correct) return 'retry';
  stamps[stop.id]=true;
  return fieldCount(stamps)===FIELD_STOPS.length ? 'complete' : 'stamped';
}
