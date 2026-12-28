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
    p.goto(url+'/?safe-graphics=1&debug&release=hayden-qa',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('low',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('p');vis(p,'#photoTools')
    for suffix,u,v,tu,tv in [('east',-2.5,0,3,4.5),('west',2.5,0,-3,-4.5)]:
        info=p.evaluate("""([u,v,tu,tv])=>{const pos=(u,v)=>[234.5+.912*u+.410*v,42.2-.410*u+.912*v];
        const [x,z]=pos(u,v),[tx,tz]=pos(tu,tv),w=__sim.world;
        __sim.shotCam(x,1.645,z,tx,1.35,tz);
        return {x,z,ground:w.groundSurfaceAt(x,z),solid:w.solidAt(x,1.645,z)};}""",[u,v,tu,tv])
        log('POSE '+label+' '+suffix+' '+str(info))
        assert not info['solid']
        capture(p,label+'-'+suffix,out)
    data=p.evaluate("""()=>{const w=__sim.world, pos=(u,v)=>[234.5+.912*u+.410*v,42.2-.410*u+.912*v];
      const names=['Hayden Library courtyard paved garden walk','Hayden courtyard curved slatted benches','Hayden courtyard woodland understory'];
      const meshes=names.map(n=>{const o=__sim.scene.getObjectByName(n);return o&&{name:n,vertices:o.geometry.attributes.position.count,visible:o.visible};});
      const samples=[];
      for(const u of [-7.5,-2.5,2.5,7.5])for(const v of [-1.5,0,1.5]){
        const [x,z]=pos(u,v),g=w.groundSurfaceAt(x,z),p={x,z};
        const rail=w.collideRails(p,g,.28,1.7);
        samples.push({u,v,g,solid:w.solidAt(x,g+.3,z),rail:!!rail});
      }
      const rails=[...new Set([...w.rails.values()].flat())].filter(r=>{
       const dx=r.ax-234.5,dz=r.az-42.2;
       return Math.abs(.912*dx-.410*dz)<8.5&&Math.abs(.410*dx+.912*dz)<4.4&&Math.abs(r.top-.46)<.0001&&Math.abs(r.half-.245)<.0001;
      });
      const colliders=rails.map(r=>{const x=(r.ax+r.bx)/2,z=(r.az+r.bz)/2, p={x,z};return !!w.collideRails(p,.045,.28,1.7);});
      return {meshes,samples,railCount:rails.length,colliderHits:colliders.filter(Boolean).length};
    }""")
    log('RUNTIME '+label+' '+str(data))
    if label=='candidate':
        assert all(m and m['visible'] and m['vertices']>0 for m in data['meshes'])
        assert len(data['samples'])==12 and all(not s['solid'] and not s['rail'] and abs(s['g']-.045)<.015 for s in data['samples'])
        assert data['railCount']>=120 and data['colliderHits']==data['railCount']
    p.evaluate("()=>__sim.shotCam()")
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    if label=='candidate':
        try:
            p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
            p.locator('#mapSearch').fill('Lipchitz Courtyard',timeout=15000)
            p.locator('#mapResults [role=option]').first.click(timeout=10000)
            vis(p,'#mapActions',10000)
            btn=p.locator('#mapTravel')
            log('MAP TRAVEL button enabled '+str(btn.is_enabled())+' label '+btn.inner_text())
            if btn.is_enabled():
                btn.click(timeout=15000);hid(p,'#mapView',15000)
                frame(p)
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
