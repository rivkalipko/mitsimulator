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
    p.goto(url+'/?safe-graphics=1&debug&release=hockfield-north-qa',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('low',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('p');vis(p,'#photoTools')
    for suffix,x,z,tx,tz in [('along',207,-267,260,-261.3),('oblique',230,-266,244,-250)]:
        info=p.evaluate("""([x,z,tx,tz])=>{const w=__sim.world;__sim.shotCam(x,1.66,z,tx,1.1,tz);return {x,z,ground:w.groundSurfaceAt(x,z),solid:w.solidAt(x,1.66,z)};}""",[x,z,tx,tz])
        log('POSE '+label+' '+suffix+' '+str(info));assert not info['solid']
        capture(p,label+'-'+suffix,out)
    data=p.evaluate("""()=>{const w=__sim.world,o=__sim.scene.getObjectByName('Hockfield Court Koch-facing paved promenade');
      const mesh=o&&{name:o.name,vertices:o.geometry.attributes.position.count,normalScale:o.material.normalScale.toArray(),visible:o.visible};
      const samples=[];for(let x=208;x<=260;x+=.5){const z=-268+(x-203)*.1,g=w.groundSurfaceAt(x,z),q={x,z};samples.push({x,z,g,solid:!!w.solidAt(x,g+.3,z),rail:!!w.collideRails(q,g,.28,1.7)});}
      const seats=[[251.63,-256.32],[246.6,-256.99],[241.85,-257.49],[237.18,-257.87],[221.36,-259.57],[212.38,-260.43],[208,-261.01]];
      const seatData=seats.map(([x,z])=>{const g=w.groundSurfaceAt(x,z),q={x,z};return{x,z,g,solid:!!w.solidAt(x,g+.3,z),rail:!!w.collideRails(q,g,.28,1.7)}});
      const trees=[[253.4,-254.9],[243.4,-256.2],[234.1,-257.6],[225.3,-258],[216.2,-258.9],[207.6,-259.8],[203.5,-263.9],[211.7,-263.5],[221,-262.4],[239,-260.9],[247.6,-260.4],[257.3,-258.9]];
      const treeData=trees.map(([x,z])=>{const g=w.groundSurfaceAt(x,z),q={x,z};return {x,z,g,solid:!!w.solidAt(x,g+.3,z),rail:!!w.collideRails(q,g,.28,1.7)}});
      const lawn=[[220,-248],[237,-231],[250,-225],[226,-206]].map(([x,z])=>({x,z,g:w.groundSurfaceAt(x,z)}));
      return {mesh,sampleCount:samples.length,clear:samples.filter(s=>!s.solid&&!s.rail).length,support:samples.filter(s=>Math.abs(s.g-.06)<.004).length,seatData,treeData,lawn};
    }""")
    log('RUNTIME '+label+' '+str(data))
    if label=='candidate':
        assert data['mesh'] and data['mesh']['visible'] and data['mesh']['vertices']>0
        assert data['support']==data['sampleCount']
    p.evaluate("()=>__sim.shotCam()")
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    if label=='candidate':
        try:
            p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
            p.locator('#mapSearch').fill('Koch Institute',timeout=15000)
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
