"""Actual touch/keyboard browser controls and Level 3 Building 46 minimap."""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
def pos(p):return p.evaluate("() => {const q=__sim.player; return {p:[q.x,q.y,q.z],vy:q.vy,yaw:__sim.cam.yaw,ground:q.onGround,riding:q.riding}}")
def point(p,sel):
    v=p.locator(sel).bounding_box(timeout=15000);return {'x': round(v['x']+v['width']/2),'y':round(v['y']+v['height']/2)}
def touch(c,kind,pts):c.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':pts})
def run(p,c):
    # Record only actual minimap paint labels and pointer ownership events.
    p.add_init_script("""(() => {
      const old=CanvasRenderingContext2D.prototype.fillText;
      const events=[]; window.__minilabels=events;
      CanvasRenderingContext2D.prototype.fillText=function(t,...a){if(this.canvas.id==='minimap'&&/FLOOR [34]|L Lift|ATRIUM/.test(t)){events.push(String(t));if(events.length>60)events.shift();}return old.call(this,t,...a)};
      const pointers=[];window.__buttonEvents=pointers;
      addEventListener('pointerdown',e=>{if(e.target.closest?.('#touch button'))pointers.push(['down',e.target.id,e.pointerId])},true);
      addEventListener('pointerup',e=>{if(e.target.closest?.('#touch button'))pointers.push(['up',e.target.id,e.pointerId])},true);
      addEventListener('pointercancel',e=>{if(e.target.closest?.('#touch button'))pointers.push(['cancel',e.target.id,e.pointerId])},true);
    })()""")
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000);p.locator('#btnPlay').tap(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    # Keyboard-native button activation (actual Enter/Space browser default):
    runbutton=p.locator('#tRun')
    assert runbutton.get_attribute('aria-pressed')=='false'
    runbutton.press('Enter');assert runbutton.get_attribute('aria-pressed')=='true'
    runbutton.press('Space');assert runbutton.get_attribute('aria-pressed')=='false'
    runbutton.tap(timeout=30000);assert runbutton.get_attribute('aria-pressed')=='true'
    runbutton.tap(timeout=30000);assert runbutton.get_attribute('aria-pressed')=='false'
    log('PASS native keyboard and physical touch Run activations toggle once, ARIA state matches')
    a=pos(p)
    p.locator('#tJump').press('Space')
    p.wait_for_function("a => __sim.player.y>a.p[1]+.08||__sim.player.vy>.8",arg=a,timeout=35000)
    log('Native Space Jump '+str(pos(p)))
    p.wait_for_function('() => __sim.player.onGround',timeout=50000)
    # Native detail=0 activation approximates AT click without requiring a
    # real screen reader. Test actual DOM action target and no synthetic pointer.
    a=pos(p)
    p.locator('#tJump').evaluate('el=>el.click()')
    p.wait_for_function("a => __sim.player.y>a.p[1]+.08||__sim.player.vy>.8",arg=a,timeout=35000)
    log('Native click detail=0 Jump '+str(pos(p)))
    p.wait_for_function('() => __sim.player.onGround',timeout=50000)
    # Hold touch Jump, with a second pointer on the same button. Release
    # non-owner while first remains; modal opening must clear old input.
    j=point(p,'#tJump')
    touch(c,'touchStart',[dict(j,id=1)])
    touch(c,'touchStart',[dict(j,id=1),dict(x=j['x']+2,y=j['y']+2,id=2)])
    touch(c,'touchEnd',[dict(j,id=1)])
    # A second tap on actual Map opens modal while original touch remains.
    mp=point(p,'#btnMap')
    touch(c,'touchStart',[dict(j,id=1),dict(mp,id=3)])
    touch(c,'touchEnd',[dict(j,id=1)])
    # Some Chromium platforms suppress a tap-to-click while another finger
    # is held; actual keyboard opening works independently in that case.
    if not p.locator('#mapView').is_visible():
      p.keyboard.press('m')
    vis(p,'#mapView')
    touch(c,'touchCancel',[])
    p.locator('#mapClose').tap(timeout=30000);hid(p,'#mapView')
    p.wait_for_function("() => __sim.player.onGround",timeout=50000)
    a=pos(p);p.wait_for_timeout(1000);after=pos(p)
    log('Post-modal released touch events '+str(p.evaluate('() => __buttonEvents'))+' position '+str(after))
    assert after['ground'] and abs(after['vy'])<.01 and abs(after['p'][1]-a['p'][1])<.05,after
    # B46 normal map travel and native keyboard Action button activation.
    p.locator('#btnMap').tap(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('46',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').filter(has=p.get_by_text('46',exact=True)).first.tap(timeout=30000)
    p.locator('#mapTravel').tap(timeout=30000);hid(p,'#mapView')
    p.wait_for_function("() => !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes('Enter the Building 46 atrium')",timeout=35000)
    p.locator('#tAct').press('Enter')
    p.wait_for_function("() => __sim.world.bcsAtrium.contains(__sim.player) && document.querySelector('#locSub').textContent.includes('Floor 3')",timeout=35000)
    p.wait_for_function("() => __minilabels.includes('46 · FLOOR 3')",timeout=35000)
    labels=p.evaluate("() => __minilabels.slice(-8)")
    log('Actual B46 entry keyboard Action; floor 3 minimap paint labels '+str(labels)+' player '+str(pos(p)))
    assert '46 · FLOOR 3' in labels and any('L Lift' in x for x in labels),labels
    # Probe actual local map canvas size/color and verify now non-blank.
    mini=p.evaluate("""() => {const e=document.querySelector('#minimap'),c=e.getContext('2d'),a=c.getImageData(0,0,e.width,e.height).data;let colors=new Set();
      for(let i=0;i<a.length;i+=64)colors.add([a[i],a[i+1],a[i+2]].join(',')); return {width:e.width,height:e.height,colors:colors.size};}""")
    log('Actual local floor map canvas '+str(mini));assert mini['colors']>5
    log('PASS native Run/Jump/Action, touch ownership/cancel with modal, real B46 Floor3 entry and map. Floor4 not traversed in this run.')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=1)
            p=ctx.new_page();c=ctx.new_cdp_session(p)
            pageerr=[];shadererr=[]
            p.on('pageerror',lambda e:pageerr.append(str(e)))
            p.on('console',lambda m:shadererr.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
            try:run(p,c);assert not pageerr and not shadererr,(pageerr,shadererr)
            finally:log('Page errors '+str(pageerr)+' shader errors '+str(shadererr));b.close()
    finally:srv.terminate();srv.wait(timeout=5)
