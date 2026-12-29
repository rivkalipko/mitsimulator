"""Actual player capsule traversal on candidate only (diagnostic; no runtime mutation beyond grounded starting approach and camera orientation)."""
import subprocess,sys,time,math
from pathlib import Path
from playwright.sync_api import sync_playwright
L=56.2125430842619
UX,UZ=.9179445933028194,-.3967086129971489
VX,VZ=-UZ,UX
def log(x):print(x,flush=True)
def report(p):
  return p.evaluate("""()=>{const q=__sim.player,w=__sim.world,dx=q.x+117.4,dz=q.z+118.6;
  return {u:dx*.9179445933028194-dz*.3967086129971489,d:dx*.3967086129971489+dz*.9179445933028194,y:q.y,grounded:q.onGround,solid:!!w.solidAt(q.x,q.y+1,q.z),wall:!!q.wall};}""")
def face(p,x,z):
  p.evaluate("([x,z])=>{__sim.cam.yaw=Math.atan2(-x,-z);__sim.cam.pitch=.12;__sim.cam.lastLook=1e12;__sim.cam.followForward=false;}",[x,z])
def move(p,goal,axis,sign,direction,sprint=False,limit=120000):
  face(p,*direction)
  samples=[]
  if sprint:p.keyboard.down('Shift')
  p.keyboard.down('w')
  try:
    start=time.monotonic()
    while True:
      p.wait_for_timeout(250)
      q=report(p);samples.append(q)
      if sign*(q[axis]-goal)>=0:break
      if (time.monotonic()-start)*1000>limit:raise RuntimeError('movement did not reach '+str(goal)+'; '+str(q))
  finally:
    p.keyboard.up('w')
    if sprint:p.keyboard.up('Shift')
  p.wait_for_timeout(200)
  q=report(p);log('MOVEMENT '+str({'axis':axis,'goal':goal,'framesSampled':len(samples),'start':samples[0],'end':q,'dRange':[min(s['d'] for s in samples),max(s['d'] for s in samples)],'solid':sum(s['solid'] for s in samples),'grounded':sum(s['grounded'] for s in samples)}))
  assert all(not s['solid'] for s in samples)
  return q,samples
def main():
  src=Path(sys.argv[1]).resolve()
  out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
  srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1','--directory',str(src)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  try:
    time.sleep(1)
    with sync_playwright() as pw:
      browser=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
      p=browser.new_page(viewport={'width':720,'height':480},device_scale_factor=1)
      errs=[];shader=[]
      p.on('pageerror',lambda e:errs.append(str(e)))
      p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
      try:
        p.add_init_script("localStorage.setItem('mitsim:settings',JSON.stringify({quality:'low',qualityChosen:true,time:'noon',rain:'off',snow:'off',sound:false}))")
        p.goto('http://127.0.0.1:8765/?debug&release=mcnair-traversal',wait_until='domcontentloaded',timeout=45000)
        p.locator('#title').wait_for(state='visible',timeout=180000);p.locator('#btnPlay').click(timeout=30000)
        p.locator('#hud').wait_for(state='visible',timeout=45000)
        assert p.evaluate("()=>__sim.world.quality==='low'")
        p.locator('#btnMap').click(timeout=45000);p.locator('#mapSearch').fill('McNair')
        p.locator('#mapResults [role=option]').first.click(timeout=45000);p.locator('#mapTravel').click(timeout=45000)
        p.locator('#mapView').wait_for(state='hidden',timeout=45000)
        log('NORMAL MAP ARRIVAL '+str(report(p)))
        # The prior exact candidate completed west-to-east end traversal.
        # Isolate contact and street exit with grounded start and frame-based distance.
        p.evaluate("""()=>{const u=50,d=1.8,a=.9179445933028194,b=-.3967086129971489;__sim.teleport(-117.4+a*u-b*d,-118.6+b*u+a*d,Math.atan2(-b,a),true);}""")
        p.wait_for_timeout(700);log('GROUNDED START '+str(report(p)))
        face(p,VX,VZ);p.keyboard.down('w')
        try:
          start=time.monotonic();contacts=0
          while True:
            p.wait_for_timeout(500);q=report(p)
            if q['wall'] and 2.4<q['d']<2.75:contacts+=1
            if contacts>=4:break
            if time.monotonic()-start>120:raise RuntimeError('wall not contacted '+str(q))
        finally:p.keyboard.up('w')
        log('WALL CONTACT '+str(q)+' contacts='+str(contacts))
        assert 2.4<q['d']<2.75 and not q['solid'] and q['grounded']
        q,_=move(p,-.5,'d',-1,(-VX,-VZ),False,120000)
        assert q['d']<0 and not q['solid']
        p.screenshot(path=str(out/'street-exit.png'),timeout=60000)
        log('PASS actual wall contact and exit')
      finally:log('ERRORS '+str(errs)+' '+str(shader));browser.close()
      assert not errs and not shader
  finally:srv.terminate();srv.wait(timeout=5)
if __name__=='__main__':main()
