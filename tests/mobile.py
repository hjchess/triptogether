from playwright.sync_api import sync_playwright
import os,subprocess,tempfile,time
host='http://127.0.0.1:3987'
with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
 os.environ.pop('DATABASE_URL',None);os.environ.pop('VERCEL',None)
 server=subprocess.Popen(['node','server/start.mjs'],env=dict(os.environ,CREATE_KEY='testing',DATA_DIR=d,PORT='3987'))
 try:
  time.sleep(0.8)
  b=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--no-sandbox','--disable-gpu'])
  def page():
   p=b.new_page(viewport={'width':390,'height':844});p.set_default_timeout(3500)
   p.on('pageerror',lambda e:print('error',e))
   p.goto(host);p.wait_for_selector('header');return p
  def click(p,key):p.click('[data-a="'+key+'"]')
  def save(p):p.click('form .primary');p.wait_for_timeout(400)
  def fill(p,**data):
   for k,v in data.items():p.fill('input[name="'+k+'"]',v)
  p=page();p.wait_for_timeout(700)
  click(p,'sample');p.wait_for_timeout(300)
  click(p,'tab:2')
  click(p,'add:cost');fill(p,title='Test',amount='10');save(p)
  assert '336.90' in p.inner_text('main')
  for i in range(4):
   p.select_option('#language',str(i));p.wait_for_timeout(400)
   assert p.evaluate('document.documentElement.scrollWidth')<=390
  p.select_option('#language','0');p.wait_for_timeout(400)
  p.context.set_offline(True);p.reload();p.wait_for_selector('nav');assert 'Lisbon' in p.inner_text('main')
  print('Offline, locale and expenses passed')
  p=page();click(p,'new');fill(p,title='Road trip',name='A');fill(p,key='testing',**{'pass':'abcdefgh'})
  save(p);assert 'Recovery code' in p.inner_text('dialog');click(p,'close');click(p,'tab:3')
  for mode in ['member','viewer']:
   click(p,'invite:'+mode);link=p.inner_text('code');click(p,'close')
   x=page();x.goto(link);fill(x,name='B',**{'pass':'abcdefgh'});save(x)
   if mode=='member':
    click(x,'close');x.reload();x.wait_for_selector('nav');x.context.set_offline(True)
    click(x,'add:activity');fill(x,title='Museum');save(x);x.reload();x.wait_for_selector('article')
    x.context.set_offline(False);x.wait_for_timeout(800);p.reload();p.wait_for_selector('article');click(p,'tab:3')
   else:
    x.wait_for_selector('article');assert not x.locator('[data-a="add:activity"]').count()
  print('Shared trip, offline write, session persistence and viewer passed')
  p=page();click(p,'import')
  p.fill('[name=text]','{"title":"AI trip","place":"Bali","start":"2027-01-02","end":"2027-01-05","currency":"AUD","people":["Ana","Bo"],"lines":[{"kind":"activity","title":"Surf","date":"2027-01-02"},{"kind":"cost","title":"Villa","payer":"Bo","amount":100}]}')
  p.click('form .primary');p.wait_for_selector('[name=who]');fill(p,key='testing');save(p)
  assert 'Recovery code' in p.inner_text('dialog');p.wait_for_timeout(600);click(p,'close')
  assert p.evaluate('document.documentElement.dataset.theme')=='coast'
  assert 'Surf' in p.inner_text('main') and 'Synced' in p.inner_text('main')
  click(p,'tab:3');click(p,'invite:member');link=p.inner_text('code')
  x=page();x.goto(link);fill(x,name='bo');save(x);click(x,'close')
  assert '2 People' in x.inner_text('main') and 'Surf' in x.inner_text('main')
  x=page();x.goto(link);fill(x,name='Bo');save(x);assert 'Name taken' in x.inner_text('dialog')
  print('AI import, shared upload, name claim and theme passed')
 finally:server.terminate()

