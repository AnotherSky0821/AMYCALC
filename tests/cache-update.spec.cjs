const {test,expect}=require('@playwright/test');
test.use({serviceWorkers:'allow'});
test('activation removes only obsolete caches in its own scope',async({page})=>{
 const url='http://127.0.0.1:8765/';
 // Seed caches before registering the actual application worker.
 await page.route(url,route=>route.fulfill({contentType:'text/html',body:'<html>Cache setup</html>'}));
 await page.goto(url);
 await page.evaluate(async()=>{
   await caches.open('amycalc:'+location.href+':v0');
   await caches.open('amycalc:'+location.origin+'/other/:v0');
   await caches.open('amy-v3');
   await caches.open('unrelated-cache');
   localStorage.setItem('update-test-marker','preserve');
 });
 await page.unroute(url);
 await page.goto(url);
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 const keys=await page.evaluate(()=>caches.keys());
 expect(keys).toContain('amycalc:'+url+':v17');
 expect(keys).not.toContain('amycalc:'+url+':v0');
 expect(keys).toContain('amycalc:http://127.0.0.1:8765/other/:v0');
 expect(keys).toContain('amy-v3');
 expect(keys).toContain('unrelated-cache');
 expect(await page.evaluate(()=>localStorage.getItem('update-test-marker'))).toBe('preserve');
});
