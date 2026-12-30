"""Behavioural checks. Every transport is intercepted before first navigation."""
from ux_fixtures import *
from urllib.parse import unquote
import re
owner=''
deny=False
patches=[]
weekends=[]
def api(route):
    req=route.request
    u=urlparse(req.url)
    if u.netloc!='127.0.0.1:3146':return route.abort()
    if u.path=='/rest/v1/tickets':
        if deny:return route.fulfill(status=403,json={})
        return route.fulfill(json=[dict(id=uid(99+i),event_id=uid(1),event=dict(rows[1],title='Pass '+owner+str(i)),ticket_type=dict(name='Standard'),ticket_number='SPECIMEN',status=status) for i,status in enumerate(['valid','used','cancelled','pending'])] if owner else [])
    if u.path=='/rest/v1/profiles' and req.method=='PATCH':
        patches.append(req.post_data_json)
        return route.fulfill(json=[patches[-1]])
    if u.path=='/rest/v1/events' and 'start_at.gte.' in unquote(u.query):
        start,end=re.search(r'start_at.gte.([^,]+),start_at.lt.([^)]+)',unquote(u.query)).groups()
        weekends.append((start,end))
        subset=[e for e in rows if start<=e['start_at']<end]
        return route.fulfill(json=subset,headers={'content-range':f'0-{len(subset)-1}/{len(subset)}'})
    if u.path.startswith('/storage/v1/object/sign/'):
        if req.method=='POST':return route.fulfill(json=[{'path':p,'signedURL':f'/object/sign/{i}'} for i,p in enumerate(req.post_data_json['paths'])])
        return route.fulfill(content_type='image/svg+xml',body='<svg width="60" height="30" xmlns="http://www.w3.org/2000/svg"><rect width="60" height="30" fill="purple"/></svg>')
    return intercept(route)
