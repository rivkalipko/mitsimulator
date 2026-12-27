"""Diagnostic only. Real UI and keyboard input; inspect live state read-only."""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright
ROOT='http://127.0.0.1:8765/?safe-graphics=1&debug'
def log(s): print(s,flush=True)
def vis(p,s,t=30000): p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=30000): p.locator(s).wait_for(state='hidden',timeout=t)
def wait(p,expr,t=30000): p.wait_for_function(expr,timeout=t)
def snap(p):
    return p.evaluate("""() => {const {player:q,run:r}=__sim;return {p:[q.x,q.y,q.z],heading:q.heading,yaw:__sim.cam.yaw,riding:q.riding,speed:q.speed,blocked:q.bikeBlocked,run:r&&{kind:r.kind,next:r.next,t:r.t,started:r.started,route:r.route,target:r.target}}}""")
def run(p):
    p.add_init_script("""(() => {const orig=CanvasRenderingContext2D.prototype.fillText; const rec=[]; Object.defineProperty(window,'__mapNumbers',{value:rec}); CanvasRenderingContext2D.prototype.fillText=function(t,...args){if(this.canvas.id==='bigmap' && /^[1-4]$/.test(String(t)) && /700/.test(this.font)){rec.push([String(t),String(this.fillStyle)]); if(rec.length>1000) rec.shift();} return orig.call(this,t,...args)}})()""")
    p.goto(ROOT,wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',80000); p.locator('#btnPlay').click(timeout=20000); vis(p,'#hud'); hid(p,'#loading')
    p.keyboard.press('j'); vis(p,'#panel')
    p.locator('[data-start=bikeCircuit]').press('Enter',timeout=20000)
    vis(p,'#tracker')
    wait(p,"() => __sim.run?.kind==='bikeCircuit' && __sim.run.route.length===4")
    initial=snap(p); log('Actual circuit start '+str(initial))
    assert initial['run']['next']==0 and not initial['run']['started'] and initial['run']['t']==0
    route=initial['run']['route']; assert [x['ref'] for x in route]==['W79','W20','32','E14']
    assert all(math.isfinite(x[k]) for x in route for k in ('x','y','z'))
    assert math.hypot(initial['p'][0]-route[0]['x'],initial['p'][2]-route[0]['z'])<5,initial
    wait(p,"() => document.querySelector('#tTime').textContent.trim().toLowerCase()==='ready'",20000)
    log('Ready tracker after first update')
    p.keyboard.press('m'); vis(p,'#mapView')
    legend=p.locator('#mapStatus').inner_text()
    assert 'Numbers show order' in legend and 'Gold = next' in legend,legend
    for _ in range(4): p.locator('#mapMinus').click(timeout=20000)
    nums=p.evaluate("() => __mapNumbers.slice(-100)")
    log('Actual canvas number draw samples '+str(nums))
    log('Visible numbered checkpoint draws: '+str(sorted(set(n for n,c in nums if n in ["2","3","4"]))))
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
    wait(p,"() => document.querySelector('#tProg').textContent.toLowerCase().includes('1 of 4')",20000)
    wait(p,"() => /\\d+ m direct/.test(document.querySelector('#tProg').textContent) && document.querySelector('#tProg').textContent.includes('(view)')",20000)
    log('PASS live directional tracker '+p.locator('#tProg').inner_text())
    p.keyboard.press('m'); vis(p,'#mapView')
    log('After first checkpoint legend '+p.locator('#mapStatus').inner_text())
    assert '1 of 4' in p.locator('#mapStatus').inner_text()
    p.keyboard.press('Escape'); hid(p,'#mapView')
    # Choose normal movement keys from live camera-relative direction. This is real input,
    # no direct player/camera/clock state mutation or map travel.
    start_dist=math.hypot(progressed['run']['target']['x']-progressed['p'][0],progressed['run']['target']['z']-progressed['p'][2])
    nearest=start_dist
    choices=[('w',),('w','d'),('d',),('s','d'),('s',),('s','a'),('a',),('w','a')]
    deadline=time.monotonic()+75
    while time.monotonic()<deadline:
        q=snap(p); r=q['run']
        if not r or r['next']>=2: break
        dx=r['target']['x']-q['p'][0]; dz=r['target']['z']-q['p'][2]
        dist=math.hypot(dx,dz); nearest=min(nearest,dist)
        yaw=q['yaw']; f=-math.sin(yaw)*dx-math.cos(yaw)*dz; side=math.cos(yaw)*dx-math.sin(yaw)*dz
        choice=choices[round(math.atan2(side,f)/(math.pi/4))%8]
        for key in choice: p.keyboard.down(key)
        p.keyboard.down('Shift')
        try: p.wait_for_timeout(600)
        finally:
            for key in choice: p.keyboard.up(key)
            p.keyboard.up('Shift')
    q=snap(p); log('Bounded real ride toward checkpoint 2: initial distance '+str(start_dist)+', nearest '+str(nearest)+', final '+str(q))
    if not q['run']: log('Circuit ended naturally; full route not assumed'); return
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
