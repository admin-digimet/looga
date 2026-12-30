"""Check guest boundaries in an isolated browser, independently from member tests."""
from ux_fixtures import *
routes=json.loads(Path(__file__).with_name('ux10-routes.json').read_text())
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    t=b.new_page(locale='fr-FR',viewport={'width':1440,'height':900})
    t.route('**/*',intercept)
    private=[]
    t.on('request',lambda req: private.append(req.url) if urlparse(req.url).path in ['/rest/v1/tickets','/rest/v1/profiles'] else None)
    t.goto(base+'/',wait_until='domcontentloaded')
    expect(t.locator('header a[href^="/auth/login"]').filter(has_text='Connexion').first).to_be_visible(timeout=15000)
    for n in [16,17,*range(21,30),20]:
        path=routes[f'W{n}'].replace('[id]',uid(99))
        t.goto(base+path,wait_until='domcontentloaded')
        if n==20:
            t.wait_for_selector('h1')
            assert urlparse(t.url).path==path
        else:
            t.wait_for_url('**/auth/login**')
            assert urlparse(t.url).path=='/auth/login'
        assert not private and not t.locator('canvas').count()
        print(path,'PASS',flush=True)
    b.close()