with sync_playwright() as pw:
    engine=os.getenv('ENGINE','chromium')
    b=getattr(pw,engine).launch(**({'executable_path':'/usr/bin/chromium','args':['--no-sandbox']} if engine=='chromium' else {}))
    t=b.new_page(locale='fr-FR',timezone_id='Africa/Abidjan',reduced_motion='reduce')
    t.route('**/*',api)
    t.set_default_timeout(15000)
    expect.set_options(timeout=12000)
    def go(path):
        t.goto(base+path,wait_until='domcontentloaded',timeout=45000)
    def login(key,expires=4102444800):
        global owner
        owner=key
        t.evaluate("""([k,exp])=>{localStorage.clear();if(k){
        localStorage.setItem('looga_auth_user',JSON.stringify({id:'00000000-0000-4000-8000-00000000020'+(k=='A'?1:2),name:'Fixture '+k}));
        localStorage.setItem('looga_auth_token','local.'+btoa(JSON.stringify({exp}))+'.test')}}""",[key,expires])
    def text(s):return t.get_by_text(s,exact=True).first
    def step(msg):print(engine,msg,'PASS',flush=True)
    go('/')
    t.wait_for_selector('article.ux-card')
    if not os.getenv('PRIVATE_ONLY'):
        t.set_viewport_size({'width':320,'height':850})
        header=t.locator('header.fusion-nav')
        assert abs(header.bounding_box()['height']-120)<=1
        search=header.locator('input')
        search.fill('test')
        t.wait_for_selector('.suggestions a')
        t.evaluate('scrollTo(0,240)')
        expect(header).to_have_attribute('data-compact','true')
        expect(search).to_be_focused()
        assert abs(header.bounding_box()['height']-112)<=1
        t.keyboard.press('Escape')
        expect(t.locator('.suggestions')).to_have_count(0)
        expect(header.locator('a[aria-current=page]')).to_have_count(1)
        categories=t.locator('main a[href^="/search?categories="]')
        assert len(set(categories.evaluate_all('xs=>xs.map(e=>e.href)')))==4
        step('CV07 and categories')
        t.set_viewport_size({'width':1440,'height':900})
        for i,row in enumerate(rows):
            day=(datetime(2027,1,1)+timedelta(days=i//2)).date().isoformat()
            row.update(event_date=day,start_at=day+'T19:00:00Z',end_at=day+'T23:00:00Z')
        for day,first,remaining in [(1,'01',6),(3,'01',2),(4,'08',6)]:
            t.clock.set_fixed_time(datetime(2027,1,day,9,tzinfo=timezone.utc))
            go('/search?period=weekend')
            expect(t.locator('article.ux-card')).to_have_count(remaining)
            assert weekends[-1][0].startswith('2027-01-'+first+'T18:00')
        step('weekend Friday Sunday Monday')
        t.clock.set_fixed_time(datetime(2027,1,1,9,tzinfo=timezone.utc))
        rows[1]['studio_content'].update(gallery=[dict(id=uid(i),path=uid(1)+'/'+uid(i)+'.webp') for i in [33,34]],artists=[dict(id=uid(48),name='Artiste test')])
        go('/events/'+uid(1))
        gallery=t.locator('#galerie button:has(img)').first
        gallery.press('Enter')
        expect(t.locator('dialog.looga-lightbox')).to_be_visible()
        t.keyboard.press('ArrowRight')
        t.keyboard.press('Escape')
        expect(gallery).to_be_focused()
        expect(text('Artiste test')).to_be_visible()
        step('gallery keyboard and artist')
        go('/events/'+uid(0))
        t.locator('#billetterie button').first.click()
        dialog=t.locator('dialog.booking')
        dialog.locator('[aria-label^="Ajouter un billet"]').click()
        for key in ['Tab']*8+['Shift+Tab']*8:
            t.keyboard.press(key)
            assert dialog.evaluate('d=>d.contains(document.activeElement)')
        t.locator('.book-action').click()
        t.wait_for_url('**/auth/login**')
        login('A')
        go('/events/'+uid(0))
        expect(t.locator('dialog.booking .looga-ticket-quantity span')).to_have_text('2')
        rows[0]['ticket_types'][0]['stock_remaining']=1
        t.locator('.book-action').click()
        expect(t.get_by_text('Disponibilité ou tarif modifié',exact=False)).to_be_visible()
        assert not payments
        step('two free tickets resume revalidation')
    login('A')
    go('/profile/informations')
    text('Nom complet').click()
    name=t.locator('dialog input')
    name.fill('X')
    assert not name.evaluate('e=>e.checkValidity()')
    t.keyboard.press('Escape')
    expect(t.locator('dialog[open]')).to_have_count(0)
    text('Nom complet').click()
    name.fill('Test local')
    text('Enregistrer').click()
    expect(text('Test local')).to_be_visible()
    assert patches==[{'name':'Test local'}]
    go('/profile/notifications')
    toggle=t.locator('[role=switch]:enabled').first
    old=toggle.get_attribute('aria-checked')
    toggle.press('Space')
    expect(toggle).to_have_attribute('aria-checked','true' if old=='false' else 'false')
    go('/profile')
    text('Se déconnecter').click()
    text('Annuler').click()
    expect(t.locator('dialog[open]')).to_have_count(0)
    step('profile validation cancellation and preferences')
    go('/tickets')
    text('Pass A0').click()
    t.wait_for_selector('main canvas')
    t.locator('main button:has(svg.lucide-qr-code)').first.click()
    qr=t.locator('[role=dialog] svg[width="256"]')
    expect(qr).to_be_visible()
    for w,h in [(320,780),(780,320)]:
        t.set_viewport_size(dict(width=w,height=h))
        rect=qr.bounding_box()
        assert abs(rect['width']-rect['height'])<1 and rect['x']>=12
    t.keyboard.press('Escape')
    expect(qr).to_have_count(0)
    step('ticket and QR specimen')
    login('B')
    t.reload()
    expect(text('Pass B0')).to_be_visible()
    t.go_back()
    expect(text('Pass B0')).to_be_visible()
    assert 'Pass A' not in t.locator('body').inner_text()
    deny=True
    go('/tickets')
    expect(t.locator('main [role=alert]')).to_be_visible(timeout=26000)
    assert 'Pass A' not in t.locator('body').inner_text()
    deny=False
    login('B',1)
    go('/tickets')
    t.wait_for_url('**/auth/login**')
    step('isolation reload back forbidden expired')
    b.close()
