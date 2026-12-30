"""Keyboard dismissal, restoration and menu links, without a production session."""
from ux_fixtures import *
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    t=b.new_page(locale='fr-FR',reduced_motion='reduce',viewport=dict(width=1440,height=900))
    t.route('**/*',intercept)
    expect.set_options(timeout=15000)
    t.goto(base+'/events/'+uid(0),wait_until='domcontentloaded')
    trigger=t.locator('#billetterie button').first
    dialog=t.locator('dialog.booking')
    for key in ('Escape','close'):
        trigger.press('Enter')
        expect(dialog.locator('h2').first).to_be_focused()
        if key=='Escape':
            dialog.locator('[aria-label^="Ajouter un billet"]').press('Enter')
            t.keyboard.press('Escape')
        else:
            expect(dialog.locator('.looga-ticket-quantity span')).to_have_text('2')
            dialog.locator('[aria-label="Fermer"]').press('Enter')
        expect(trigger).to_be_focused()
    print('booking PASS',flush=True)
    t.evaluate("""id=>{
        localStorage.setItem('looga_auth_user',JSON.stringify({id,name:'Fixture '+ 'Long '.repeat(16)}));
        localStorage.setItem('looga_auth_token','local.'+btoa(JSON.stringify({exp:4102444800}))+'.test')
    }""",uid(201))
    t.goto(base+'/',wait_until='domcontentloaded')
    menu=t.locator('button[aria-haspopup=menu]:visible').first
    menu.press('Enter')
    panel=t.locator('[role=menu]')
    expect(panel).to_be_visible()
    assert set(panel.locator('a').evaluate_all('xs=>xs.map(x=>x.pathname)')) >= {'/tickets','/favorites','/profile','/parametres'}
    assert t.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    t.keyboard.press('Escape')
    expect(menu).to_be_focused()
    menu.click()
    expect(panel).to_be_visible()
    t.mouse.click(2,500)
    expect(panel).not_to_be_visible()
    print('menu PASS')
    b.close()
