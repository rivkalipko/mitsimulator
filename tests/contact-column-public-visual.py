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
def run(p,url,label,out):
    p.goto(url+'/?safe-graphics=1&debug&release=171',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    log('ACTUAL PLAY '+label+' '+p.locator('#hud').inner_text()[:160])
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('low',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('v');p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    capture(p,label+'-killian',out)
    if label=='candidate':
        data=p.evaluate("""() => {
          const s=__sim,w=s.world,m=s.scene.getObjectByName('Low quality local contact grounding');
          const rows=[];for(let i=0;i<m.count;i++){const a=m.instanceMatrix.array,j=i*16,x=a[j+12],y=a[j+13],z=a[j+14];
            rows.push({x,y,z,support:w.groundSurfaceAt(x,z),fade:m.geometry.attributes.contactFade.array[i]});}
          return {visible:m.visible,count:m.count,rows,quality:s.settings.quality,material:{opacity:m.material.opacity,transparent:m.material.transparent,map:m.material.map.image.width,depthWrite:m.material.depthWrite}};
        }""")
        log('ACTIVE CONTACT '+str(data))
        assert data['visible'] and 0<data['count']<=32 and data['quality']=='low'
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Lobby 7',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').first.click(timeout=25000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    capture(p,label+'-lobby7',out)
    if label=='candidate':
        data=p.evaluate("""() => {const m=__sim.scene.getObjectByName('Lobby 7 limestone portico');return {position:m?.geometry.attributes.position.count,normal:m?.geometry.attributes.normal.count,uv:m?.geometry.attributes.uv.count,map:m?.material.map.image.width,active:m?.visible};}""")
        log('ACTIVE COLUMN '+str(data))
        assert data['active'] and data['position']>26964 and data['position']==data['normal']==data['uv']
def main():
    import urllib.request,hashlib
    out=Path(sys.argv[3]).resolve();out.mkdir(parents=True,exist_ok=True)
    base=Path(sys.argv[1]);public='https://rivka.me/mitsimulator'
    for path,query in [('index.html','?release=a8516cd7'),('js/main.js','?v=c9116736c63a5012')]:
      expected=(base/path).read_bytes()
      with urllib.request.urlopen(public+'/'+path+query,timeout=30) as f: actual=f.read()
      log('PUBLIC BYTE CHECK '+path+' '+hashlib.sha256(actual).hexdigest()+' match='+str(actual==expected))
      assert actual==expected
    with sync_playwright() as pw:
      for i,label in enumerate(['baseline','candidate']):
        srv=None
        if i:
          srv=subprocess.Popen([sys.executable,'-m','http.server',str(8765+i),'--bind','127.0.0.1','--directory',str(Path(sys.argv[1+i]).resolve())],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
        try:
          b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
          p=b.new_page(viewport={'width':960,'height':640},device_scale_factor=1)
          errs=[];shader=[]
          p.on('pageerror',lambda e:errs.append(str(e)))
          p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
          try:run(p,public if not i else 'http://127.0.0.1:'+str(8765+i),label,out)
          finally:log(label+' page errors '+str(errs)+' shader '+str(shader));b.close()
          assert not errs and not shader
        finally:
          if srv:srv.terminate();srv.wait(timeout=5)
if __name__=='__main__':main()
