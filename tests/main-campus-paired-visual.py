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
    p.goto(url+'/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('medium',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    # First-person eye-height, level view, photo overlay hides visual distractions.
    p.keyboard.press('v');p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    capture(p,label+'-killian-center',out)
    yaw=p.evaluate("() => __sim.cam.yaw")
    p.keyboard.down('u')
    try:p.wait_for_function("yaw => __sim.cam.yaw>yaw+.58",arg=yaw,timeout=60000)
    finally:p.keyboard.up('u')
    capture(p,label+'-killian-wing',out)
    if label=='candidate':
      data=p.evaluate("""async () => {
        const s=__sim,w=s.world,v=JSON.parse(document.getElementById('simulatorLocalRelease').textContent).version;
        const {killianWingRelief}=await import('/js/killian-wing-relief.mjs?v='+v);
        const boxes=['3','4'].flatMap(ref=>w.byRef.get(ref).parts.flatMap(b=>b.spec?killianWingRelief(b,b.spec):[]));
        const sample=boxes.filter(x=>x.kind==='pilaster shaft').filter((_,i)=>i%4===0);
        const centres=sample.map(b=>[b.x+Math.cos(b.yaw)*b.w/2+Math.sin(b.yaw)*b.d/2,b.y+b.h/2,b.z-Math.sin(b.yaw)*b.w/2+Math.cos(b.yaw)*b.d/2]);
        const hits=centres.map(()=>false),trim=w.group.children.filter(m=>m.material===w.trimMat);
        for(const m of trim){const a=m.geometry.attributes.position;
          for(let k=0;k<a.count;k++){const x=a.getX(k),y=a.getY(k),z=a.getZ(k);for(let i=0;i<centres.length;i++){const q=centres[i];if(!hits[i]&&Math.hypot(x-q[0],y-q[1],z-q[2])<.002)hits[i]=true;}}}
        const f=w.group.getObjectByName('Mapped concrete footways'),base=w.group.getObjectByName('Unclassified terrain paving');
        const stone=s.scene.getObjectByName('Lobby 7 limestone portico');
        const uv=f?.geometry.attributes.uv,p=f?.geometry.attributes.position;
        let uvError=0;if(uv&&p)for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/64)))uvError=Math.max(uvError,Math.abs(uv.getX(i)-p.getX(i)/6),Math.abs(uv.getY(i)+p.getZ(i)/6));
        return {reliefBoxes:boxes.length,shaftCornerHits:hits,walks:!!f,uvError,base:!!base,baseNormal:!!base?.material.normalMap,distinctMap:base?.material.map!==f?.material.map,stone:stone&&{positions:stone.geometry.attributes.position.count,uv:stone.geometry.attributes.uv.count,map:[stone.material.map.image.width,stone.material.map.image.height],normal:[stone.material.normalMap.image.width,stone.material.normalMap.image.height],shadows:stone.receiveShadow}};
      }""")
      # Actual sampled geometry evidence; capture remains available even if a diagnostic approximation is imperfect.
      log('ACTIVE VISUAL GEOMETRY '+str(data))
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Lobby 7',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').first.click(timeout=25000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    capture(p,label+'-lobby7-close',out)
    # Back away a few metres in actual ground mode. Partial route is enough.
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    pos=p.evaluate("() => [__sim.player.x,__sim.player.z]")
    p.keyboard.down('Shift');p.keyboard.down('s')
    try:p.wait_for_function("([x,z]) => Math.hypot(__sim.player.x-x,__sim.player.z-z)>6",arg=pos,timeout=50000)
    except Exception:log('Backstep bounded '+label)
    finally:p.keyboard.up('s');p.keyboard.up('Shift')
    p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    capture(p,label+'-lobby7-back',out)
    p.keyboard.down('k')
    try:p.wait_for_function("() => __sim.cam.pitch>.4",timeout=45000)
    finally:p.keyboard.up('k')
    capture(p,label+'-mass-ave-paving',out)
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
