const DEFAULT_ROWS = 5;

let timeOffsetMs = 0;
const measurementDate = document.getElementById('measurement-date');
function localDateString(d = new Date()){
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
measurementDate.value = localDateString();

const calTable =
document.querySelector("#cal-table tbody");

const resTable =
document.querySelector("#res-table tbody");

const targetInput =
document.getElementById("target");

const workInput =
document.getElementById("work");

const halfInput =
document.getElementById("half");

const offsetInput =
document.getElementById("offset");

const statusLabel =
document.getElementById("status");

const requiredLabel =
document.getElementById("required");

const calAvgLabel =
document.getElementById("cal-avg");

const resAvgLabel =
document.getElementById("res-avg");

const actualLabel =
document.getElementById("actual");

const diffLabel =
document.getElementById("difference");

const reachLabel =
document.getElementById("reach");

const countdownLabel =
document.getElementById("countdown");

function formatMbq(value){
    return value.toFixed(2) + " MBq";
}

function formatDiff(value){
    if(value >= 0){
        return "+" + value.toFixed(2) + " MBq";
    }
    return value.toFixed(2) + " MBq";
}

function parseTimeToMinutes(text){
    text = text.trim();
    if (!/^(?:\d{5,6}|\d{1,2}:\d{2}:\d{2})$/.test(text)){
        throw new Error("時刻はHHMMSSまたはHH:MM:SSで入力してください");
    }
    const digits = text.replace(/:/g,"").padStart(6,"0");
    const hh = Number(digits.slice(0,2));
    const mm = Number(digits.slice(2,4));
    const ss = Number(digits.slice(4,6));
    if(hh > 23 || mm > 59 || ss > 59) throw new Error("時刻が不正です");
    return hh * 60 + mm + ss / 60;
}

function datedMinutes(date,time){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("測定日を指定してください");
    const [y,m,d] = date.split("-").map(Number);
    const seconds = Math.round(parseTimeToMinutes(time)*60);
    const stamp = new Date(y,m-1,d,Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60);
    if(localDateString(stamp)!==date || stamp.getHours()!==Math.floor(seconds/3600)) throw new Error("測定日時が不正です");
    return stamp.getTime()/60000;
}

function normalizeTime(text){
    try { return minutesToHms(parseTimeToMinutes(text)); }
    catch { return text; }
}

function minutesToHms(totalMinutes){
    const totalSeconds = ((Math.round(totalMinutes * 60) % 86400) + 86400) % 86400;

    const h = Math.floor(totalSeconds / 3600) % 24;
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;

    return h.toString().padStart(2,"0")
        + ":" + m.toString().padStart(2,"0")
        + ":" + s.toString().padStart(2,"0");
}

function decayCorrectToBase(measuredMbq, measuredTime, baseTime, halfLife){
    const dt = measuredTime - baseTime;

    if(measuredMbq === 0) return 0;
    const factor = Math.pow(2, dt / halfLife);
    return Number.isFinite(factor) && factor > 0 ? measuredMbq * factor : Math.exp(Math.log(measuredMbq) + Math.LN2 * (dt / halfLife));
}

function calcRequiredDose(targetMbq, workMinutes, halfLife){
    const factor = Math.pow(2, workMinutes / halfLife);
    return Number.isFinite(factor) ? targetMbq * factor : Math.exp(Math.log(targetMbq) + Math.LN2 * (workMinutes / halfLife));
}

function calcReachMinutes(actualDose, targetDose, halfLife){
    const ratio = actualDose / targetDose;
    return halfLife * (Number.isFinite(ratio) && ratio > 0 ? Math.log2(ratio) : Math.log2(actualDose) - Math.log2(targetDose));
}

function correctedAverage(rows, baseTime, halfLife){
    if(rows.length === 0){
        return 0;
    }

    let mean = 0;

    rows.forEach((row,index)=>{
        const corrected = decayCorrectToBase(
            row.dose,
            row.time,
            baseTime,
            halfLife
        );
        if(!Number.isFinite(corrected)) throw new Error('計算範囲を超えています');
        mean += (corrected - mean) / (index + 1);
    });

    return mean;
}

function createRow(table){

    const tr = document.createElement("tr");

    const tdDate = document.createElement("td");
    const dateInput = document.createElement("input");
    dateInput.type = "hidden";
    tdDate.hidden = true;
    dateInput.setAttribute("aria-label","個別測定日（空欄は共通日）");
    dateInput.addEventListener("change",()=>{saveState();calculate();});
    const tdTime = document.createElement("td");
    const tdDose = document.createElement("td");

    const timeInput = document.createElement("input");
    const doseInput = document.createElement("input");

    timeInput.type = "text";
    timeInput.placeholder = "HHMMSS";
    timeInput.inputMode = "numeric";
    timeInput.setAttribute("aria-label","測定時刻（HHMMSS）");
    doseInput.inputMode = "decimal";
    doseInput.setAttribute("aria-label","測定放射能（MBq）");

    doseInput.type = "number";
    doseInput.step = "any";
    doseInput.min = "0";

    timeInput.addEventListener("input", ()=>{saveState();calculate();});
    timeInput.addEventListener("change", ()=>{
        timeInput.value = normalizeTime(timeInput.value);
        saveState();
        calculate();
    });

    doseInput.addEventListener("input", ()=>{
        saveState();
        calculate();
    });

    tdDate.appendChild(dateInput);
    tr.appendChild(tdDate);
    tdTime.appendChild(timeInput);
    tdDose.appendChild(doseInput);

    tr.appendChild(tdTime);
    tr.appendChild(tdDose);

    table.appendChild(tr);
}

function initializeTables(){
    calTable.innerHTML = "";
    resTable.innerHTML = "";

    for(let i=0;i<DEFAULT_ROWS;i++){
        createRow(calTable);
        createRow(resTable);
    }
}

function getRows(table){
    const rows = [];

    table.querySelectorAll("tr").forEach((tr,index)=>{
        const inputs = tr.querySelectorAll("input");

        const time = inputs[1].value.trim();
        const dose = inputs[2].value.trim();

        if(inputs[2].validity.badInput) throw new Error((index+1)+"行目のMBqが不正です");
        if(time === "" && dose === ""){
            return;
        }

        if(time === ""){
            throw new Error((index+1)+"行目の時刻が未入力です");
        }

        if(dose === ""){
            throw new Error((index+1)+"行目のMBqが未入力です");
        }

        if(inputs[0].value && inputs[0].value !== measurementDate.value) throw new Error("旧データに異なる測定日があります。履歴を保管し、測定データをクリアしてください");
        const value = Number(dose);
        if(!Number.isFinite(value) || value < 0) throw new Error((index+1)+"行目のMBqが不正です");
        rows.push({
            time: datedMinutes(measurementDate.value,time),
            dose: value
        });
    });

    return rows;
}

function validateTimeOrder(rows,title){
    let last = null;

    rows.forEach((row,index)=>{
        if(last !== null && row.time < last){
            throw new Error(title + "\n" + (index+1) + "行目\n時刻順が不正です");
        }
        last = row.time;
    });
}

function serializeTable(table){
    const rows = [];

    table.querySelectorAll("tr").forEach(tr=>{
        const inputs = tr.querySelectorAll("input");

        rows.push({
            date: inputs[0].value,
            time: inputs[1].value,
            dose: inputs[2].value
        });
    });

    return rows;
}

let lastStoredState = null;
function storageWarning(message){
    document.getElementById("storage-warning").textContent = message;
}

function saveState(){
    const state = {
        date: measurementDate.value,
        target: targetInput.value,
        work: workInput.value,
        half: halfInput.value,
        offset: offsetInput.value,
        cal: serializeTable(calTable),
        res: serializeTable(resTable)
    };

    try {
        if(localStorage.getItem("amy-state") !== lastStoredState){
            storageWarning("別のタブで保存データが変更されました。このタブの保存を停止しました。入力内容を確認してから再読み込みしてください。");
            return;
        }
        const json = JSON.stringify(state);
        localStorage.setItem("amy-state", json);
        lastStoredState = json;
        storageWarning("");
    }
    catch (ex) { console.warn("保存できません", ex); storageWarning("保存に失敗しました。再読み込みすると入力が失われる可能性があります。"); }
}

function restoreState(){
    try {
    const json = localStorage.getItem("amy-state");
    lastStoredState = json;
    if(!json){
        measurementDate.value = localDateString();
        targetInput.value = "185";
        workInput.value = "15";
        halfInput.value = "109.8";
        offsetInput.value = "0";
        timeOffsetMs = 0;
        return;
    }

    const state = JSON.parse(json);

    if(!state || typeof state !== 'object' || Array.isArray(state)) throw new Error("保存データの形式が不正です");
    const scalar = value => typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value));
    const validRows = rows => Array.isArray(rows) && rows.length <= DEFAULT_ROWS && rows.every(row =>
        row && typeof row === 'object' && !Array.isArray(row) &&
        typeof row.time === 'string' && scalar(row.dose) &&
        (row.date === undefined || typeof row.date === 'string'));
    if(![state.target,state.work,state.half,state.offset ?? 0].every(scalar) ||
       !validRows(state.cal) || !validRows(state.res) ||
       (state.date !== undefined && typeof state.date !== 'string')){
        throw new Error("保存データの構造が不正です");
    }
    measurementDate.value = state.date || localDateString();
    targetInput.value = state.target;
    workInput.value = state.work;
    halfInput.value = state.half;

    offsetInput.value = state.offset ?? 0;
    const restoredOffset = parseFloat(offsetInput.value);
    timeOffsetMs = Number.isFinite(restoredOffset) ? restoredOffset * 1000 : NaN;

    const fill = (table,data)=>{
        const rows = table.querySelectorAll("tr");

        rows.forEach((tr,index)=>{
            if(!data[index]) return;

            const inputs = tr.querySelectorAll("input");

            inputs[0].value = data[index].date || "";
            inputs[1].value = data[index].time;
            inputs[2].value = data[index].dose;
        });
    };

    if(state.cal) fill(calTable,state.cal);
    if(state.res) fill(resTable,state.res);
    } catch (ex) { console.warn("復元できません", ex); initializeTables(); storageWarning("保存データを復元できませんでした。測定値と計算条件を確認してください。"); }
}

