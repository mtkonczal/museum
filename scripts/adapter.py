"""Exercise external chart replacement in-memory without modifying the museum catalog."""
from playwright.sync_api import sync_playwright
from PIL import Image
from io import BytesIO
import json
with sync_playwright() as p:
 browser=p.chromium.launch(channel='chrome')
 page=browser.new_page(viewport={'width':1100,'height':670})
 manifest=json.load(open('public/manifest.json'))
 buf=BytesIO()
 Image.new('RGB',(1600,735),(15,92,110)).save(buf,format='PNG')
 csv='month,value\n2026-01,100\n'
 for item in manifest['rooms'][0]['charts']:
  item.update(imageUrl='./example.png',csvUrl='./example.csv',commentary='Adapter test',sourceNote='Test only')
 page.route('**/manifest.json',lambda route:route.fulfill(json=manifest))
 page.route('**/example.png',lambda route:route.fulfill(body=buf.getvalue(),content_type='image/png'))
 page.route('**/example.csv',lambda route:route.fulfill(body=csv,content_type='text/csv'))
 page.goto('http://localhost:5173/?audit#jobs')
 page.wait_for_selector('[data-ready]',timeout=60000)
 page.keyboard.press('v')
 page.wait_for_function('state().chart && !state().moving')
 page.keyboard.press('Enter')
 page.wait_for_selector('#picture img')
 assert page.inner_text('#notes')=='Adapter test'
 for action in ['PNG','CSV']:
  with page.expect_download() as d:page.get_by_text(action,exact=True).click()
  path=d.value.path()
  if action=='PNG':assert Image.open(path).size==(1600,735)
  else:assert path.read_text()==csv
 print('Native PNG dimensions, commentary and CSV passed.')
 browser.close()
