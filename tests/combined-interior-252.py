"""Visual QA fixed diagnostic camera, exact baseline and candidate; no gameplay claim."""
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
def run(p,url,label,out):
    p.goto(url+'/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('medium',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.evaluate("()=>__sim.enterCorridor('lobby7')")
    p.wait_for_function("()=>__sim.inside",timeout=30000)
    p.keyboard.press('x');p.keyboard.press('p');vis(p,'#photoTools')
    poses=[('gallery',[5,1.65,-.4,4.5,7.7,-11]),('boards-floor',[140,1.65,-.4,128,.1,.1]),('advising',[42.35,1.7,1.1,44.5,1.6,-1.85]),('alcove',[111,1.65,-3,111,1.6,-11.5]),('case',[105.3,1.65,-1,102.4,1.3,-3.8])]
    for name,pose in poses:
      p.evaluate("(v)=>__sim.shotCam(...v)",pose)
      capture(p,label+'-'+name,out)
    data=p.evaluate("""() => {const s=__sim,c=s.corridor,rows=[],rats=s.rats.list.filter(r=>r.id==='lobby10').map(r=>({x:r.x,y:r.y,z:r.z,parent:!!r.mesh.parent,got:r.got})); 
      c.scene.traverse(o=>{if(!o.material)return;for(const m of [].concat(o.material)){const key=String(m.customProgramCacheKey());if(key.startsWith('lobby7-concealed-gallery-wash-')||key==='infinite-terrazzo-strip-reflection'||/Building 11 UAC vault frontage|Building 11 schematic frontage viewing glazing|Building 11 UAC frontage title/.test(o.name)||o.isInstancedMesh&&m.map?.image?.width===768&&m.map?.image?.height===384)rows.push({key:key.slice(0,50),name:o.name,count:o.count,program:!!s.renderer.properties.get(m).currentProgram})}});
      const points=[[42,0,1.6],[42,-1.5,1.6],[42,-2.6,1.6],[111,-5.95,1.6],[111,-6.2,1.6],[111,-11.55,1.6],[111,-12.6,1.6],[111,-13.6,1.6],[107.85,-11.8,1.6],[111,-12.6,2.8]];
      return {rows,rats,walk:points.map(([x,z,y])=>[x,z,y,!!c.solidAt(x,y,z),c.groundAt(x,z,0)])};
    }""")
    log('INTERIOR MATERIAL AND COLLISION '+str(data))
    assert len([r for r in data['rows'] if r['key'].startswith('lobby7-concealed-gallery-wash-') and r['program']])>=3
    assert any(r['key']=='infinite-terrazzo-strip-reflection' and r['program'] for r in data['rows'])
    assert len([r for r in data['rows'] if r.get('count') and not r['name'] and r['program']])==4
    assert len([r for r in data['rows'] if 'Building 11' in r['name']])>=3
    assert [r[3] for r in data['walk']]==[False,False,True,False,False,False,False,True,True,True]
    assert data['rats']==[{'x':102.4,'y':2.3,'z':-3.8,'parent':True,'got':False}]
    p.evaluate("()=>__sim.shotCam()")
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    # Existing lobby10 entry hook establishes ordinary arrival; walk south and
    # use actual E key (not teleport or forced coordinates). Actual entrance
    # from exterior is covered by separate combined QA.
    p.evaluate("()=>__sim.enterCorridor('lobby10')")
    p.keyboard.press('v');p.keyboard.press('x')
    frame(p)
    p.keyboard.down('s')
    try:
      p.wait_for_function("()=>__sim.player.z>=10.8",timeout=30000)
    finally:p.keyboard.up('s')
    frame(p)
    log('ACTUAL EXIT BEFORE '+str(p.evaluate("()=>({x:__sim.player.x,y:__sim.player.y,z:__sim.player.z})")))
    p.keyboard.press('e')
    p.wait_for_function("()=>!__sim.inside",timeout=30000)
    frame(p)
    landed=p.evaluate("()=>{const s=__sim,p=s.player;return {x:p.x,y:p.y,z:p.z,ground:p.onGround,solid:!!s.world.solidAt(p.x,p.y+1,p.z)}}")
    log('ACTUAL EXIT AFTER '+str(landed))
    assert not landed['solid']
def main():
    out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
      for i,label in enumerate(['candidate']):
        srv=subprocess.Popen([sys.executable,'-m','http.server',str(8765+i),'--bind','127.0.0.1','--directory',str(Path(sys.argv[1]).resolve())],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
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
