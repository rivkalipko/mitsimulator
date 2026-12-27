// Keep the static Pages module graph cache-coherent, including returning visitors.
// Run: node scripts/version-local-modules.mjs (writes only index.html).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const walk = path => readdirSync(path,{withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(resolve(path,e.name)) : [resolve(path,e.name)]);
const modules = walk(resolve(root,'js')).filter(path=>/\.(?:js|mjs)$/.test(path)).map(path=>relative(root,path).split(sep).join('/')).sort();
let digest = 14695981039346656037n;
for(const path of modules) {
  const bytes=readFileSync(resolve(root,path));
  const sha=createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');
  for(const ch of path+'\0'+sha+'\n') { digest ^= BigInt(ch.charCodeAt(0)); digest=BigInt.asUintN(64,digest*1099511628211n); }
}
const version=digest.toString(16).padStart(16,'0');
const path=resolve(root,'index.html'), previous=readFileSync(path,'utf8');
const next=previous.replace(/(<script id="simulatorLocalRelease" type="application\/json">)[^<]*(<\/script>)/,(_,a,b)=>a+JSON.stringify({version,modules})+b)
  .replace(/(<script type="module" src="js\/main\.js\?v=)[^"]*"/,(_,a)=>a+version+'"');
if(!next.includes('id="simulatorLocalRelease"')||!next.includes('js/main.js?v='+version)) throw Error('Cannot find local release manifest and entry point');
if(process.argv.includes('--check')){if(next!==previous)throw Error('Local module release manifest is stale. Run node scripts/version-local-modules.mjs');}
else if(next!==previous)writeFileSync(path,next);
console.log('Local release '+version+': '+modules.length+' versioned modules');
