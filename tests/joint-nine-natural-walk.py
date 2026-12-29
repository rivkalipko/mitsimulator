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
    assert p.evaluate("()=>__sim.world.quality==='medium'&&__sim.settings.quality==='medium'")
    p.keyboard.press('v');p.keyboard.press('x')
    p.locator('#btnMap').click(timeout=45000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Lobby 7');vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').first.click(timeout=45000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=45000);hid(p,'#mapView')
    p.keyboard.press('e');p.wait_for_function("()=>__sim.inside",timeout=45000)
    # Orientation only; no camera override or position teleport after normal map entrance.
    def face(direction):
      p.evaluate("(d)=>{__sim.cam.yaw=d>0?-Math.PI/2:Math.PI/2;__sim.cam.pitch=.03;__sim.cam.lastLook=1e12;__sim.cam.followForward=false;}",direction)
    def sample():
      return p.evaluate("""()=>{const s=__sim,q=s.player;return {x:q.x,y:q.y,z:q.z,ground:q.onGround,inside:s.inside,blocked:!!s.corridor.solidAt(q.x,q.y+1,q.z),camera:s.camera.position.toArray(),quality:s.settings.quality}}""")
    def walk(goal,direction):
      face(direction);samples=[];p.keyboard.down('Shift');p.keyboard.down('w')
      start=time.monotonic()
      try:
        while time.monotonic()-start<150:
          p.wait_for_timeout(300);q=sample();samples.append(q)
          if direction*(q['x']-goal)>=0:break
      finally:p.keyboard.up('w');p.keyboard.up('Shift')
      q=sample();log('WALK '+str({'goal':goal,'start':samples[0],'finish':q,'samples':len(samples),'grounded':sum(a['ground'] for a in samples),'blocked':sum(a['blocked'] for a in samples),'zRange':[min(a['z'] for a in samples),max(a['z'] for a in samples)]}))
      assert direction*(q['x']-goal)>=0 and all(a['inside'] and not a['blocked'] for a in samples) and sum(a['ground'] for a in samples)>=.95*len(samples)
      assert all(all(math.isfinite(v) for v in a['camera']) for a in samples)
    face(1);capture(p,'natural-entry',out)
    walk(15,1);capture(p,'approach-clock',out)
    walk(28,1);capture(p,'past-clock-corridor',out)
    walk(17,-1);capture(p,'return-corridor',out)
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
