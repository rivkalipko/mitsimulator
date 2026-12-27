"""Actual gameplay input and accessibility checks; diagnostic only."""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout
ROOT='http://127.0.0.1:8765/?safe-graphics=1&debug'
def log(s): print(s,flush=True)
def vis(p,s,t=30000): p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=30000): p.locator(s).wait_for(state='hidden',timeout=t)
def click(p,s): p.locator(s).click(timeout=20000)
def play(p):
    p.goto(ROOT,wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',80000)
    click(p,'#btnPlay'); vis(p,'#hud'); hid(p,'#loading')
def tabs(p,name):
    selected=p.get_by_role('tab',name=name,exact=True)
    assert selected.get_attribute('aria-selected')=='true'
    assert selected.get_attribute('tabindex')=='0'
    assert p.get_by_role('tabpanel').get_attribute('aria-labelledby')==selected.get_attribute('id')
    assert p.locator('#panelTabs button[tabindex="0"]').count()==1
    assert p.evaluate("document.activeElement.id")==selected.get_attribute('id')
    return selected
def keyboard_tabs(p):
    p.keyboard.press('Escape'); vis(p,'#panel')
    first=p.get_by_role('tab',name='Controls',exact=True)
    first.focus()
    tabs(p,'Controls')
    p.keyboard.press('ArrowLeft'); tabs(p,'About')
    p.keyboard.press('Home'); tabs(p,'Controls')
    p.keyboard.press('ArrowRight'); tabs(p,'Fun mode')
    p.keyboard.press('ArrowRight'); tabs(p,'Display')
    vis(p,'#set-time')
    p.keyboard.press('End'); tabs(p,'About')
    p.keyboard.press('Escape'); hid(p,'#panel')
    p.keyboard.press('j'); vis(p,'#panel')
    p.get_by_role('tab',name='Activities',exact=True).focus()
    tabs(p,'Activities')
    p.keyboard.press('ArrowRight'); tabs(p,'Campus tour')
    vis(p,'.tour-progress')
    p.keyboard.press('End'); tabs(p,'Achievements')
    p.keyboard.press('ArrowRight'); tabs(p,'Activities')
    p.keyboard.press('Escape'); hid(p,'#panel')
    log('PASS real keyboard automatic activation, wrap, Home/End, roving tabindex and tabpanel ARIA for both menus')
def pos(p):
    return p.evaluate("() => {const q=__sim.player;return {x:q.x,z:q.z,heading:q.heading,speed:q.speed,riding:q.riding,blocked:q.bikeBlocked,reverse:q.bikeReverse,swimming:q.swimming}}")
def map_travel(p):
    p.keyboard.press('m'); vis(p,'#mapView')
    p.locator('#mapSearch').fill('W20')
    p.locator('#mapSearch').press('Enter')
    vis(p,'#mapActions')
    click(p,'#mapTravel'); hid(p,'#mapView')
def bike(p):
    map_travel(p)
    p.keyboard.press('b')
    try: p.wait_for_function("document.querySelector('#promptText').textContent==='Ride the bike'",timeout=12000)
    except PWTimeout:
        log('Bike prompt not available at student center; attempting at initial map destination again')
        p.keyboard.press('b')
        p.wait_for_function("document.querySelector('#promptText').textContent==='Ride the bike'",timeout=15000)
    p.keyboard.press('e')
    p.wait_for_function("() => __sim.player.riding",timeout=15000)
    initial=pos(p)
    p.keyboard.down('w')
    try:
        p.wait_for_function("() => __sim.player.bikeBlocked",timeout=40000)
        blocked=True
    except PWTimeout: blocked=False
    finally: p.keyboard.up('w')
    at=pos(p); log('Bike initial: '+str(initial)+'; after drive: '+str(at))
    assert at['riding'] and not at['swimming'] and math.hypot(at['x']-initial['x'],at['z']-initial['z'])>.1,at
    if blocked:
        p.wait_for_timeout(700)
        assert pos(p)['blocked'],'Blocked latch disappeared while paused'
        p.keyboard.down('s')
        try:
            p.wait_for_function("() => __sim.player.bikeReverse && __sim.player.speed>.2",timeout=30000)
            p.wait_for_function("(a) => {const q=__sim.player; return (q.x-a.x)*Math.sin(a.heading)+(q.z-a.z)*Math.cos(a.heading)<-.12}",arg=at,timeout=20000)
        finally: p.keyboard.up('s')
        reverse=pos(p)
        log('PASS real wall approach, obstruction latch during pause, reverse roll: '+str(reverse))
    else:
        log('PARTIAL mounted and drove bicycle but no obstruction reached; reverse not verified')
    p.keyboard.press('e')
    p.wait_for_function("() => !__sim.player.riding",timeout=15000)
    log('PASS mounted, drove, and dismounted via gameplay inputs')
def mobile(p):
    play(p)
    p.locator('#btnSettings').tap(timeout=20000); vis(p,'#panel')
    p.get_by_role('tab',name='Display',exact=True).tap(timeout=20000)
    vis(p,'#set-time')
    q=p.evaluate("""() => {const root=document.querySelector('#panel .sheet'), close=document.querySelector('#panelClose'),sel=document.querySelector('#set-time'),r=root.getBoundingClientRect(); return {width:innerWidth,height:innerHeight,sheet:{x:r.x,y:r.y,w:r.width,h:r.height}, scroll:root.scrollHeight>root.clientHeight,closeHeight:close.getBoundingClientRect().height,selectHeight:sel.getBoundingClientRect().height, overflow:root.scrollWidth>root.clientWidth+2}}""")
    log('Compact landscape layout '+str(q))
    assert q['sheet']['x']>=-1 and q['sheet']['x']+q['sheet']['w']<=q['width']+1
    assert q['closeHeight']>=43 and q['selectHeight']>=43
    assert not q['overflow']
    p.locator('#set-time').select_option('noon')
    p.locator('#panelClose').tap(timeout=20000); hid(p,'#panel')
    p.locator('#btnMissions').tap(timeout=20000); vis(p,'#panel')
    p.get_by_role('tab',name='Campus tour',exact=True).tap(timeout=20000);vis(p,'.tour-progress')
    assert p.get_by_role('tab',name='Campus tour',exact=True).get_attribute('aria-selected')=='true'
    p.locator('#panelClose').tap(timeout=20000); hid(p,'#panel')
    log('PASS compact landscape touch settings and activities controls')
if __name__=='__main__':
    server=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            errors=[]; failures=[]
            for name,options,action in [('desktop',{'viewport':{'width':640,'height':480}},None),('mobile landscape',{'viewport':{'width':700,'height':390},'is_mobile':True,'has_touch':True,'device_scale_factor':1},mobile)]:
                p=b.new_page(**options)
                p.on('pageerror',lambda e:errors.append(str(e)))
                p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
                try:
                    if action: action(p)
                    else:
                        play(p)
                        roof=p.evaluate("""() => {const a=__sim.scene.getObjectByName('Kresge weathered copper roof'),b=__sim.scene.getObjectByName('Kresge concrete soffit and edge');return [!!a,!!b,a?.material?.map?.image?.width]}""")
                        assert roof==[True,True,512],roof
                        log('PASS copper and concrete roof meshes and low-quality atlas present; appearance not verified')
                        keyboard_tabs(p)
                        bike(p)
                except Exception as e:
                    log('FAIL '+name+': '+str(e)); failures.append(name+': '+str(e))
                finally:
                    p.close()
            log('Browser errors: '+str(errors))
            b.close()
            assert not failures and not errors,(failures,errors)
    finally:
        server.terminate();server.wait(timeout=5)
