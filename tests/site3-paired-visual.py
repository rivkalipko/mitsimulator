"""Paired Kendall Site 3 visual QA: developer camera, read-only physics queries, optional actual map access."""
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
    p.goto(url+'/?safe-graphics=1&debug&release=site3-qa',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('low',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('p');vis(p,'#photoTools')
    # Matched ground-level source-based viewpoints. Main Street sidewalk facing
    # historic clocktower; Hayward at the southwest promenade toward addition.
    for suffix,x,z,tx,ty,tz in [('main',606.0,-309.5,612.0,12.2,-281.0),
                                 ('open-space',557.0,-207.5,605.0,19.0,-234.0),
                                 ('hayward',571.7,-247.5,580.1,7.5,-256.0)]:
        info=p.evaluate("""([x,z,tx,ty,tz])=>{const w=__sim.world,g=w.groundSurfaceAt(x,z);
        __sim.shotCam(x,g+1.65,z,tx,ty,tz);
        return {x,z,ground:g,solid:!!w.solidAt(x,g+1.65,z)};}""",[x,z,tx,ty,tz])
        log('POSE '+label+' '+suffix+' '+str(info))
        assert not info['solid']
        capture(p,label+'-'+suffix,out)
    data=p.evaluate("""()=>{const w=__sim.world;
        const coords=[[611,-280],[607,-270],[610,-255],[605,-249],[610,-238],[611,-206],[560,-207],[573,-250],[606,-290],[645,-225]];
        const samples=coords.map(([x,z])=>[x,z,w.groundSurfaceAt(x,z),!!w.solidAt(x,1,z),!!w.solidAt(x,25,z)]);
        const meshes=[];const g=__sim.scene.getObjectByName('E48 238 Main Street and SoMa Site 3');
        if(g)g.traverse(o=>{if(o.isMesh)meshes.push([o.name,o.geometry.attributes.position.count,o.visible]);});
        return {samples,meshes};}""")
    log('RUNTIME '+label+' '+str(data))
    (out/(label+'-physics.txt')).write_text(str(data['samples']))
    if label=='candidate':
        assert len(data['meshes'])>=4 and all(m[1]>0 and m[2] for m in data['meshes']),data
        assert (out/'baseline-physics.txt').read_text()==str(data['samples']),data
    p.evaluate("()=>__sim.shotCam()")
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
def main():
    out=Path(sys.argv[3]).resolve();out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
      for i,label in enumerate(['baseline','candidate']):
        srv=subprocess.Popen([sys.executable,'-m','http.server',str(8765+i),'--bind','127.0.0.1','--directory',str(Path(sys.argv[1+i]).resolve())],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        try:
          time.sleep(1)
          b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
          p=b.new_page(viewport={'width':960,'height':640},device_scale_factor=1)
          errs=[];shader=[]
          p.on('pageerror',lambda e:errs.append(str(e)))
          p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
          try:run(p,'http://127.0.0.1:'+str(8765+i),label,out)
          finally:log(label+' page errors '+str(errs)+' shader '+str(shader));b.close()
          assert not errs and not shader
        finally:srv.terminate();srv.wait(timeout=5)
if __name__=='__main__':main()
