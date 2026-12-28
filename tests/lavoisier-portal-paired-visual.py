"""Paired Lavoisier pavilion visual QA: developer camera, read-only physics queries, optional actual map access."""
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
    p.goto(url+'/?safe-graphics=1&debug&release=lavoisier-qa',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('low',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('p');vis(p,'#photoTools')
    for suffix,t,d in [('front',0,20),('oblique',8,13)]:
        info=p.evaluate("""([t,d])=>{const pos=(t,d)=>[111.30-.410*t-.912*d,78.75-.912*t+.410*d];
        const [x,z]=pos(t,d),w=__sim.world,g=w.groundSurfaceAt(x,z);
        __sim.shotCam(x,g+1.65,z,111.30,6,78.75);
        return {x,z,ground:g,solid:!!w.solidAt(x,g+1.65,z)};}""",[t,d])
        log('POSE '+label+' '+suffix+' '+str(info))
        assert not info['solid']
        capture(p,label+'-'+suffix,out)
    data=p.evaluate("""()=>{const w=__sim.world,pos=(t,d)=>[111.30-.410*t-.912*d,78.75-.912*t+.410*d];
        const samples=[];
        for(const d of [8,6.9,6.25,5.7,5.14,4.58,4.02,3.2,2,1,.5]){
         const [x,z]=pos(0,d),g=w.groundSurfaceAt(x,z),p={x,z};
         samples.push({d,g,base:w.gradeAt(x,z),solid:!!w.solidAt(x,g+.35,z),rail:!!w.collideRails(p,g,.34,1.75)});
        }
        const rails=[...new Set([...w.rails.values()].flat())].filter(r=>{
         const dx=r.ax-111.30,dz=r.az-78.75,t=-.410*dx-.912*dz,d=-.912*dx+.410*dz;
         return Math.abs(Math.abs(t)-2.95)<.12&&d>3&&d<7;
        });
        const wall=pos(0,-.5);
        return {samples,rails:rails.length,wall:!!w.solidAt(wall[0],2,wall[1])};}""")
    log('RUNTIME '+label+' '+str(data))
    if label=='candidate':
        assert all(not s['solid'] and not s['rail'] for s in data['samples']),data
        assert data['samples'][7]['g']-data['samples'][1]['g']>.70,data
        assert data['samples'][-1]['g']-data['samples'][0]['g']>.70,data
        assert data['rails']>=2 and data['wall'],data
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
