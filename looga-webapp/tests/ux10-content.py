"""Catalogue price labels, host verification, descriptions and measured views."""
from ux_fixtures import *
host={'id':uid(700),'name':'Association témoin'}
def handler(route):
    if route.request.url==base+'/rest/v1/rpc/org07_public':
        assert route.request.post_data_json=={'p_id':host['id']}
        return route.fulfill(json=host)
    return intercept(route)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    t=b.new_page(locale='fr-FR',timezone_id='Africa/Abidjan')
    t.route('**/*',handler)
    expect.set_options(timeout=16000)
    def go(path):
        t.goto(base+path,wait_until='domcontentloaded',timeout=45000)
    for i,amounts in enumerate([[0],[1500],[1500,2500],[2000,2000],[0,2000],[]],6):
        rows[i].update(min_price=min(amounts) if amounts else None,ticket_types=[
            dict(id=uid(500+2*i+j),name=str(j),price=price,stock_remaining=8,is_active=True)
            for j,price in enumerate(amounts)])
    go('/search')
    for i,label in enumerate(['Gratuit','1 500 FCFA','À partir de 1 500 FCFA','2 000 FCFA','Gratuit et payant','Prix non renseigné'],6):
        card=t.locator('article').filter(has=t.locator('[id="card-'+uid(i)+'"]'))
        expect(card.locator('strong')).to_have_text(label)
    print('prices PASS',flush=True)
    event=rows[1]
    event.update(organizer=host,organizer_id=host['id'])
    detail='/events/'+uid(1)
    for flag,desc in [(True,'Première ligne\n<b>Test</b> '+('Texte descriptif. '*120)),(False,'Court'),(None,'')]:
        if flag is None:host.pop('verified',None)
        else:host['verified']=flag
        event['description']=desc
        go(detail)
        t.wait_for_selector('.looga-detail-header')
        profile=t.locator('a[href="/organisateur/'+host['id']+'"]').filter(has_text=host['name'])
        expect(profile.first).to_be_visible()
        expect(profile.locator('strong')).to_have_count(1 if flag else 0)
        button=t.locator('.looga-about-more')
        if flag:
            button.press('Enter')
            expect(button).to_have_attribute('aria-expanded','true')
            assert t.locator('.looga-about-description').text_content()==desc.strip()
            button.press('Space')
            expect(button).to_have_attribute('aria-expanded','false')
        else:
            expect(button).to_have_count(0)
            expect(t.locator('#a-propos')).to_have_count(int(bool(desc)))
    print('description and verification PASS',flush=True)
    go('/')
    heading=t.get_by_role('heading',name='Les plus consultés')
    links=heading.locator('..').locator('article a')
    expect(links.first).to_be_attached()
    values=[int(x.split('-')[-1]) for x in links.evaluate_all('xs=>xs.map(x=>x.id)')]
    assert len(values)>1 and values==sorted(values,reverse=True)
    for event in rows:event['views_count']=0
    go('/')
    expect(t.locator('article.ux-card').first).to_be_visible()
    expect(heading).to_have_count(0)
    print('views PASS')
    b.close()