function calculate(){
    for(const label of [requiredLabel,calAvgLabel,resAvgLabel,actualLabel,diffLabel,reachLabel,countdownLabel]) label.textContent = "--";
    statusLabel.textContent = "入力待ち";
    statusLabel.style.color = "";

    try{

        const target = parseFloat(targetInput.value);
        const work = parseFloat(workInput.value);
        const half = parseFloat(halfInput.value);

        if(workInput.value.trim()==="" || ![target,work,half].every(Number.isFinite) || target<=0 || half<=0 || work<0) throw new Error("計算条件が不正です");

        const required =
            calcRequiredDose(target,work,half);

        if(!Number.isFinite(required)) throw new Error("計算範囲を超えています");
        requiredLabel.textContent =
            formatMbq(required);

        const calRows = getRows(calTable);
        const resRows = getRows(resTable);

        if(calRows.length===0 || resRows.length===0) return;

        validateTimeOrder(calRows,"検定放射能計");
        validateTimeOrder(resRows,"残量計");

        if(resRows[0].time < calRows[calRows.length-1].time) throw new Error('残量測定が検定測定より前です。同日内の時刻を確認してください');
        const baseTime = calRows[0].time;

        const calAvg = correctedAverage(calRows,baseTime,half);
        const resAvg = correctedAverage(resRows,baseTime,half);

        const actual = calAvg - resAvg;

        if(![calAvg,resAvg,actual].every(Number.isFinite)) throw new Error("計算範囲を超えています");
        if(actual<=0){
            statusLabel.textContent = "残量平均が検定平均以上です";
            statusLabel.style.color = "red";
            return;
        }

        const difference = actual - required;

        calAvgLabel.textContent = formatMbq(calAvg);
        resAvgLabel.textContent = formatMbq(resAvg);
        actualLabel.textContent = formatMbq(actual);
        diffLabel.textContent = formatDiff(difference);

        if(actual < target){
            statusLabel.textContent = "実投与量が希望放射能を下回っています";
            statusLabel.style.color = "red";
            return;
        }
        const reachMinutes =
            calcReachMinutes(actual,target,half);

        const reachTime = baseTime + reachMinutes;
        if(!Number.isFinite(reachTime)) throw new Error("計算範囲を超えています");
        const reachDate = new Date(reachTime * 60000);
        const now = new Date(Date.now() + timeOffsetMs);
        if(!Number.isFinite(reachDate.getTime()) || !Number.isFinite(now.getTime())) throw new Error("測定日または時刻補正が不正です");
        reachLabel.textContent = localDateString(reachDate) + " " + reachDate.toLocaleTimeString("ja-JP",{hour12:false});
        const remainSeconds = Math.ceil((reachDate.getTime() - now.getTime())/1000);

        countdownLabel.textContent =
            remainSeconds<=0
                ? "到達時刻経過（要確認）"
                : Math.floor(remainSeconds/60)
                    + "分 " + (remainSeconds%60) + "秒";

        statusLabel.textContent = actual < required ? "必要放射能を下回っています" : "計算完了（開始可否は要確認）";
        statusLabel.style.color = actual < required ? "red" : "green";

    }catch(ex){
        for(const label of [calAvgLabel,resAvgLabel,actualLabel,diffLabel,reachLabel,countdownLabel]) label.textContent = "--";
        statusLabel.textContent = ex.message;
        statusLabel.style.color = "red";
    }
}

