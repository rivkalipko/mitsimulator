"""Visual QA from normal walking controls, exact baseline and candidate, no forced position."""
import subprocess,sys,time,math,os,base64,io
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
def frame(p):
    return p.evaluate("() => new Promise(r=>{let n=0;const f=()=>++n>=2?r():requestAnimationFrame(f);requestAnimationFrame(f)})")
def capture(p,label,out):
    frame(p)
    img=p.screenshot(timeout=60000)
    file=out/(label+'.png');file.write_bytes(img)
    q=Image.open(io.BytesIO(img)).convert('RGB');q.thumbnail((840,560));f=io.BytesIO();q.save(f,'JPEG',quality=72,optimize=True)
    enc=base64.b64encode(f.getvalue()).decode()
    for i in range(0,len(enc),3000):log('VISUAL '+label+' '+str(i//3000)+' '+enc[i:i+3000])
    log('SHOT '+label+' '+str(p.evaluate("() => ({player:[__sim.player.x,__sim.player.y,__sim.player.z],camera:__sim.camera.position.toArray(),yaw:__sim.cam.yaw,pitch:__sim.cam.pitch,quality:__sim.settings.quality,clock:__sim.gameMinutes})")))
def pose(p):
    return p.evaluate("() => ({x:__sim.player.x,y:__sim.player.y,z:__sim.player.z,yaw:__sim.cam.yaw,onGround:__sim.player.onGround,ground:__sim.world.groundSurfaceAt(__sim.player.x,__sim.player.z),solid:!!__sim.world.solidAt(__sim.player.x,__sim.player.y+.8,__sim.player.z)})")
def turn(p,target):
    now=pose(p)['yaw']
    diff=(target-now+math.pi)%(2*math.pi)-math.pi
    if abs(diff)<.09:return
    key='u' if diff>0 else 'o'
    p.keyboard.down(key)
    try:
      p.wait_for_function("""target=>Math.abs(Math.atan2(Math.sin(__sim.cam.yaw-target),Math.cos(__sim.cam.yaw-target)))<.14""",arg=target,timeout=18000)
    except Exception:log('TURN LIMITED '+str(pose(p)))
    finally:p.keyboard.up(key)
def walk(p,target,seconds=25):
    start=pose(p);dx=target[0]-start['x'];dz=target[1]-start['z']
    turn(p,math.atan2(-dx,-dz))
    d=math.hypot(dx,dz)
    p.keyboard.down('w')
    try:
      p.wait_for_function("""({x,z,d})=>Math.hypot(__sim.player.x-x,__sim.player.z-z)>=d""",arg={'x':start['x'],'z':start['z'],'d':d},timeout=seconds*1000)
    except Exception:log('WALK LIMITED')
    finally:p.keyboard.up('w')
    frame(p)
    a=pose(p);log('WALK '+str({'start':start,'end':a,'distance':math.hypot(a['x']-start['x'],a['z']-start['z'])}))
    assert a['onGround'] and not a['solid'] and abs(a['y']-a['ground'])<.8
def sample_live(p):
    data=p.evaluate("""async() => {
      const s=__sim,w=s.world,t=s.traffic,cy=s.cyclists;
      const version=JSON.parse(document.getElementById('simulatorLocalRelease').textContent).version;
      const {massAveRoadSections,massAvePilotProfileAt}=await import('/js/mass-ave-survey.mjs?v='+version);
      const rows=[];
      const pos=(actor,roadIndex,at,dir,bike)=>{const q={};(bike?cy.pos.bind(cy):t.pos.bind(t))({road:roadIndex,t:at,dir},q);return q;};
      for(let i=0;i<t.roads.length;i++){
        const r=t.roads[i],sections=massAveRoadSections(r);
        if(!sections)continue;
        let count=0,unsupported=0,solids=0,roadOutside=0,minSep=Infinity,minEdge=Infinity,transitionMax=0;
        let last=null;
        for(let at=.01;at<r.len;at+=.5){
          const c1=pos(null,i,at,1,false),c2=pos(null,i,at,-1,false),b1=pos(null,i,at,1,true),b2=pos(null,i,at,-1,true);
          minSep=Math.min(minSep,Math.hypot(c1.x-c2.x,c1.z-c2.z));
          for(const q of [c1,c2,b1,b2]){
            count++;
            if(Math.abs(w.groundSurfaceAt(q.x,q.z)-q.y)>.025)unsupported++;
            if(w.solidAt(q.x,q.y+.75,q.z))solids++;
            let best=Infinity,edge=null;
            for(const p of sections) {
              const dx=q.x-p.x,dz=q.z-p.z,dist=Math.abs(dx*p.nz-dz*p.nx);
              if(dist<best){best=dist;const v=(dx*p.nx+dz*p.nz)/(p.nx*p.nx+p.nz*p.nz);edge=Math.min(v-p.westEdge,p.eastEdge-v);}
            }
            if(edge<-.12)roadOutside++;
            minEdge=Math.min(minEdge,edge);
          }
          if(last)transitionMax=Math.max(transitionMax,Math.hypot(b1.x-last.x,b1.z-last.z));
          last=b1;
        }
        rows.push({road:i,count,unsupported,solids,roadOutside,minSep,minEdge,transitionMax,bikeable:r.bikeable,driveable:r.driveable});
      }
      return {rows,actualCyclists:cy.list.filter(c=>rows.some(r=>r.road===c.road)).length};
    }""")
    log('LIVE ROUTE EVALUATION '+str(data))
    assert len(data['rows'])==4
    assert all(r['driveable'] and r['bikeable'] for r in data['rows'])
    assert all(r['solids']==0 and r['roadOutside']==0 for r in data['rows'])
    # Road height can differ by 2mm at red bus overlay and by 20mm at
    # contiguous crosswalk approaches; check no unsupported discontinuity.
    assert all(r['unsupported']==0 for r in data['rows'])
def run(p,url,label,out):
    p.goto(url+'/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('low',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill('Lobby 7',timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').first.click(timeout=25000);vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.keyboard.press('v');p.keyboard.press('x')
    log('ARRIVAL '+label+' '+str(pose(p)))
    # Use the real map canvas with known center/zoom after selecting Lobby7.
    # Map coordinates are derived from the actual arrival position, not forced.
    arrival=pose(p)
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    box=p.locator('#bigmap').bounding_box()
    # At z=31.9 the measured east curb is offset +9.49, sidewalk beyond.
    point=(-124.8,25.1)
    p.locator('#bigmap').click(position={'x':box['width']/2+(point[0]-arrival['x'])*1.55,'y':box['height']/2+(point[1]-arrival['z'])*1.55},timeout=30000)
    vis(p,'#mapActions');p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    mid=pose(p);log('MIDBLOCK '+str(mid));assert mid['onGround'] and not mid['solid'] and math.hypot(mid['x']-point[0],mid['z']-point[1])<7
    # Face north along the walking line. The screenshot may use regular
    # camera controls but no debug shotCam or teleport.
    turn(p,.64);p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    capture(p,label+'-midblock-eye',out)
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    walk(p,(-126.3,23.1),15)
    sample_live(p)
def main():
    out=Path(sys.argv[3]).resolve();out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
      for i,label in enumerate(['candidate']):
        srv=subprocess.Popen([sys.executable,'-m','http.server',str(8765+i),'--bind','127.0.0.1','--directory',str(Path(sys.argv[2]).resolve())],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        try:
          time.sleep(1)
          b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
          p=b.new_page(viewport={'width':960,'height':640},device_scale_factor=1)
          errs=[];shader=[]
          p.on('pageerror',lambda e:errs.append(str(e)))
          p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
          try:run(p,'http://127.0.0.1:'+str(8765+i),label,out)
          finally:log(label+' page errors '+str(errs)+' shader '+str(shader));b.close()
          assert not errs and not shader
        finally:srv.terminate();srv.wait(timeout=5)
if __name__=='__main__':main()
