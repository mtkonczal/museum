from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 browser=p.chromium.launch(channel="chrome",args=['--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1320,'height':810})
 errors=[]
 page.on('console',lambda e:errors.append(e.text[:500]) if e.type=='error' else None)
 page.on('pageerror',lambda e: errors.append(str(e)))
 for id in ['jobs','cpi','gdp','study']:
  page.goto('about:blank')
  page.goto('http://localhost:5173/?audit#'+id)
  page.wait_for_selector('[data-ready]',timeout=60000)
  page.wait_for_timeout(1700)
  page.screenshot(path='qa/'+id+'.jpg')
  print(id,flush=True)
  if id=='jobs':
   result=page.evaluate('audit()')
   print(result,flush=True);errors.extend(result['errors'])
  print(page.evaluate('''async()=>{let t=performance.now();for(let i=0;i<90;i++)await new Promise(requestAnimationFrame);let gl=document.querySelector('canvas').getContext('webgl2');return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),90000/(performance.now()-t)]}'''),flush=True)
 browser.close()
 assert not errors,errors
