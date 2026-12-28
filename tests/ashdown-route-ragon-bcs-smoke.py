"""Live integration QA: actual map preview and active Ashdown and B46 renderer, no forced player state."""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
def state(p):return p.evaluate("() => {const q=__sim.player;return {p:[q.x,q.y,q.z],best:JSON.stringify(__sim.progress.best),tour:JSON.stringify(__sim.progress.tour),ach:JSON.stringify(__sim.progress.ach),run:__sim.run?.kind??null};}")
def choose(p,query,ref=None):
    p.locator('#mapSearch').fill(query,timeout=20000);vis(p,'#mapResults')
    loc=p.locator('#mapResults [role=option]')
    if ref:loc=loc.filter(has=p.get_by_text(ref,exact=True))
    loc.first.click(timeout=30000);vis(p,'#mapActions')
def run(p):
    p.add_init_script("""(() => {const f=CanvasRenderingContext2D.prototype.stroke;window.__routeStroke=[];
      CanvasRenderingContext2D.prototype.stroke=function(...v){if(this.canvas.id==='bigmap'&&this.strokeStyle==='#207b66')__routeStroke.push(this.lineWidth);return f.apply(this,v)};
    })()""")
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    p.wait_for_function("() => __sim.progress.tour.killian",timeout=35000)
    before=state(p);p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    results=[]
    for query,ref in [('Lobby 7','7'),('Great Dome','10')]:
      choose(p,query,ref);route=p.locator('#mapRoute');assert route.is_enabled()
      n=p.evaluate('()=>__routeStroke.length');start=time.monotonic();route.click(timeout=30000)
      p.wait_for_function("() => document.querySelector('#mapRoute').getAttribute('aria-pressed')==='true'",timeout=35000)
      ms=round((time.monotonic()-start)*1000);status=p.locator('#mapStatus').inner_text(timeout=20000)
      strokes=p.evaluate('()=>__routeStroke.length')-n
      results.append({'query':query,'status':status,'strokes':strokes,'wall_ms':ms});log('Actual preview '+str(results[-1]))
      assert state(p)==before;assert p.locator('#mapTravel').is_enabled()
      route.click(timeout=30000);assert route.get_attribute('aria-pressed')=='false'
    log('Route outcomes '+str(results))
    p.locator('#mapClear').click(timeout=30000);assert not p.locator('#mapRoute').is_enabled();assert state(p)==before
    choose(p,'Ashdown','NW35');p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    log('Actual Ashdown arrival '+str(state(p)['p']))
    data=p.evaluate("""async () => {
      const s=__sim,w=s.world,v=JSON.parse(document.getElementById('simulatorLocalRelease').textContent).version;
      const {exposedFaces}=await import('/js/west-campus-buildings.js?v='+v);
      const {ashdownAuditPlan}=await import('/js/ashdown-facade.mjs?v='+v);
      const group=w.group.getObjectByName('North and Northwest campus exterior reconstructions');
      const g=group?.getObjectByName('North campus glazing'),b=group?.getObjectByName('North campus brickwork'),a=group?.getObjectByName('North campus panel cladding');
      if(!g||!b||!a)return null;
      const pos=g.geometry.attributes.position,n=g.geometry.attributes.normal;
      const pts=[];for(let k=0;k<pos.count;k++)if(pos.getX(k)>-838&&pos.getX(k)<-676&&pos.getZ(k)>33&&pos.getZ(k)<156)pts.push([pos.getX(k),pos.getY(k),pos.getZ(k),n.getX(k),n.getZ(k)]);
      const parts=w.byRef.get('NW35').parts.filter(x=>x.i>=0);
      const faces=exposedFaces(w,parts,'NW35').filter(f=>f.L>6&&f.hi-f.lo>6&&f.low<.1&&f.high>=f.part.top-.1&&f.part.base<.1&&w.data.B[f.part.i].mat!=='glass');
      const wallPts=new Map();
      for(const m of [b,a]){
        let out=[];const mp=m.geometry.attributes.position,mn=m.geometry.attributes.normal;
        for(let i=0;i<mp.count;i++){const x=mp.getX(i),z=mp.getZ(i);if(x>-838&&x<-676&&z>33&&z<156)out.push([x,mp.getY(i),z,mn.getX(i),mn.getZ(i)]);}
        wallPts.set(m,out);
      }
      const rows=faces.map(f=>{
        const src=w.data.B[f.part.i],plan=ashdownAuditPlan(src,f.part.base,f.part.top,false),matched=pts.filter(([x,y,z,nx,nz])=>{
          const u=(x-f.x)*f.tx+(z-f.z)*f.tz,d=(x-f.x)*f.nx+(z-f.z)*f.nz;
          return u>f.lo-.02&&u<f.hi+.02&&Math.abs(d-.037)<.001&&nx*f.nx+nz*f.nz>.99;
        });
        const rowCounts=plan.rows.map(y=>matched.filter(p=>Math.abs(Math.abs(p[1]-y)-.794)<.005||Math.abs(Math.abs(p[1]-y)-.026)<.005).length);
        const m=src.mat==='brick'?b:a;
        let wallHits=0;for(const [x,y,z,nx,nz] of wallPts.get(m)){
          const u=(x-f.x)*f.tx+(z-f.z)*f.tz,d=(x-f.x)*f.nx+(z-f.z)*f.nz;
          if(u>=f.lo-.005&&u<=f.hi+.005&&Math.abs(d-(src.mat==='brick'?.001:.003))<.001&&y>=f.low-.01&&y<=f.high+.01&&nx*f.nx+nz*f.nz>.99)wallHits++;
        }
        return {role:plan.role,span:f.high,wallHits,rows:plan.rows,rowCounts,glassVerts:matched.length};
      });
      const gl=s.renderer.getContext();
      const shaders=[g,b,a].map(m=>{s.renderer.compile(m,s.camera,s.scene);const pr=s.renderer.properties.get(m.material).currentProgram?.program;return {name:m.name,linked:!!pr&&gl.getProgramParameter(pr,gl.LINK_STATUS)};});
      return {rows:rows.filter(v=>v.glassVerts>0),parts:parts.length,glassVerts:pts.length,shaders};
    }""")
    log('Actual Ashdown audit '+str(data))
    assert data and all(q['linked'] for q in data['shaders']),data
    for role in ['aluminum','brick']:
      assert any(q['role']==role and q['wallHits']>0 and len(q['rows'])==5 and all(x>0 for x in q['rowCounts']) for q in data['rows']),role
    # Verify expected Ragon fin corners actually reside in generic trim batches.
    ragon=p.evaluate("""async () => {
      const s=__sim,w=s.world,v=JSON.parse(document.getElementById('simulatorLocalRelease').textContent).version;
      const {ragonFins}=await import('/js/ragon-fins.mjs?v='+v);
      const parts=w.byRef.get('N20').parts.filter(b=>b.spec&&!w.data.B[b.i].streetFacade);
      const fins=parts.flatMap(b=>ragonFins(b.ring,b.base,b.wallTop,b.spec.bayW));
      const sample=fins.filter((_,i)=>i%Math.max(1,Math.floor(fins.length/12))===0).map(f=>f.sections[1][2]);
      const hits=sample.map(()=>false),meshes=w.group.children.filter(m=>m.material===w.trimMat);
      for(const m of meshes) {
        const p=m.geometry.attributes.position;
        for(let i=0;i<p.count;i++)for(let j=0;j<hits.length;j++)if(!hits[j]&&Math.abs(p.getX(i)-sample[j][0])<.001&&Math.abs(p.getY(i)-sample[j][1])<.001&&Math.abs(p.getZ(i)-sample[j][2])<.001)hits[j]=true;
        if(hits.every(Boolean))break;
      }
      return {count:fins.length,hits,meshCount:meshes.length};
    }""")
    log('Actual Ragon trim sample '+str(ragon))
    assert ragon['count']>=350 and all(ragon['hits']),ragon
    # One actual geometry batch, one marked viewpoint, no forced movement.
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView');choose(p,'Building 46','46');p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
    p.wait_for_function("() => !document.querySelector('#prompt').hidden",timeout=35000)
    log('B46 arrival prompt '+p.locator('#promptText').inner_text(timeout=10000))
    p.keyboard.press('e')
    p.wait_for_function('() => __sim.world.bcsAtrium.contains(__sim.camera.position) || __sim.world.bcsAtrium.contains(__sim.player)',timeout=35000)
    art=p.evaluate("""() => {
       const s=__sim,w=s.world,root=w.group.getObjectByName('Building 46 · Third floor atrium'),m=root?.getObjectByName('Building 46 schematic anamorphic neuroscience installation');
       if(!m)return null;
       const mark=root.children.find(o=>o.geometry?.type==='PlaneGeometry'&&Math.abs(o.position.z-7.6)<.01&&Math.abs(o.position.x)<.01);
       const wire=root.children.find(o=>o.isLineSegments&&o.geometry.attributes.position.count===200);
       const p=m.geometry.attributes.position;let lo=Infinity,hi=-Infinity;
       for(let i=0;i<p.count;i++){lo=Math.min(lo,p.getY(i));hi=Math.max(hi,p.getY(i));}
       const pos=mark?.position.toArray(),global=mark?.getWorldPosition(mark.position.clone()).toArray();
       s.renderer.compile(m,s.camera,s.scene);const gl=s.renderer.getContext(),pr=s.renderer.properties.get(m.material).currentProgram?.program;
       return {triangles:p.count/3,lo,hi,mark:pos,global,wire:wire?.geometry.attributes.position.count,linked:!!pr&&gl.getProgramParameter(pr,gl.LINK_STATUS),texture:mark?.material.map.image.width};
    }""")
    log('Actual B46 installation '+str(art))
    assert art and art['triangles']==19600 and art['linked'] and art['wire']==200 and art['texture']==512 and art['lo']>3.6 and art['hi']<12,art
    log('PASS actual route query/control, Ashdown custom facade mesh and Building 46 original educational artwork. No physical visuals claimed.')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':480,'height':360})
            errors=[];shader=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
            try:run(p);assert not errors and not shader,(errors,shader)
            finally:log('Page errors '+str(errors)+' shader errors '+str(shader));b.close()
    finally:srv.terminate();srv.wait(timeout=5)
