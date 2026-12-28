"""Paired courtyard visual QA: developer camera, read-only physics queries, optional actual map access."""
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
    p.goto(url+'/?safe-graphics=1&debug&release=pacific-qa',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('low',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('p');vis(p,'#photoTools')
    for suffix,u,v,tu,tv in [('axis',4.6,22,4.6,3),('oblique',4.6,10,1,16)]:
        info=p.evaluate("""([u,v,tu,tv])=>{const n=Math.hypot(.835,.55),c=.835/n,s=.55/n;
        const pos=(u,v)=>[-579.1+c*u+s*v,126.75-s*u+c*v];
        const [x,z]=pos(u,v),[tx,tz]=pos(tu,tv),w=__sim.world;
        __sim.shotCam(x,1.688,z,tx,1.2,tz);
        return {x,z,ground:w.groundSurfaceAt(x,z),solid:w.solidAt(x,1.688,z)};}""",[u,v,tu,tv])
        log('POSE '+label+' '+suffix+' '+str(info));assert not info['solid']
        capture(p,label+'-'+suffix,out)
    data=p.evaluate("""()=>{const w=__sim.world,n=Math.hypot(.835,.55),c=.835/n,s=.55/n;
      const pos=(u,v)=>[-579.1+c*u+s*v,126.75-s*u+c*v];
      const names=['Pacific Crossing forecourt paving','Pacific Plaza angular slatted timber benches'];
      const meshes=names.map(n=>{const o=__sim.scene.getObjectByName(n);return o&&{name:n,vertices:o.geometry.attributes.position.count,visible:o.visible,normalMap:!!o.material.normalMap};});
      const samples=[];
      for(let v=1;v<=22.5;v+=.5)for(const u of [3.6,4.1,4.6,5.1,5.6]){
        const [x,z]=pos(u,v),g=w.groundSurfaceAt(x,z),p={x,z};
        const rail=w.collideRails(p,g,.28,1.7);
        samples.push({u,v,g,solid:!!w.solidAt(x,g+.3,z),rail:!!rail});
      }
      const rails=[...new Set([...w.rails.values()].flat())].filter(r=>r.ax>-580&&r.ax<-550&&r.az>120&&r.az<147&&Math.abs(r.top-.47)<.0001&&Math.abs(r.half-.44)<.0001);
      const colliders=rails.map(r=>{const x=(r.ax+r.bx)/2,z=(r.az+r.bz)/2, p={x,z};return !!w.collideRails(p,.088,.28,1.7);});
      const cross=[];
      for(const t of [0,.25,.5,.75,1]){
         const x=-551.5+(-547.4+551.5)*t,z=154.6+(160.5-154.6)*t,g=w.groundSurfaceAt(x,z),p={x,z};
         cross.push({x,z,g,solid:!!w.solidAt(x,g+.3,z),rail:!!w.collideRails(p,g,.28,1.7)});
      }
      return {meshes,sampleCount:samples.length,invalid:samples.filter(s=>s.solid||s.rail||Math.abs(s.g-.088)>.02),railCount:rails.length,colliderHits:colliders.filter(Boolean).length,cross};
    }""")
    log('RUNTIME '+label+' '+str(data))
    if label=='candidate':
        assert all(m and m['visible'] and m['vertices']>0 for m in data['meshes'])
        assert data['meshes'][0]['normalMap']
        assert data['railCount']==6 and data['colliderHits']==6
    p.evaluate("()=>__sim.shotCam()")
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    if label=='candidate':
        try:
            p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
            p.locator('#mapSearch').fill('New Vassar',timeout=15000)
            p.locator('#mapResults [role=option]').first.click(timeout=10000)
            vis(p,'#mapActions',10000)
            btn=p.locator('#mapTravel')
            log('MAP TRAVEL button enabled '+str(btn.is_enabled())+' label '+btn.inner_text())
            if btn.is_enabled():
                btn.click(timeout=15000);hid(p,'#mapView',15000);frame(p)
                state=p.evaluate("()=>({pos:[__sim.player.x,__sim.player.y,__sim.player.z],ground:__sim.player.onGround})")
                log('ACTUAL MAP ARRIVAL '+str(state))
        except Exception as e:log('MAP ACCESS unavailable '+str(e)[:300])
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
