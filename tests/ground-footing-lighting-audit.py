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
    p.goto(url+'/?safe-graphics=1&debug&release=5c5951aa',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    log('PUBLIC ACTUAL PLAY '+p.locator('#hud').inner_text()[:160])
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('medium',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('v');p.keyboard.press('x')
    for ref,label in [('32','stata'),('46','vassar')]:
        # Use mapped ground-level footprint segment, actual scene; dev camera avoids long walks.
        pose=p.evaluate("""ref => {
            const w=__sim.world,g=w.byRef.get(ref),parts=g.parts.filter(b=>b.base<.25&&b.wallTop>3&&!b.hidden&&!b.duplicate);
            const candidates=[];
            for(const b of parts)for(let i=0;i<b.ring.length;i+=2){
              const j=(i+2)%b.ring.length,ax=b.ring[i],az=b.ring[i+1],bx=b.ring[j],bz=b.ring[j+1];
              const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);if(len<7)continue;
              const x=(ax+bx)/2,z=(az+bz)/2;
              for(const sign of [-1,1]){
                const nx=sign*-dz/len,nz=sign*dx/len;
                const px=x+nx*4,pz=z+nz*4,y=w.groundSurfaceAt(px,pz);
                const py=y+1.62; if(!w.solidAt(x-nx*.5,py,z-nz*.5)||w.solidAt(x+nx*.3,py,z+nz*.3)||w.solidAt(px,py,pz)||w.waterAtHeight(px,pz,y))continue;
                candidates.push({x,z,px,py,pz,len,ground:y,pose:[px,py,pz,x,.55,z]});
              }
            }
            candidates.sort((a,b)=>b.len-a.len);return candidates[0];
        }""",ref)
        if not pose:log('NO VALID FOOTING '+label);continue
        log('GROUND FOOTING POSE '+label+' '+str(pose))
        p.keyboard.press('p');vis(p,'#photoTools')
        p.evaluate("(a)=>__sim.shotCam(...a)",pose['pose'])
        capture(p,label+'-noon',out)
        p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
        p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
        p.locator('#set-time').select_option('golden',timeout=20000)
        p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
        p.keyboard.press('p');vis(p,'#photoTools')
        capture(p,label+'-golden',out)
        p.evaluate("()=>__sim.shotCam()")
        p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
        p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
        p.locator('#set-time').select_option('noon',timeout=20000)
        p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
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
