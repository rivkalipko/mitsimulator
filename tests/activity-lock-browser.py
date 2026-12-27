"""Exact review candidate. Actual keyboard/map controls only; read-only debug snapshots."""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
def snap(p):return p.evaluate("""() => {const s=__sim,q=s.player,r=s.run; return {p:[q.x,q.y,q.z],kind:r?.kind??null,t:r?.t??null,countdown:r?.countdown??null,got:r?.got??null,best:s.progress.best.smoot}}""")
def activities(p):
    p.locator('#btnMissions').click(timeout=30000);vis(p,'#panel')
    p.get_by_role('tab',name='Activities').click(timeout=30000)
def run(p):
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    activities(p);p.locator('[data-start=food]').click(timeout=30000);vis(p,'#tracker')
    p.wait_for_function("() => __sim.run?.kind==='food'&&__sim.run.target",timeout=30000)
    food=snap(p);log('Actual Food Run start '+str(food))
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    assert not p.locator('#mapTravel').is_enabled()
    p.locator('#mapSearch').fill('Lobby 7',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').filter(has=p.get_by_text('7',exact=True)).first.click(timeout=30000)
    vis(p,'#mapActions')
    status=p.locator('#mapStatus').inner_text(timeout=20000);log('Marked destination with Food Run active: '+status)
    assert 'Instant travel disabled during timed activities' in status,status
    assert not p.locator('#mapTravel').is_enabled()
    after=snap(p);assert after['kind']=='food' and after['got']==food['got'] and math.hypot(after['p'][0]-food['p'][0],after['p'][2]-food['p'][2])<1.5,(food,after)
    p.locator('#mapClose').click(timeout=30000);hid(p,'#mapView')
    activities(p);p.get_by_role('button',name='Quit current run').click(timeout=30000)
    p.wait_for_function("() => __sim.run===null",timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    assert p.locator('#mapTravel').is_enabled()
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.wait_for_function("() => !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes('Enter Lobby 7')",timeout=30000)
    log('PASS timed Food Run blocks travel while selecting waypoint; quitting unlocks same waypoint and actual Lobby 7 travel')
    activities(p);p.locator('[data-start=smoot]').click(timeout=30000);hid(p,'#panel')
    p.wait_for_function("() => !document.querySelector('#prompt').hidden && /Smoot the Bridge/i.test(document.querySelector('#promptText').textContent)",timeout=45000)
    p.keyboard.press('e');p.wait_for_function("() => __sim.run?.kind==='smoot'&&__sim.run.countdown>0",timeout=30000)
    start=snap(p);assert start['t']==0 and start['countdown']>0,start
    log('Bridge actual countdown '+str(start))
    p.keyboard.down('w')
    try:
      p.wait_for_function("() => __sim.run?.kind==='smoot'&&__sim.run.countdown<=0&&__sim.run.t>.1",timeout=90000)
      current=snap(p);log('Bridge timer running '+str(current))
      assert current['t']>0,current
    finally:p.keyboard.up('w')
    log('Bridge tracker '+p.locator('#tProg').inner_text(timeout=20000))
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    assert not p.locator('#mapTravel').is_enabled()
    p.locator('#mapClose').click(timeout=30000);hid(p,'#mapView')
    p.keyboard.press('Backspace');p.wait_for_function("() => __sim.run===null",timeout=30000)
    result=snap(p);assert result.get('best')==start.get('best'),result
    log('PASS actual Bridge countdown, timer, lock and quit; full crossing not attempted in software rendering')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':640,'height':360})
            pageerr=[];shadererr=[]
            p.on('pageerror',lambda e:pageerr.append(str(e)))
            p.on('console',lambda m:shadererr.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
            try:run(p);assert not pageerr and not shadererr,(pageerr,shadererr)
            finally:log('Page errors '+str(pageerr)+' shader errors '+str(shadererr));b.close()
    finally:srv.terminate();srv.wait(timeout=5)
