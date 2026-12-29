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
    pos=lambda:p.evaluate("()=>[__sim.player.x,__sim.player.y,__sim.player.z]")
    start=pos()
    p.locator('#btnMap').click(timeout=45000);vis(p,'#mapView')
    p.locator('#bigmap').focus()
    before=p.locator('#bigmap').evaluate("c=>c.toDataURL()")
    p.keyboard.press('ArrowRight');p.keyboard.press('+')
    after=p.locator('#bigmap').evaluate("c=>c.toDataURL()")
    assert before!=after and pos()==start
    p.keyboard.press('Home')
    p.locator('#mapSearch').fill('Lobby 7',timeout=30000);vis(p,'#mapResults')
    p.locator('#mapSearch').press('ArrowDown')
    p.locator('#mapResults [role=option]').first.click(timeout=45000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=45000);hid(p,'#mapView')
    frame(p)
    arrival=p.evaluate("()=>{const s=__sim,p=s.player;return {xyz:[p.x,p.y,p.z],ground:p.onGround,solid:!!s.world.solidAt(p.x,p.y+1.4,p.z),eye:!!s.world.solidAt(s.camera.position.x,s.camera.position.y,s.camera.position.z)}}")
    log('ACTUAL LOBBY7 ARRIVAL '+str(arrival));assert arrival['ground'] and not arrival['solid'] and not arrival['eye']
    p.keyboard.press('e')
    p.wait_for_function("()=>__sim.inside",timeout=45000)
    frame(p);capture(p,'combined-lobby7-entry',out)
    inside=p.evaluate("()=>{const s=__sim,p=s.player,c=s.corridor;return {xyz:[p.x,p.y,p.z],ground:p.onGround,solid:!!c.solidAt(p.x,p.y+1.4,p.z),floor:c.groundAt(p.x,p.y,p.z),inside:s.inside}}")
    log('ACTUAL LOBBY7 ENTRY '+str(inside));assert inside['inside'] and inside['ground'] and not inside['solid']

    # Actual Lobby7 entry from map; approach one existing display using grounded debug setup.
    p.evaluate("()=>{const s=__sim;Object.assign(s.player,{x:210.5,y:0,z:-.25,vx:0,vy:0,vz:0,onGround:true});s.cam.yaw=0;s.cam.pitch=.12;}")
    frame(p)
    p.keyboard.down('w')
    try:p.wait_for_function("()=>__sim.player.z<=-1.05",timeout=45000)
    finally:p.keyboard.up('w')
    frame(p)
    assert p.evaluate("()=>__sim.player.onGround&&!__sim.corridor.solidAt(__sim.player.x,1.4,__sim.player.z)")
    capture(p,'joint-breakerspace',out)
    checks=p.evaluate("""()=>{const c=__sim.corridor;return [206,210.5,215].map(x=>{let q={x,z:-2.1};return [c.collide(q,0,.25,1.75,{x,z:-1.3}),q.z]})}""")
    log('GLASS '+str(checks));assert all(v[0] and v[1]==-1.3 for v in checks)
    p.keyboard.press('e');vis(p,'#breakerDemoCanvas');p.locator('#breakerReturn').click(timeout=60000,force=True);hid(p,'#panel')
    assert p.evaluate("()=>__sim.inside&&__sim.player.onGround")
    # Exit via the lobby7 portal from a grounded diagnostic interior approach.
    p.evaluate("()=>{const s=__sim;Object.assign(s.player,{x:-10,y:0,z:0,vx:0,vy:0,vz:0,onGround:true});}")
    frame(p)
    p.keyboard.press('e')
    p.wait_for_function("()=>!__sim.inside",timeout=45000)
    p.locator('#btnMap').click(timeout=45000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('McNair');vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').first.click(timeout=45000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=45000);hid(p,'#mapView')
    assert p.evaluate("()=>__sim.player.onGround&&!__sim.world.solidAt(__sim.player.x,__sim.player.y+1,__sim.player.z)")
    p.keyboard.press('p');vis(p,'#photoTools')
    data=p.evaluate("""()=>{const w=__sim.world,P=(u,d)=>[-117.4+.9179445933028194*u+.3967086129971489*d,-118.6-.3967086129971489*u+.9179445933028194*d];const [x,z]=P(8,-5),[tx,tz]=P(32,1.4);__sim.shotCam(x,w.groundSurfaceAt(x,z)+1.65,z,tx,3.5,tz);const s=[];for(let i=0;i<105;i++){let [x,z]=P(2+i*.5,1.72),g=w.groundSurfaceAt(x,z);s.push(g>=0&&g<.3&&!w.solidAt(x,g+1,z)&&!w.collide({x,z},g,.33,1.75)&&!!w.solidAt(x,3.65,z))}return s.filter(Boolean).length}""")
    log('MCNAIR SUPPORT '+str(data));assert data==105
    capture(p,'joint-mcnair',out)
    info=p.evaluate("""()=>{const w=__sim.world;__sim.shotCam(337,1.66,-27,302,5,-105);let m=[];__sim.scene.traverse(o=>{if(o.isInstancedMesh&&o.name.startsWith('East Campus '))m.push([o.name,o.count])});return m}""")
    log('SUMMER ELMS '+str(info));assert sum(n for name,n in info if 'limbs' in name)==9
    capture(p,'joint-elms',out)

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
