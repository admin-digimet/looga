from ux_fixtures import *
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    t=b.new_page(locale='fr-FR',viewport=dict(width=1440,height=900))
    t.route('**/*',intercept)
    t.goto(base+'/search?q=concert',wait_until='domcontentloaded')
    expect.set_options(timeout=18000)
    panel=t.locator('aside').filter(has_text='Villes').first
    for city,on in [('Abidjan',True),('Assinie',True),('Assinie',False),('Abidjan',False)]:
        choice=panel.get_by_role('button',name=city,exact=True)
        choice.click()
        expect(choice).to_have_attribute('aria-pressed',str(on).lower())
        query=parse_qs(urlparse(t.url).query)
        assert query['q']==['concert'] and (city in str(query.get('cities','')))==on
        if city=='Assinie' and on:
            expect(panel).to_contain_text('Villes (2)')
            expect(t.locator('h1')).to_contain_text('Abidjan, Assinie')
    assert 'cities' not in query
    print('cities PASS',flush=True)
    boxes=panel.locator('input[type=checkbox]')
    for i in (0,1):
        boxes.nth(i).check()
        expect(boxes.nth(i)).to_be_checked()
    expect(panel).to_contain_text('Catégories (2)')
    boxes.first.uncheck()
    expect(panel).to_contain_text('Catégories (1)')
    t.reload(wait_until='domcontentloaded')
    expect(boxes.nth(1)).to_be_checked()
    expect(boxes.first).not_to_be_checked()
    expect(t.locator('article.ux-card')).to_have_count(18)
    assert len(set(t.locator('article.ux-card a').evaluate_all('xs=>xs.map(x=>x.href)')))==18
    print('categories PASS')
    b.close()
