"""Combined candidate courtyard visual QA: developer camera, read-only physics, actual map access."""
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
    p.goto(url+'/?safe-graphics=1&debug&release=combined-courtyards-qa',wait_until='domcontentloaded',timeout=45000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.locator('#btnSettings').click(timeout=30000);vis(p,'#panel');p.get_by_role('tab',name='Display').click(timeout=25000)
    p.locator('#set-time').select_option('noon',timeout=20000)
    p.locator('#set-rain').select_option('off',timeout=20000);p.locator('#set-snow').select_option('off',timeout=20000)
    p.locator('#set-quality').select_option('low',timeout=30000)
    p.locator('#panelClose').click(timeout=30000);hid(p,'#panel')
    p.keyboard.press('p');vis(p,'#photoTools')
    poses=[('hayden-east',232.22,1.645,43.225,239.081,1.35,45.074),('hayden-west',236.78,1.645,41.175,229.919,1.35,39.326),('pacific-axis',-563.15680766,1.688,142.59217845,-573.608,1.2,126.725),('pacific-oblique',-569.75771535,1.688,132.57080042,-569.469,1.2,139.56),('hockfield-along',207,1.66,-267,260,1.1,-261.3),('hockfield-oblique',230,1.66,-266,244,1.1,-250)]
    for suffix,x,y,z,tx,ty,tz in poses:
        info=p.evaluate("""([x,y,z,tx,ty,tz])=>{const w=__sim.world;__sim.shotCam(x,y,z,tx,ty,tz);return {ground:w.groundSurfaceAt(x,z),solid:!!w.solidAt(x,y,z)};}""",[x,y,z,tx,ty,tz])
        log('POSE '+suffix+' '+str(info));assert not info['solid']
        capture(p,suffix,out)
    data=p.evaluate("""()=>{const w=__sim.world, scene=__sim.scene;
      const names=['Hayden Library courtyard paved garden walk','Hayden courtyard curved slatted benches','Hayden courtyard woodland understory','Pacific Crossing forecourt paving','Pacific Plaza angular slatted timber benches','Hockfield Court Koch-facing paved promenade'];
      const meshes=names.map(n=>{const o=scene.getObjectByName(n);return o&&{name:n,vertices:o.geometry.attributes.position.count,visible:o.visible,normalScale:o.material.normalScale?.toArray()};});
      const sample=(x,z,level)=>{const g=w.groundSurfaceAt(x,z),p={x,z};return {x,z,g,ok:Math.abs(g-level)<.015&&!w.solidAt(x,g+.3,z)&&!w.collideRails(p,g,.28,1.7)}};
      const hayden=[];for(const u of [-7.5,-2.5,2.5,7.5])for(const v of [-1.5,0,1.5])hayden.push(sample(234.5+.912*u+.410*v,42.2-.410*u+.912*v,.045));
      const n=Math.hypot(.835,.55),c=.835/n,s=.55/n,pacific=[];
      for(let v=1;v<=22.5;v+=.5)for(const u of [3.6,4.1,4.6,5.1,5.6])pacific.push(sample(-579.1+c*u+s*v,126.75-s*u+c*v,.088));
      const hockfield=[];for(let x=208;x<=260;x+=.5)hockfield.push(sample(x,-268+(x-203)*.1,.06));
      const rails=[...new Set([...w.rails.values()].flat())];
      const hayRails=rails.filter(r=>{const dx=r.ax-234.5,dz=r.az-42.2;return Math.abs(.912*dx-.410*dz)<8.5&&Math.abs(.410*dx+.912*dz)<4.4&&Math.abs(r.top-.46)<.0001&&Math.abs(r.half-.245)<.0001});
      const pacRails=rails.filter(r=>r.ax>-580&&r.ax<-550&&r.az>120&&r.az<147&&Math.abs(r.top-.47)<.0001&&Math.abs(r.half-.44)<.0001);
      const hits=(a,y)=>a.filter(r=>!!w.collideRails({x:(r.ax+r.bx)/2,z:(r.az+r.bz)/2},y,.28,1.7)).length;
      const seats=[[251.63,-256.32],[246.6,-256.99],[241.85,-257.49],[237.18,-257.87],[221.36,-259.57],[212.38,-260.43],[208,-261.01]].map(([x,z])=>({x,z,g:w.groundSurfaceAt(x,z),rail:!!w.collideRails({x,z},.06,.28,1.7)}));
      const lawn=[[220,-248],[237,-231],[250,-225],[226,-206]].map(([x,z])=>w.groundSurfaceAt(x,z));
      const cross=[];for(const t of [0,.25,.5,.75,1])cross.push(sample(-551.5+4.1*t,154.6+5.9*t,.04));
      return {meshes,hayden:[hayden.length,hayden.filter(q=>q.ok).length],pacific:[pacific.length,pacific.filter(q=>q.ok).length],hockfield:[hockfield.length,hockfield.filter(q=>q.ok).length],hayRails:[hayRails.length,hits(hayRails,.045)],pacRails:[pacRails.length,hits(pacRails,.088)],seats,lawn,cross};
    }""")
    log('RUNTIME '+str(data))
    assert all(m and m['visible'] and m['vertices']>0 for m in data['meshes'])
    assert data['hayden']==[12,12] and data['pacific']==[220,220] and data['hockfield']==[105,105]
    assert data['hayRails']==[126,126] and data['pacRails']==[6,6]
    assert sum(x['rail'] for x in data['seats'])==6 and all(abs(x['g']-.06)<.015 for x in data['seats'])
    assert all(x['ok'] for x in data['cross'])
    assert all(abs(v-e)<.004 for v,e in zip(data['lawn'],[.02,.02,.06,.02]))
    p.evaluate("()=>__sim.shotCam()")
    p.locator('#photoExit').click(timeout=30000);hid(p,'#photoTools')
    for place in ['Lipchitz Courtyard','New Vassar','Koch Institute']:
        p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
        p.locator('#mapSearch').fill(place,timeout=15000)
        p.locator('#mapResults [role=option]').first.click(timeout=10000)
        vis(p,'#mapActions',10000)
        btn=p.locator('#mapTravel');assert btn.is_enabled()
        btn.click(timeout=15000);hid(p,'#mapView',15000);frame(p)
        state=p.evaluate("()=>({pos:[__sim.player.x,__sim.player.y,__sim.player.z],ground:__sim.player.onGround})")
        log('ACTUAL MAP ARRIVAL '+place+' '+str(state));assert state['ground']
        if place=='Koch Institute': assert 203<state['pos'][0]<264 and -271.4<state['pos'][2]<-251
def main():
    out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1','--directory',str(Path(sys.argv[1]).resolve())],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        try:
          time.sleep(1)
          b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
          p=b.new_page(viewport={'width':960,'height':640},device_scale_factor=1)
          errs=[];shader=[]
          p.on('pageerror',lambda e:errs.append(str(e)))
          p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
          try:run(p,'http://127.0.0.1:8765','combined',out)
          finally:log('page errors '+str(errs)+' shader '+str(shader));b.close()
          assert not errs and not shader
        finally:srv.terminate();srv.wait(timeout=5)
if __name__=='__main__':main()
