"""Diagnostic-only browser test, real UI inputs and read-only debug inspection."""
import subprocess,sys,time
from math import hypot,isfinite
from playwright.sync_api import sync_playwright
URL='http://127.0.0.1:8765/?safe-graphics=1&debug'
def vis(p,s,t=30000): p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=30000): p.locator(s).wait_for(state='hidden',timeout=t)
def click(p,s): p.locator(s).click(timeout=20000)
def log(s): print(s,flush=True)
def play(p):
    vis(p,'#title',80000); click(p,'#btnPlay'); vis(p,'#hud'); hid(p,'#loading')
def settings(p):
    p.keyboard.press('Escape'); vis(p,'#panel')
    p.get_by_role('tab',name='Display').click(timeout=20000)
def wait(p,expr): p.wait_for_function(expr,timeout=30000)
def weather(p,snow,rain):
    settings(p); p.locator('#set-snow').select_option(snow); p.locator('#set-rain').select_option(rain); click(p,'#panelClose')
def outdoor_rain(p):
    wait(p,"() => __sim.sky.raining && __sim.sky.rain.visible && !__sim.sky.snow.visible && __sim.world.wetAmount===1")
    data=p.evaluate("""() => ({count:__sim.sky.rain.geometry.drawRange.count,wet:__sim.world.wetMaterials.map(x=>[x.material.roughness,x.roughness,x.material.color.r])})""")
    assert data['count']==840 and len(data['wet'])==4,data
    assert all(x[0] < x[1] and x[2]<1 for x in data['wet']),data
    log('PASS outdoor rain field and wet paving material values '+str(data))
def openmap(p): p.keyboard.press('m'); vis(p,'#mapView')
def travel(p):
    p.locator('#mapTravel').press('Enter',timeout=20000); hid(p,'#mapView')
def snap(p): return p.evaluate("() => [__sim.player.x,__sim.player.y,__sim.player.z]")
def run(p):
    p.goto(URL,wait_until='domcontentloaded',timeout=30000); play(p)
    weather(p,'off','off')
    wait(p,"() => !__sim.sky.raining && !__sim.sky.rain.visible && __sim.world.wetAmount===0")
    dry=p.evaluate("() => __sim.world.wetMaterials.map(x=>[x.material.roughness,x.roughness,x.material.color.r])")
    assert all(abs(x[0]-x[1])<1e-7 and abs(x[2]-1)<1e-7 for x in dry),dry
    weather(p,'off','on'); outdoor_rain(p)
    weather(p,'on','on')
    wait(p,"() => __sim.sky.snow.visible && !__sim.sky.rain.visible && __sim.world.wetAmount===0")
    log('PASS forced snow takes precedence over simultaneous forced rain and paving dries')
    weather(p,'off','on'); outdoor_rain(p)
    p.reload(wait_until='domcontentloaded',timeout=30000); play(p)
    settings(p)
    assert p.locator('#set-rain').input_value()=='on' and p.locator('#set-snow').input_value()=='off'
    click(p,'#panelClose'); outdoor_rain(p)
    log('PASS actual reload preserves precipitation settings')
    goals=p.evaluate("""() => {const s=__sim.scene,f=s.getObjectByName('Briggs portable soccer goal frames'),n=s.getObjectByName('Briggs soccer goal netting'); return {frames:f?.geometry.attributes.position.count,nets:n?.geometry.attributes.position.count,line:n?.isLineSegments}}""")
    assert goals['frames']>300 and goals['nets']>=424 and goals['line'],goals
    log('PASS soccer frame and net meshes built '+str(goals))
    # Observe initial food target from actual activity; no teleporting into collection or forcing progression.
    p.keyboard.press('j'); vis(p,'#panel')
    p.locator('[data-start=food]').press('Enter',timeout=20000); vis(p,'#tracker')
    wait(p,"() => __sim.run?.kind==='food' && __sim.run.target")
    drop=p.evaluate("""() => {const r=__sim.run,t=r.target,w=__sim.world,p=__sim.player;return {x:t.x,y:t.groundY,z:t.z,land:w.isLand(t.x,t.z),solid:!!w.solidAt(t.x,t.groundY+.9,t.z),ground:w.groundAt(t.x,t.z,t.groundY),distance:Math.hypot(t.x-p.x,t.z-p.z),visited:[...r.visited],left:r.left}}""")
    assert all(isfinite(drop[k]) for k in ['x','y','z','ground','distance','left']),drop
    assert drop['land'] and not drop['solid'] and abs(drop['ground']-drop['y'])<=.2 and drop['distance']>0 and len(drop['visited'])==1,drop
    log('PASS initial real food-run target on land at walkable ground with one visited building '+str(drop))
    p.keyboard.press('Backspace'); hid(p,'#tracker')
    wait(p,"() => __sim.player.onGround")
    openmap(p); p.locator('#mapSearch').fill('Lobby 7'); vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').filter(has=p.get_by_text('7',exact=True)).first.click(timeout=20000)
    travel(p); wait(p,"() => __sim.player.onGround")
    openmap(p); vis(p,'#mapTrips')
    p.locator('#mapTrips').select_option(label='Previous outdoor stop'); travel(p)
    wait(p,"() => __sim.player.onGround")
    openmap(p); vis(p,'#mapTrips')
    opts=p.locator('#mapTrips option').all_text_contents()
    assert opts.count('Previous outdoor stop')==1,opts
    lab=next(x for x in opts if 'Lobby 7' in x)
    p.locator('#mapTrips').select_option(label=lab); travel(p)
    log('PASS real history return has only one generic previous outdoor stop '+str(opts))
    wait(p,"() => !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes('Enter Lobby 7')")
    p.keyboard.press('e'); wait(p,"() => __sim.inside && !__sim.sky.rain.visible")
    assert p.evaluate("() => __sim.sky.raining")
    log('PASS actual Lobby 7 entry hides the outdoor rain field while precipitation remains selected')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':640,'height':480}); errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            try:
                run(p); assert not errors,errors
            finally:
                log('Browser errors: '+str(errors)); b.close()
    finally:
        srv.terminate(); srv.wait(timeout=5)
