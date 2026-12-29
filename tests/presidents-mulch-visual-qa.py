import subprocess,sys,time,math,os,base64,io,json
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
    (out/(label+'.png')).write_bytes(img)
    q=Image.open(io.BytesIO(img)).convert('RGB');q.thumbnail((840,560));f=io.BytesIO();q.save(f,'JPEG',quality=72,optimize=True)
    enc=base64.b64encode(f.getvalue()).decode()
    for i in range(0,len(enc),3000):log('VISUAL '+label+' '+str(i//3000)+' '+enc[i:i+3000])
def run(p,url,label,out,season):
    p.add_init_script("localStorage.setItem('mitsim:settings',JSON.stringify({quality:'medium',qualityChosen:true,season:'"+season+"',time:'noon',snow:'off',rain:'off',sound:false}))")
    p.goto(url+'/?debug&release=presidents-garden-qa',wait_until='domcontentloaded',timeout=60000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=45000);vis(p,'#hud');hid(p,'#loading',90000)
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('p');vis(p,'#photoTools')
    poses=[('west',-40.9,1.68,-8.9,-19,1.0,-11),('east',-13.5,1.68,3.9,-32,1.0,-10)]
    for suffix,x,y,z,tx,ty,tz in poses:
      info=p.evaluate("""([x,y,z,tx,ty,tz])=>{const w=__sim.world;__sim.shotCam(x,y,z,tx,ty,tz);return {ground:w.groundSurfaceAt(x,z),solid:!!w.solidAt(x,y,z)};}""",[x,y,z,tx,ty,tz])
      log('POSE '+suffix+' '+str(info));assert not info['solid'];capture(p,label+'-'+suffix,out)
    data=p.evaluate("""()=>{const w=__sim.world, scene=__sim.scene;
      const samples=[];const pts=[[-40.9,-8.9],[-25.6,-5],[-16.7,-.7],[-13.5,3.9],[-44.3,-9.2],[-45.1,-10.8],[-17.5,-22.9],[-6.8,.8]];
      for(const [i,j] of [[0,1],[1,2],[2,3],[4,5],[5,6],[6,7],[7,3]])for(let t=0;t<=1;t+=.05){const x=pts[i][0]+(pts[j][0]-pts[i][0])*t,z=pts[i][1]+(pts[j][1]-pts[i][1])*t,g=w.groundSurfaceAt(x,z),p={x,z};samples.push([x,z,g,!!w.solidAt(x,g+.75,z),!!w.collide(p,g,.28)]);}
      const trees=Array.from({length:w.drawnTrees.length/2},(_,i)=>w.drawnTrees.slice(i*2,i*2+2)).filter(([x,z])=>x>-50&&x<-5&&z>-28&&z<16).map(([x,z])=>[x,z,w.groundSurfaceAt(x,z),!!w.collide({x,z},w.groundSurfaceAt(x,z),.28)]);
      const meshes=[];scene.traverse(o=>{if(o.isMesh&&o.name.startsWith("President's Garden"))meshes.push({name:o.name,vertices:o.geometry.attributes.position.count})});
      const info=__sim.renderer.info.render;return {samples,trees,meshes,quality:__sim.settings.quality,draws:info.calls,triangles:info.triangles,worldQuality:__sim.world.quality};
    }""")
    log('RUNTIME '+json.dumps(data))
    p.evaluate("()=>__sim.shotCam()")
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    return data
def main():
    season=sys.argv[4]
    out=Path(sys.argv[3]).resolve();out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
      b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
      results=[]
      for folder,label,port in [(sys.argv[1],'base',8765),(sys.argv[2],'candidate',8766)]:
        srv=subprocess.Popen([sys.executable,'-m','http.server',str(port),'--bind','127.0.0.1','--directory',str(Path(folder).resolve())],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        p=b.new_page(viewport={'width':960,'height':640},device_scale_factor=1)
        errs=[];shaders=[]
        p.on('pageerror',lambda e:errs.append(str(e)))
        p.on('console',lambda m:shaders.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
        try:
          time.sleep(1);results.append(run(p,'http://127.0.0.1:'+str(port),label+'-'+season,out,season))
        finally:
          log(label+' page errors '+str(errs)+' shader '+str(shaders));p.close();srv.terminate();srv.wait(timeout=5)
        assert not errs and not shaders
      b.close()
      a,c=results;assert a['quality']=='medium' and c['quality']=='medium';assert a['samples']==c['samples'];assert a['trees']==c['trees'];assert len(c['trees'])>=7
      assert any('mulch beds' in m['name'] and m['vertices']>1000 for m in c['meshes'])
      log('PASS matched ground/collision samples '+str(len(c['samples']))+' and tree positions '+str(len(c['trees'])))
if __name__=='__main__':main()
