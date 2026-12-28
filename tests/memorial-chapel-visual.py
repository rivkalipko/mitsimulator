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
    img=p.screenshot(timeout=60000)
    file=out/(label+'.png');file.write_bytes(img)
    q=Image.open(io.BytesIO(img)).convert('RGB');q.thumbnail((840,560));f=io.BytesIO();q.save(f,'JPEG',quality=72,optimize=True)
    enc=base64.b64encode(f.getvalue()).decode()
    for i in range(0,len(enc),3000):log('VISUAL '+label+' '+str(i//3000)+' '+enc[i:i+3000])
    log('SHOT '+label+' '+str(p.evaluate("() => ({player:[__sim.player.x,__sim.player.y,__sim.player.z],camera:__sim.camera.position.toArray(),yaw:__sim.cam.yaw,pitch:__sim.cam.pitch,quality:__sim.settings.quality,clock:__sim.gameMinutes})")))
def run(p,url,out):
    p.goto(url+'/?safe-graphics=1&debug&release=7bf78db8',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    log('PUBLIC ACTUAL PLAY '+p.locator('#hud').inner_text()[:160])
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('medium',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('v');p.keyboard.press('x')
    # Reproduce exact #192 Chapel arrival before going indoors.
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('MIT Chapel',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').first.click(timeout=25000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    p.evaluate("()=>__sim.shotCam(-154.326710805658,1.6599999986588956,132.25412079598593,-154.826710805658,1.6599999986588956,133.12014619977037)")
    capture(p,'chapel-matched',out)
    data=p.evaluate("""() => {const m=__sim.scene.getObjectByName('MIT Chapel clinker masonry'),p=m&&__sim.renderer.properties.get(m.material);return m&&{positions:m.geometry.attributes.position.count,uv:m.geometry.attributes.uv.count,map:m.material.map?.image?.width,program:!!p.currentProgram};}""")
    log('ACTIVE CHAPEL '+str(data))
    assert data and data['program']
    p.evaluate("()=>__sim.shotCam()")
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    # Real public map travel; developer entry only avoids long software walk.
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Great Dome',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').first.click(timeout=25000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    log('REAL MAP ARRIVAL '+str(p.evaluate("()=>[__sim.player.x,__sim.player.y,__sim.player.z]")))
    p.evaluate("()=>__sim.enterCorridor('lobby10')")
    p.wait_for_function("()=>__sim.inside",timeout=30000)
    p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    p.evaluate("()=>__sim.shotCam(111,1.6,8.75,111,5.5,-5.8)")
    capture(p,'memorial-north',out)
    p.evaluate("()=>__sim.shotCam(111,1.65,0,111,1.65,-11.5)")
    capture(p,'memorial-entrance',out)
    p.evaluate("()=>__sim.shotCam(111,1.65,-8,111,1.65,-12.5)")
    capture(p,'memorial-alcove',out)
    data=p.evaluate("""() => {const c=__sim.corridor;const tests=[[111,0,0],[111,0,-6],[111,0,-8],[111,0,-12.8],[108,1.6,-12],[114,1.6,-12],[111,3,-12.5],[111,1.6,-13.8]];return tests.map(([x,y,z])=>[x,y,z,c.inside(x,z,.15),c.groundAt(x,z,y),!!c.solidAt(x,y,z)]);}""")
    log('ALCOVE COLLISION '+str(data))
    assert all(not a[5] and a[4]==0 for a in data[:4]) and all(a[5] for a in data[4:])
    p.evaluate("()=>__sim.shotCam()")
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
