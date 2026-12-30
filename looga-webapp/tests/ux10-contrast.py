"""Compare actual computed foreground/background pairs on opaque participant controls."""
from ux_fixtures import *
import re
def luminance(rgb):
    assert rgb.startswith('rgb('),rgb
    def linear(n):
        x=int(n)/255
        return x/12.92 if x<=0.04045 else ((x+.055)/1.055)**2.4
    return sum(a*linear(b) for a,b in zip((.2126,.7152,.0722),re.findall(r'\d+',rgb)))
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    t=b.new_page(locale='fr-FR')
    t.route('**/*',intercept)
    for path,selector in [('/auth/login','button[type=submit]'),('/auth/register','button[type=submit]'),('/aide','body'),('/search','body')]:
        t.goto(base+path,wait_until='domcontentloaded')
        el=t.locator(selector).first
        el.wait_for()
        fg,bg=el.evaluate('(e)=>[getComputedStyle(e).color,getComputedStyle(e).backgroundColor]')
        lo,hi=sorted(map(luminance,[fg,bg]))
        ratio=(hi+.05)/(lo+.05)
        print(path,selector,fg,bg,round(ratio,2),flush=True)
        assert ratio>=4.5
    b.close()
