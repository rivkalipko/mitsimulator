"""Real Chromium mobile touch emulation. Measure layout and actual controls.
No claim of iOS Safari/hardware performance. Browser cache uses safe graphics.
"""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
def bounds(p,selectors):
    return p.evaluate("""list => {const W=innerWidth,H=innerHeight,result={viewport:[W,H],coarse:matchMedia('(pointer:coarse)').matches,controls:{}};
    for(const id of list){const el=document.querySelector(id);if(!el)continue;const b=el.getBoundingClientRect();if(!b.width||!b.height||getComputedStyle(el).visibility==='hidden'||el.closest('[hidden]'))continue;
      const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
      result.controls[id]={rect:[Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)],inBounds:b.x>=-1&&b.y>=-1&&b.right<=W+1&&b.bottom<=H+1,centerHit:el===hit||el.contains(hit),top:hit?.id||hit?.tagName};
    }return result;}""",selectors)
def player(p):
    return p.evaluate("() => {const s=__sim,q=s.player;return {x:q.x,y:q.y,z:q.z,vy:q.vy,yaw:s.cam.yaw,pitch:s.cam.pitch,onGround:q.onGround}}")
def point(p,sel):
    box=p.locator(sel).bounding_box(timeout=15000);return {'x':round(box['x']+box['width']/2),'y':round(box['y']+box['height']/2)}
def start(c,pt):
    c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[dict(pt,id=1)]})
def move(c,pt):
    c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[dict(pt,id=1)]})
def end(c):
    c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
def choose_gesture_space(p,left):
    # Find a canvas pixel in the correct touch half, outside HUD controls.
    return p.evaluate("""left => {for(const fy of [.70,.57,.83,.42,.90,.27])for(const fx of (left?[.24,.33,.12]:[.62,.73,.84,.94,.54])){
       const x=Math.round(innerWidth*fx),y=Math.round(innerHeight*fy);
       if(document.elementFromPoint(x,y)?.id==='gl' && document.elementFromPoint(x,y-40)?.id==='gl')return {x,y};
    }return null;}""",left)
def gameplay(p,c,label):
    controls=['#btnMissions','#btnMap','#btnSettings','#tAct','#tJump','#tRun','#tBike','#tHarpoon','.minimap-wrap','.tips','.prompt','.toast']
    lay=bounds(p,controls);log(label+' gameplay layout '+str(lay));assert lay['coarse']
    for id in ['#btnMissions','#btnMap','#btnSettings','#tAct','#tJump','#tRun','#tBike']:
        b=lay['controls'].get(id,{});assert b.get('inBounds') and b.get('centerHit'),(label,id,b)
    # Actual drag look: release and verify stable afterward, not forced state.
    a=player(p);pt=choose_gesture_space(p,False);assert pt,(label,'right look canvas not available')
    start(c,pt);move(c,{'x':pt['x']-30,'y':pt['y']-15})
    end(c);p.wait_for_function("a=>Math.abs(__sim.cam.yaw-a.yaw)>.03",arg=a,timeout=30000)
    look=player(p);log(label+' look '+str(a)+' -> '+str(look))
    a=player(p);pt=choose_gesture_space(p,True);assert pt,(label,'left move canvas not available')
    start(c,pt);move(c,{'x':pt['x'],'y':pt['y']-40})
    try:p.wait_for_function("a=>Math.hypot(__sim.player.x-a.x,__sim.player.z-a.z)>.25",arg=a,timeout=45000)
    finally:end(c)
    log(label+' actual movement '+str(player(p)))
    p.wait_for_function("() => __sim.player.onGround",timeout=35000)
    a=player(p);pt=point(p,'#tJump');start(c,pt)
    try:p.wait_for_function("a=>__sim.player.y>a.y+.08||__sim.player.vy>.8",arg=a,timeout=40000)
    finally:end(c)
    log(label+' actual jump '+str(player(p)))
    p.locator('#btnMissions').tap(timeout=30000);vis(p,'#panel')
    log(label+' mission sheet '+str(bounds(p,['#panel .sheet','#panelClose','#panelTabs','#panelFoot'])))
    p.locator('#panelClose').tap(timeout=30000);hid(p,'#panel')
    p.locator('#btnMap').tap(timeout=30000);vis(p,'#mapView')
    log(label+' map layout '+str(bounds(p,['#mapView','#mapClose','#mapSearch','#mapDiscover','#mapTravel','#mapHome','#mapPlus','#mapMinus'])))
    p.locator('#mapDiscover').select_option(label='Campus icons',timeout=30000)
    vis(p,'#mapDiscoverResults')
    log(label+' map category chooser visible')
    p.locator('#mapClose').tap(timeout=30000);hid(p,'#mapView')
    p.locator('#btnSettings').tap(timeout=30000);vis(p,'#panel')
    log(label+' settings sheet '+str(bounds(p,['#panel .sheet','#panelClose','#panelTabs','#panelFoot'])))
    p.get_by_role('button',name='Photo mode',exact=True).tap(timeout=30000);vis(p,'#photoTools');hid(p,'#hud')
    pb=bounds(p,['#photoTools','#photoCapture','#photoExit']);log(label+' photo controls '+str(pb))
    assert all(pb['controls'][i]['inBounds'] and pb['controls'][i]['centerHit'] for i in ['#photoCapture','#photoExit']),pb
    p.locator('#photoCapture').tap(timeout=30000)
    p.wait_for_function("() => !document.querySelector('#photoSave').hidden && document.querySelector('#photoSave').href.startsWith('blob:')",timeout=45000)
    p.locator('#photoExit').tap(timeout=30000);hid(p,'#photoTools');vis(p,'#hud')
    log(label+' PASS touch look, movement, jump, activity/map/settings/photo controls')
def run(pw):
    b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    # CSS pixel viewports of modern compact smartphone, mobile touch mode.
    # Real device safe-area and native browser chrome are not emulated.
    ctx=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1)
    p=ctx.new_page();c=ctx.new_cdp_session(p)
    pageerr=[];shadererr=[]
    p.on('pageerror',lambda e:pageerr.append(str(e)))
    p.on('console',lambda m:shadererr.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
    try:
      p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
      vis(p,'#title',100000)
      log('Portrait title '+str(bounds(p,['#btnPlay','#btnCustomize','.title-block'])))
      p.locator('#btnPlay').tap(timeout=30000);vis(p,'#hud');hid(p,'#loading')
      gameplay(p,c,'portrait 390×844')
      # Rotate actual running gameplay and check controls again. A separate
      # landscape title check after gameplay ensures landscape fresh reload.
      p.set_viewport_size({'width':844,'height':390})
      p.wait_for_function("() => innerWidth===844 && innerHeight===390",timeout=30000)
      gameplay(p,c,'landscape 844×390')
      p.reload(wait_until='domcontentloaded',timeout=30000);vis(p,'#title',100000)
      title=bounds(p,['#btnPlay','#btnCustomize','.title-block'])
      log('Landscape title '+str(title));assert title['controls']['#btnPlay']['inBounds'] and title['controls']['#btnPlay']['centerHit']
      p.locator('#btnPlay').tap(timeout=30000);vis(p,'#hud');hid(p,'#loading')
      assert not pageerr and not shadererr,(pageerr,shadererr)
      log('PASS portrait load and landscape reload')
    finally:log('Page errors '+str(pageerr)+' shader errors '+str(shadererr));ctx.close();b.close()
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:run(pw)
    finally:srv.terminate();srv.wait(timeout=5)
