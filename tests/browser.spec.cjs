const {test,expect}=require('@playwright/test');
test.use({serviceWorkers:'block'});
test('measurement, reload and reset',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 await page.locator('#measurement-date').fill('2026-11-28');
 await page.locator('#target').fill('100');
 await page.locator('#work').fill('0');
 await page.locator('#half').fill('110');
 const cal=page.locator('#cal-table tbody tr').first().locator('input');
 const res=page.locator('#res-table tbody tr').first().locator('input');
 await cal.nth(1).fill('235930');
 await cal.nth(2).fill('200');
 await res.nth(0).fill('2026-11-29');
 await res.nth(1).fill('000030');
 await res.nth(2).fill('0');
 await expect(page.locator('#actual')).toHaveText('200.00 MBq');
 await expect(page.locator('#reach')).toContainText('2026-11-29');
 await page.reload();
 await expect(res.nth(0)).toHaveValue('2026-11-29');
 await expect(page.locator('#actual')).toHaveText('200.00 MBq');
 await res.nth(1).fill('240000');
 await expect(page.locator('#actual')).toHaveText('--');
 await res.nth(1).fill('000030');
 await expect(page.locator('#actual')).toHaveText('200.00 MBq');
 page.once('dialog',d=>d.accept());
 await page.locator('#reset-measurements').click();
 await expect(cal.nth(2)).toHaveValue('');
 await expect(page.locator('#target')).toHaveValue('100');
 await expect(page.locator('#actual')).toHaveText('--');
 await page.reload();
 await expect(res.nth(2)).toHaveValue('');
});
test('mobile viewport does not overflow',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('http://127.0.0.1:8765/');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('fractional readings and conditions survive reload',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 await page.locator('#measurement-date').fill('2026-11-28');
 await page.locator('#target').fill('100.25');
 await page.locator('#work').fill('0');
 await page.locator('#half').fill('109.8');
 const cal=page.locator('#cal-table tbody tr').first().locator('input');
 const res=page.locator('#res-table tbody tr').first().locator('input');
 await cal.nth(1).fill('090000');
 await cal.nth(2).fill('200.75');
 await res.nth(1).fill('090100');
 await res.nth(2).fill('0');
 await expect(page.locator('#actual')).toHaveText('200.75 MBq');
 await expect(page.locator('#required')).toHaveText('100.25 MBq');
 await page.reload();
 await expect(page.locator('#half')).toHaveValue('109.8');
 await expect(page.locator('#actual')).toHaveText('200.75 MBq');
 await page.locator('#offset').fill('');
 await expect(page.locator('#status')).toContainText('時刻補正');
 await page.reload();
 await expect(page.locator('#status')).toContainText('時刻補正');
});
test('malformed saved JSON does not prevent initialization',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(()=>localStorage.setItem('amy-state','{broken'));
 await page.reload();
 await expect(page.locator('#cal-table tbody tr')).toHaveCount(5);
 await expect(page.locator('#res-table tbody tr')).toHaveCount(5);
 await expect(page.locator('#actual')).toHaveText('--');
 await page.locator('#target').fill('123.45');
 await expect(page.locator('#required')).not.toHaveText('--');
 await page.reload();
 await expect(page.locator('#target')).toHaveValue('123.45');
});

test('invalid saved structure is rejected with persistent warning',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(()=>localStorage.setItem('amy-state',JSON.stringify({target:'999',work:'0',half:'110',cal:[null],res:[]})));
 await page.reload();
 await expect(page.locator('#target')).toHaveValue('185');
 await expect(page.locator('#actual')).toHaveText('--');
 await expect(page.locator('#storage-warning')).toContainText('復元できません');
 await page.locator('#target').fill('100');
 await expect(page.locator('#storage-warning')).toBeEmpty();
});

test('changing inherited measurement date requires confirmation',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 await page.locator('#measurement-date').fill('2026-11-28');
 await page.locator('#cal-table tbody tr').first().locator('input').nth(1).fill('090000');
 page.once('dialog',d=>d.dismiss());
 await page.locator('#measurement-date').fill('2026-11-29');
 await expect(page.locator('#measurement-date')).toHaveValue('2026-11-28');
 page.once('dialog',d=>d.accept());
 await page.locator('#measurement-date').fill('2026-11-29');
 await expect(page.locator('#measurement-date')).toHaveValue('2026-11-29');
 await page.reload();
 await expect(page.locator('#measurement-date')).toHaveValue('2026-11-29');
});

test('stale tab cannot overwrite newer saved data',async({page,context})=>{
 await page.goto('http://127.0.0.1:8765/');
 const other=await context.newPage();
 await other.goto('http://127.0.0.1:8765/');
 await page.locator('#target').fill('123.45');
 await other.locator('#target').fill('999');
 await expect(other.locator('#storage-warning')).toContainText('別のタブ');
 await other.reload();
 await expect(other.locator('#target')).toHaveValue('123.45');
 await other.locator('#target').fill('150');
 await expect(other.locator('#storage-warning')).toBeEmpty();
 await page.reload();
 await expect(page.locator('#target')).toHaveValue('150');
});
test('storage write failure is visible',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 await page.evaluate(()=>{Storage.prototype.setItem=function(){throw new Error('simulated storage failure');};});
 await page.locator('#target').fill('123');
 await expect(page.locator('#storage-warning')).toContainText('保存に失敗');
});

