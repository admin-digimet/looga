"""Run against the local build only. No external request or mutation may leave this browser."""
from playwright.sync_api import sync_playwright, expect
from urllib.parse import urlparse,parse_qs
from pathlib import Path
from datetime import datetime, timedelta, timezone
import os,base64,json
base='http://127.0.0.1:3146'
out=Path(os.getenv('UX_CAPTURES','/tmp/ux143'))
out.mkdir(exist_ok=True)
def uid(n):return f'00000000-0000-4000-8000-{n:012}'
rows=[]
for i in range(27):
    day=(datetime.now(timezone.utc)+timedelta(days=i+1)).date().isoformat()
    price=0 if i%5==0 else 1500+i*500
    rows.append(dict(id=uid(i),title=['Nuit des cuivres','Atelier photo','Scène ouverte','Concert plein air','Les arts du mouvement'][i%5]+f' · {i+1}'+(' é'*90 if i==7 else ''),category='concerts',is_location_secret=i==2,city='Abidjan',event_date=day,event_time='19:00',start_at=day+'T19:00:00Z',end_at=day+'T23:00:00Z',image_url=base+f'/poster/{i}',description='Séance de démonstration. '*40,status='published',views_count=i+1,min_price=price,is_sold_out=i==3,organizer={'id':'org','name':'Collectif test'},ticket_types=[dict(id=uid(100),name='Standard',price=price,stock_remaining=0 if i==3 else 8,is_active=i!=4)]))
