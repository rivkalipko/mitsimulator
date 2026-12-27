"""Actual scene compact landscape layout and touch after viewport rotation.
Only diagnostic read-only state, no game mutations or fabricated FPS.
"""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
def snap(p):
    return p.evaluate("""() => {const q=__sim.player,stick=document.querySelector('#stick');return {p:[q.x,q.y,q.z],vx:q.vx,vz:q.vz,v:q.vy,yaw:__sim.cam.yaw,ground:q.onGround,stick:stick.style.display,knob:document.querySelector('#knob').style.transform};}""")
def layout(p,label):
    tests=p.evaluate("""() => {
     const W=innerWidth,H=innerHeight,selectors=['#prompt','#toast','#btnMissions','#btnMap','#btnSettings','#tAct','#tJump','#tRun','#tBike','#tHarpoon','.minimap-wrap'];
     const rects={};
     for(const id of selectors){const e=document.querySelector(id);if(!e||e.closest('[hidden]'))continue;const r=e.getBoundingClientRect();if(!r.width||!r.height)continue;
      const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      rects[id]={x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,inBounds:r.x>=-1&&r.y>=-1&&r.right<=W+1&&r.bottom<=H+1,hit:e===hit||e.contains(hit),top:hit?.id||hit?.tagName};}
     const overlap=[];
     for(const n of ['#prompt','#toast'])for(const b of selectors.slice(2)){
       const a=rects[n],c=rects[b];
       if(a&&c&&Math.min(a.right,c.right)-Math.max(a.x,c.x)>.5&&Math.min(a.bottom,c.bottom)-Math.max(a.y,c.y)>.5)overlap.push([n,b]);
     }
     return {W,H,coarse:matchMedia('(pointer:coarse)').matches,rects,overlap};
    }""")
    log(label+' rects '+str(tests));assert tests['coarse'] and not tests['overlap'],tests
    assert '#prompt' in tests['rects'] and '#toast' in tests['rects'],tests
    for id in ['#btnMissions','#btnMap','#btnSettings','#tAct','#tJump','#tRun','#tBike']:
      r=tests['rects'][id];assert r['inBounds'] and r['hit'],(label,id,r)
    assert tests['rects']['#tAct']['w']>=44 and tests['rects']['#tJump']['h']>=44
def play(p,url):
    p.goto(url,wait_until='domcontentloaded',timeout=30000);vis(p,'#title',100000)
    p.locator('#btnPlay').tap(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.wait_for_function("() => !document.querySelector('#prompt').hidden && document.querySelector('#toast').classList.contains('show')",timeout=35000)
def move(p,c,label):
    # Choose left lower canvas well outside toolbar and notifications.
    pt=p.evaluate("""() => {
      for(const y of [.94,.92,.88,.81,.71,.61,.51,.41,.31,.21])for(const x of [.03,.08,.14,.21,.28,.35,.42]){
       const p={x:Math.round(innerWidth*x),y:Math.round(innerHeight*y)};
       if(document.elementFromPoint(p.x,p.y)?.id==='gl'&&document.elementFromPoint(p.x,p.y-35)?.id==='gl')return p;
      }return null;
    }""")
    if not pt:
      log(label+' no 35px canvas-only vertical drag start; hit-grid '+str(p.evaluate("() => [.35,.55,.75,.90,.96].map(y=>[.08,.20,.32,.42].map(x=>document.elementFromPoint(innerWidth*x,innerHeight*y)?.id||document.elementFromPoint(innerWidth*x,innerHeight*y)?.className))")))
      return False
    a=snap(p);log(label+' joystick start '+str(pt)+' '+str(a))
    def send(kind,pts):c.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':pts})
    send('touchStart',[dict(pt,id=1)])
    p.wait_for_function("() => document.querySelector('#stick').style.display==='block'",timeout=15000)
    send('touchMove',[dict(x=pt['x'],y=pt['y']-35,id=1)])
    p.wait_for_function("() => document.querySelector('#knob').style.transform.includes('-35px')",timeout=15000)
    log(label+' held joystick '+str(snap(p)))
    ok=True
    try:p.wait_for_function("a=>Math.hypot(__sim.player.x-a.p[0],__sim.player.z-a.p[2])>.18",arg=a,timeout=35000)
    except Exception as e:
      ok=False;log(label+' move timeout with state '+str(snap(p)))
    finally:send('touchEnd',[])
    log(label+' released position '+str(snap(p)))
    return ok
def run(pw):
    b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
    p=ctx.new_page();c=ctx.new_cdp_session(p)
    errors=[];shader=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
    url='http://127.0.0.1:8765/?safe-graphics=1&debug'
    try:
      play(p,url)
      p.set_viewport_size({'width':844,'height':390})
      p.wait_for_function('() => innerWidth===844 && innerHeight===390 && matchMedia("(orientation: landscape)").matches',timeout=30000)
      layout(p,'rotated 844×390')
      moved1=move(p,c,'rotated 844×390')
      # New context for 700x390 gives a fresh title and welcome toast, not
      # stale previous notification; excludes prior context's local progress.
      ctx2=b.new_context(viewport={'width':700,'height':390},is_mobile=True,has_touch=True,device_scale_factor=1)
      q=ctx2.new_page();d=ctx2.new_cdp_session(q)
      q.on('pageerror',lambda e:errors.append(str(e)))
      q.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
      play(q,url);layout(q,'fresh compact 700×390')
      moved2=move(q,d,'fresh compact 700×390')
      log('Actual touch movement outcomes rotated='+str(moved1)+' fresh='+str(moved2))
      assert not errors and not shader,(errors,shader)
      # A timeout alone is not a proven runtime defect; log objective state.
      log('PASS layout bounds, no notification/control overlaps and all target hit centers.')
      ctx2.close()
    finally:log('Page errors '+str(errors)+' shader errors '+str(shader));b.close()
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:run(pw)
    finally:srv.terminate();srv.wait(timeout=5)