test('history CSV export import and reset',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 await page.locator('#target').fill('123.45');
 await page.locator('#history-name').fill('測定, "A"');
 await page.locator('#history-save').click();
 await expect(page.locator('#history-list')).toContainText('測定, "A"');
 const downloadPromise=page.waitForEvent('download');
 await page.locator('#history-export').click();
 const download=await downloadPromise;
 const file=await download.path();
 const csv=require('node:fs').readFileSync(file,'utf8');
 expect(csv).toContain('123.45');
 expect(csv).toContain('測定, ""A""');
 page.once('dialog',d=>d.accept());
 await page.locator('#history-reset-all').click();
 await expect(page.locator('#target')).toHaveValue('185');
 await expect(page.locator('#history-list li')).toHaveCount(0);
 page.once('dialog',d=>d.accept());
 await page.locator('#history-import').setInputFiles({name:'backup.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await expect(page.locator('#history-list li')).toHaveCount(2);
 page.once('dialog',d=>d.accept());
 await page.locator('#history-list li').last().getByRole('button',{name:'復元'}).click();
 await expect(page.locator('#target')).toHaveValue('123.45');
 page.once('dialog',d=>d.accept());
 await page.locator('#history-reset').click();
 await expect(page.locator('#target')).toHaveValue('185');
 await expect(page.locator('#history-list li')).toHaveCount(2);
});


test('CSV export neutralizes formula-like imported cells',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 await page.locator('#history-name').fill('=1+1');
 await page.locator('#history-save').click();
 await page.evaluate(()=>{
 const a=JSON.parse(localStorage.getItem('amy-history-v1'));
 a[0].state.cal[0].time='=1+2';
 a[0].state.offset='-12';
 a[0].results.status='@SUM(1)';
 localStorage.setItem('amy-history-v1',JSON.stringify(a));
 });
 const pending=page.waitForEvent('download');
 await page.locator('#history-export').click();
 const csv=require('node:fs').readFileSync(await (await pending).path(),'utf8');
 expect(csv).toContain('"\'=1+1"');
 expect(csv).toContain('"\'=1+2"');
 expect(csv).toContain('"\'@SUM(1)"');
 expect(csv).toContain('"-12"');
});

test('native Excel export is a readable ZIP workbook',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 await page.locator('#target').fill('123.45');
 await page.locator('#history-name').fill('測定 & A');
 await page.locator('#history-save').click();
 const pending=page.waitForEvent('download');
 await page.locator('#history-xlsx').click();
 const download=await pending;
 expect(download.suggestedFilename()).toBe('amycalc-data.xlsx');
 const file=await download.path();
 const bytes=require('node:fs').readFileSync(file);
 expect(bytes.readUInt32LE(0)).toBe(0x04034b50);
 const parts={};let p=0;
 while(bytes.readUInt32LE(p)===0x04034b50){
 const size=bytes.readUInt32LE(p+18),n=bytes.readUInt16LE(p+26),extra=bytes.readUInt16LE(p+28);
 const name=bytes.subarray(p+30,p+30+n).toString();
 const start=p+30+n+extra;parts[name]=bytes.subarray(start,start+size).toString();p=start+size;
 }
 expect(parts['xl/workbook.xml']).toContain('AMYCALC');
 expect(parts['xl/worksheets/sheet1.xml']).toContain('123.45');
 expect(parts['xl/worksheets/sheet1.xml']).toContain('測定 &amp; A');
 expect(parts['xl/worksheets/sheet1.xml']).not.toContain('<f>');
 expect(bytes.readUInt32LE(bytes.length-22)).toBe(0x06054b50);
});

test('native Excel backup round trip preserves current work',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 await page.locator('#target').fill('123.45');
 await page.locator('#history-name').fill('Excel復元');
 await page.locator('#history-save').click();
 const pending=page.waitForEvent('download');
 await page.locator('#history-xlsx').click();
 const bytes=require('node:fs').readFileSync(await (await pending).path());
 page.once('dialog',d=>d.accept());
 await page.locator('#history-reset-all').click();
 await expect(page.locator('#target')).toHaveValue('185');
 page.once('dialog',d=>d.accept());
 await page.locator('#history-import').setInputFiles({name:'backup.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:bytes});
 await expect(page.locator('#history-list li')).toHaveCount(2);
 await expect(page.locator('#target')).toHaveValue('185');
 page.once('dialog',d=>d.accept());
 await page.locator('#history-list li').last().getByRole('button',{name:'復元'}).click();
 await expect(page.locator('#target')).toHaveValue('123.45');
});

test('storage preference persists and full reset restores local mode',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 await expect(page.locator('#storage-mode')).toHaveValue('local');
 await page.locator('#storage-mode').selectOption('shared-file');
 await expect(page.locator('#storage-mode-status')).toContainText('自動同期はありません');
 await page.reload();
 await expect(page.locator('#storage-mode')).toHaveValue('shared-file');
 page.once('dialog',d=>d.accept());
 await page.locator('#history-reset-all').click();
 await expect(page.locator('#storage-mode')).toHaveValue('local');
});

test('sharing is disabled locally and cancel prevents native sharing',async({page})=>{
 await page.goto('http://127.0.0.1:8765/');
 await expect(page.locator('#history-share')).toBeDisabled();
 await page.locator('#storage-mode').selectOption('shared-file');
 await expect(page.locator('#history-share')).toBeEnabled();
 await page.evaluate(()=>{window.shareCalled=false;Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{window.shareCalled=true;}});Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});});
 page.once('dialog',d=>d.dismiss());
 await page.locator('#history-share').click();
 expect(await page.evaluate(()=>window.shareCalled)).toBe(false);
});
