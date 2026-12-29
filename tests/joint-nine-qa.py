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
    result=p.evaluate("""()=>{const s=__sim,w=s.world,P=(d,t)=>[83.4+.3968*d+.9179*t,146.3+.9179*d-.3968*t];
    let [x,z]=P(27,0),[tx,tz]=P(-25,0);s.shotCam(x,w.groundSurfaceAt(x,z)+1.65,z,tx,2,tz);
    const rows=[];for(let i=0;i<=29;i++)for(const t of [-2,-1,0,1,2]){let [x,z]=P(i,t),g=w.groundSurfaceAt(x,z);rows.push([i,t,g,!!w.collide({x,z},g,.33,1.75)])}
    const route=w.data.R.find(r=>r.p[0]===83.4&&r.p[1]===146.3&&r.p[2]===94.9);return {rows,width:route?.w,grid:[-2,0,2].map(t=>w.typeAt(...P(15,t)))}}""")
    log('CHECK '+str(result));candidate='candidate' in sys.argv[1];assert result['width']==(5 if candidate else 2.4)
    assert all(not v[3] for v in result['rows'] if v[1]==0)
    capture(p,'killian-river-walk',out)
    p.evaluate("""()=>{const s=__sim,w=s.world,x=95.3-.3968*3+.9179*3,z=174-.9179*3-.3968*3;s.shotCam(x,w.groundSurfaceAt(x,z)+1.65,z,83.4,1.7,146.3)}""")
    capture(p,'killian-river-oblique',out)
    if candidate:
      assert len(result['rows'])==150 and [(v[0],v[1]) for v in result['rows'] if v[3]]==[(9,-2)] and all(abs(v[2]-.06)<1e-5 for v in result['rows'])
      more=p.evaluate("""()=>{const s=__sim,w=s.world,F=s.landmarks.massAveFrame,P=(t,d)=>[F.x-F.w*t+F.z*d,F.y+F.z*t+F.w*d];let rows=[];for(const t of [-4,0,4])for(let i=0;i<14;i++){let [x,z]=P(t,3.8+(i+.5)*.3),g=w.groundSurfaceAt(x,z);rows.push([t,!!w.collide({x,z},g,.33,1.75)])}let hash=0;for(const v of w.lampPts)hash=(Math.imul(hash,31)+Math.round(v*1000))|0;let lamp=0;s.scene.traverse(o=>{if(o.name==='Killian east lantern glazing')lamp=o.count});return {rows,hash,lamp}}""")
      assert sum(v[1] for v in more['rows'] if v[0]==0)==14 and all(not v[1] for v in more['rows'] if v[0]!=0) and more['hash']==-717974095 and more['lamp']==5
      log('PRIOR RAIL/LAMP '+str(more))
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
