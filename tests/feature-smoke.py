"""Interactive browser regression checks; real clicks, keys and touch, no state mutation."""
import subprocess, sys, time, traceback
from playwright.sync_api import sync_playwright
from math import isfinite

ROOT = 'http://127.0.0.1:8765/'
def visible(page, selector):
    page.locator(selector).wait_for(state='visible', timeout=25000)
def hidden(page, selector):
    page.locator(selector).wait_for(state='hidden', timeout=25000)
def focused(page, selector):
    page.wait_for_function("(selector) => document.activeElement.matches(selector)", arg=selector, timeout=12000)
def inside_focus(page, selector):
    page.wait_for_function("(selector) => document.querySelector(selector).contains(document.activeElement)", arg=selector, timeout=12000)
def viewport_bounds(page, selector):
    rect = page.locator(selector).bounding_box(timeout=12000)
    view = page.viewport_size
    assert rect and rect['width'] > 0 and rect['height'] > 0, selector
    assert rect['x'] >= -1 and rect['y'] >= -1, (selector,rect)
    assert rect['x'] + rect['width'] <= view['width'] + 1, (selector,rect)
    assert rect['y'] + rect['height'] <= view['height'] + 1, (selector,rect)
def startup(page, mobile=False):
    page.goto(ROOT + '?safe-graphics=1&debug', wait_until='domcontentloaded', timeout=30000)
    visible(page, '#title')
    play=page.locator('#btnPlay')
    (play.tap if mobile else play.click)(timeout=20000)
    visible(page, '#hud')
    hidden(page,'#loading')
def camera(page):
    # Read-only observation of the published debug view. No app state is changed.
    return page.evaluate("() => ({y:__sim.camera.position.y, yaw:__sim.camera.rotation.y, pitch:__sim.camera.rotation.x, player:[__sim.player.x,__sim.player.y,__sim.player.z]})")

def desktop(page):
    startup(page)
    # Click opener and verify exact focus restoration after search selection.
    page.locator('#btnMap').click(timeout=20000)
    visible(page,'#mapView'); focused(page,'#bigmap')
    page.keyboard.press('Shift+Tab')
    inside_focus(page,'#mapView')
    page.keyboard.press('Tab')
    focused(page,'#bigmap')
    page.keyboard.press('Tab')
    focused(page,'#mapSearch')
    page.keyboard.type('Great Dome')
    visible(page,'#mapResults')
    result=page.locator('#mapResults [role=option]').first
    assert 'Great Dome' in result.inner_text(timeout=12000), result.inner_text()
    assert page.locator('#mapSearch').get_attribute('aria-expanded') == 'true'
    page.keyboard.press('ArrowDown')
    assert page.locator('#mapSearch').get_attribute('aria-activedescendant')
    page.keyboard.press('Enter')
    hidden(page,'#mapResults'); focused(page,'#bigmap')
    visible(page,'#mapActions')
    assert 'Great Dome' in page.locator('#mapStatus').inner_text(timeout=12000)
    assert page.locator('#mapTravel').is_enabled(timeout=12000)
    page.keyboard.press('Escape')
    hidden(page,'#mapView'); focused(page,'#btnMap')
    visible(page,'#waypointGuide')
    assert 'Great Dome' in page.locator('#waypointGuide .wp-name').inner_text(timeout=12000)
    print('PASS desktop waypoint search/keyboard select, map focus wrap+restore, persistent walking guide', flush=True)
    page.keyboard.press('m')
    visible(page,'#mapView')
    assert 'Great Dome' in page.locator('#mapStatus').inner_text(timeout=12000)
    page.keyboard.press('m')
    hidden(page,'#mapView')
    # Keyboard flight: waypoint changes to flight HUD, elevation and look move.
    page.keyboard.press('c')
    visible(page,'#flight'); hidden(page,'#hud'); visible(page,'#flightWaypointGuide')
    baseline=camera(page)
    page.keyboard.down('Space')
    try:
        page.wait_for_function("y => __sim.camera.position.y > y + 0.8", arg=baseline['y'], timeout=15000)
    finally:
        page.keyboard.up('Space')
    page.keyboard.down('j')
    try:
        page.wait_for_function("yaw => Math.abs(__sim.camera.rotation.y-yaw) > 0.08", arg=baseline['yaw'], timeout=15000)
    finally:
        page.keyboard.up('j')
    page.keyboard.press('x')
    page.wait_for_function("() => Math.abs(__sim.camera.rotation.x) < 0.02",timeout=15000)
    assert all(isfinite(i) for i in camera(page)['player'])
    assert camera(page)['player'] == baseline['player'], (camera(page),baseline)
    page.keyboard.press('c'); hidden(page,'#flight'); visible(page,'#hud')
    focused(page,'#gl'); visible(page,'#waypointGuide')
    print('PASS flight activation, ascent, keyboard yaw, level, player unchanged, exit',flush=True)
    # Settings modal focus, selected tab, display setting and escape return.
    page.locator('#btnSettings').click(timeout=20000)
    visible(page,'#panel')
    focused(page,'#panelTabs [aria-selected=true]')
    page.locator('#panelTabs').get_by_role('tab',name='Display').click(timeout=15000)
    visible(page,'#set-time')
    page.locator('#set-time').select_option('golden')
    assert page.locator('#set-time').input_value() == 'golden'
    page.keyboard.press('Escape')
    hidden(page,'#panel'); focused(page,'#btnSettings')
    print('PASS settings modal, Display tab selection, time setting, focus restoration',flush=True)

