from playwright.sync_api import sync_playwright
import json
# Start the app with npm start before running this script.
# Requires Python Playwright and an installed Chromium browser (playwright install chromium).
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,args=[])
 page=b.new_page(viewport={'width':1440,'height':1100},device_scale_factor=1)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto('http://127.0.0.1:3000',wait_until='networkidle',timeout=90000)
 page.get_by_role('heading',name='Security posture').wait_for()
 page.wait_for_timeout(1500)
 
 assert page.get_by_text('77 additional to 99% target').is_visible()
 assert page.locator('.recharts-line').count()>=2
 page.get_by_role('button',name='Start walkthrough').click()
 assert page.get_by_text('INTERVIEW WALKTHROUGH · 1 OF 9').is_visible()
 page.get_by_role('button',name='Next: Visibility').click()
 assert page.get_by_role('heading',name='Visibility',exact=True).is_visible()
 page.get_by_role('button',name='Data sources',exact=True).click()
 assert page.get_by_role('heading',name='Active Directory',exact=True).is_visible()
 page.get_by_role('button',name='Next: Asset inventory').click()
 assert page.get_by_role('heading',name='Asset inventory',exact=True).is_visible()
 page.locator('#target').fill('100')
 assert page.locator('.target-result strong').inner_text()=='85'
 page.get_by_role('button',name='Next: Vulnerabilities').click()
 page.get_by_role('group',name='Severity filter').get_by_role('button',name='Critical').click()
 assert page.get_by_text('2 of 8 findings').is_visible()
 page.get_by_role('button',name='Exposed application dependency',exact=True).click()
 assert page.get_by_role('dialog').is_visible()
 assert page.get_by_role('heading',name='Verification criteria').is_visible()
 page.get_by_role('button',name='Close finding').click()
 page.get_by_role('button',name='Next: Identity & endpoint').click()
 page.get_by_role('button',name='Next: Infrastructure').click()
 page.get_by_role('button',name='Next: Program governance').click()
 with page.expect_download() as d:
  page.get_by_role('button',name='Export snapshot JSON').click()
 assert d.value.suggested_filename=='cedar-sound-snapshot.json'
 page.get_by_role('button',name='Next: Threat intelligence').click()
 assert page.get_by_label('Search inventory intelligence').is_visible()
 page.get_by_role('button',name='Next: Event logs').click()
 assert page.get_by_role('heading',name='Event logs',exact=True).is_visible()
 page.get_by_role('button',name='Finish walkthrough').click()
 page.get_by_role('navigation').get_by_role('button',name='Overview').click()
 fixture=json.load(open('data/demo.json'));fixture['findings']=[];fixture['mode']='lab-import'
 page.locator('input[type=file]').set_input_files({'name':'import.json','mimeType':'application/json','buffer':json.dumps(fixture).encode()})
 page.get_by_role('button',name='Alerts, 3 unread').click()
 page.get_by_role('heading',name='No finding records supplied').wait_for()
 page.get_by_role('button',name='Back to Overview').click()
 assert page.get_by_role('button',name='Alerts',exact=True).is_visible()
 page.locator('input[type=file]').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{}'})
 page.get_by_text('Unsupported snapshot schema',exact=False).wait_for()
 page.get_by_role('navigation').get_by_role('button',name='Program governance').click()
 page.once('dialog',lambda d:d.accept())
 page.get_by_role('button',name='Restore demo data').click()
 page.get_by_role('navigation').get_by_role('button',name='Overview').click()
 page.set_viewport_size({'width':390,'height':844})
 page.wait_for_timeout(1200)
 
 assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'Mobile horizontal overflow'
 assert not errors, errors
 print('PASS: desktop/mobile layout, charts, walkthrough, target slider, filters, finding modal, export, valid/invalid import, restore, no browser exceptions')
 b.close()
