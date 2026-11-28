const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const element = () => ({value:'',style:{},addEventListener(){},setAttribute(){},querySelectorAll(){return []},appendChild(){}});
const context = vm.createContext({document:{getElementById:element,querySelector:element,createElement:element},localStorage:{getItem(){return null}},setInterval(){},console});
vm.runInContext(source,context);
const call = (name,...args) => context[name](...args);
test('time formats preserve seconds',()=>{
 assert.equal(call('parseTimeToMinutes','090030'),540.5);
 assert.equal(call('parseTimeToMinutes','9:00:30'),540.5);
 assert.equal(call('normalizeTime','90030'),'09:00:30');
});
test('invalid times rejected',()=>{
 for(const value of ['240000','096000','090060','0x0000','09:0:00','']) assert.throws(()=>call('parseTimeToMinutes',value));
});
test('half-life identities',()=>{
 assert.equal(call('decayCorrectToBase',100,110,0,110),200);
 assert.equal(call('calcRequiredDose',100,110,110),200);
 assert.equal(call('calcReachMinutes',200,100,110),110);
});
test('corrected mean uses common reference',()=>{
 assert.equal(call('correctedAverage',[{dose:200,time:0},{dose:100,time:110}],0,110),200);
});
test('clock wraps at midnight',()=>assert.equal(call('minutesToHms',1440),'00:00:00'));

test('zero residual remains zero even with extreme decay factor',()=>assert.equal(call('decayCorrectToBase',0,1000,0,0.001),0));
test('reach avoids overflowing intermediate ratio',()=>assert.ok(Number.isFinite(call('calcReachMinutes',1e300,1e-300,1))));
test('fractional half-life and seconds',()=>assert.ok(Math.abs(call('decayCorrectToBase',100,0.5,0,0.5)-200)<1e-10));

test('measurements across midnight retain elapsed time',()=>assert.equal(call('datedMinutes','2026-11-29','000030')-call('datedMinutes','2026-11-28','235930'),1));
test('invalid calendar date rejected',()=>assert.throws(()=>call('datedMinutes','2026-02-30','090000')));

test('mean does not overflow when finite readings sum above maximum',()=>assert.equal(call('correctedAverage',[{dose:1e308,time:0},{dose:1e308,time:0}],0,110),1e308));
test('nonfinite corrected reading is rejected',()=>assert.throws(()=>call('correctedAverage',[{dose:1e308,time:110}],0,110)));
