"""Read-only diagnostic probes of the actual app, with real controls."""
import subprocess,sys,time,math
from playwright.sync_api import sync_playwright
def log(s): print(s,flush=True)
def vis(p,s,t=45000): p.locator(s).wait_for(state='visible',timeout=t)
def hid(p,s,t=45000): p.locator(s).wait_for(state='hidden',timeout=t)
def panel(p,opts):
    p.locator('#btnSettings').click(timeout=30000); vis(p,'#panel')
    p.get_by_role('tab',name='Display').click(timeout=30000)
    for id,value in opts.items():
        p.locator('#set-'+id).select_option(value,timeout=30000)
    p.locator('#panelClose').click(timeout=30000); hid(p,'#panel')
GL="""() => {
 const s=__sim, gl=s.renderer.getContext();
 return s.renderer.info.programs.flatMap(p=>{
    const pr=p.program;
    if(!pr||!gl.getProgramParameter(pr,gl.LINK_STATUS))return [];
    const u=gl.getUniformLocation(pr,'uGroundSnow');
    if(u===null)return [];
    return [{snow:gl.getUniform(pr,u)}];
 });
}"""
CAM="""() => {
 const s=__sim,c=s.camera,q=s.player,cam=s.cam,space=s.inside?s.corridor:s.world;
 c.updateMatrixWorld();
 const blocked=[];
 for (const x of [-1,0,1]) for(const y of [-1,0,1]) {
    if((x===0)!==(y===0))continue;
    const point=c.position.clone().set(x,y,-1).unproject(c);
    if(space.solidAt(point.x,point.y,point.z)||point.y<space.groundAt(point.x,point.z,point.y)+.08)blocked.push([x,y]);
 }
 const arm=Math.hypot(c.position.x-q.x,c.position.y-q.y-1.6,c.position.z-q.z);
 return {inside:s.inside,dist:cam.dist,cur:cam.cur,arm,pitch:cam.pitch,yaw:cam.yaw,blocked,fp:cam.fp,p:[q.x,q.y,q.z]};
}"""
def check_cam(p,label):
    # Ensure the current rendered camera and the simulation snapshot match.
    p.wait_for_function("""() => { const s=__sim,q=s.player,c=s.camera; return Math.abs(Math.hypot(c.position.x-q.x,c.position.y-q.y-1.6,c.position.z-q.z)-s.cam.cur)<.1 && !s.cam.fp }""",timeout=35000)
    v=p.evaluate(CAM); log(label+' '+str(v))
    assert math.isfinite(v['arm']) and v['cur']<=v['dist']+.01,v
    if v['inside']: assert v['cur']<=4.21,v
    # Intentional collapsed/first person view is exempt; no corner guarantee there.
    if v['cur']>.31: assert not v['blocked'],v
    return v
def run(p):
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    vis(p,'#title',100000); p.locator('#btnPlay').click(timeout=30000); vis(p,'#hud'); hid(p,'#loading')
    panel(p,{'time':'noon','snow':'on','rain':'on'})
    p.wait_for_function("() => __sim.sky.snowing && !__sim.sky.raining && __sim.world.groundSnow.value>.012",timeout=60000)
    snow=p.evaluate("() => __sim.world.groundSnow.value")
    p.wait_for_function("v => __sim.world.groundSnow.value>v+.012",arg=snow,timeout=60000)
    more=p.evaluate("() => ({cover:__sim.world.groundSnow.value,wet:__sim.world.wetAmount,key:__sim.world.lawnMat.customProgramCacheKey(),hardscape:__sim.world.wetMaterials.map(x=>x.material.customProgramCacheKey()).filter(x=>x.includes('snow-cover')).length})")
    log('Snow accumulation '+str(snow)+' -> '+str(more))
    assert more['wet']==0 and more['hardscape']==0,more
    # Actual loaded lawn mesh (not a synthetic replacement).
    p.evaluate("() => {const s=__sim;const o=s.world.group.children.find(o=>o.material===s.world.lawnMat); if(!o)throw Error('actual lawn mesh not found');s.renderer.compile(o,s.camera,s.scene)}")
    links=p.evaluate(GL);log('Actual lawn GLSL linked uniforms '+str(links))
    assert links,links
    panel(p,{'snow':'off','rain':'on'})
    p.wait_for_function("() => __sim.sky.raining && !__sim.sky.snowing && __sim.world.wetAmount===1",timeout=60000)
    start=p.evaluate("() => __sim.world.groundSnow.value")
    p.wait_for_function("v => __sim.world.groundSnow.value<v*.98",arg=start,timeout=60000)
    log('Rain thaw '+str(start)+' -> '+str(p.evaluate("() => __sim.world.groundSnow.value"))+' wet pavement=1')
    check_cam(p,'Outdoor third-person')
    # Actual map travel and actual entrance interaction.
    p.locator('#btnMap').click(timeout=30000); vis(p,'#mapView')
    p.locator('#mapSearch').fill('Lobby 7',timeout=20000); vis(p,'#mapResults')
    option=p.locator('#mapResults [role=option]').filter(has=p.get_by_text('7',exact=True)).first
    option.click(timeout=30000); vis(p,'#mapActions')
    p.locator('#mapTravel').click(timeout=30000); hid(p,'#mapView')
    p.wait_for_function("() => !document.querySelector('#prompt').hidden && document.querySelector('#promptText').textContent.includes('Enter Lobby 7')",timeout=35000)
    check_cam(p,'Lobby 7 outdoor entry')
    p.keyboard.press('e')
    p.wait_for_function("() => __sim.inside===true",timeout=35000)
    p.wait_for_function("() => document.querySelector('#locName').textContent==='Lobby 7'",timeout=35000)
    a=check_cam(p,'Inside Lobby 7')
    p.keyboard.press('f')
    p.wait_for_function('v => __sim.cam.dist!==v',arg=a['dist'],timeout=35000)
    check_cam(p,'Inside after real camera distance key')
    p.keyboard.press('v');p.wait_for_function('() => __sim.cam.fp',timeout=35000)
    p.keyboard.press('v');p.wait_for_function('() => !__sim.cam.fp',timeout=35000)
    check_cam(p,'Inside camera returned from first-person')
    log('PASS actual gameplay, snow accumulation/rain thaw, lawn GLSL link, hardscape exclusion and indoor camera transitions')
if __name__=='__main__':
    srv=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':640,'height':360})
            pageerr=[];shadererr=[]
            p.on('pageerror',lambda e:pageerr.append(str(e)))
            p.on('console',lambda m:shadererr.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webglprogram' in m.text.lower()) else None)
            try:
                run(p);assert not pageerr and not shadererr,(pageerr,shadererr)
            finally:
                log('Page errors '+str(pageerr)+' shader errors '+str(shadererr));b.close()
    finally:
        srv.terminate();srv.wait(timeout=5)
