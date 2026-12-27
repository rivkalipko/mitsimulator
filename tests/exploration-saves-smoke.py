"""Real UI exploration and save regression. Diagnostic only; no state mutation."""
import subprocess,sys,time,traceback
from playwright.sync_api import sync_playwright

ROOT='http://127.0.0.1:8765/?safe-graphics=1&debug'
def vis(p,s,t=30000): p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=30000): p.locator(s).wait_for(state='hidden',timeout=t)
def click(p,s,t=20000): p.locator(s).click(timeout=t)
def title(p):
    p.goto(ROOT,wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',80000)
def play(p):
    click(p,'#btnPlay'); vis(p,'#hud'); hid(p,'#loading')
def menu(p,key):
    p.keyboard.press(key); vis(p,'#panel')
def tour(p):
    menu(p,'j')
    p.get_by_role('tab',name='Campus tour').click(timeout=20000)
    vis(p,'.tour-progress')
def settings(p):
    menu(p,'Escape')
    p.get_by_role('tab',name='Display').click(timeout=20000)
def log(s): print(s,flush=True)

def run_test(p):
    title(p)
    click(p,'#btnCustomize'); vis(p,'#c-name')
    p.locator('#c-name').fill('Browser Explorer')
    p.locator('#c-pack').uncheck()
    p.get_by_role('button',name='Done',exact=True).click()
    play(p)
    p.keyboard.press('m'); vis(p,'#mapView')
    opts=p.locator('#mapDiscover option').evaluate_all('(els)=>els.map(el=>el.value)')
    assert set(['icons','interiors','athletics','outdoors','housing']).issubset(opts),opts
    p.locator('#mapDiscover').select_option('interiors')
    vis(p,'#mapDiscoverResults')
    assert p.locator('#mapDiscoverResults button').count()==2
    p.get_by_role('button',name='Infinite Corridor via Lobby 7',exact=True).click(timeout=20000)
    hid(p,'#mapDiscoverResults')
    assert p.locator('#mapDiscover').input_value()==''
    vis(p,'#mapActions')
    assert p.locator('#mapTravel').is_enabled()
    log('PASS category choices, exact modeled interior suggestions, selection reset and safe waypoint')
    p.keyboard.press('Escape'); hid(p,'#mapView')
    tour(p)
    assert p.locator('.tour-stop').count()==15
    assert p.locator('.tour-progress').get_attribute('max')=='15'
    row=p.locator('.tour-stop').filter(has_text='Great Dome').filter(has=p.locator('[data-tour-mark=dome]'))
    assert 'outdoor approach' in row.inner_text().lower()
    row.locator('[data-tour-mark=dome]').click(timeout=20000)
    vis(p,'#mapView'); vis(p,'#mapActions'); hid(p,'#panel')
    assert p.locator('#mapTravel').is_enabled()
    log('PASS 15-stop tour and actual outdoor approach marked on map')
    p.keyboard.press('Escape'); hid(p,'#mapView')
    settings(p)
    p.locator('#set-time').select_option('golden')
    p.locator('#set-sound').uncheck()
    click(p,'#panelClose')
    p.reload(wait_until='domcontentloaded',timeout=30000); vis(p,'#title',80000)
    click(p,'#btnCustomize'); vis(p,'#c-name')
    assert p.locator('#c-name').input_value()=='Browser Explorer'
    assert not p.locator('#c-pack').is_checked()
    p.get_by_role('button',name='Done',exact=True).click()
    play(p)
    settings(p)
    assert p.locator('#set-time').input_value()=='golden'
    assert not p.locator('#set-sound').is_checked()
    click(p,'#panelClose')
    log('PASS real reload persisted name, backpack, time and audio preferences')
    menu(p,'j')
    p.locator('[data-start=food]').press('Enter',timeout=20000)
    vis(p,'#tracker')
    assert 'free food run' in p.locator('#tName').inner_text().lower()
    p.wait_for_function("() => __sim.run?.kind==='food'",timeout=25000)
    p.keyboard.press('Backspace'); hid(p,'#tracker')
    menu(p,'j')
    card=p.locator('.act').filter(has=p.get_by_role('heading',name='Free Food Run'))
    txt=card.inner_text().lower()
    assert 'last attempt:' in txt and 'not completed' in txt,txt
    p.get_by_role('button',name='Retry Free Food Run',exact=True).press('Enter',timeout=20000)
    vis(p,'#tracker'); p.wait_for_function("() => __sim.run?.kind==='food'",timeout=25000)
    p.keyboard.press('Backspace'); hid(p,'#tracker')
    log('PASS real outdoor activity start, quit, last-attempt card and retry')
    p.reload(wait_until='domcontentloaded',timeout=30000); vis(p,'#title',80000)
    play(p); menu(p,'j')
    assert 'last attempt:' not in p.locator('.act').filter(has=p.get_by_role('heading',name='Free Food Run')).inner_text().lower()
    log('PASS session-only result clears after real reload')
if __name__=='__main__':
    server=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as p:
            b=p.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            page=b.new_page(viewport={'width':800,'height':600}); errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m:errors.append(m.type+': '+m.text) if m.type=='error' else None)
            try:
                run_test(page)
                assert not errors,errors
            except Exception:
                traceback.print_exc()
                raise
            finally:
                log('Browser errors: '+str(errors)); b.close()
    finally:
        server.terminate(); server.wait(timeout=5)
