"use strict";
(()=>{
 const key="amy-history-v1", el=id=>document.getElementById(id);
 const report=message=>{el("history-status").textContent=message;};

 const modeKey="amy-storage-mode",mode=el("storage-mode");
 function modeStatus(){el("history-share").disabled=mode.value!=="shared-file";el("storage-mode-status").textContent=mode.value==="shared-file"?"ファイル共有：Excel・CSVを許可された共有フォルダに手動保存し、他端末で取り込んでください。自動同期はありません。":"端末内のみ：作業・履歴はこのブラウザに保存されます。外部への自動送信はありません。";}
 try{mode.value=localStorage.getItem(modeKey)==="shared-file"?"shared-file":"local";}catch(e){mode.value="local";}
 modeStatus();
 el("history-share").onclick=async()=>{
 try{
 if(mode.value!=="shared-file")throw Error("ファイル共有モードを選択してください");
 if(!confirm("現在の作業と全履歴を共有します。施設で許可された共有先を使用してください。続行しますか？"))return;
 const entries=[encode({name:"作業中",savedAt:new Date().toISOString(),state:snapshot(),results:resultSnapshot()},"作業"),...read().map(x=>encode(x,"履歴"))];
 const file=new File([workbook([header,...entries])],"amycalc-data.xlsx",{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
 if(!navigator.canShare?.({files:[file]})||!navigator.share)throw Error("この環境では直接共有できません。Excel出力から共有してください");
 await navigator.share({files:[file],title:"AMYCALC データ"});report("共有操作が完了しました");
 }catch(e){report(e.name==="AbortError"?"共有をキャンセルしました":"共有できませんでした: "+e.message);}
 };
 mode.onchange=()=>{try{localStorage.setItem(modeKey,mode.value);modeStatus();}catch(e){report("保存モードを記憶できませんでした");modeStatus();}};
 const scalar=v=>typeof v==="string" || (typeof v==="number" && Number.isFinite(v));
 const rows=v=>Array.isArray(v)&&v.length<=5&&v.every(x=>x&&typeof x.time==="string"&&scalar(x.dose)&&(x.date===undefined||typeof x.date==="string"));
 const valid=s=>s&&typeof s==="object"&&[s.target,s.work,s.half,s.offset??0].every(scalar)&&rows(s.cal)&&rows(s.res)&&(s.date===undefined||typeof s.date==="string");
 const validEntry=x=>x&&typeof x.name==="string"&&x.name.length<=100&&typeof x.savedAt==="string"&&Number.isFinite(Date.parse(x.savedAt))&&valid(x.state);
 function read(){const a=JSON.parse(localStorage.getItem(key)||"[]");if(!Array.isArray(a)||!a.every(validEntry))throw Error("履歴の形式が不正です");return a;}
 function write(a){localStorage.setItem(key,JSON.stringify(a));}
 function run(fn){try{fn();}catch(e){report("処理できませんでした: "+e.message);}}
 function render(){const list=el("history-list");list.replaceChildren();read().forEach((entry,i)=>{
 const query=el("history-search").value.trim().toLowerCase();
 if(query && ![entry.name,entry.savedAt,entry.state.date,...entry.state.cal.map(x=>x.date),...entry.state.res.map(x=>x.date)].some(v=>String(v??"").toLowerCase().includes(query)))return;
 const li=document.createElement("li");li.textContent=entry.name+" — "+new Date(entry.savedAt).toLocaleString("ja-JP")+" ";
 const restore=document.createElement("button");restore.textContent="復元";restore.onclick=()=>run(()=>{
 if(!confirm("現在の作業データを履歴の内容で置き換えますか？"))return;
 if(localStorage.getItem("amy-state")!==lastStoredState)throw Error("別のタブで作業が変更されています。再読み込みしてください");
 localStorage.setItem("amy-state",JSON.stringify(entry.state));location.reload();
 });
 const remove=document.createElement("button");remove.textContent="削除";remove.onclick=()=>run(()=>{
 if(!confirm("この履歴を削除しますか？"))return;
 const current=read();if(JSON.stringify(current[i])!==JSON.stringify(entry))throw Error("履歴が変更されました。再読み込みしてください");
 current.splice(i,1);write(current);render();
 });li.append(restore,remove);if(entry.results){const details=document.createElement("details");const summary=document.createElement("summary");summary.textContent="保存時の計算結果（参考・復元時に再計算）";details.append(summary);for(const [id,label] of resultFields){const p=document.createElement("div");p.textContent=label+": "+String(entry.results[id]??"--");details.append(p);}li.append(details);}list.append(li);
 });}
 const resultFields=[["required","必要放射能"],["cal-avg","検定平均"],["res-avg","残量平均"],["actual","実投与量"],["difference","差分"],["reach","希望放射能到達時刻"],["countdown","保存時残り時間"],["status","保存時状態"]];
 function resultSnapshot(){calculate();return Object.fromEntries(resultFields.map(([id])=>[id,el(id).textContent.trim()]));}
 function snapshot(){return {date:measurementDate.value,target:targetInput.value,work:workInput.value,half:halfInput.value,offset:offsetInput.value,cal:serializeTable(calTable),res:serializeTable(resTable)};}
 el("history-save").onclick=()=>run(()=>{
 const state=snapshot();
 if(!valid(state))throw Error("測定データの形式が不正です");
 const a=read();a.unshift({name:el("history-name").value.trim()||"測定データ",savedAt:new Date().toISOString(),state,results:resultSnapshot()});write(a);render();report("履歴を保存しました");
 });
 const header=["種別","履歴名","保存日時","共通測定日","希望放射能(MBq)","作業時間(分)","半減期(分)","時刻補正(秒)"];
 for(const group of ["検定","残量"])for(let i=1;i<=5;i++)for(const field of ["日付","時刻","MBq"])header.push(group+i+field);
 const oldHeader=header.slice();
 header.push(...resultFields.map(([,label])=>label));
 const safeCell=v=>{
 const t=String(v??"");
 if(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(t))return t;
 return /^[\s\uFEFF]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/.test(t)||/^[\t\r\n]/.test(t)?"'"+t:t;
 };
 const quote=v=>'"'+safeCell(v).replace(/"/g,'""')+'"';
 const safeName=v=>/^[\s]*[=+\-@']/.test(v)?"'"+v:v;
 function encode(entry,type){const s=entry.state;const a=[type,safeName(entry.name),entry.savedAt,s.date,s.target,s.work,s.half,s.offset??0];for(const group of [s.cal,s.res])for(let i=0;i<5;i++){const row=group[i]||{};a.push(row.date,row.time,row.dose);}a.push(...resultFields.map(([id])=>entry.results?.[id]??""));return a;}
 function parseCsv(text){
 const out=[];let row=[],field="",quoted=false,closed=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
 if(c==='"'&&!field&&!closed){quoted=true;continue;}
 if(c===','||c==='\r'||c==='\n'){row.push(field);field="";closed=false;if(c!==','){out.push(row);row=[];if(c==='\r'&&text[i+1]==='\n')i++;}continue;}
 if(closed||c==='"')throw Error("CSVの引用符が不正です");field+=c;
 }if(quoted)throw Error("CSVの引用符が閉じていません");if(row.length||field||closed){row.push(field);out.push(row);}return out;
 }

 // ZIP (stored entries) and SpreadsheetML: no external library or network.
 function workbook(rows){
 const enc=new TextEncoder(), chunks=[], central=[];let offset=0;
 const xml=v=>String(v??"").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
 const crc=bytes=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
 function record(size,fields){const a=new Uint8Array(size),d=new DataView(a.buffer);for(const [p,n,w] of fields)d[w===2?"setUint16":"setUint32"](p,n,true);return a;}
 function add(name,body){const n=enc.encode(name),b=enc.encode(body),c=crc(b);
 const h=record(30,[[0,0x04034b50,4],[4,20,2],[14,c,4],[18,b.length,4],[22,b.length,4],[26,n.length,2]]);
 const z=record(46,[[0,0x02014b50,4],[4,20,2],[6,20,2],[16,c,4],[20,b.length,4],[24,b.length,4],[28,n.length,2],[42,offset,4]]);
 chunks.push(h,n,b);central.push(z,n);offset+=h.length+n.length+b.length;}
 const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main",rel="http://schemas.openxmlformats.org/package/2006/relationships",office="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
 add("[Content_Types].xml",'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
 add("_rels/.rels",'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 add("xl/workbook.xml",'<workbook xmlns="'+ns+'" xmlns:r="'+office+'"><sheets><sheet name="AMYCALC" sheetId="1" r:id="rId1"/></sheets></workbook>');
 add("xl/_rels/workbook.xml.rels",'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');
 add("xl/worksheets/sheet1.xml",'<worksheet xmlns="'+ns+'"><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map(v=>'<c t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join("")+'</row>').join("")+'</sheetData></worksheet>');
 const length=central.reduce((n,b)=>n+b.length,0),count=central.length/2;
 return new Blob([...chunks,...central,record(22,[[0,0x06054b50,4],[8,count,2],[10,count,2],[12,length,4],[16,offset,4]])],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
 }
 el("history-xlsx").onclick=()=>run(()=>{
 const entries=[encode({name:"作業中",savedAt:new Date().toISOString(),state:snapshot(),results:resultSnapshot()},"作業"),...read().map(x=>encode(x,"履歴"))];
 const url=URL.createObjectURL(workbook([header,...entries]));const a=document.createElement("a");a.href=url;a.download="amycalc-data.xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);report("Excelファイルを出力しました");
 });
 el("history-export").onclick=()=>run(()=>{
 const entries=[encode({name:"作業中",savedAt:new Date().toISOString(),state:snapshot(),results:resultSnapshot()},"作業"),...read().map(x=>encode(x,"履歴"))];
 const csv="\uFEFF"+[header,...entries].map(row=>row.map(quote).join(",")).join("\r\n");
 const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="amycalc-data.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);report("CSVを出力しました");
 });

 async function readOwnWorkbook(file){
 const b=new Uint8Array(await file.arrayBuffer()),d=new DataView(b.buffer),decoder=new TextDecoder("utf-8",{fatal:true});
 let p=0,sheet=null;
 while(p+30<=b.length&&d.getUint32(p,true)===0x04034b50){
 const flags=d.getUint16(p+6,true),method=d.getUint16(p+8,true),size=d.getUint32(p+18,true),n=d.getUint16(p+26,true),extra=d.getUint16(p+28,true),start=p+30+n+extra;
 if(flags!==0||method!==0||start+size>b.length)throw Error("AMYCALCから直接出力したExcelのみ対応しています。編集済みExcelはCSVで保存してください");
 const name=decoder.decode(b.subarray(p+30,p+30+n));
 if(name==="xl/worksheets/sheet1.xml"){if(sheet!==null)throw Error("シートが重複しています");sheet=decoder.decode(b.subarray(start,start+size));}
 p=start+size;
 }
 if(sheet===null||p+4>b.length||d.getUint32(p,true)!==0x02014b50)throw Error("Excel形式が不正です");
 if(/<!DOCTYPE|<!ENTITY/i.test(sheet))throw Error("不正なXMLです");
 const doc=new DOMParser().parseFromString(sheet,"application/xml"),ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
 if(doc.getElementsByTagName("parsererror").length||doc.documentElement.namespaceURI!==ns||doc.documentElement.localName!=="worksheet")throw Error("シート形式が不正です");
 return Array.from(doc.getElementsByTagNameNS(ns,"row"),row=>Array.from(row.children,c=>{
 if(c.localName!=="c"||c.getAttribute("t")!=="inlineStr"||c.getElementsByTagNameNS(ns,"f").length)throw Error("未対応のセル形式です");
 const t=c.getElementsByTagNameNS(ns,"t");if(t.length!==1)throw Error("セル形式が不正です");return t[0].textContent;
 }));
 }
 el("history-import").onchange=async e=>{
 try{const file=e.target.files[0];if(!file)return;if(file.size>5*1024*1024)throw Error("ファイルが大きすぎます");
 const data=/\.xlsx$/i.test(file.name)?await readOwnWorkbook(file):parseCsv((await file.text()).replace(/^\uFEFF/,""));const incoming=data.shift();const legacy=JSON.stringify(incoming)===JSON.stringify(oldHeader);if(!legacy&&JSON.stringify(incoming)!==JSON.stringify(header))throw Error("AMYCALCのデータ形式ではありません");
 const entries=data.map(a=>{if(a.length!==(legacy?oldHeader.length:header.length)||!["作業","履歴"].includes(a[0]))throw Error("CSVの列が不正です");const state={date:a[3],target:a[4],work:a[5],half:a[6],offset:a[7],cal:[],res:[]};let j=8;for(const group of [state.cal,state.res])for(let i=0;i<5;i++)group.push({date:a[j++],time:a[j++],dose:a[j++]});const entry={name:a[1].replace(/^'(?=[\s]*[=+\-@'])/,""),savedAt:a[2],state};if(!legacy&&a.slice(j).some(Boolean))entry.results=Object.fromEntries(resultFields.map(([id],i)=>[id,a[j+i]]));if(!validEntry(entry))throw Error("CSVの値が不正です");return entry;});
 if(!confirm("ファイルの作業・履歴データを履歴に追加しますか？ 現在の作業は保持します。"))return;
 const a=read(),seen=new Set(a.map(x=>JSON.stringify(x)));for(const x of entries){const k=JSON.stringify(x);if(!seen.has(k)){a.push(x);seen.add(k);}}write(a);render();report("ファイルを取り込みました。履歴から復元できます");
 }catch(err){report("取り込み失敗: "+err.message);}finally{e.target.value="";}
 };
 function reset(all){run(()=>{if(!confirm(all?"端末内の作業と全履歴を消去しますか？":"作業データと計算条件を初期化しますか？ 履歴は保持します。"))return;if(localStorage.getItem("amy-state")!==lastStoredState)throw Error("別のタブで作業が変更されています。再読み込みしてください");if(all){localStorage.removeItem(key);localStorage.removeItem(modeKey);}localStorage.removeItem("amy-state");location.reload();});}
 el("history-reset").onclick=()=>reset(false);
 el("history-reset-all").onclick=()=>reset(true);
 el("history-search").oninput=()=>run(render);
 run(render);
})();