rows[1]['studio_content']={'version':1,'schedule':{'kind':'multi','days':[{'date':rows[2]['event_date'],'start':'19:00'}]},'activities':[dict(id=str(i),name='Scène '+str(i),date=rows[i]['event_date'],start='19:00',artistIds=[]) for i in [1,2]]}
payments=[]
empty=[False]
def intercept(route):
    req=route.request
    u=urlparse(req.url)
    if u.netloc!='127.0.0.1:3146':return route.abort()
    if req.method!='GET':
        if u.path=='/payment/init':
            payments.append(req.post_data)
            return route.fulfill(status=410,json={})
        return route.abort()
    if u.path.startswith('/poster/'):
        i=int(u.path.split('/')[-1])
        if i==6:return route.fulfill(status=404)
        color=['#45266c','#8c3318','#235254'][i%3]
        w,h=(480,600) if i%2 else (640,400)
        return route.fulfill(content_type='image/svg+xml',body=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}"><rect width="100%" height="100%" fill="{color}"/><circle cx="60%" cy="40%" r="160" fill="#ffb461"/><path fill="#fa627b" d="M0 0 L 340 420 H0Z"/><text x="18" y="{h-30}" font-size="48" font-family="sans-serif" fill="white">STUDIO / {i+1:02}</text></svg>')
    if u.path=='/rest/v1/events':
        q={k:v[0] for k,v in parse_qs(u.query).items()}
        public=q.get('is_location_secret')=='eq.false'
        if not public:assert not any(x in q.get('select','') for x in ['latitude','longitude','location_address','location_name','location_url'])
        if 'offline' in u.query:return route.fulfill(status=503)
        data=[dict(e) for e in rows if not public or not e['is_location_secret']]
        if public:
            for i,e in enumerate(data):e.update(latitude=5.33+i//2*.001,longitude=-4.02,location_name='Salle des ateliers')
        if 'absent' in u.query or empty[0]:data=[]
        if 'unique' in u.query:data=data[:1]
        if q.get('min_price')=='eq.0':data=[e for e in data if not e['min_price']]
        if q.get('id','').startswith('eq.'):return route.fulfill(json=next(e for e in data if e['id']==q['id'][3:]))
        if q.get('id','').startswith('neq.'):data=[e for e in data if e['id']!=q['id'][4:]]
        a,b=map(int,req.headers.get('range','0-99').split('-'))
        return route.fulfill(json=data[a:b+1],headers={'Content-Range':f'{a}-{b}/{len(data)}'})
    if u.path.startswith('/rest/'):return route.fulfill(json=[])
    return route.continue_()
with sync_playwright() as manager:
    browser=manager.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'],ignore_default_args=['--hide-scrollbars'])
    t=browser.new_page(reduced_motion='reduce',locale='fr-FR')
    t.route('**/*',intercept)
    expect.set_options(timeout=18000)
    errors=[]
    t.on('pageerror',lambda e:errors.append(str(e)[:120]))
    overflow=[]
    t.set_default_timeout(15000)
    def go(path):
        t.goto(base+path,wait_until='domcontentloaded',timeout=120000)
    def sizes(name):
        for w in [320,360,375,390,414,768,820,1024,1280,1440,1920]:
            t.set_viewport_size({'width':w,'height':880})
            t.wait_for_timeout(90)
            for scale in [100,200]:
                t.evaluate('(v)=>document.documentElement.style.fontSize=v+"%"',scale)
                diff=t.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth')
                if diff:overflow.append((name,w,scale,diff));print('OVERFLOW',name,w,scale,diff)
            t.evaluate('document.documentElement.style.fontSize=""')
            if w in [390,1440]:t.screenshot(path=out/f'{name}-{w}.png')
        print('widths',name)
    if not os.getenv('UX_DETAIL_ONLY'):
        go('/')
        t.wait_for_selector('article.ux-card')
        t.wait_for_timeout(600)
        ids=t.locator('main a[href^="/events/"]').evaluate_all('a=>a.map(x=>x.href)')
        assert len(set(ids))==len(ids)
        print('unique',len(ids))
        sizes('home')
        assert t.locator('main h2').first.inner_text()
        assert t.get_by_text('C’EST QUOI TON MOOD ?',exact=True).count()==1
        expect(t.locator('header a').first).to_have_attribute('href','/')
        t.evaluate('window.scrollTo(0,400)')
        expect(t.locator('header.fusion-nav')).to_have_attribute('data-compact','true')
        t.evaluate('window.scrollTo(0,0)')
        empty[0]=True
        t.reload()
        t.wait_for_selector('text=Aucune sortie disponible')
        assert not t.locator('article.ux-card').count()
        assert not t.get_by_text('À la une',exact=True).count()
        empty[0]=False
        print('empty home')

        t.locator('header input').fill('jazz')
        t.wait_for_selector('.suggestions a')
        t.locator('header select').select_option('Abidjan')
        t.wait_for_url('**/search?*q=jazz*')
        assert 'cities=Abidjan' in t.url
        t.reload()
        t.wait_for_selector('article.ux-card')
        expect(t.locator('header input')).to_have_value('jazz')
        sizes('search')
        expect(t.locator('article.ux-card')).to_have_count(18)
        t.locator('header input').fill('')
        t.get_by_text('Effacer l’historique').click()
        t.locator('header input').fill('jazz')
        t.keyboard.press('Escape')
        t.get_by_label('Du',exact=True).first.fill(rows[0]['event_date'])
        assert 'from=' in t.url
        t.get_by_text("Voir plus d'événements",exact=True).or_(t.get_by_text('Voir plus d’événements',exact=True)).click()
        expect(t.locator('article.ux-card')).to_have_count(27)
        assert len(set(t.locator('article.ux-card a').evaluate_all('els=>els.map(x=>x.href)')))==27
        assert t.locator('article.ux-card').nth(6).get_by_text('Visuel indisponible').count()
        print('pagination')
        t.locator('main select').select_option('price_desc')
        expect(t.locator('article.ux-card a').first).to_have_attribute('href','/events/'+uid(26))
        t.get_by_label('Maximum FCFA').first.fill('2500')
        t.wait_for_timeout(250)
        t.get_by_text('Afficher la carte',exact=True).click()
        t.wait_for_selector('.ux-pin')
        t.locator('.ux-pin').first.click(force=True)
        t.wait_for_selector('.leaflet-popup-content a')
        expect(t.locator('.leaflet-popup-content a').first).to_be_visible()
        t.get_by_text('Revenir à la liste',exact=True).click()
        t.wait_for_selector('article.ux-card')
        print('map')
        t.set_viewport_size({'width':390,'height':850})
        trigger=t.locator('button[aria-haspopup=dialog]').last
        trigger.click()
        t.keyboard.press('Escape')
        expect(trigger).to_be_focused()
        trigger.click()
        t.locator('dialog').get_by_text('Gratuit',exact=True).click()
        t.locator('dialog').get_by_text('Afficher',exact=False).click()
        expect(trigger).to_be_focused()
        trigger.click()
        t.get_by_label('Fermer les filtres').click()
        expect(trigger).to_be_focused()
        print('focus')
        t.get_by_text('Tout effacer').click()
        t.get_by_text('À proximité',exact=True).click()
        t.wait_for_selector('text=Position indisponible')
        print('refusal')
        heart=t.locator('article.ux-card button').first
        heart.click()
        expect(heart).to_have_attribute('aria-pressed','true')
        t.reload(wait_until='domcontentloaded')
        t.wait_for_selector('article.ux-card')
        expect(heart).to_have_attribute('aria-pressed','true')
        heart.click()
        expect(heart).to_have_attribute('aria-pressed','false')
        print('favorite')
        t.locator('main select').select_option('date_desc')
        before=t.url
        t.locator('article.ux-card a').first.click()
        t.wait_for_selector('.looga-detail-header')
        t.locator('.looga-detail-back').click()
        t.wait_for_selector('article.ux-card')
        assert t.url==before
        print('back filters')
        t.context.set_geolocation({'latitude':5.33,'longitude':-4.02})
        t.context.grant_permissions(['geolocation'])
        t.get_by_text('À proximité',exact=True).click()
        t.wait_for_selector('text=Désactiver la proximité')
        assert '5.33' not in t.url
        t.context.clear_permissions()
        t.wait_for_selector('text=À proximité',timeout=7000)
        print('permission revoked')
    for i,label in [(2,'Lieu secret'),(3,'Épuisé'),(4,'Billetterie fermée'),(0,'Gratuit')]:
        go('/events/'+uid(i))
        t.wait_for_selector('.looga-detail-header')
        assert label in t.locator('main').inner_text(),label
        if i==2: assert not t.locator('main .ux-pin').count()
        print('status',label)
    go('/events/'+uid(1))
    t.wait_for_selector('.looga-detail-header')
    expect(t.locator('#programme details')).to_have_count(2)
    sizes('detail')
    t.locator('.looga-booking-desktop button').click()
    t.wait_for_selector('dialog.booking')
    sizes('booking')
    t.locator('dialog.booking button[aria-label^="Ajouter un billet"]').click()
    t.keyboard.press('Escape')
    t.locator('.looga-booking-desktop button').click()
    expect(t.locator('dialog.booking .looga-ticket-quantity span')).to_have_text('2')
    t.locator('.book-action').click()
    t.wait_for_url('**/auth/login**',timeout=90000)
    t.evaluate("""()=>{localStorage.setItem('looga_auth_user',JSON.stringify({id:'00000000-0000-4000-8000-000000000200',name:'Test'}));localStorage.setItem('looga_auth_token','local.'+btoa(JSON.stringify({exp:4102444800}))+'.test')}""")
    go('/events/'+uid(1))
    expect(t.locator('dialog.booking .looga-ticket-quantity span')).to_have_text('2')
    rows[1]['ticket_types'][0]['stock_remaining']=1
    t.locator('.book-action').click()
    t.wait_for_selector('text=Disponibilité ou tarif modifié')
    assert not payments
    rows[1]['ticket_types'][0]['stock_remaining']=8
    t.locator('.book-action').click()
    t.wait_for_selector('text=Modifier mes billets')
    t.locator('.book-action').evaluate('b=>{b.click();b.click()}')
    t.wait_for_selector('text=Réservation expirée')
    assert len(payments)==1
    print('resume expiration double')
    t.evaluate('localStorage.clear()')
    go('/search?q=unique')
    t.wait_for_selector('article.ux-card')
    assert '1 sur 1 événements' not in t.locator('main').inner_text()
    go('/search?q=absent')
    t.wait_for_selector('text=Pas de sortie')
    go('/search?q=offline')
    t.wait_for_selector('text=Une erreur est survenue',timeout=20000)
    print('empty error')
    browser.close()
    assert not errors,errors
    assert not overflow,overflow
    print('PASS')