function resetMeasurements(){
    if(!confirm("検定・残量の全測定データを消去しますか？ 計算条件は保持します。")) return;
    initializeTables();
    measurementDate.value = localDateString();
    previousMeasurementDate = measurementDate.value;
    saveState();
    calculate();
}

/* events */
document.getElementById("reset-measurements").addEventListener("click",resetMeasurements);
let previousMeasurementDate = measurementDate.value;
measurementDate.addEventListener('change',()=>{
    const hasInheritedRows = [calTable,resTable].some(table =>
        Array.from(table.querySelectorAll("tr")).some(tr=>{
            const inputs=tr.querySelectorAll("input");
            return !inputs[0].value && (inputs[1].value || inputs[2].value);
        }));
    if(hasInheritedRows && !confirm("共通測定日を変更すると、個別測定日が空欄の測定データの日付も変更されます。続行しますか？")){
        measurementDate.value=previousMeasurementDate;
        calculate();
        return;
    }
    previousMeasurementDate=measurementDate.value;
    saveState();
    calculate();
});
targetInput.addEventListener("input",()=>{saveState();calculate();});
workInput.addEventListener("input",()=>{saveState();calculate();});
halfInput.addEventListener("input",()=>{saveState();calculate();});

offsetInput.addEventListener("input",()=>{
    const sec = parseFloat(offsetInput.value);
    timeOffsetMs = Number.isFinite(sec) ? sec * 1000 : NaN;
    saveState();
    calculate();
});

/* init */
initializeTables();
restoreState();
previousMeasurementDate = measurementDate.value;
calculate();

setInterval(calculate,1000);