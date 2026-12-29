"""Visual QA from normal walking controls, exact baseline and candidate, no forced position."""
import subprocess,sys,time,math,os,base64,io
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
def frame(p):
    return p.evaluate("() => new Promise(r=>{let n=0;const f=()=>++n>=2?r():requestAnimationFrame(f);requestAnimationFrame(f)})")
def capture(p,label,out):
    frame(p)
    img=p.screenshot(timeout=90000)
    file=out/(label+'.png');file.write_bytes(img)
    q=Image.open(io.BytesIO(img)).convert('RGB');q.thumbnail((840,560));f=io.BytesIO();q.save(f,'JPEG',quality=72,optimize=True)
    enc=base64.b64encode(f.getvalue()).decode()
    for i in range(0,len(enc),3000):log('VISUAL '+label+' '+str(i//3000)+' '+enc[i:i+3000])
    log('SHOT '+label+' '+str(p.evaluate("() => ({player:[__sim.player.x,__sim.player.y,__sim.player.z],camera:__sim.camera.position.toArray(),yaw:__sim.cam.yaw,pitch:__sim.cam.pitch,quality:__sim.settings.quality,clock:__sim.gameMinutes})")))
def run(p,url,out):
    p.add_init_script("localStorage.setItem('mitsim:settings',JSON.stringify({quality:'medium',qualityChosen:true,season:'summer',time:'noon',rain:'off',snow:'off',sound:false}))")
    p.goto(url+'/?debug',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',180000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    log('PUBLIC ACTUAL PLAY '+p.locator('#hud').inner_text()[:160])
    assert p.evaluate("()=>__sim.world.quality==='medium'&&__sim.settings.quality==='medium'")
    p.keyboard.press('v');p.keyboard.press('x')
    p.locator('#btnMap').click(timeout=45000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Great Dome');vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').first.click(timeout=45000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=45000);hid(p,'#mapView')
    assert p.evaluate("()=>__sim.player.onGround&&!__sim.world.solidAt(__sim.player.x,__sim.player.y+1,__sim.player.z)")
    p.keyboard.press('p');vis(p,'#photoTools')
    result=p.evaluate("""()=>{const s=__sim,w=s.world,pts=w.lampPts,ix=[];
    for(let i=0;i<w.roadLampCount;i++){let x=pts[i*2],z=pts[i*2+1],dx=x-23.15,dz=z-14.05,t=dx*.913-dz*.407,d=dx*.407+dz*.913;if(t>43&&t<52&&d>5&&d<146)ix.push({x,z,d,t,i})}
    let meshes=[];s.scene.traverse(o=>{if(o.name.startsWith('Killian east lantern '))meshes.push([o.name,o.count])});
    const lamps=ix.map(({x,z})=>[x,z,w.groundSurfaceAt(x,z),!!w.collide({x,z},w.gradeAt(x,z),.33,1.75)]);
    const target=ix.sort((a,b)=>Math.abs(a.d-72)-Math.abs(b.d-72))[0];let x=target.x-6*.913-4*.407,z=target.z+6*.407-4*.913;
    s.shotCam(x,w.groundSurfaceAt(x,z)+1.65,z,target.x,3.5,target.z);
    const walk=[];for(let i=10;i<145;i+=2){let x=23.15+47.6*.913+i*.407,z=14.05-47.6*.407+i*.913,g=w.groundSurfaceAt(x,z);walk.push([x,z,g,!!w.collide({x,z},g,.33,1.75)])}
    let hash=0;for(const v of pts){hash=(Math.imul(hash,31)+Math.round(v*1000))|0}
    return {ix,meshes,lamps,walk,hash,count:w.roadLampCount,stats:[s.renderer?.info?.render?.calls,s.renderer?.info?.render?.triangles]}}""")
    log('CHECK '+str(result));assert len(result['ix'])>0
    assert all(v[3] for v in result['lamps'])
    capture(p,'killian-east-lantern',out)
    assert result['count']==3177 and result['hash']==-717974095 and len(result['ix'])==5
    assert len(result['walk'])==68 and sum(not v[3] for v in result['walk'])==66
    assert sum(n for name,n in result['meshes'] if name.endswith('glazing'))==5
    more=p.evaluate("""()=>{const w=__sim.world,P=(u,d)=>[-117.4+.9179445933028194*u+.3967086129971489*d,-118.6-.3967086129971489*u+.9179445933028194*d];let m=[];__sim.scene.traverse(o=>{if(o.isInstancedMesh&&o.name.startsWith('East Campus '))m.push([o.name,o.count])});let clear=0;for(let i=0;i<105;i++){let [x,z]=P(2+i*.5,1.72),g=w.groundSurfaceAt(x,z);clear+=g>=0&&g<.3&&!w.solidAt(x,g+1,z)&&!w.collide({x,z},g,.33,1.75)&&!!w.solidAt(x,3.65,z)}return {clear,m}}""")
    log('OTHER COMPONENTS '+str(more));assert more['clear']==105 and sum(n for name,n in more['m'] if 'limbs' in name)==9
def main():
    import urllib.request,hashlib
    out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
    base=Path(sys.argv[1]).resolve();public='http://127.0.0.1:8765'
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1','--directory',str(base)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
    with sync_playwright() as pw:
      b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
      p=b.new_page(viewport={'width':960,'height':640},device_scale_factor=1)
      errs=[];shader=[]
      p.on('pageerror',lambda e:errs.append(str(e)))
      p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
      try:run(p,public,out)
      finally:log('public page errors '+str(errs)+' shader '+str(shader));b.close()
      assert not errs and not shader
    srv.terminate();srv.wait(timeout=5)
if __name__=='__main__':main()
