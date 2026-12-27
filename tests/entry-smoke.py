"""Real browser map travel and modeled entrance interactions."""
import subprocess, sys, time, traceback
from math import hypot, isfinite
from playwright.sync_api import sync_playwright

def visible(page,s,t=25000): page.locator(s).wait_for(state='visible',timeout=t)
def hidden(page,s): page.locator(s).wait_for(state='hidden',timeout=25000)
def snap(page):
    return page.evaluate("""() => {
      const s=__sim, p=s.player, w=s.world, a=w.bcsAtrium;
      return {inside:s.inside, atrium:a.contains(p), p:[p.x,p.y,p.z], swimming:p.swimming,
              ground:w.groundAt(p.x,p.z,p.y), solid:!!w.solidAt(p.x,p.y+.9,p.z),
              lobby:{x:s.landmarks.lobby7.x,z:s.landmarks.lobby7.z},
              door:{x:a.entrance.x,z:a.entrance.z,level:a.entrance.level},
              markers:s.scene.getObjectsByProperty('name','Lobby 7 engraved address marker').length};
    }""")
def run(page, entry):
    page.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    visible(page,'#title',80000)
    page.locator('#btnPlay').click(timeout=20000)
    visible(page,'#hud'); hidden(page,'#loading')
    lobby=entry=='lobby'
    name,ref,expected=('Lobby 7','7','Enter Lobby 7') if lobby else ('46','46','Enter the Building 46 atrium')
    page.locator('#btnMap').click(timeout=20000)
    visible(page,'#mapView')
    page.locator('#mapSearch').fill(name,timeout=15000)
    visible(page,'#mapResults')
    option=page.locator('#mapResults [role=option]').filter(has=page.get_by_text(ref,exact=True)).first
    print('Selecting '+option.inner_text(timeout=15000),flush=True)
    option.click(timeout=20000)
    visible(page,'#mapActions')
    status=page.locator('#mapStatus').inner_text(timeout=15000)
    print('Map status '+name+': '+status,flush=True)
    assert 'Use Action / E' in status and ('Infinite Corridor' if lobby else expected) in status,status
    assert page.locator('#mapTravel').is_enabled(timeout=12000)
    page.locator('#mapTravel').click(timeout=20000)
    hidden(page,'#mapView')
    page.wait_for_function("expected => !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes(expected)",arg=expected,timeout=25000)
    s=snap(page)
    print('Arrived '+name+': '+str(s),flush=True)
    assert not s['inside'] and not s['swimming'] and not s['solid'],s
    assert all(isfinite(x) for x in s['p']),s
    assert abs(s['p'][1]-s['ground']) < .3,s
    if lobby:
        assert hypot(s['p'][0]-s['lobby']['x'],s['p'][2]-s['lobby']['z'])<4.5 and s['p'][1]<3,s
        assert s['markers']==2,s
        try:
            page.screenshot(path='lobby-arrival.png',timeout=7000)
            print('Lobby entrance screenshot saved',flush=True)
        except Exception as e: print('Lobby screenshot unavailable: '+str(e).splitlines()[0],flush=True)
        page.keyboard.press('e')
        page.wait_for_function("() => __sim.inside === true",timeout=25000)
        page.wait_for_function("() => document.querySelector('#locName').textContent === 'Lobby 7'",timeout=25000)
        print('PASS Lobby 7 instant travel, safe landing, exact interaction and actual Infinite Corridor entry; two marker meshes present',flush=True)
    else:
        assert hypot(s['p'][0]-s['door']['x'],s['p'][2]-s['door']['z'])<3.35 and abs(s['p'][1]-s['door']['level'])<.7,s
        assert not s['atrium'],s
        page.keyboard.press('e')
        page.wait_for_function("() => __sim.world.bcsAtrium.contains(__sim.player)",timeout=25000)
        page.wait_for_function("() => document.querySelector('#locSub').textContent.includes('Atrium')",timeout=25000)
        print('PASS Building 46 instant travel, safe landing, actual atrium interaction and interior location',flush=True)
if __name__=='__main__':
    server=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    failures=[]
    try:
        time.sleep(1)
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            for entry in ('lobby','atrium'):
                ctx=browser.new_context(viewport={'width':800,'height':600})
                page=ctx.new_page(); errors=[]
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('console',lambda msg:errors.append(msg.type+': '+msg.text) if msg.type=='error' else None)
                try:
                    run(page,entry)
                    assert not errors,errors
                except Exception as e:
                    failures.append(entry); print(entry+' FAIL: '+str(e),flush=True); traceback.print_exc()
                    try: print('Final state: '+str(snap(page)),flush=True)
                    except Exception: pass
                finally:
                    print(entry+' errors: '+str(errors),flush=True)
                    ctx.close()
            browser.close()
    finally:
        server.terminate(); server.wait(timeout=5)
    assert not failures,failures
