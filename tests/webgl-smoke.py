# Standalone browser smoke: `python -m pip install playwright==1.51.0`,
# `python -m playwright install chromium`, `python tests/webgl-smoke.py`.
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

def launch_server():
    return subprocess.Popen(
        [sys.executable, '-m', 'http.server', '8765', '--bind', '127.0.0.1'],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

def run(browser):
    results = {}
    startup = {}
    for mode in ('normal','safe','forced-loss'):
        context = browser.new_context(viewport={'width':800,'height':600})
        if mode == 'forced-loss':
            context.add_init_script("""(() => {
              if (new URLSearchParams(location.search).get('safe-graphics') === '1') return;
              const proto = WebGL2RenderingContext.prototype;
              const fenceSync = proto.fenceSync;
              let injected = false;
              proto.fenceSync = function (...args) {
                if (!injected) {
                  const extension = this.getExtension('WEBGL_lose_context');
                  if (extension) {
                    injected = true;
                    console.info('TEST: forcing context loss immediately before first-frame GPU fence');
                    extension.loseContext();
                  }
                }
                return fenceSync.apply(this, args);
              };
            })()""")
        page = context.new_page()
        errors = []
        logs = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda msg: logs.append(msg.type + ': ' + msg.text) if msg.type in ('error','warning') or msg.text.startswith('TEST:') else None)
        suffix = '?safe-graphics=1' if mode == 'safe' else ''
        page.goto('http://127.0.0.1:8765/' + suffix, wait_until='domcontentloaded', timeout=30000)
        try:
            if mode == 'forced-loss':
                page.wait_for_url('**/?safe-graphics=1', timeout=80000)
            page.wait_for_function("""() => !document.getElementById('title').hidden ||
               !document.getElementById('loadRetry').hidden""", timeout=80000)
            title = page.locator('#title').is_visible()
            print(mode + ' reached title: ' + str(title), flush=True)
            if title:
                click_started = time.monotonic()
                page.locator('#btnPlay').click(timeout=12000)
                page.locator('#hud').wait_for(state='visible',timeout=12000)
                print(mode + ' reached HUD after %.2fs' % (time.monotonic()-click_started), flush=True)
                startup[mode] = True
                page.wait_for_timeout(1200)
                if not page.locator('#hud').is_visible() or page.locator('#loading').is_visible():
                    raise RuntimeError('HUD did not remain visible')
                # Browser-level interaction, not an assertion only about static markup.
                page.keyboard.press('m')
                page.locator('#mapView').wait_for(state='visible',timeout=25000)
                page.keyboard.press('Escape')
                page.locator('#mapView').wait_for(state='hidden',timeout=25000)
            results[mode] = title
        except Exception as e:
            print(mode + ' error: ' + str(e), flush=True)
            results[mode] = False
        finally:
            try:
                print(mode + ' load text: ' + page.locator('#loadText').text_content(timeout=4000), flush=True)
                print(mode + ' final URL: ' + page.url, flush=True)
            except Exception:
                pass
            print(mode + ' page errors: ' + str(errors[:20]), flush=True)
            print(mode + ' console warnings/errors: ' + str(logs[-20:]), flush=True)
            try:
                page.screenshot(path=mode + '-startup.png',timeout=5000)
            except Exception:
                pass
            context.close()
    print('STARTUP: ' + str(startup), flush=True)
    print('MAP RESULTS: ' + str(results), flush=True)
    assert startup.get('safe') and startup.get('forced-loss') and startup.get('normal'), 'All three modes must reach Play HUD'
    assert results.get('safe') or results.get('forced-loss'), 'At least one low graphics flow must open and close the Map'
    if not results.get('normal'):
        print('Normal software-rendered gameplay responsiveness is advisory only; real GPU verification remains necessary.', flush=True)

if __name__ == '__main__':
    server = launch_server()
    try:
        time.sleep(1)
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            try: run(browser)
            finally: browser.close()
    finally:
        server.terminate()
        server.wait(timeout=5)
