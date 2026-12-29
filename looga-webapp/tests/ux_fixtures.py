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
        if 'absent' in u.query or 'zzloogarecetteaucun' in u.query or empty[0]:data=[]
        if 'unique' in u.query:data=data[:1]
        if q.get('min_price')=='eq.0':data=[e for e in data if not e['min_price']]
        if q.get('id','').startswith('eq.'):return route.fulfill(json=next(e for e in data if e['id']==q['id'][3:]))
        if q.get('id','').startswith('neq.'):data=[e for e in data if e['id']!=q['id'][4:]]
        a,b=map(int,req.headers.get('range','0-99').split('-'))
        return route.fulfill(json=data[a:b+1],headers={'Content-Range':f'{a}-{b}/{len(data)}'})
    if u.path.startswith('/rest/'):return route.fulfill(json=[])
    return route.continue_()
