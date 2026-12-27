"""Actual keyboard input, map travel and E through new Memorial Lobby entrance."""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
def cam(p):return p.evaluate("() => ({yaw:__sim.cam.yaw,pitch:__sim.cam.pitch,invert:__sim.settings.invertLookY})")
def held(p,key,axis,sign):
    a=cam(p)[axis];p.keyboard.down(key)
    try:p.wait_for_function("a => (window.__sim.cam[a.axis]-a.start)*a.sign>.07",arg={'axis':axis,'start':a,'sign':sign},timeout=35000)
    finally:p.keyboard.up(key)
    b=cam(p)[axis];log(key+' actual '+axis+' '+str(a)+' -> '+str(b))
    return b
def play(p):
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
def controls(p):
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel')
    p.get_by_role('tab',name='Controls').click(timeout=30000)
def closepanel(p):p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
def snap(p):
    return p.evaluate("""() => {const s=__sim,q=s.player,d=s.landmarks.lobby10;
       return {p:[q.x,q.y,q.z],inside:s.inside,door:[d.x,d.z,d.ux,d.uz],
        yaw:s.cam.yaw,onGround:q.onGround,grade:s.world.groundSurfaceAt(q.x,q.z),solid:!!s.world.solidAt(q.x,q.y+.9,q.z)};}""")
def run(p):
    url='http://127.0.0.1:8765/?safe-graphics=1&debug'
    p.goto(url,wait_until='domcontentloaded',timeout=30000);play(p)
    assert not cam(p)['invert']
    held(p,'u','yaw',1);held(p,'o','yaw',-1)
    held(p,'i','pitch',-1);held(p,'k','pitch',1)
    p.keyboard.press('x');p.wait_for_function("() => Math.abs(__sim.cam.pitch)<.001",timeout=30000)
    p.keyboard.press('j');vis(p,'#panel');assert p.get_by_role('tab',name='Activities').is_visible()
    closepanel(p)
    controls(p);p.locator('#invert-look').check(timeout=30000)
    assert cam(p)['invert']
    closepanel(p)
    held(p,'i','pitch',1);held(p,'k','pitch',-1)
    log('PASS U/O yaw, I/K pitch and inversion, X level, J Activities ground shortcut')
    p.reload(wait_until='domcontentloaded',timeout=30000);play(p)
    assert cam(p)['invert'];controls(p);assert p.locator('#invert-look').is_checked();closepanel(p)
    log('PASS inverted camera setting persisted actual page reload')
    meadow=p.evaluate("() => {const m=__sim.scene.getObjectByName('McDermott Court meadow, establishment-stage native drifts');return m&&{vertices:m.geometry.attributes.position.count,colors:m.geometry.attributes.color.count,visible:m.visible}}")
    log('Actual meadow mesh '+str(meadow));assert meadow and meadow['vertices']>0 and meadow['colors']==meadow['vertices']
    # Use the normal map landing for Great Dome/Lobby 10. Use only
    # real keyboard movement to reach the portico, not debug teleport.
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Great Dome',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').filter(has=p.get_by_text('10',exact=True)).first.click(timeout=30000)
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    v=snap(p);log('Actual Great Dome map travel '+str(v))
    # Keyboard steering toward the central threshold using read-only
    # debug positions. Walk in short bursts and read real player state.
    def walk_to(tx,tz,stop=1.1):
        for n in range(6):
            v=snap(p);dx,dz=tx-v['p'][0],tz-v['p'][2];distance=math.hypot(dx,dz)
            if distance<stop:return
            goal=math.atan2(-dx,-dz)
            delta=math.atan2(math.sin(goal-v['yaw']),math.cos(goal-v['yaw']))
            if abs(delta)>.08:
                key='u' if delta>0 else 'o'
                p.keyboard.down(key)
                try:p.wait_for_function("g => Math.abs(Math.atan2(Math.sin(g-__sim.cam.yaw),Math.cos(g-__sim.cam.yaw)))<.16",arg=goal,timeout=45000)
                finally:p.keyboard.up(key)
            p.keyboard.down('shift');p.keyboard.down('w')
            try:p.wait_for_function("a => Math.hypot(__sim.player.x-a.x,__sim.player.z-a.z)<a.distance",arg={'x':tx,'z':tz,'distance':max(stop,distance-3)},timeout=35000)
            finally:p.keyboard.up('w');p.keyboard.up('shift')
        log('Walk endpoint '+str(snap(p)))
    v=snap(p);dx,dz,ux,uz=v['door']
    # Stop 2m outside threshold, within the authored prompt range.
    walk_to(dx+ux*2,dz+uz*2)
    p.wait_for_function("() => !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes('Enter Memorial Lobby')",timeout=35000)
    p.keyboard.press('e');p.wait_for_function("() => __sim.inside && document.querySelector('#locName').textContent==='Lobby 10'",timeout=35000)
    inside=snap(p);log('Actual Memorial Lobby E entry '+str(inside));assert abs(inside['p'][0]-111)<.5 and abs(inside['p'][2]-9.75)<.5
    # Spawn heading looks inward. S backs toward the southern glazed door.
    p.keyboard.down('s')
    try:p.wait_for_function("() => !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes('Exit Memorial Lobby to Killian Court')",timeout=50000)
    finally:p.keyboard.up('s')
    p.keyboard.press('e');p.wait_for_function("() => !__sim.inside && document.querySelector('#locName').textContent==='Killian Court'",timeout=35000)
    outside=snap(p);log('Actual Memorial Lobby E exit '+str(outside))
    assert not outside['inside'] and not outside['solid'] and abs(outside['p'][1]-outside['grade'])<.4,outside
    log('PASS actual Killian Court to Lobby10 and back via E and real keyboard input')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':480,'height':360})
            pageerr=[];shadererr=[]
            p.on('pageerror',lambda e:pageerr.append(str(e)))
            p.on('console',lambda m:shadererr.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
            try:run(p);assert not pageerr and not shadererr,(pageerr,shadererr)
            finally:log('Page errors '+str(pageerr)+' shader errors '+str(shadererr));b.close()
    finally:srv.terminate();srv.wait(timeout=5)
