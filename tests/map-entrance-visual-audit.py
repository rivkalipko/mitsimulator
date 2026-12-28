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
    p.goto(url+'/?safe-graphics=1&debug&release=5c5951aa',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    log('PUBLIC ACTUAL PLAY '+p.locator('#hud').inner_text()[:160])
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('medium',timeout=30000)
    p.locator('#panelClose').click(timeout=60000);hid(p,'#panel')
    p.keyboard.press('v');p.keyboard.press('x')
    def metrics():
      return p.evaluate("""()=>{const s=__sim,p=s.player,c=s.camera,w=s.world;return {x:p.x,y:p.y,z:p.z,onGround:p.onGround,ground:w.groundSurfaceAt(p.x,p.z),camera:c.position.toArray(),solidActor:!!w.solidAt(p.x,p.y+1.4,p.z),solidEye:!!w.solidAt(c.position.x,c.position.y,c.position.z),atrium:!!w.bcsAtrium?.contains(p),camYaw:s.cam.yaw,camPitch:s.cam.pitch};}""")
    def travel(query):
      p.locator('#btnMap').click(timeout=45000);vis(p,'#mapView')
      p.locator('#mapSearch').fill(query,timeout=30000);vis(p,'#mapResults')
      log('MAP '+query+' '+p.locator('#mapResults').inner_text()[:400])
      p.locator('#mapResults [role=option]').first.click(timeout=45000);vis(p,'#mapActions')
      p.locator('#mapTravel').click(timeout=45000);hid(p,'#mapView')
      frame(p)
    travel('Koch Institute')
    capture(p,'koch-arrival',out);log('KOCH '+str(metrics()))
    travel('Building 46')
    capture(p,'b46-arrival',out);log('B46 BEFORE '+str(metrics()))
    p.keyboard.press('e');frame(p)
    capture(p,'b46-entry',out);log('B46 AFTER '+str(metrics()))
    if p.evaluate("()=>__sim.world.bcsAtrium?.contains(__sim.player)"):
      start=metrics();p.keyboard.down('w')
      try:p.wait_for_function("a=>Math.hypot(__sim.player.x-a[0],__sim.player.z-a[1])>1.2",arg=[start['x'],start['z']],timeout=30000)
      except Exception:log('B46 WALK BOUNDED')
      finally:p.keyboard.up('w')
      capture(p,'b46-walk',out);log('B46 WALK '+str(metrics()))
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
