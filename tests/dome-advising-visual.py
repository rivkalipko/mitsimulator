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
    p.goto(url+'/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('medium',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('v');p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    poses=p.evaluate("""()=>{const s=__sim,f=s.landmarks.courtFrame;const w=s.world,p=s.player;
      const a=[p.x,w.groundSurfaceAt(p.x,p.z)+1.62,p.z,f.x,33,f.y];
      const x=f.x+f.z*48,z=f.y+f.w*48,b=[x,w.groundSurfaceAt(x,z)+1.62,z,f.x,33,f.y];
      return [a,b].map(v=>({pose:v,solid:!!w.solidAt(...v.slice(0,3))}));
    }""")
    for i,obj in enumerate(poses):
      log('DOME CAMERA '+label+' '+str(obj));assert not obj['solid']
      p.evaluate("(v)=>__sim.shotCam(...v)",obj['pose'])
      capture(p,label+'-dome-'+str(i),out)
    p.evaluate("()=>__sim.shotCam()")
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    p.evaluate("()=>__sim.enterCorridor('lobby7')")
    p.wait_for_function("()=>__sim.inside",timeout=30000)
    p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    p.evaluate("()=>__sim.shotCam(42.35,1.7,1.1,44.5,1.6,-1.85)")
    capture(p,label+'-advising',out)
    data=p.evaluate("""() => {const s=__sim,c=s.corridor,rows=[];
       c.scene.traverse(o=>{if(o.material&&/Building 11 UAC vault frontage|Building 11 schematic frontage viewing glazing|Building 11 UAC frontage title/.test(o.name)){const r=s.renderer.properties.get(o.material);rows.push({name:o.name,positions:o.geometry.attributes.position.count,program:!!r.currentProgram});}});
       return {mesh:rows,walk:[35,42,50,55].map(x=>[x,c.groundAt(x,0,0),!!c.solidAt(x,1.6,0),!!c.solidAt(x,1.6,1.5),!!c.solidAt(x,1.6,-2.6)])};
    }""")
    log('ADVISORY COLLISION AND MESH '+label+' '+str(data))
    if label=='candidate':assert len(data['mesh'])>=3 and all(x[2:]==[False,False,True] for x in data['walk'])
    p.evaluate("()=>__sim.shotCam()")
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
