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
    p.add_init_script("localStorage.setItem('mitsim:settings',JSON.stringify({quality:'low',qualityChosen:true,season:'summer',time:'noon',rain:'off',snow:'off',sound:false}))")
    p.goto(url+'/?debug',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',180000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    log('PUBLIC ACTUAL PLAY '+p.locator('#hud').inner_text()[:160])
    assert p.evaluate("()=>__sim.world.quality==='low'&&__sim.settings.quality==='low'")
    p.keyboard.press('v');p.keyboard.press('x')
    p.locator('#btnMap').click(timeout=45000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Lobby 7');vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').first.click(timeout=45000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=45000);hid(p,'#mapView')
    assert p.evaluate("()=>__sim.player.onGround&&!__sim.world.solidAt(__sim.player.x,__sim.player.y+1,__sim.player.z)")
    p.keyboard.press('p');vis(p,'#photoTools')
    result=p.evaluate("""()=>{const s=__sim,w=s.world,F=s.landmarks.massAveFrame, P=(t,d)=>[F.x-F.w*t+F.z*d,F.y+F.z*t+F.w*d];
    const [x,z]=P(-6,11),[tx,tz]=P(0,2.5);s.shotCam(x,w.groundSurfaceAt(x,z)+1.65,z,tx,3.5,tz);
    const rows=[];for(const t of [-4,0,4])for(let i=0;i<14;i++){let [x,z]=P(t,3.8+(i+.5)*.3),g=w.groundSurfaceAt(x,z);rows.push([t,i,g,!!w.collide({x,z},g,.33,1.75)])}return {rows,frame:F.toArray()}}""")
    log('CHECK '+str(result));assert all(not v[3] for v in result['rows'] if v[0]!=0)
    capture(p,'lobby7-center-rail',out)
    candidate='candidate' in sys.argv[1]
    assert sum(v[3] for v in result['rows'] if v[0]==0)==(14 if candidate else 0)
    p.keyboard.press('p');hid(p,'#photoTools')
    p.evaluate("()=>__sim.shotCam()")
    # two adjacent stair lanes: supported approach from existing surface and actual W movement
    for t in (-4,4):
        p.evaluate("""t=>{const s=__sim,w=s.world,F=s.landmarks.massAveFrame,d=5.8,x=F.x-F.w*t+F.z*d,z=F.y+F.z*t+F.w*d;Object.assign(s.player,{x,z,y:w.groundSurfaceAt(x,z),vx:0,vy:0,vz:0,onGround:true});s.cam.yaw=Math.atan2(F.z,F.w);s.cam.pitch=.05;}""",t)
        frame(p)
        p.keyboard.down('w')
        try:p.wait_for_function("()=>{let s=__sim,p=s.player,F=s.landmarks.massAveFrame;return (p.x-F.x)*F.z+(p.z-F.y)*F.w<4.6&&p.y>1.5}",timeout=90000)
        finally:
            p.keyboard.up('w')
            log('W END '+str(p.evaluate("()=>({xyz:[__sim.player.x,__sim.player.y,__sim.player.z],ground:__sim.player.onGround,yaw:__sim.cam.yaw})")))
        frame(p)
        q=p.evaluate("()=>({ground:__sim.player.onGround,xyz:[__sim.player.x,__sim.player.y,__sim.player.z]})");log('ACTUAL STAIR '+str(t)+' '+str(q));assert q['ground']
    # Map travel again and E original approach to corridor.
    p.locator('#btnMap').click(timeout=45000);vis(p,'#mapView');p.locator('#mapSearch').fill('Lobby 7');vis(p,'#mapResults');p.locator('#mapResults [role=option]').first.click(timeout=45000);vis(p,'#mapActions');p.locator('#mapTravel').click(timeout=45000);hid(p,'#mapView')
    p.keyboard.press('e');p.wait_for_function("()=>__sim.inside",timeout=45000)
    log('ACTUAL ENTRY '+str(p.evaluate("()=>__sim.player.onGround")))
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
