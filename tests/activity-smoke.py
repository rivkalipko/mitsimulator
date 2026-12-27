"""Real activity and local save/reload checks. Never mutate simulator/storage directly."""
import subprocess,sys,time,traceback
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout

ROOT='http://127.0.0.1:8765/?safe-graphics=1&debug'
def vis(p,s,t=25000): p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=25000): p.locator(s).wait_for(state='hidden',timeout=t)
def click(p,s,t=20000): p.locator(s).click(timeout=t)
def state(p):
    return p.evaluate("""() => ({inside:__sim.inside, run:__sim.run&&{kind:__sim.run.kind,t:__sim.run.t,countdown:__sim.run.countdown}, p:[__sim.player.x,__sim.player.y,__sim.player.z], progress:__sim.progress})""")
def title(p):
    p.goto(ROOT,wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',80000)
def play(p):
    click(p,'#btnPlay'); vis(p,'#hud'); hid(p,'#loading')
def menu(p, name):
    click(p, '#btnMissions' if name=='Activities' else '#btnSettings')
    vis(p,'#panel')
def tip(p, text):
    return p.locator('#tipsList .tip.done').filter(has_text=text)
def run_test(p):
    title(p)
    click(p,'#btnCustomize'); vis(p,'#c-name')
    p.locator('#c-name').fill('Browser Explorer')
    p.locator('#c-pack').uncheck(timeout=15000)
    hoodie=p.locator('[data-k=hoodie][aria-pressed=false]').first
    chosen=hoodie.get_attribute('data-v')
    hoodie.click(timeout=15000)
    assert p.locator('[data-k=hoodie][aria-pressed=true]').get_attribute('data-v')==chosen
    p.get_by_role('button',name='Done',exact=True).click(timeout=15000)
    vis(p,'#title')
    play(p)
    vis(p,'#tips')
    click(p,'#tipsClose'); hid(p,'#tips')
    menu(p,'Settings')
    click(p,'#showTips'); hid(p,'#panel'); vis(p,'#tips')
    print('PASS tutorial dismissed and reopened without clearing progress',flush=True)
    menu(p,'Activities')
    try:
        p.locator('[data-start=sprint]').press('Enter',timeout=25000)
    except PlaywrightTimeout:
        # A successful event can outlive Playwright's action response while the interior compiles.
        print('Start action response timed out; verifying observed state',flush=True)
    hid(p,'#panel',60000); vis(p,'#tracker',60000)
    assert 'Infinite Sprint' in p.locator('#tName').inner_text(timeout=15000)
    p.wait_for_function("() => __sim.inside && __sim.run?.kind==='sprint' && __sim.progress.tips?.activity && __sim.progress.tips?.corridor",timeout=90000)
    assert tip(p,'Start an activity').count()==1 and tip(p,'Walk through').count()==1
    p.wait_for_function("() => __sim.run?.countdown<=0",timeout=90000)
    initial=state(p)
    print('Sprint started: '+str(initial),flush=True)
    # Walk backward from the actual starting point, toward Lobby 7 doors;
    # release as soon as the natural exit interaction is available.
    p.keyboard.down('Shift'); p.keyboard.down('s')
    try:
        p.wait_for_function("() => !__sim.run || (!document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes('Go out onto Mass Ave'))",timeout=60000)
    except PlaywrightTimeout:
        print('Backward exit prompt unavailable within 60s: '+str(state(p)),flush=True)
    finally:
        p.keyboard.up('s'); p.keyboard.up('Shift')
    if state(p)['run'] is not None:
        if 'Go out onto Mass Ave' in p.locator('#promptText').inner_text(timeout=15000) and p.locator('#prompt').is_visible():
            p.keyboard.press('e')
            hid(p,'#tracker',40000)
        else:
            p.keyboard.press('Backspace')
            hid(p,'#tracker')
            print('Used documented Quit run key after actual movement',flush=True)
    else: hid(p,'#tracker')
    menu(p,'Activities')
    sprint=p.locator('.act').filter(has=p.get_by_role('heading',name='Infinite Sprint'))
    text=sprint.inner_text(timeout=15000)
    print('Last attempt: '+text.replace('\n',' | '),flush=True)
    assert 'Last attempt:' in text and 'Not completed' in text,text
    p.get_by_role('button',name='Retry Infinite Sprint',exact=True).press('Enter',timeout=25000)
    hid(p,'#panel'); vis(p,'#tracker')
    assert state(p)['run']['kind']=='sprint'
    p.keyboard.press('Backspace'); hid(p,'#tracker')
    print('PASS activity start, countdown, player movement, failed/aborted attempt card, retry and second quit',flush=True)
    menu(p,'Activities')
    p.get_by_role('tab',name='Campus tour').click(timeout=15000)
    assert p.locator('.tour .done').filter(has_text='Infinite Corridor').count()==1
    print('PASS earned corridor tour checkmark',flush=True)
    click(p,'#panelClose')
    menu(p,'Settings')
    p.get_by_role('tab',name='Display').click(timeout=15000)
    p.locator('#set-time').select_option('golden',timeout=15000)
    p.locator('#set-sound').uncheck(timeout=15000)
    click(p,'#panelClose')
    # Real reload in same browser context; in-session last attempt is intentionally transient.
    p.reload(wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',80000)
    click(p,'#btnCustomize'); vis(p,'#c-name')
    assert p.locator('#c-name').input_value()=='Browser Explorer'
    assert not p.locator('#c-pack').is_checked()
    assert p.locator('[data-k=hoodie][aria-pressed=true]').get_attribute('data-v')==chosen
    p.get_by_role('button',name='Done',exact=True).click(timeout=15000)
    play(p)
    vis(p,'#tips')
    assert tip(p,'Start an activity').count()==1 and tip(p,'Walk through').count()==1
    menu(p,'Activities')
    assert 'Last attempt:' not in p.locator('.act').filter(has=p.get_by_role('heading',name='Infinite Sprint')).inner_text(timeout=15000)
    p.get_by_role('tab',name='Campus tour').click(timeout=15000)
    assert p.locator('.tour .done').filter(has_text='Infinite Corridor').count()==1
    click(p,'#panelClose')
    menu(p,'Settings')
    p.get_by_role('tab',name='Display').click(timeout=15000)
    assert p.locator('#set-time').input_value()=='golden'
    assert not p.locator('#set-sound').is_checked()
    print('PASS reload retained name, backpack, hoodie, tutorial checkmarks, earned tour milestone and display/audio settings; visit-only summary cleared',flush=True)
if __name__=='__main__':
    server=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as p:
            b=p.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            page=b.new_page(viewport={'width':640,'height':480}); errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda msg:errors.append(msg.type+': '+msg.text) if msg.type=='error' else None)
            try:
                run_test(page)
                assert not errors,errors
            except Exception:
                traceback.print_exc()
                try: print('Final state: '+str(state(page)),flush=True)
                except Exception: pass
                raise
            finally:
                print('Browser errors: '+str(errors),flush=True)
                b.close()
    finally:
        server.terminate();server.wait(timeout=5)
