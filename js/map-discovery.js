// Curated ways to explore the campus, resolved against the simulator's
// existing surveyed directory (no new coordinates or access claims).
// Building identities: MIT Facilities campus map and housing directory.
// https://web.mit.edu/facilities/maps/campus_map.pdf
// https://housing.mit.edu/residences
const CATEGORIES = [
  {id:'icons',label:'Campus icons',places:[
    ['10','Great Dome'],['32','Stata Center'],['54','Green Building'],['W16','Kresge Auditorium'],['W15','MIT Chapel'],['W20','Student Center'],['E28','MIT Museum'],['50','Walker Memorial']]},
  {id:'interiors',label:'Modeled interiors',places:[['7','Infinite Corridor via Lobby 7'],['46','Building 46 atrium']],requiresEntry:true},
  {id:'athletics',label:'Athletics',places:[['W35','Z Center'],['W34','Johnson Athletic Center'],['W33','Rockwell Cage'],['W31','du Pont Gymnasium'],['W53','Carr Indoor Tennis'],['W8','Resch Boathouse'],['','Briggs Field'],['','Steinbrenner Stadium'],['','Roberts Field'],['',"Fran O'Brien Field"]]},
  {id:'outdoors',label:'Parks, courts & river',places:[['','Killian Court'],['','Kresge Oval'],['','McDermott Court'],['','Harvard Bridge'],['','North Garden'],['','Gruber Family Courtyard'],['','Lipchitz Courtyard'],['','BU Beach']]},
  {id:'housing',label:'Residences',places:[['W7','Baker House'],['W4','McCormick Hall'],['W51','Burton-Conner'],['W70','New House'],['W71','Next House'],['W79','Simmons Hall'],['W46','New Vassar']]},
];
const normalize = text => text.toLowerCase().replace(/[^a-z0-9]/g,'');
export function discoveryCategories(directory) {
  const categories=[];
  for (const {id,label,places,requiresEntry} of CATEGORIES) {
    const results=[];
    for (const [ref,title] of places) {
      const place=ref ? directory.find(p=>p.ref===ref) :
        directory.find(p=>!p.ref && normalize(p.name)===normalize(title));
      if (!place || (requiresEntry && !place.entry)) continue;
      results.push({title,place});
    }
    if(results.length) categories.push({id,label,results});
  }
  return categories;
}
export function bindMapDiscovery(select, list, places, pick, returnToMap = () => {}, redraw = () => {}) {
  const categories=discoveryCategories(places);
  const doc=select.ownerDocument;
  for(const category of categories) {
    const option=doc.createElement('option');option.value=category.id;option.textContent=category.label;
    select.append(option);
  }
  const reset=()=>{select.value='';list.hidden=true;list.replaceChildren()};
  select.addEventListener('change',()=>{
    list.replaceChildren();
    const group=categories.find(c=>c.id===select.value);
    list.hidden=!group;
    if(!group){redraw();return;}
    for(const {title,place} of group.results){
      const button=doc.createElement('button');button.type='button';button.textContent=title;
      button.addEventListener('click',()=>{reset();pick(place);returnToMap()});
      list.append(button);
    }
    redraw();
  });
  reset();
  return reset;
}
