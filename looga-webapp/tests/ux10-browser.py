"""Isolated participant geometry, typography and access checks."""
from ux_fixtures import *
import sys
routes=json.loads(Path(__file__).with_name('ux10-routes.json').read_text())
before=os.getenv('BEFORE')=='1'
engine=os.getenv('ENGINE','chromium')
widths=[390,1440] if before else [320,360,375,390,414,768,820,1023,1024,1280,1440,1920]
private=['W16','W17','WX04']+[f'W{i}' for i in range(21,30)]
def auth(t,owner):
    t.evaluate("""owner=>{localStorage.clear();sessionStorage.clear();if(owner){
    localStorage.setItem('looga_auth_user',JSON.stringify({id:'00000000-0000-4000-8000-00000000020'+(owner=='A'?1:2),name:'Fixture '+owner}));
    localStorage.setItem('looga_auth_token','local.'+btoa(JSON.stringify({exp:4102444800}))+'.test')}}""",owner)
def transport(route):
    u=urlparse(route.request.url)
    if u.path=='/rest/v1/tickets':
        return route.fulfill(json=[dict(id=uid(99),event_id=uid(1),event=dict(rows[1],title='Pass '+owner),ticket_type=dict(name='Standard'),ticket_number='SPECIMEN',status='valid')] if owner else [])
    return intercept(route)
with sync_playwright() as pw:
    b=getattr(pw,engine).launch(**({'executable_path':'/usr/bin/chromium','args':['--no-sandbox']} if engine=='chromium' else {}))
    t=b.new_page(locale='fr-FR',timezone_id='Africa/Abidjan',reduced_motion='reduce')
    t.route('**/*',transport)
    t.set_default_timeout(12000)
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)[:100]))
    owner=''
    t.goto(base+'/auth/login',wait_until='networkidle',timeout=45000)
    failures=[]
    for k,path in routes.items():
        if sys.argv[1:] and k not in sys.argv[1:]:continue
        owner='A' if k in private else ''
        auth(t,owner)
        errors.clear()
        records=[]
        url=path.replace('[id]',uid({'W03':1,'W17':99,'W30':9}.get(k,1)))
        try:
            t.set_viewport_size(dict(width=390,height=900))
            t.goto(base+url,wait_until='domcontentloaded',timeout=45000)
            t.wait_for_selector('h1',state='attached')
            if k in ['W01','W02']: t.wait_for_selector('.ux-card')
            if k in ['W16','W17']:t.get_by_text('Pass A',exact=True).first.wait_for()
            if k=='W17':t.wait_for_selector('canvas')
            if k=="W17" and not before:
                banner=t.locator("main h3").first
                colors=banner.evaluate("(e)=>[getComputedStyle(e).color,getComputedStyle(e).backgroundColor]")
                assert colors==["rgb(255, 255, 255)","rgb(53, 24, 80)"], colors
            t.wait_for_timeout(200)
            assert urlparse(t.url).path==url
            t.evaluate('document.fonts.ready')
            for w in widths:
                t.set_viewport_size(dict(width=w,height=900))
                for pct in ([100] if before else [100,200]):
                    observed=t.evaluate("""async pct=>{
                      document.documentElement.style.fontSize=pct+'%';
                      const h=document.querySelector('h1'),s=getComputedStyle(h), body=getComputedStyle(document.body);
                      await document.fonts.ready;
                      const rect=h.getBoundingClientRect(), qr=document.querySelector('canvas[id^=ticket]')?.getBoundingClientRect();
                      return {overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,
                        heading:s.fontFamily,body:body.fontFamily,bg:body.backgroundColor,fg:body.color,
                        inter:document.fonts.check('16px "Participant Inter"'),titleWidth:rect.width,
                        qr:qr?Math.abs(qr.width-qr.height)<1:true}
                    }""",pct)
                    ok=observed['overflow']<=1 and observed['qr'] and not errors and observed["titleWidth"]>0 and (before or ('syne' in observed['heading'].lower() and 'Inter' in observed['body'] and observed['inter']))
                    records.append(dict(width=w,scale=pct,ok=ok,**observed))
                    if pct==100 and w in [390,1440] or not ok and not before:
                        t.screenshot(path=out/f'{k}-{w}-{pct}.png',mask=[t.locator('canvas')],animations='disabled',timeout=60000)
        except Exception as e:
            errors.append(str(e)[:125])
        failed=[(v['width'],v['scale'],v['overflow']) for v in records if not v['ok']]
        if errors or failed or not records:failures.append(k)
        print(k,len(records),failed[:4],errors[:1],flush=True)
        (out/(k+'.json')).write_text(json.dumps(dict(id=k,route=path,scope=engine,fixture=owner or 'guest',expected='route retained, heading visible, document overflow <=1px, square QR where present, Syne and Inter after migration',errors=errors,records=records),ensure_ascii=False))
    b.close()
    if failures and not before:sys.exit(str(failures))
