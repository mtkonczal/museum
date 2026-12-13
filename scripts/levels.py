"""Traverse the modeled routes, including the two overlapping GDP galleries."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome')
 page=browser.new_page(viewport={'width':1152,'height':720})
 page.on('pageerror',lambda e: print(e,flush=True))
 page.on('console',lambda e: print(e.text[:280],flush=True) if e.type=='error' else None)
 page.goto('http://localhost:5173/?audit#jobs')
 page.wait_for_selector('[data-ready]',timeout=60000)
 page.screenshot(path='qa/jobs.jpg')
 audit=page.evaluate('audit()')
 print(audit,flush=True)
 for key in ['q','ArrowRight']:
  start=page.evaluate('state().angle')
  page.keyboard.down(key);page.wait_for_timeout(450);page.keyboard.up(key)
  assert abs(page.evaluate('state().angle')-start)>.1
 def visit(name,room,x,z,y,X,Z,Y):
  args=[room,x,z,y,X,Z,Y]
  assert page.evaluate('args=>visit(...args)',args),name
  page.wait_for_function('!state().moving',timeout=70000)
  page.wait_for_timeout(1050)
  print(name,page.evaluate('state()'),flush=True)
  assert abs(page.evaluate('state().p[2]')-y)<.02
  page.screenshot(path='qa/'+name+'.jpg')
 visit('concourse','jobs',0,20,-2.1,0,32,4.8)
 visit('gdp','gdp',3.95,23.9,0,-2.1,7,6.65)
 visit('middle','gdp',2,3,4.2,-1,13,4.3)
 visit('upper','gdp',-5.8,17,8.4,4,10,3.1)
 visit('cpi','cpi',1.9,10,0,1.9,21,3.85)
 visit('bridge','cpi',3.5,4,4.4,-4.4,12,3.4)
 visit('jolts','jolts',4.7,16.5,0,.15,5,2.85)
 browser.close()
 assert not audit['errors'],audit
