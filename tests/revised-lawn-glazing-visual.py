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
    p.goto(url+'/?safe-graphics=1&debug&release=5c5951aa',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('low',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('v');p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    capture(p,label+'-killian-level',out)
    p.keyboard.down('k')
    try:p.wait_for_function("() => __sim.cam.pitch>.28",timeout=45000)
    finally:p.keyboard.up('k')
    capture(p,label+'-killian-near-lawn',out)
    if label=='candidate':
      data=p.evaluate("""() => {
        const s=__sim,r=s.renderer,programs=r.info.programs||[];
        let names=[];
        s.scene.traverse(o=>{if(o.material)for(const m of [].concat(o.material)){const props=r.properties.get(m);if(props.uniforms?.uLawnDetail)names.push([o.name,m.name,props.uniforms.uLawnDetail.value?.image?.width,props.uniforms.uLawnDetail.value?.image?.height]);}});
        return {lawn:names,programs:programs.length};
      }""")
      log('ACTIVE LAWN '+str(data))
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Great Dome',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').first.click(timeout=25000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    capture(p,label+'-great-dome',out)
    if label=='candidate':
        data=p.evaluate("""() => {const m=__sim.scene.getObjectByName('Killian Court reflective entrance glazing');return m&&{position:m.geometry.attributes.position.count,roughness:m.material.roughness,metalness:m.material.metalness,active:m.visible,env:!!__sim.scene.environment};}""")
        log('ACTIVE GLASS '+str(data))
        sash=p.evaluate("""() => {const m=__sim.scene.getObjectByName('Killian Court distance-filtered metal sash');const p=m&&__sim.renderer.properties.get(m.material);return m&&{positions:m.geometry.attributes.position.count,transparent:m.material.transparent,depthWrite:m.material.depthWrite,program:!!p.currentProgram};}""")
        log('ACTIVE SASH '+str(sash))
        assert data and data['active'] and data['position']>0
def main():
    out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
      for i,label in enumerate(['candidate']):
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
