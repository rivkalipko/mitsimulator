"""Diagnostic only: actual map travel, camera input and local photo export."""
import subprocess,sys,time,math,os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT='http://127.0.0.1:8765/?safe-graphics=1&debug'
def log(s): print(s,flush=True)
def vis(p,s,t=45000): p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000): p.locator(s).wait_for(state='hidden',timeout=t)
def camera(p):
    return p.evaluate("""() => {
      const s=__sim, c=s.camera, u=s.player, f=c.getWorldDirection(c.position.clone());
      return {x:c.position.x,y:c.position.y,z:c.position.z,dx:f.x,dy:f.y,dz:f.z,px:u.x,py:u.y,pz:u.z,yaw:s.cam.yaw,pitch:s.cam.pitch,sens:s.settings.sens};
    }""")
def look(p,x,z,y):
    # Translate angle into ordinary mouse drag; no game-state writes.
    for _ in range(4):
        c=camera(p); yaw=math.atan2(c['x']-x,c['z']-z)
        delta=(yaw-c['yaw']+math.pi)%(2*math.pi)-math.pi
        pitch=math.atan2(c['y']-y,math.hypot(c['x']-x,c['z']-z))
        dx=max(-580,min(580,-delta/(.0042*c['sens'])))
        dy=max(-130,min(130,(pitch-c['pitch'])/(.0036*c['sens'])))
        if abs(dx)<4 and abs(dy)<4: break
        box=p.locator('#gl').bounding_box()
        x0=box['width']/2-dx/2; y0=box['height']/2-dy/2
        p.mouse.move(x0,y0); p.mouse.down(button='right'); p.mouse.move(x0+dx,y0+dy,steps=3);p.mouse.up(button='right')
        p.wait_for_timeout(800)
def goto(p,x,z):
    p.keyboard.press('m'); vis(p,'#mapView')
    p.locator('#mapSearch').fill('Next House'); vis(p,'#mapResults')
    p.locator('#mapResults button').first.click(timeout=20000)
    state=p.evaluate('() => __photoMapRead()')
    log('Next House selected '+str(state))
    assert state['waypoint'] and ('next house' in (state['waypoint'].get('name') or '').lower()),state
    box=p.locator('#bigmap').bounding_box()
    xx=box['x']+box['width']/2+(x-state['cx'])*state['zoom']
    zz=box['y']+box['height']/2+(z-state['cz'])*state['zoom']
    assert 0<xx<box['width'] and 0<zz<box['height'],(xx,zz,box)
    # Click the actual map canvas at a point on the mapped courtyard.
    p.mouse.click(xx,zz)
    st=p.evaluate('() => __photoMapRead()'); log('Courtyard map click '+str(st))
    assert st['waypoint'] and math.hypot(st['waypoint']['x']-x,st['waypoint']['z']-z)<10,st
    p.locator('#mapTravel').click(timeout=30000); hid(p,'#mapView')
    p.wait_for_timeout(1000)
    c=camera(p); log('Actual player/camera '+str(c))
    assert math.hypot(c['px']-x,c['pz']-z)<10,c
    return c
def photo(p,filename):
    p.keyboard.press('p'); vis(p,'#photoTools'); hid(p,'#hud')
    p.locator('#photoCapture').click(timeout=30000); vis(p,'#photoSave',60000)
    info=p.evaluate("""async () => {
     const a=document.querySelector('#photoSave'); const blob=await (await fetch(a.href)).blob();
     const b=await createImageBitmap(blob), c=document.createElement('canvas'); c.width=b.width;c.height=b.height;
     const ctx=c.getContext('2d');ctx.drawImage(b,0,0);const d=ctx.getImageData(0,0,c.width,c.height).data;
     let colors=new Set(),min=255,max=0;for(let i=0;i<d.length;i+=44){colors.add(d[i]*65536+d[i+1]*256+d[i+2]);const v=(d[i]+d[i+1]+d[i+2])/3;min=Math.min(min,v);max=Math.max(max,v);}
     return {w:c.width,h:c.height,bytes:blob.size,colors:colors.size,range:max-min,local:a.href.startsWith('blob:')};
    }""")
    log('Rendered photo '+str(info)); assert info['local'] and info['bytes']>1000 and info['colors']>20,info
    with p.expect_download(timeout=30000) as dl:p.locator('#photoSave').click(timeout=30000)
    dl.value.save_as('next-photo/'+filename)
    with open('next-photo/'+filename,'rb') as f: assert f.read(8)==bytes.fromhex('89504e470d0a1a0a')
    p.keyboard.press('p'); hid(p,'#photoTools');vis(p,'#hud')
def run(p):
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    def route(r):
        u=urlparse(r.request.url)
        if u.hostname in ('127.0.0.1','localhost','cdn.jsdelivr.net','unpkg.com') or u.scheme=='blob':r.continue_()
        else:r.abort()
    p.route('**/*',route)
    p.goto(ROOT,wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=30000)
    p.locator('#set-time').select_option('noon');p.locator('#set-snow').select_option('off');p.locator('#set-rain').select_option('off')
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    goto(p,-783,529)
    p.keyboard.press('v');p.wait_for_timeout(500)
    group=p.evaluate("() => {let g=__sim.scene.getObjectByName('Next House courtyard'); return {name:g?.name,children:g?.children.length};}")
    log('Actual courtyard group '+str(group)); assert group.get('children',0)>0
    look(p,-779.3,533.3,1.2)
    c=camera(p); dist=math.hypot(c['x']+779.3,c['z']-533.3); dot=(((-779.3-c['x'])*c['dx']+(533.3-c['z'])*c['dz'])/max(.01,dist))
    log('Swing view camera telemetry '+str(c)+' dist '+str(dist)+' dot '+str(dot))
    log('HUD location '+p.locator('#locName').inner_text())
    photo(p,'next-house-swing.png')
    # Repeat from another mapped area to show grills/patio, if safely reachable.
    goto(p,-787,555)
    look(p,-786.49,561.41,1)
    c=camera(p);log('Patio camera telemetry '+str(c))
    log('HUD location '+p.locator('#locName').inner_text())
    photo(p,'next-house-patio.png')
    p.keyboard.press('j');vis(p,'#panel');p.get_by_role('tab',name='Brass Rats').click(timeout=20000)
    clue=p.locator('[data-rat-clue]').first; clue.click(timeout=20000)
    assert 'Clue revealed' in clue.inner_text(),clue.inner_text()
    log('Brass Rat journal clue revealed via UI')
    log('Page errors '+str(errors));assert not errors,errors
if __name__=='__main__':
    os.makedirs('next-photo',exist_ok=True)
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            c=b.new_context(viewport={'width':840,'height':600},accept_downloads=True)
            try:run(c.new_page())
            finally:c.close();b.close()
    finally:srv.terminate();srv.wait(timeout=5)
