import subprocess,sys,time,math,base64,io
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
def log(s):print(s,flush=True)
def frame(p):p.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
def run(p,url,label,out):
    p.add_init_script("localStorage.setItem('mitsim:settings',JSON.stringify({quality:'medium',qualityChosen:true,time:'noon',rain:'off',snow:'off',sound:false}))")
    p.goto(url+'/?debug&release=mcnair-qa',wait_until='domcontentloaded',timeout=45000)
    p.locator('#title').wait_for(state='visible',timeout=180000);p.locator('#btnPlay').click(timeout=30000)
    p.locator('#hud').wait_for(state='visible',timeout=45000)
    assert p.evaluate("()=>__sim.world.quality==='medium'")
    p.locator('#btnMap').click(timeout=45000);p.locator('#mapSearch').fill('McNair')
    log('MAP '+p.locator('#mapResults').inner_text(timeout=45000))
    p.locator('#mapResults [role=option]').first.click(timeout=45000)
    p.locator('#mapTravel').click(timeout=45000)
    p.locator('#mapView').wait_for(state='hidden',timeout=45000)
    log('ARRIVAL '+str(p.evaluate("()=>({x:__sim.player.x,y:__sim.player.y,z:__sim.player.z})")))
    p.keyboard.press('p');p.locator('#photoTools').wait_for(state='visible',timeout=30000)
    for suffix,u,d,tu,td,ty in [('cross-street',26,-20,28,8,7),('sidewalk',8,-5,32,1.4,3.5)]:
      info=p.evaluate("""([u,d,tu,td,ty])=>{const w=__sim.world,P=(u,d)=>[-117.4+.9179445933028194*u+.3967086129971489*d,-118.6-.3967086129971489*u+.9179445933028194*d];const [x,z]=P(u,d),[tx,tz]=P(tu,td),g=w.groundSurfaceAt(x,z);__sim.shotCam(x,g+1.65,z,tx,ty,tz);return {x,z,g,solid:!!w.solidAt(x,g+1.65,z)};}""",[u,d,tu,td,ty])
      log('POSE '+str(info));assert not info['solid'];frame(p)
      img=p.screenshot(timeout=90000);(out/(label+'-'+suffix+'.png')).write_bytes(img)
      q=Image.open(io.BytesIO(img)).convert('RGB');q.thumbnail((840,560));b=io.BytesIO();q.save(b,'JPEG',quality=73,optimize=True);enc=base64.b64encode(b.getvalue()).decode()
      for i in range(0,len(enc),3000):log('VISUAL '+label+'-'+suffix+' '+str(i//3000)+' '+enc[i:i+3000])
    data=p.evaluate("""()=>{const w=__sim.world,P=(u,d)=>[-117.4+.9179445933028194*u+.3967086129971489*d,-118.6-.3967086129971489*u+.9179445933028194*d];
      function S(u,d){const [x,z]=P(u,d),g=w.groundSurfaceAt(x,z),p={x,z};return {g,solid:!!w.solidAt(x,g+1,z),hit:!!w.collide(p,g,.33,1.75),ceiling:!!w.solidAt(x,3.65,z)}}
      const samples=Array.from({length:105},(_,i)=>S(2+i*.5,1.72)),posts=Array.from({length:6},(_,i)=>S(.68+(56.2125430842619-1.36)*i/5,.65)),wall=Array.from({length:9},(_,i)=>S(3+i*6,3.3));
      return {clear:samples.filter(s=>!s.solid&&!s.hit).length,supported:samples.filter(s=>s.g>=0&&s.g<.3).length,ceilings:samples.filter(s=>s.ceiling).length,posts,wall};}""")
    log('RUNTIME '+label+' '+str(data))
    if label=='candidate':
      assert data['clear']>=100 and data['supported']==105 and data['ceilings']==105,data
      assert all(s['solid'] and s['hit'] for s in data['posts']+data['wall']),data
def main():
    out=Path(sys.argv[3]).resolve();out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
      for i,label in enumerate(['baseline','candidate']):
        srv=subprocess.Popen([sys.executable,'-m','http.server',str(8765+i),'--bind','127.0.0.1','--directory',str(Path(sys.argv[i+1]).resolve())],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        try:
          time.sleep(1)
          b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
          p=b.new_page(viewport={'width':960,'height':640},device_scale_factor=1);errs=[];shader=[]
          p.on('pageerror',lambda e:errs.append(str(e)))
          p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
          try:run(p,'http://127.0.0.1:'+str(8765+i),label,out)
          finally:log(label+' page errors '+str(errs)+' shader '+str(shader));b.close()
          assert not errs and not shader
        finally:srv.terminate();srv.wait(timeout=5)
if __name__=='__main__':main()
