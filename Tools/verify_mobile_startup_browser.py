"""Browser regression: pass URL, expected runtime version, and optional local faults."""
from playwright.sync_api import sync_playwright
import sys
url=sys.argv[1]
expected=sys.argv[2]
with sync_playwright() as p:
 for name in ['webkit','chromium']:
  b=getattr(p,name).launch()
  opts=dict(viewport={'width':844,'height':390},is_mobile=True,has_touch=True)
  for mode in ['normal','frame-paused','blocked-module','slow-image'] if 'local' in sys.argv else ['normal','frame-paused']:
   ctx=b.new_context(**opts);q=ctx.new_page();faults=[]
   q.on('pageerror',lambda e:faults.append(str(e)))
   if mode=='frame-paused':
    q.add_init_script("window.requestAnimationFrame=function(){return 1};")
   if mode=='blocked-module':q.route('**/boot.js', lambda r:r.abort())
   if mode=='slow-image':
    q.add_init_script("var realTimer=window.setTimeout;window.setTimeout=function(fn,ms){return realTimer.call(this,fn,ms===45000?250:ms)};")
    q.route('**/owner-female.png',lambda r:None)
   q.goto(url,wait_until='domcontentloaded',timeout=30000)
   assert '/'+expected+'/boot.js' in q.locator('script[type=module]').get_attribute('src')
   if mode in ('blocked-module','slow-image'):
    q.locator('#error-panel').wait_for(state='visible',timeout=18000)
    assert q.locator('#loading-panel').is_hidden()
    assert q.locator('#error-panel button').is_visible()
   else:
    q.wait_for_function('window.simbarRuntime==="pixel-2d"',polling=100,timeout=30000)
    assert q.locator('#loading-panel').count()==0
    assert q.locator('.owner-card').count()==3
    assert q.evaluate("window.simbarRuntime==='pixel-2d'")
    assert not faults, faults
    if mode=='normal':
     q.locator('.owner-card').nth(2).click()
     q.locator('[data-ui="start"], [data-action="start"]').first.click(timeout=4000)
     assert q.evaluate("window.simbarGame!=null")
   print(name,mode,'PASS',flush=True)
   ctx.close()
  b.close()
