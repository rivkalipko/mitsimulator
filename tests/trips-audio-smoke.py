"""Diagnostic-only game UI and passive native WebAudio observations."""
import subprocess, sys, time
from math import hypot
from playwright.sync_api import sync_playwright

def visible(p,s,t=30000): p.locator(s).wait_for(state='visible',timeout=t)
def hidden(p,s,t=30000): p.locator(s).wait_for(state='hidden',timeout=t)
def click(p,s): p.locator(s).click(timeout=20000)
def pos(p): return p.evaluate("() => [__sim.player.x,__sim.player.y,__sim.player.z]")
def dist(a,b): return hypot(a[0]-b[0],a[2]-b[2])
def log(s): print(s,flush=True)

# Observe native audio API calls without changing their arguments or return values.
AUDIO="""() => {
 const obs=window.__qaAudio={gainCount:0,pannerCount:0,masterTargets:[],panTargets:[],context:null};
 const proto=AudioContext.prototype;
 function observe(object,key,cb) { const old=object[key]; if(!old)return; object[key]=function(...a) {
   const value=Reflect.apply(old,this,a); cb.call(this,value,a); return value;
 } }
 let master;
 observe(proto,'createGain',function(g) {obs.context=this;obs.gainCount++;if(!master) master=g.gain;});
 let panParams=new WeakSet;
 observe(proto,'createStereoPanner',function(p){obs.pannerCount++;panParams.add(p.pan);});
 observe(AudioParam.prototype,'setTargetAtTime',function(_,a){
   if(this===master) obs.masterTargets.push(a[0]);
   if(panParams.has(this)) {obs.panTargets.push(a[0]);if(obs.panTargets.length>100)obs.panTargets.shift();}
 });
}"""
def select(p, search, ref):
    p.locator('#mapSearch').fill(search)
    visible(p,'#mapResults')
    opt=p.locator('#mapResults [role=option]').filter(has=p.get_by_text(ref,exact=True)).first
    opt.click(timeout=20000)
    visible(p,'#mapActions')
    assert p.locator('#mapTravel').is_enabled()
    return p.locator('#mapStatus').inner_text()
def openmap(p):
    p.keyboard.press('m'); visible(p,'#mapView')
def travel(p):
    p.locator('#mapTravel').press('Enter',timeout=20000)
    hidden(p,'#mapView')
def settings(p):
    p.keyboard.press('Escape'); visible(p,'#panel')
    p.get_by_role('tab',name='Display').click(timeout=20000)

def test(p):
    p.goto('http://127.0.0.1:8765/?safe-graphics=1&debug',wait_until='domcontentloaded',timeout=30000)
    visible(p,'#title',80000)
    click(p,'#btnPlay'); visible(p,'#hud'); hidden(p,'#loading')
    p.wait_for_function("() => __qaAudio.context?.state==='running' && __qaAudio.pannerCount>=2 && __qaAudio.panTargets.length>=2",timeout=20000)
    log('PASS native WebAudio initialized two stereo panners and received ambient pan automation')
    settings(p)
    p.locator('#set-sound').uncheck()
    p.wait_for_function("() => __qaAudio.masterTargets.at(-1)===0 && __sim.settings.sound===false",timeout=15000)
    p.locator('#set-volume').select_option('0.25')
    assert p.evaluate("() => __qaAudio.masterTargets.at(-1)===0")
    p.locator('#set-sound').check()
    p.wait_for_function("() => __qaAudio.masterTargets.at(-1)===.25 && __sim.settings.sound===true",timeout=15000)
    click(p,'#panelClose')
    log('PASS real settings mute, volume while muted, and unmute produce expected master gain targets')
    # Inspect actual material choices produced by world build, not screenshots.
    specs=p.evaluate("""() => __sim.world.byRef.get('W15').parts.filter(b=>b.spec).map(b=>({mat:__sim.world.data.B[b.i]?.mat, h:b.top-b.base,type:b.spec.type,material:b.spec.mat,ground:b.spec.ground,tint:b.spec.tint}))""")
    log('Chapel realized facade specifications: '+str(specs))
    assert any(s['mat']=='glass' and s['h']<=4 and s['type']==12 and s['material']==3 and s['tint']==1 for s in specs),specs
    assert any(s['mat']=='brick' and s['h']>4 and s['type']==0 and s['material']==6 for s in specs),specs
    log('PASS built W15 distinct glazed entrance and brick drum specifications (not visual inspection)')
    p.wait_for_function("() => __sim.player.onGround",timeout=15000)
    origin=pos(p); openmap(p)
    hidden(p,'#mapTrips')
    log('Selected first: '+select(p,'Lobby 7','7'))
    travel(p); first=pos(p)
    assert dist(origin,first)>12,(origin,first)
    p.wait_for_function("() => __sim.player.onGround",timeout=15000)
    openmap(p)
    visible(p,'#mapTrips')
    options=p.locator('#mapTrips option').all_text_contents()
    assert 'Previous outdoor stop' in options and any('Lobby 7' in t for t in options), options
    log('First trip history: '+str(options))
    p.locator('#mapTrips').select_option(label='Previous outdoor stop')
    assert p.locator('#mapTrips').input_value()==''
    assert 'Previous outdoor stop' in p.locator('#mapStatus').inner_text()
    assert dist(pos(p),first)<.15,(first,pos(p))
    travel(p); second=pos(p)
    assert dist(second,origin)<10 and dist(second,first)>12,(origin,first,second)
    openmap(p); visible(p,'#mapTrips')
    options=p.locator('#mapTrips option').all_text_contents()
    lbl=next(t for t in options if 'Lobby 7' in t)
    p.locator('#mapTrips').select_option(label=lbl)
    assert 'Lobby 7' in p.locator('#mapStatus').inner_text()
    assert dist(pos(p),second)<.15
    travel(p); third=pos(p)
    assert dist(third,first)<10 and dist(third,second)>12,(first,second,third)
    openmap(p)
    options=p.locator('#mapTrips option').all_text_contents()
    assert sum('Lobby 7' in t for t in options)==1,options
    log('PASS actual map trips preserve recent mark-only access, return safely, and deduplicate revisited destination: '+str(options))

if __name__=='__main__':
    server=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':640,'height':480})
            p.add_init_script('('+AUDIO+')()')
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            try:
                test(p)
                assert not errors,errors
            finally:
                log('Browser errors: '+str(errors))
                b.close()
    finally:
        server.terminate(); server.wait(timeout=5)
