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
    p.add_init_script("localStorage.setItem('mitsim:settings',JSON.stringify({quality:'medium',qualityChosen:true,time:'noon',rain:'off',snow:'off',sound:false}))")
    p.goto(url+'?debug&release=68c12d65',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',180000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    log('PUBLIC ACTUAL PLAY '+p.locator('#hud').inner_text()[:160])
    assert p.evaluate("()=>__sim.world.quality==='medium'&&__sim.settings.quality==='medium'")
    p.locator('#btnMap').click(timeout=45000);vis(p,'#mapView')
    log('PUBLIC MAP '+p.locator('#mapView').inner_text()[:300])
    p.locator('#mapSearch').fill('Great Dome',timeout=30000);vis(p,'#mapResults')
    log('PUBLIC SEARCH '+p.locator('#mapResults').inner_text()[:200])
    assert 'Great Dome' in p.locator('#mapResults').inner_text()
    p.locator('#mapClose').click(timeout=45000);hid(p,'#mapView')
    log('PUBLIC MAP CLOSE PASS')
def main():
    import urllib.request,hashlib
    out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
    base=Path(sys.argv[1]).resolve();public='https://rivka.me/mitsimulator/'
    for name,query in [('index.html','?release=68c12d65'),('js/main.js','?v=3fad8f644899ea26')]:
      expected=(base/name).read_bytes()
      with urllib.request.urlopen(public+name+query,timeout=45) as res: actual=res.read()
      log('PUBLIC BYTES '+name+' '+hashlib.sha256(actual).hexdigest())
      assert actual==expected, 'Public bytes do not match exact main: '+name
    assert b'3fad8f644899ea26' in (base/'index.html').read_bytes()

    with sync_playwright() as pw:
      b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
      p=b.new_page(viewport={'width':960,'height':640},device_scale_factor=1)
      errs=[];shader=[]
      p.on('pageerror',lambda e:errs.append(str(e)))
      p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
      try:run(p,public,out)
      finally:log('public page errors '+str(errs)+' shader '+str(shader));b.close()
      assert not errs and not shader
if __name__=='__main__':main()
