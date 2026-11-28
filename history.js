"use strict";
(()=>{
 const key="amy-history-v1", el=id=>document.getElementById(id);
 const report=message=>{el("history-status").textContent=message;};
 const scalar=v=>typeof v==="string" || (typeof v==="number" && Number.isFinite(v));
 const rows=v=>Array.isArray(v)&&v.length<=5&&v.every(x=>x&&typeof x.time==="string"&&scalar(x.dose)&&(x.date===undefined||typeof x.date==="string"));
 const valid=s=>s&&typeof s==="object"&&[s.target,s.work,s.half,s.offset??0].every(scalar)&&rows(s.cal)&&rows(s.res)&&(s.date===undefined||typeof s.date==="string");
 const validEntry=x=>x&&typeof x.name==="string"&&x.name.length<=100&&typeof x.savedAt==="string"&&Number.isFinite(Date.parse(x.savedAt))&&valid(x.state);
 function read(){const a=JSON.parse(localStorage.getItem(key)||"[]");if(!Array.isArray(a)||!a.every(validEntry))throw Error("履歴の形式が不正です");return a;}
 function write(a){localStorage.setItem(key,JSON.stringify(a));}
 function run(fn){try{fn();}catch(e){report("処理できませんでした: "+e.message);}}
 function render(){const list=el("history-list");list.replaceChildren();read().forEach((entry,i)=>{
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
 });li.append(restore,remove);list.append(li);
 });}
 el("history-save").onclick=()=>run(()=>{
 const state={date:measurementDate.value,target:targetInput.value,work:workInput.value,half:halfInput.value,offset:offsetInput.value,cal:serializeTable(calTable),res:serializeTable(resTable)};
 if(!valid(state))throw Error("測定データの形式が不正です");
 const a=read();a.unshift({name:el("history-name").value.trim()||"測定データ",savedAt:new Date().toISOString(),state});write(a);render();report("履歴を保存しました");
 });
 el("history-export").onclick=()=>run(()=>{
 const data={version:1,history:read()};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="amycalc-history.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);report("履歴バックアップを出力しました");
 });
 el("history-import").onchange=async e=>{
 try{const file=e.target.files[0];if(!file)return;if(file.size>5*1024*1024)throw Error("ファイルが大きすぎます");
 const data=JSON.parse(await file.text());if(data.version!==1||!Array.isArray(data.history)||!data.history.every(validEntry))throw Error("バックアップ形式が不正です");
 if(!confirm("履歴を追加しますか？ 現在の履歴は保持します。"))return;
 const a=read(), seen=new Set(a.map(x=>JSON.stringify(x)));for(const x of data.history){const k=JSON.stringify(x);if(!seen.has(k)){a.push(x);seen.add(k);}}write(a);render();report("履歴を取り込みました");
 }catch(err){report("取り込み失敗: "+err.message);}finally{e.target.value="";}
 };
 run(render);
})();