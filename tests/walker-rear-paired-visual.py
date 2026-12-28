"""Paired Walker rear stairs visual QA: developer camera, read-only physics queries, optional actual map access."""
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
    p.goto(url+'/?safe-graphics=1&debug&release=walker-qa',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('low',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('p');vis(p,'#photoTools')
    for suffix,x,z,tx,ty,tz in [('west',278.0,-7.5,292.5,3.3,9.0),
                                 ('east',311.0,-21.0,319.8,3.3,-3.3),
                                 ('overview',302.0,-19.0,307.5,6.5,2.2)]:
        info=p.evaluate("""([x,z,tx,ty,tz])=>{const w=__sim.world,g=w.groundSurfaceAt(x,z);
        __sim.shotCam(x,g+1.65,z,tx,ty,tz);
        return {x,z,ground:g,solid:!!w.solidAt(x,g+1.65,z)};}""",[x,z,tx,ty,tz])
        log('POSE '+label+' '+suffix+' '+str(info))
        assert not info['solid']
        capture(p,label+'-'+suffix,out)
    data=p.evaluate("""()=>{const w=__sim.world, pos=(u,d)=>[324.1-.9115668792218792*u-.4111518268300458*d,-5.2+.4111518268300458*u-.9115668792218792*d];
      const out=[];
      for(const [u,landing,end] of [[36.969311597594064-2.33,2.78,9.94],[36.969311597594064-32.27,2.32,9.65]]){
        const stations=[end+.4,...Array.from({length:12},(_,j)=>end-(j+.5)*(end-landing)/12),landing*.5,.55];
        const samples=stations.map(d=>{const [x,z]=pos(u,d),g=w.groundSurfaceAt(x,z);
          return {d,g,solid:!!w.solidAt(x,g+.30,z),rail:!!w.collideRails({x,z},g,.34,1.75)};});
        const side=pos(u+1.13,landing+.2),sideG=w.groundSurfaceAt(...side),wall=pos(u,-.30);
        out.push({samples,sideRail:!!w.collideRails({x:side[0],z:side[1]},sideG,.34,1.75),wall:!!w.solidAt(wall[0],2.1,wall[1])});
      }
      const adjacent=[[290.1,-5.9],[313.7,-16.5],[323,-8.4],[294.4,4]].map(([x,z])=>{const g=w.groundSurfaceAt(x,z);return {x,z,g,solid:!!w.solidAt(x,g+.30,z),rail:!!w.collideRails({x,z},g,.34,1.75)}});
      return {out,adjacent};}""")
    log('RUNTIME '+label+' '+str(data))
    if label=='candidate':
        for entry in data['out']:
            assert all(not s['solid'] and not s['rail'] for s in entry['samples']),entry
            assert entry['samples'][-1]['g']-entry['samples'][0]['g']>1.45,entry
            assert entry['sideRail'] and entry['wall'],entry
        assert all(not s['solid'] and not s['rail'] for s in data['adjacent']),data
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
