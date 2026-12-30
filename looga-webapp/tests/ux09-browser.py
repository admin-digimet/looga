"""Run on loopback with the same transport isolation as ux143-browser.py."""
from ux_fixtures import *
calls=[]
support=[]
def transport(route):
    r=route.request
    url=urlparse(r.url)
    if url.path=='/rest/v1/tickets' and 'payment_ref' in url.query:
        ref=parse_qs(url.query)['payment_ref'][0][3:]
        calls.append(ref)
        if ref=='network':return route.abort()
        return route.fulfill(json=[dict(id=uid(88),status=ref)] if ref!='none' else [])
    if url.path=='/rest/v1/support_messages':
        support.append(r.method)
        if len(support)==1:return route.abort()
        return route.fulfill(status=201)
    return intercept(route)

with sync_playwright() as manager:
    b=manager.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    t=b.new_page(reduced_motion='reduce',locale='fr-FR')
    t.route('**/*',transport)
    t.set_default_timeout(7000)
    def go(path):
        t.goto(base+path,wait_until='domcontentloaded')
    def title(text):
        expect(t.locator('main h1').first).to_have_text(text)
    def check():
        assert t.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),t.url
    if 'pay' in os.getenv('CHECKS','pay contact nav search free routes'):
        for q in ['', '?reference=++','?ref=%20']:
            go('/payment/error'+q)
            title('Référence manquante')
            for href in ['/tickets','/contact']:expect(t.locator('main a[href="'+href+'"]')).to_be_visible()
            assert not calls
        t.evaluate("sessionStorage.setItem('looga_last_payment_ref','pending')")
        for q,ref in [('', 'pending'),('?ref=none','none'),('?ref=none&reference=unknown','unknown')]:
            calls.clear()
            go('/payment/error'+q)
            title('Paiement non confirmé')
            assert calls==[ref]
        go('/payment/error?ref=network')
        title('Vérification indisponible')
        assert calls.count('network')==2
        for status in ['valid','used']:
            calls.clear()
            go('/payment/error?ref='+status)
            t.wait_for_url('**/payment/success?*')
            assert calls and set(calls)=={status}
        t.add_init_script("""Object.defineProperty(window,'sessionStorage',{get(){throw Error('blocked')}})""")
        calls.clear()
        go('/payment/error')
        title('Référence manquante')
        assert not calls
        t.close()
        t=b.new_page(reduced_motion='reduce',locale='fr-FR')
        t.route('**/*',transport)
        t.set_default_timeout(7000)
        print('payment PASS')
    if 'contact' in os.getenv('CHECKS','contact'):
        go('/auth/login?redirect=%2Ftickets')
        t.get_by_text('Mot de passe oublié ?',exact=True).press('Enter')
        t.wait_for_url('**/contact')
        for label,value in zip(['Nom complet','Email','Sujet','Message'],['Test','invalid','Sujet','x'*2001]):
            field=t.get_by_label(label,exact=True)
            t.locator('label').filter(has_text=label).first.click()
            expect(field).to_be_focused()
            field.fill(value)
        assert len(field.input_value())==2000
        send=t.get_by_role('button',name='Envoyer',exact=True)
        send.click()
        email=t.get_by_label('Email',exact=True)
        expect(email).to_be_focused()
        assert not support
        email.fill('test@example.invalid')
        email.press('Tab')
        expect(t.get_by_label('Sujet',exact=True)).to_be_focused()
        send.click()
        expect(t.locator('form [role=alert]').first).to_be_visible()
        assert len(field.input_value())==2000
        send.click()
        expect(t.get_by_text('Message envoyé')).to_be_visible()
        assert support==['POST','POST']
        t.go_back()
        t.wait_for_url('**/auth/login?redirect=*')
        print('contact PASS')
    if 'search' in os.getenv('CHECKS','search'):
        for w in [320,390]:
            t.set_viewport_size({'width':w,'height':850})
            go('/search?q=zzloogarecetteaucun')
            expect(t.get_by_text('Vérifie l’orthographe',exact=False)).to_be_visible()
            t.get_by_text('Tout effacer',exact=True).click()
            links=t.locator('article.ux-card a')
            expect(links).to_have_count(18)
            t.get_by_text('Voir plus d’événements',exact=True).click()
            expect(links).to_have_count(27)
            assert len(set(links.evaluate_all('xs=>xs.map(x=>x.href)')))==27
            links.last.click()
            t.wait_for_selector('.looga-detail-header')
            t.go_back()
            expect(links).to_have_count(27)
            expect(links.last).to_be_in_viewport()
            print('back',w)
        go('/search')
        t.get_by_role('button',name='Carte',exact=True).click()
        t.wait_for_selector('.ux-pin')
        for _ in range(2):
            assert t.locator('main li a[href^="/events/"]').count()==26
            assert not t.locator('main a[href="/events/'+uid(2)+'"]').count()
            assert t.locator('.ux-pin').count()<26
            t.locator('.leaflet-control-zoom-in').click()
            t.wait_for_timeout(450)
            t.locator('.leaflet-control-zoom-out').click()
            t.get_by_role('button',name='Liste',exact=True).click()
            t.get_by_role('button',name='Carte',exact=True).click()
            t.wait_for_selector('.ux-pin')
        print('map PASS')
    if 'free' in os.getenv('CHECKS','free'):
        t.set_viewport_size({'width':1440,'height':900})
        go('/events/'+uid(0))
        choose=t.locator('#billetterie button').first
        choose.click()
        modal=t.locator('dialog.booking')
        expect(modal).to_be_visible()
        assert 'Gratuit · Aucun frais' in modal.inner_text()
        for s in ['2 %','prestataire','Paiement','une seule catégorie']:
            assert s not in modal.inner_text()
        t.locator('dialog.booking button[aria-label^="Ajouter un billet"]').click()
        t.keyboard.press('Escape')
        expect(choose).to_be_focused()
        choose.click()
        expect(t.locator('dialog.booking .looga-ticket-quantity span')).to_have_text('2')
        t.keyboard.press('Escape')
        print('free PASS')
    if 'nav' in os.getenv('CHECKS','nav'):
        for path in ['/','/search','/events/'+uid(1),'/aide','/organisateur']:
            go(path)
            t.wait_for_selector('header select')
            for w in [320,390,1023,1024,1280,1440,1920]:
                t.set_viewport_size({'width':w,'height':850})
                check()
                h=t.locator('header.fusion-nav').first
                search=h.locator('input').first.bounding_box()
                city=h.locator('select').first.bounding_box()
                button=h.locator('button[aria-label=Rechercher]').bounding_box()
                assert button['width']>=48 and button['height']>=48
                if w<1024:
                    assert search['y']>=city['y']+city['height']-1
                    if path=='/':assert 110<=h.bounding_box()['height']<=120,h.bounding_box()
                else:assert city['x']+city['width']<=button['x']+1
                assert search['x']+search['width']<=button['x']+1
            print('nav',path[:9])
    if 'routes' in os.getenv('CHECKS','routes'):
        for path in ['/a-propos','/aide','/auth/register','/carrieres','/communaute','/securite','/mobile','/favorites','/confidentialite','/cgu','/organisateur','/organisateur/'+uid(9),'/payment/success']:
            go(path)
            t.wait_for_timeout(400)
            assert 'Application error' not in t.locator('body').inner_text()
            if path in ['/cgu','/confidentialite']:
                assert not t.locator('main h2').first.locator('xpath=preceding-sibling::span').count()
            if path.startswith('/organisateur/'):
                expect(t.get_by_text('Collectif test',exact=True).first).to_be_visible()
                width=320
                t.set_viewport_size({'width':width,'height':850})
                check()
                expect(t.locator('header a[href="/auth/login"]')).to_be_visible()
            if path=='/organisateur':
                assert 'immédiatement' not in t.locator('main').inner_text()
                assert t.locator('main a[href="/contact"]').count()>0
                assert t.locator('main a[href^="https://pro.looga-ci.com"]').count()>0
            print('public',path[:16])
        for path in ['/parametres','/tickets','/tickets/'+uid(2),'/profile']+['/profile/'+k for k in ['aide','billets','informations','legal','notifications','securite','suppression']]:
            go(path)
            t.wait_for_url('**/auth/login**')
            print('protected',path[:24])
    b.close()
    print('PASS')
