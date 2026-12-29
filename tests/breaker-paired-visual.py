"""Visual QA fixed diagnostic camera, exact baseline and candidate; no gameplay claim."""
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
    p.locator('#panelClose').click(timeout=60000,force=True);hid(p,'#panel')
    p.evaluate("()=>__sim.enterCorridor('lobby7')")
    p.wait_for_function("()=>__sim.inside",timeout=30000)
    p.keyboard.press('v');p.keyboard.press('x')
    # Debug setup moves near the existing display, then actual W and E
    # exercise the interaction as a normal grounded player.
    data=p.evaluate("""() => { const c=__sim.corridor, pts=[];
      for(let ix=0;ix<=40;ix++){
         const x=205.5+ix*.25;
         for(const z of [-1.35,-1.71,-1.86,-2.25,-3.5,-5.0])
           for(const y of [.1,1.65,3.6])pts.push([x,z,y,!!c.solidAt(x,y,z)]);
      }
      return {clear:pts.filter(q=>q[1]===-1.35&&!q[3]).length, blocked:pts.filter(q=>q[1]<-1.35&&q[3]).length, total:pts.length,
        canEnter:[206,210.5,215].map(x=>{let p={x,z:-2.1};const hit=c.collide(p,0,.25,1.75,{x,z:-1.3});return [p.z,!!hit]})};
    }""")
    log('GLAZING PERIMETER '+str(data))
    assert data['clear']==123 and data['blocked']==615 and data['total']==738
    assert data['canEnter']==[[-1.3,True]]*3
    for x,title in [(207.5,'Optical'),(210.5,'Electron'),(213.5,'Materials')]:
      p.evaluate("(x)=>{const s=__sim;Object.assign(s.player,{x,y:0,z:-.25,vx:0,vy:0,vz:0,onGround:true});s.cam.yaw=0;s.cam.pitch=.12;}",x)
      frame(p)
      p.keyboard.down('w')
      try:p.wait_for_function("()=>__sim.player.z<=-1.05",timeout=30000)
      finally:p.keyboard.up('w')
      frame(p)
      before=p.evaluate("()=>({x:__sim.player.x,z:__sim.player.z,y:__sim.player.y,ground:__sim.player.onGround})")
      log('ACTUAL APPROACH '+str(before))
      assert before['ground'] and -1.61<=before['z']<=-1.05
      p.keyboard.press('e')
      vis(p,'#breakerDemoCanvas',30000)
      heading=p.locator('#panelBody h3').inner_text()
      log('ACTUAL E DEMO '+heading)
      reading=p.locator('#breakerDemoReading').inner_text()
      p.locator('#breakerDemoRange').press('End')
      after=p.locator('#breakerDemoReading').inner_text()
      assert reading!=after,(reading,after)
      p.locator('#breakerReturn').click(timeout=60000,force=True)
      hid(p,'#panel')
      assert p.evaluate("()=>__sim.inside&&__sim.player.onGround")
      log('SLIDER UPDATED '+reading+' => '+after)
    capture(p,'candidate-return',out)
def main():
    out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
      for i,label in enumerate(['candidate']):
        srv=subprocess.Popen([sys.executable,'-m','http.server',str(8765+i),'--bind','127.0.0.1','--directory',str((Path('baseline') if label=='baseline' else Path(sys.argv[1])).resolve())],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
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
