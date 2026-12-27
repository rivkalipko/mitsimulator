"""Diagnostic only: real CDP touch and keyboard input; passive DOM and player telemetry."""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright
ROOT='http://127.0.0.1:8765/?safe-graphics=1&debug'
def log(s): print(s,flush=True)
def wait(p,expr,t=45000): p.wait_for_function(expr,timeout=t)
def vis(p,s,t=45000): p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000): p.locator(s).wait_for(state='hidden',timeout=t)
def snap(p): return p.evaluate("() => {const q=__sim.player; return {x:q.x,z:q.z,v:Math.hypot(q.vx,q.vz),stick:getComputedStyle(document.querySelector('#stick')).display,run:document.querySelector('#tRun').classList.contains('on')}}")
def stop(p): wait(p,"() => Math.hypot(__sim.player.vx,__sim.player.vz)<.12",60000)
def boot(p):
    p.goto(ROOT,wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',90000); p.locator('#btnPlay').click(timeout=30000); vis(p,'#hud'); hid(p,'#loading')
def keyboard(p):
    boot(p); p.keyboard.down('w')
    try:
        wait(p,"() => Math.hypot(__sim.player.vx,__sim.player.vz)>.6",60000)
        log('Keyboard moving '+str(snap(p)))
        p.keyboard.press('Escape'); vis(p,'#panel'); stop(p)
        p.keyboard.press('Escape'); hid(p,'#panel')
        p.wait_for_timeout(3500)
        assert snap(p)['v']<.12,snap(p)
        log('PASS held W interrupted by pause, no motion on close before keyup '+str(snap(p)))
    finally: p.keyboard.up('w')
def touch(context,p):
    boot(p); c=context.new_cdp_session(p)
    def event(kind,pts): c.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':pts})
    def point(x,y): return {'x':x,'y':y,'id':1}
    def drag():
        event('touchStart',[point(105,320)])
        event('touchMove',[point(105,250)])
        wait(p,"() => getComputedStyle(document.querySelector('#stick')).display!=='none' && Math.hypot(__sim.player.vx,__sim.player.vz)>.6",60000)
    drag()
    log('Touch moving '+str(snap(p)))
    p.keyboard.press('m'); vis(p,'#mapView')
    assert snap(p)['stick']=='none',snap(p)
    stop(p)
    p.keyboard.press('Escape'); hid(p,'#mapView')
    # Still-held touch moves again after modal dismissal; capture has been logically released.
    event('touchMove',[point(105,230)])
    p.wait_for_timeout(3500); assert snap(p)['stick']=='none' and snap(p)['v']<.12,snap(p)
    event('touchEnd',[])
    log('PASS held touch interrupted by map; stale finger ignored after dismissal')
    drag()
    event('touchCancel',[])
    hid(p,'#stick'); stop(p)
    log('PASS native CDP touch cancellation clears joystick and stops player')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            errors=[]
            for mobile in [False,True]:
                c=b.new_context(viewport={'width':480,'height':420},has_touch=mobile,is_mobile=mobile)
                p=c.new_page(); p.on('pageerror',lambda e:errors.append(str(e))); p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
                try:
                    if mobile: touch(c,p)
                    else: keyboard(p)
                finally: c.close(); log('Browser errors: '+str(errors))
            b.close(); assert not errors,errors
    finally:
        srv.terminate(); srv.wait(timeout=5)