def mobile(page):
    startup(page, True)
    visible(page,'#touch')
    for s in ('#btnMap','#btnSettings','#tJump','#tAct'):
        viewport_bounds(page,s)
    page.locator('#btnMap').tap(timeout=20000)
    visible(page,'#mapView')
    for s in ('#mapSearch','#mapClose','#mapHome'):
        viewport_bounds(page,s)
    assert page.evaluate("() => document.activeElement.id !== 'mapSearch'"), 'map opened mobile keyboard'
    page.locator('#mapSearch').tap(timeout=15000)
    page.locator('#mapSearch').fill('Great Dome')
    visible(page,'#mapResults')
    page.locator('#mapResults [role=option]').first.tap(timeout=15000)
    visible(page,'#mapActions')
    assert 'Great Dome' in page.locator('#mapStatus').inner_text(timeout=12000)
    assert page.evaluate("() => document.activeElement.id !== 'mapSearch'")
    for s in ('#mapTravel','#mapClear'):
        viewport_bounds(page,s)
    page.locator('#mapClose').tap(timeout=15000); hidden(page,'#mapView')
    visible(page,'#waypointGuide')
    page.locator('#btnSettings').tap(timeout=15000); visible(page,'#panel')
    page.locator('#panelFoot').get_by_role('button',name='Fly camera').tap(timeout=15000)
    visible(page,'#flight'); hidden(page,'#hud')
    for s in ('#flyUp','#flyDown','#flyFast','#exitFlight'):
        viewport_bounds(page,s)
    page.locator('#flyFast').tap(timeout=15000)
    assert page.locator('#flyFast').get_attribute('aria-pressed') == 'true'
    page.locator('#exitFlight').tap(timeout=15000)
    hidden(page,'#flight'); visible(page,'#hud')
    print('PASS compact touch viewport, map/search/selection, no unsolicited text focus, flight buttons + exit',flush=True)

if __name__ == '__main__':
    server=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    failures=[]
    try:
        time.sleep(1)
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            for mode, task, options in [('desktop',desktop,{'viewport':{'width':800,'height':600}}),('mobile',mobile,{'viewport':{'width':390,'height':844},'has_touch':True,'is_mobile':True,'device_scale_factor':1})]:
                context=browser.new_context(**options)
                page=context.new_page(); errors=[]
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('console',lambda msg:errors.append(msg.type+': '+msg.text) if msg.type=='error' else None)
                try:
                    task(page)
                    if errors: raise RuntimeError('Browser errors: '+str(errors))
                    print(mode+' PASS',flush=True)
                except Exception as e:
                    failures.append(mode); print(mode+' FAIL: '+str(e),flush=True); traceback.print_exc()
                    try:
                        print('active focus: '+str(page.evaluate("() => document.activeElement.outerHTML.slice(0,200)")),flush=True)
                    except Exception: pass
                finally:
                    print(mode+' errors: '+str(errors),flush=True)
                    try: page.screenshot(path=mode+'-features.png',timeout=5000)
                    except Exception: pass
                    context.close()
            browser.close()
    finally:
        server.terminate(); server.wait(timeout=5)
    assert not failures, failures
