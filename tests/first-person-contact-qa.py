import subprocess,sys,time,os,base64,io,math
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
def snap(p,out,name):
    p.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
    buf=p.screenshot(timeout=90000); (out/(name+'.png')).write_bytes(buf)
    q=Image.open(io.BytesIO(buf)).convert('RGB');q.thumbnail((800,500));b=io.BytesIO();q.save(b,'JPEG',quality=70);enc=base64.b64encode(b.getvalue()).decode()
    for i in range(0,len(enc),3000):log('VIS '+name+' '+str(i//3000)+' '+enc[i:i+3000])
def sample(p):
    return p.evaluate("""()=>{const s=__sim,c=s.camera,pl=s.player,env=s.corridor;let offsets=[];for(const x of [-1,0,1])for(const y of [-1,0,1]){const pt=c.position.clone();const f=c.getWorldDirection(pt.clone());const side=pt.clone().set(1,0,0).applyQuaternion(c.quaternion);const up=pt.clone().set(0,1,0).applyQuaternion(c.quaternion);const hh=c.near*Math.tan(c.fov*Math.PI/360);pt.addScaledVector(f,c.near).addScaledVector(side,x*hh*c.aspect).addScaledVector(up,y*hh);offsets.push({pos:pt.toArray(),solid:!!env.solidAt(pt.x,pt.y,pt.z)})}return {p:[pl.x,pl.y,pl.z],ground:pl.onGround,fp:s.cam.fp,eye:c.position.toArray(),near:c.near,offsets,wall:!!pl.wall}}""")
def main():
    out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1','--directory',str(Path(sys.argv[1]).resolve())],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
    with sync_playwright() as pw:
      b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
      p=b.new_page(viewport={'width':960,'height':640},device_scale_factor=1)
      errs=[];shader=[]
      p.on('pageerror',lambda e:errs.append(str(e)))
      p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
      try:
        p.add_init_script("localStorage.setItem('mitsim:settings',JSON.stringify({quality:'medium',qualityChosen:true,season:'summer',time:'noon',rain:'off',snow:'off',sound:false}))")
        p.goto('http://127.0.0.1:8765/?debug',wait_until='domcontentloaded',timeout=45000)
        vis(p,'#title',180000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
        p.locator('#btnMap').click(timeout=45000);vis(p,'#mapView')
        p.locator('#mapSearch').fill('Lobby 7');vis(p,'#mapResults');p.locator('#mapResults [role=option]').first.click(timeout=45000);vis(p,'#mapActions');p.locator('#mapTravel').click(timeout=45000);hid(p,'#mapView')
        p.keyboard.press('e');p.wait_for_function('()=>__sim.inside',timeout=45000)
        log('ACTUAL ENTRY '+str(p.evaluate("()=>[__sim.player.x,__sim.player.y,__sim.player.z]")))
        p.keyboard.press('v');p.keyboard.press('x')
        assert p.evaluate("()=>__sim.cam.fp&&__sim.world.quality==='medium'")
        # Place near wall in the ordinary B4 corridor to bound CPU-only browser time; actual W input to contact.
        p.evaluate("""()=>{const s=__sim;Object.assign(s.player,{x:60,y:0,z:.8,vx:0,vy:0,vz:0,onGround:true,wall:null});s.cam.yaw=Math.PI;s.cam.pitch=0}""")
        snap(p,out,'perpendicular-before')
        log('BEFORE '+str(sample(p)))
        p.keyboard.down('w')
        try:p.wait_for_function("()=>__sim.player.wall && __sim.player.z>1.48",timeout=75000)
        finally:p.keyboard.up('w')
        snap(p,out,'perpendicular-contact');log('CONTACT '+str(sample(p)))
        # Turn obliquely at contact, no debug camera override.
        p.evaluate("()=>__sim.cam.yaw=Math.PI+.58")
        snap(p,out,'oblique-contact');log('OBLIQUE '+str(sample(p)))
        p.keyboard.down('s')
        try:p.wait_for_function("()=>__sim.player.z<1.0",timeout=75000)
        finally:p.keyboard.up('s')
        snap(p,out,'backed-away');log('AWAY '+str(sample(p)))
      finally:log('ERRORS '+str(errs)+' shader '+str(shader));b.close()
      assert not errs and not shader
    srv.terminate();srv.wait(timeout=5)
if __name__=='__main__':main()
