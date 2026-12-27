"""Real B46 lift round trip and actual Ashdown facade attributes/shader."""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright
def log(s):print(s,flush=True)
def vis(p,s,t=45000):p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000):p.locator(s).wait_for(state='hidden',timeout=t)
SNAP="""() => {const s=__sim,q=s.player,c=Math.cos(.584),sin=Math.sin(.584),dx=q.x-37,dz=q.z+293;
return {p:[q.x,q.y,q.z],local:[c*dx-sin*dz,q.y-10.5,sin*dx+c*dz],yaw:s.cam.yaw,onGround:q.onGround,solid:!!s.world.solidAt(q.x,q.y+.9,q.z),contains:s.world.bcsAtrium.contains(q),where:s.world.bcsAtrium.location(q),hud:document.querySelector('#locSub').textContent};}"""
def snap(p):return p.evaluate(SNAP)
def mapto(p,query,ref):
    p.locator('#btnMap').click(timeout=30000);vis(p,'#mapView')
    p.locator('#mapSearch').fill(query,timeout=20000);vis(p,'#mapResults')
    p.locator('#mapResults [role=option]').filter(has=p.get_by_text(ref,exact=True)).first.click(timeout=30000)
    p.locator('#mapTravel').click(timeout=30000);hid(p,'#mapView')
def walk(p,lx,lz,tol=.9):
    # Navigate to safe central walkways using actual keys and read-only
    # local player coordinates for feedback. No debug teleport.
    tx=37+math.cos(.584)*lx+math.sin(.584)*lz
    tz=-293-math.sin(.584)*lx+math.cos(.584)*lz
    for i in range(5):
      q=snap(p);dx=tx-q['p'][0];dz=tz-q['p'][2];dist=math.hypot(dx,dz)
      if dist<=tol:return
      goal=math.atan2(-dx,-dz);delta=math.atan2(math.sin(goal-q['yaw']),math.cos(goal-q['yaw']))
      if abs(delta)>.08:
        key='u' if delta>0 else 'o';p.keyboard.down(key)
        try:p.wait_for_function("g=>Math.abs(Math.atan2(Math.sin(g-__sim.cam.yaw),Math.cos(g-__sim.cam.yaw)))<.13",arg=goal,timeout=50000)
        finally:p.keyboard.up(key)
      p.keyboard.down('Shift');p.keyboard.down('w')
      try:p.wait_for_function("a=>Math.hypot(__sim.player.x-a.x,__sim.player.z-a.z)<a.distance",arg={'x':tx,'z':tz,'distance':max(tol,dist-7)},timeout=65000)
      finally:p.keyboard.up('w');p.keyboard.up('Shift')
    log('Walk endpoint '+str(snap(p)));assert math.hypot(snap(p)['local'][0]-lx,snap(p)['local'][2]-lz)<tol+1
