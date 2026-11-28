const {test,expect}=require('@playwright/test');
test.use({serviceWorkers:'allow'});
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
test('PWA loads and calculates offline',async({page})=>{
 const root=path.resolve(__dirname,'..');
 const server=http.createServer((req,res)=>{
   const name=req.url==='/'?'index.html':req.url.slice(1);
   const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png'};
   const file=path.join(root,name);
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404);res.end();return;}
   res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
   res.end(fs.readFileSync(file));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/';
 try {
 await page.goto(url);
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await page.reload();
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 await page.locator('#measurement-date').fill('2026-11-28');
 await page.locator('#target').fill('100');
 await page.locator('#work').fill('0');
 await page.locator('#half').fill('110');
 const cal=page.locator('#cal-table tbody tr').first().locator('input');
 const res=page.locator('#res-table tbody tr').first().locator('input');
 await cal.nth(1).fill('090000');
 await cal.nth(2).fill('200');
 await res.nth(1).fill('090100');
 await res.nth(2).fill('0');
 await expect(page.locator('#actual')).toHaveText('200.00 MBq');
 await expect.poll(()=>page.evaluate(async()=>!!(await caches.match(location.href)))).toBe(true);
 await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await expect(page.locator('#actual')).toHaveText('200.00 MBq');
 await cal.nth(2).fill('300');
 await expect(page.locator('#actual')).toHaveText('300.00 MBq');
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await expect(cal.nth(2)).toHaveValue('300');
 await expect(page.locator('#actual')).toHaveText('300.00 MBq');
 } finally { if(server.listening) await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}); }
});
