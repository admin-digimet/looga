from ux_fixtures import *
with sync_playwright() as m:
    b=m.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    t=b.new_page(reduced_motion='reduce',locale='fr-FR')
    t.route('**/*',intercept)
    t.set_default_timeout(12000)
    for poster in ['1','0','6','']:
        for item in rows:
            item['image_url']=base+'/poster/'+poster if poster else ''
            item['title']='Z'*120
            if poster=='1':
                item['min_price']=item['ticket_types'][0]['price']=0
            else:
                item['min_price']=item['ticket_types'][0]['price']=1500
        t.goto(base+'/',wait_until='domcontentloaded')
        t.wait_for_selector('article.ux-card')
        link=t.get_by_text('Découvrir l’événement',exact=True)
        if not poster:
            expect(link).to_have_count(0)
            print('no feature PASS')
            continue
        expect(link).to_be_visible()
        feature=t.locator('section').filter(has=link).last
        if poster=='6':expect(feature.get_by_text('Visuel indisponible')).to_be_visible()
        else:expect(feature.locator('img').last).to_have_css('object-fit','contain')
        if poster=='1':assert 'Gratuit' in feature.inner_text()
        for w in [320,390,1440]:
            t.set_viewport_size({'width':w,'height':850})
            link.evaluate('e=>e.scrollIntoView({block:"center"})')
            assert t.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            link.click(trial=True)
        print('feature',poster,'PASS')
    held=[]
    t.route('**/rest/v1/tickets?*',lambda route:held.append(route))
    t.goto(base+'/payment/error?ref=fixture',wait_until='domcontentloaded')
    heading=t.locator('main h1')
    expect(heading).to_have_text('Nous vérifions ton paiement')
    t.wait_for_timeout(100)
    assert len(held)==1
    held[0].fulfill(json=[])
    expect(heading).to_have_text('Paiement non confirmé')
    t.evaluate("history.pushState(null,'','/payment/error?reference=++')")
    expect(heading).to_have_text('Référence manquante')
    assert len(held)==1
    print('payment wait and navigation PASS')
    rows[2].update(latitude=47.123456,longitude=-73.987654,location_name='SECRET_TEST_SITE',location_address='SECRET_TEST_SITE')
    t.goto(base+'/events/'+uid(2),wait_until='domcontentloaded')
    t.wait_for_selector('.looga-detail-header')
    for value in ['47.123456','-73.987654','SECRET_TEST_SITE']:
        assert value not in t.content() and value not in t.url
    print('secret PASS')
    b.close()
