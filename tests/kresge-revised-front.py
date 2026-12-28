"""Visual QA: normal Play/Map and fixed developer camera, exact paired baselines; no forced player position."""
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
    img=p.screenshot(timeout=60000)
    file=out/(label+'.png');file.write_bytes(img)
    q=Image.open(io.BytesIO(img)).convert('RGB');q.thumbnail((840,560));f=io.BytesIO();q.save(f,'JPEG',quality=72,optimize=True)
    enc=base64.b64encode(f.getvalue()).decode()
    for i in range(0,len(enc),3000):log('VISUAL '+label+' '+str(i//3000)+' '+enc[i:i+3000])
    log('SHOT '+label+' '+str(p.evaluate("() => ({player:[__sim.player.x,__sim.player.y,__sim.player.z],camera:__sim.camera.position.toArray(),yaw:__sim.cam.yaw,pitch:__sim.cam.pitch,quality:__sim.settings.quality,clock:__sim.gameMinutes})")))
def run(p,url,out,version):
    p.goto(url+'/?safe-graphics=1&debug&release=a58e450d',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    log(version+' ACTUAL PLAY '+p.locator('#hud').inner_text()[:160])
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('medium',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('v');p.keyboard.press('x')
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Kresge Auditorium',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').first.click(timeout=25000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    # Explicit developer camera only. Actual gameplay position remains normal map arrival.
    for xyz,look,label in [([-207,1.6,150.5],[-223.95,4.2,158.2],'kresge-front'),([-180,1.6,138.4],[-223.95,7.0,158.2],'kresge-front-wide')]:
        h=p.evaluate("(a)=>{const w=__sim.world;return {ground:w.groundSurfaceAt(a[0],a[2]),solid:w.solidAt(a[0],a[1],a[2])};}",xyz)
        log(version+' DIAGNOSTIC CAMERA '+label+' '+str(h))
        p.evaluate("(a)=>__sim.shotCam(...a)",xyz+look)
        capture(p,version+'-'+label,out)
    data=p.evaluate("""() => {const m=__sim.scene.getObjectByName('Kresge fitted reflective curtain wall'),p=m&&__sim.renderer.properties.get(m.material);return m&&{positions:m.geometry.attributes.position.count,rough:m.material.roughness,metal:m.material.metalness,env:m.material.envMapIntensity,program:!!p.currentProgram};}""")
    log('ACTIVE KRESGE '+str(data))
    p.evaluate("()=>__sim.shotCam()")
def main():
    import urllib.request,hashlib
    out=Path(sys.argv[3]).resolve();out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
      for i,version in enumerate(['baseline','candidate']):
        base=Path(sys.argv[1+i]).resolve();public='http://127.0.0.1:'+str(8765+i)
        srv=subprocess.Popen([sys.executable,'-m','http.server',str(8765+i),'--bind','127.0.0.1','--directory',str(base)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
        try:
          b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
          p=b.new_page(viewport={'width':960,'height':640},device_scale_factor=1)
          errs=[];shader=[]
          p.on('pageerror',lambda e:errs.append(str(e)))
          p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
          try:run(p,public,out,version)
          finally:log(version+' page errors '+str(errs)+' shader '+str(shader));b.close()
          assert not errs and not shader
        finally:srv.terminate();srv.wait(timeout=5)
if __name__=='__main__':main()
