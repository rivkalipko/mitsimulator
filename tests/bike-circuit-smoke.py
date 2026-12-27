"""Diagnostic only. Real UI and keyboard input; inspect live state read-only."""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright
ROOT='http://127.0.0.1:8765/?safe-graphics=1&debug'
def log(s): print(s,flush=True)
def vis(p,s,t=30000): p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=30000): p.locator(s).wait_for(state='hidden',timeout=t)
def wait(p,expr,t=30000): p.wait_for_function(expr,timeout=t)
def snap(p):
    return p.evaluate("""() => {const {player:q,run:r}=__sim;return {p:[q.x,q.y,q.z],heading:q.heading,riding:q.riding,speed:q.speed,blocked:q.bikeBlocked,run:r&&{kind:r.kind,next:r.next,t:r.t,started:r.started,route:r.route,target:r.target}}}""")
def run(p):
    p.goto(ROOT,wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',80000); p.locator('#btnPlay').click(timeout=20000); vis(p,'#hud'); hid(p,'#loading')
    world=p.evaluate("""() => {const n=__sim.scene.getObjectByName('East Campus sand volleyball net'),c=__sim.cyclists.list;const gaps=[];for(let i=0;i<c.length;i++)for(let j=i+1;j<c.length;j++)if(c[i].road===c[j].road&&c[i].dir===c[j].dir)gaps.push(Math.abs(c[i].t-c[j].t));return {net:n?.geometry.attributes.position.count,cyclists:c.length,gaps,finite:c.every(x=>Number.isFinite(x.t)&&Number.isFinite(x.v))}}""")
    assert world['net']>=80 and world['cyclists']>0 and world['finite'],world
    if world['gaps'] and min(world['gaps'])<2.39: log('Observed short cyclist gap; investigate: '+str(world['gaps']))
    log('PASS sand court net mesh and live cyclist state snapshot: '+str(world))
    p.keyboard.press('j'); vis(p,'#panel')
    p.locator('[data-start=bikeCircuit]').press('Enter',timeout=20000)
    vis(p,'#tracker')
    wait(p,"() => __sim.run?.kind==='bikeCircuit' && __sim.run.route.length===4")
    initial=snap(p); log('Actual circuit start '+str(initial))
    assert initial['run']['next']==0 and not initial['run']['started'] and initial['run']['t']==0
    route=initial['run']['route']; assert [x['ref'] for x in route]==['W79','W20','32','E14']
    assert all(math.isfinite(x[k]) for x in route for k in ('x','y','z'))
    assert math.hypot(initial['p'][0]-route[0]['x'],initial['p'][2]-route[0]['z'])<5,initial
    assert p.locator('#tTime').inner_text().strip().lower()=='ready'
    p.keyboard.press('m'); vis(p,'#mapView')
    p.locator('#mapSearch').fill('W20'); p.locator('#mapSearch').press('Enter'); vis(p,'#mapActions')
    assert p.locator('#mapTravel').is_disabled()
    assert 'disabled' in p.locator('#mapStatus').inner_text().lower()
    still=snap(p); assert math.hypot(still['p'][0]-initial['p'][0],still['p'][2]-initial['p'][2])<.05 and still['run']['next']==0,still
    p.keyboard.press('Escape'); hid(p,'#mapView')
    log('PASS circuit route, stationary Ready clock and disabled instant travel')
    try: wait(p,"() => document.querySelector('#promptText').textContent==='Ride the bike'",10000)
    except Exception:
        p.keyboard.press('b'); wait(p,"() => document.querySelector('#promptText').textContent==='Ride the bike'",15000)
    p.keyboard.press('e'); wait(p,"() => __sim.player.riding")
    mounted=snap(p); log('Mounted '+str(mounted))
    assert not mounted['run']['started'],mounted
    p.keyboard.down('w')
    try: wait(p,"() => __sim.run?.kind==='bikeCircuit' && __sim.run.next===1 && __sim.run.started && __sim.run.t>0",90000)
    finally: p.keyboard.up('w')
    progressed=snap(p); log('PASS real rider passed first checkpoint and clock running '+str(progressed))
    assert 'Stratton' in progressed['run']['target']['label']
    assert '1 of 4' in p.locator('#tProg').inner_text()
    p.keyboard.press('Backspace'); hid(p,'#tracker'); wait(p,"() => !__sim.run")
    p.keyboard.press('j'); vis(p,'#panel')
    assert 'Last attempt' in p.locator('.act').filter(has=p.locator('[data-start=bikeCircuit]')).inner_text()
    p.get_by_role('button',name='Retry Campus Bike Circuit').press('Enter',timeout=20000)
    vis(p,'#tracker'); wait(p,"() => __sim.run?.kind==='bikeCircuit' && !__sim.run.started && __sim.run.next===0")
    log('PASS quit, last attempt, and normal UI retry resets checkpoint and timer')
    p.keyboard.press('Backspace'); hid(p,'#tracker')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':480,'height':360}); errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            try:
                run(p); assert not errors,errors
            finally:
                log('Browser errors: '+str(errors)); b.close()
    finally:
        srv.terminate(); srv.wait(timeout=5)
