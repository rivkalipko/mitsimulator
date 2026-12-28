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
    p.goto(url+'/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('night',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('medium',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('v');p.keyboard.press('x')
    def weather(kind):
      p.evaluate("(k)=>__sim.setWeather(k)",kind)
      p.wait_for_function("r=>__sim.world.wetAmount===r&&__sim.sky.nightK>.99",arg=1 if kind=='Light rain' else 0,timeout=45000)
    def report(label):
      log('WEATHER '+label+' '+str(p.evaluate("""()=>({night:__sim.sky.nightK,weather:__sim.sky.raining,wet:__sim.world.wetAmount,materials:__sim.world.wetMaterials?.map(e=>[e.material.name,e.material.roughness,e.material.color.toArray(),e.asphalt]),nearLamps:__sim.world.lampPts?.filter(v=>Math.hypot((v.x??v[0])-__sim.player.x,(v.z??v[1])-__sim.player.z)<30)?.slice(0,20)})""")))
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Lobby 7',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').first.click(timeout=25000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.keyboard.press('x')
    def material():
      return p.evaluate("""()=>{let a=__sim.landmarks.lobbyStairMaterial,b=__sim.landmarks.lobbyStoneMaterial;return {stairs:a&&[a.color.toArray(),a.roughness,!!a.map,!!a.normalMap,!!__sim.renderer.properties.get(a).currentProgram],portico:[b.color.toArray(),b.roughness],registered:__sim.world.wetMaterials.some(e=>e.material===a)};}""")
    weather('Clear');capture(p,'stairs-night-clear',out);clear=material();log('STAIR DRY '+str(clear))
    weather('Light rain');capture(p,'stairs-night-rain',out);wet=material();log('STAIR WET '+str(wet))
    weather('Clear');frame(p);restored=material();log('STAIR RESTORED '+str(restored))
    assert clear['registered'] and clear['stairs'][2:]==[True,True,True]
    assert wet['stairs'][0]==[.8,.8,.8] and wet['stairs'][1]==.55
    assert clear==restored and clear['portico']==wet['portico']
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