def lift_prompt(p,text):p.wait_for_function("t => !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes(t)",arg=text,timeout=35000)
def run(p):
    p.add_init_script("""(() => {const old=CanvasRenderingContext2D.prototype.fillText;const a=[];window.__floorPaint=a;
      CanvasRenderingContext2D.prototype.fillText=function(t,...x){if(this.canvas.id==='minimap'&&/FLOOR [34]|L Lift|OPEN|ATRIUM/.test(t)){a.push(String(t));if(a.length>60)a.shift()}return old.call(this,t,...x)};
    })()""")
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000);p.locator('#btnPlay').click(timeout=30000);vis(p,'#hud');hid(p,'#loading')
    # Ashdown: compare source-tag material role with actual facade geometry
    # attributes located on each built wing perimeter. Compile actual tile.
    mapto(p,'NW35','NW35')
    ash=p.evaluate("""() => {
      const s=__sim,w=s.world,g=w.byRef.get('NW35');
      if(!g)return null;
      const tiles=w.group.children.filter(o=>o.isMesh&&o.material===w.facadeMat&&o.geometry.attributes.aFb);
      const gl=s.renderer.getContext(),groups=[];
      for(const b of g.parts){if(b.hidden||b.duplicate||!b.spec||b.i<0)continue;
        const mat=b.spec.mat,type=b.spec.type,seed=b.spec.seed,src=w.data.B[b.i];
        let hits=0,matchedTiles=[];
        for(const mesh of tiles){const geom=mesh.geometry,p=geom.attributes.position,fb=geom.attributes.aFb,fa=geom.attributes.aFa;
          const box=geom.boundingBox;if(box.max.x<b.minx||box.min.x>b.maxx||box.max.z<b.minz||box.min.z>b.maxz)continue;
          let count=0;for(let i=0;i<p.count;i++){
            if(Math.abs(fb.getW(i)-seed)>.0001||p.getX(i)<b.minx-.01||p.getX(i)>b.maxx+.01||p.getZ(i)<b.minz-.01||p.getZ(i)>b.maxz+.01)continue;
            if(fb.getY(i)===mat&&Math.abs(fa.getY(i)-3.6)<.001)count++;
          }if(count){hits+=count;matchedTiles.push(mesh);}
        }
        if(matchedTiles.length)s.renderer.compile(matchedTiles[0],s.camera,s.scene);
        const pr=s.renderer.properties.get(w.facadeMat).currentProgram?.program;
        groups.push({source:src.mat||'untagged',mat,type,floorH:b.spec.floorH,hits,linked:!!pr&&gl.getProgramParameter(pr,gl.LINK_STATUS)});
      }
      return {parts:groups,where:[s.player.x,s.player.z],distance:w.distToRef('NW35',s.player.x,s.player.z)};
    }""")
    log('Actual Ashdown wing facade attrs '+str(ash))
    assert ash and len(ash['parts'])>=2,ash
    assert any(x['source']=='brick' and x['mat']==1 and x['hits']>0 and x['linked'] for x in ash['parts']),ash
    assert any(x['source'] in ('metal','aluminum') and x['mat']==3 and x['hits']>0 and x['linked'] for x in ash['parts']),ash
    # Building 46 actual map route and lift. Floor3 already proven, now
    # verify floor4 paint and return to floor3 via E. Use central aisle.
    mapto(p,'46','46');lift_prompt(p,'Enter the Building 46 atrium');p.keyboard.press('e')
    p.wait_for_function("() => __sim.world.bcsAtrium.contains(__sim.player)",timeout=35000)
    p.wait_for_function("() => __floorPaint.includes('46 · FLOOR 3')",timeout=35000)
    log('Actual atrium entry '+str(snap(p)))
    walk(p,1,-7.8);walk(p,-9,-10.15)
    lift_prompt(p,'Take the elevator to Floor 4');log('Actual Floor3 elevator approach '+str(snap(p)))
    p.keyboard.press('e');p.wait_for_function("() => __sim.world.bcsAtrium.contains(__sim.player) && __sim.player.y>15.3",timeout=35000)
    p.wait_for_function("() => __floorPaint.includes('46 · FLOOR 4')",timeout=35000)
    up=snap(p);log('Actual Floor4 arrival '+str(up)+' paint '+str(p.evaluate('()=>__floorPaint.slice(-9)')))
    assert abs(up['p'][1]-15.45)<.2 and not up['solid'] and up['contains'],up
    walk(p,-9,-10.15);lift_prompt(p,'Return to Floor 3')
    p.keyboard.press('e');p.wait_for_function("() => __sim.world.bcsAtrium.contains(__sim.player) && Math.abs(__sim.player.y-10.5)<.2",timeout=35000)
    p.wait_for_function("() => __floorPaint.slice(-3).includes('46 · FLOOR 3')",timeout=35000)
    down=snap(p);log('Actual Floor3 return '+str(down)+' paint '+str(p.evaluate('()=>__floorPaint.slice(-9)')))
    assert down['contains'] and not down['solid'],down
    log('PASS actual Ashdown geometry and linked facade shader, real B46 lift round trip & floor-specific minimap labels. Stairs not separately traversed.')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':400,'height':320})
            errors=[];shader=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('console',lambda m:shader.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
            try:run(p);assert not errors and not shader,(errors,shader)
            finally:
                try:log('Final state '+str(snap(p)))
                except Exception:pass
                log('Page errors '+str(errors)+' shader errors '+str(shader));b.close()
    finally:srv.terminate();srv.wait(timeout=5)
