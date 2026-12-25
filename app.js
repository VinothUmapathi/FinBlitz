const DB_NAME = "finpilot-local";
const DB_VERSION = 1;
let db;
let currentType = "expense";
let activeTab = "home";
let activeFilter = "all";
let transactions = [];

const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(Number(n)||0);
const today = () => new Date().toISOString().slice(0,10);
const monthKey = d => String(d||"").slice(0,7);
const monthName = () => new Date().toLocaleDateString("en-IN",{month:"long",year:"numeric"});
const categories = {
  expense:["Food","Groceries","Transport","Shopping","Bills","Health","Education","Entertainment","Travel","Home","Family","Other"],
  income:["Salary","Business","Interest","Dividend","Refund","Other"]
};
const icons = {Food:"🍽️",Groceries:"🛒",Transport:"🚗",Shopping:"🛍️",Bills:"🧾",Health:"💊",Education:"📚",Entertainment:"🎬",Travel:"✈️",Home:"🏠",Family:"👨‍👩‍👦",Salary:"💼",Business:"🏢",Interest:"🏦",Dividend:"📈",Refund:"↩️",Other:"•"};

function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,DB_VERSION);
    req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains("transactions")){const s=d.createObjectStore("transactions",{keyPath:"id"});s.createIndex("date","date");s.createIndex("type","type");}};
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
function allRecords(){
  return new Promise((resolve,reject)=>{const tx=db.transaction("transactions","readonly");const r=tx.objectStore("transactions").getAll();r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>reject(r.error);});
}
function putRecord(record){
  return new Promise((resolve,reject)=>{const tx=db.transaction("transactions","readwrite");tx.objectStore("transactions").put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
}
function deleteRecord(id){
  return new Promise((resolve,reject)=>{const tx=db.transaction("transactions","readwrite");tx.objectStore("transactions").delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
}
function replaceAll(records){
  return new Promise((resolve,reject)=>{const tx=db.transaction("transactions","readwrite");const s=tx.objectStore("transactions");s.clear();records.forEach(x=>s.put(x));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
}
function uuid(){return crypto.randomUUID?crypto.randomUUID():"fp-"+Date.now()+"-"+Math.random().toString(16).slice(2);}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function sorted(list){return [...list].sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.createdAt||0)-(a.createdAt||0));}
function currentMonthRecords(){const m=today().slice(0,7);return transactions.filter(t=>monthKey(t.date)===m);}
function totals(list){return list.reduce((a,t)=>{a[t.type]+=Number(t.amount)||0;return a;},{income:0,expense:0});}
function render(){
  const list=currentMonthRecords(), t=totals(list), net=t.income-t.expense;
  $("todayLabel").textContent=new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long"}).toUpperCase();
  $("monthLabel").textContent=monthName();
  $("netFlow").textContent=money(net);
  $("incomeTotal").textContent=money(t.income);$("expenseTotal").textContent=money(t.expense);
  const pct=t.income?Math.min(100,t.expense/t.income*100):0;$("spendBar").style.width=pct+"%";
  $("spendHint").textContent=t.income?`${pct.toFixed(0)}% of this month's income has gone to recorded expenses.`:"Add income and expenses to see your monthly picture.";
  const recent=sorted(transactions).slice(0,5);$("recentList").innerHTML=recent.length?recent.map(rowHTML).join(""):emptyHTML();
  $("insightText").textContent=buildInsight(list,t);
  $("insIncome").textContent=money(t.income);$("insExpense").textContent=money(t.expense);$("insCount").textContent=list.length;$("insNet").textContent=money(net);
  renderAll();renderBreakdown(list);
}
function emptyHTML(){return `<div class="empty-state"><div class="empty-icon">↗</div><strong>No transactions yet</strong><p>Add your first income or expense below.</p></div>`;}
function rowHTML(t,actions=false){
  const sign=t.type==="income"?"+":"−", cls=t.type==="income"?"income":"";
  const title=esc(t.description||t.category||"Transaction");
  return `<div class="transaction-row"><div class="transaction-icon">${icons[t.category]||"•"}</div><div class="transaction-main"><strong>${title}</strong><small>${esc(t.category)} · ${new Date(t.date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}${t.account?" · "+esc(t.account):""}</small></div><div class="transaction-amount ${cls}">${sign}${money(t.amount)}</div>${actions?`<div class="transaction-actions"><button class="mini-action" data-delete="${esc(t.id)}" aria-label="Delete">✕</button></div>`:""}</div>`;
}
function buildInsight(list,t){
  if(!list.length)return "No entries recorded this month yet. Add a few transactions and FinPilot will calculate your monthly cash flow and spending patterns.";
  const net=t.income-t.expense;
  const expenses=list.filter(x=>x.type==="expense");
  const groups={};expenses.forEach(x=>groups[x.category]=(groups[x.category]||0)+Number(x.amount));
  const top=Object.entries(groups).sort((a,b)=>b[1]-a[1])[0];
  let msg=`You recorded ${list.length} transactions this month. `;
  msg+=net>=0?`Your recorded cash flow is positive by ${money(net)}. `:`Your recorded expenses are higher than income by ${money(Math.abs(net))}. `;
  if(top)msg+=`Your highest expense category is ${top[0]} at ${money(top[1])}.`;
  return msg;
}
function renderAll(){
  const q=($("searchInput")?.value||"").toLowerCase();
  const list=sorted(transactions).filter(t=>(activeFilter==="all"||t.type===activeFilter)&&(`${t.description} ${t.category} ${t.account}`).toLowerCase().includes(q));
  $("allList").innerHTML=list.length?list.map(t=>rowHTML(t,true)).join(""):emptyHTML();
}
function renderBreakdown(list){
  const expenses=list.filter(x=>x.type==="expense"), groups={};expenses.forEach(x=>groups[x.category]=(groups[x.category]||0)+Number(x.amount));
  const entries=Object.entries(groups).sort((a,b)=>b[1]-a[1]), total=expenses.reduce((s,x)=>s+Number(x.amount),0);
  $("categoryBreakdown").innerHTML=entries.length?entries.map(([name,value])=>`<div class="breakdown-row"><div class="breakdown-label"><span>${icons[name]||"•"} ${esc(name)}</span><strong>${money(value)}</strong></div><div class="breakdown-track"><div style="width:${total?value/total*100:0}%"></div></div></div>`).join(""):`<p class="muted">No expense data for this month yet.</p>`;
}
function populateCategories(type){
  $("category").innerHTML=categories[type].map(c=>`<option value="${c}">${c}</option>`).join("");
}
function openForm(type="expense"){
  currentType=type;document.querySelectorAll(".type-btn").forEach(b=>b.classList.toggle("selected",b.dataset.type===type));
  $("formTitle").textContent=type==="expense"?"Add expense":"Add income";populateCategories(type);
  $("date").value=today();$("amount").value="";$("description").value="";$("account").value="";$("voiceStatus").textContent="Voice entry uses your browser's speech recognition, if supported.";
  $("modalBackdrop").classList.remove("hidden");setTimeout(()=>$("amount").focus(),150);
}
function closeForm(){$("modalBackdrop").classList.add("hidden");}
async function saveTransaction(e){
  e.preventDefault();const amount=Number($("amount").value);
  if(!Number.isFinite(amount)||amount<=0){alert("Enter an amount greater than zero.");return;}
  const record={id:uuid(),type:currentType,amount:Number(amount.toFixed(2)),category:$("category").value,date:$("date").value,description:$("description").value.trim(),account:$("account").value.trim(),createdAt:Date.now(),status:"confirmed"};
  if(!record.date){alert("Choose a date.");return;}
  await putRecord(record);transactions=await allRecords();closeForm();render();
}
function exportBackup(){
  const payload={app:"FinPilot",formatVersion:1,exportedAt:new Date().toISOString(),currency:"INR",transactions};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`finpilot-backup-${today()}.json`;a.click();URL.revokeObjectURL(url);
  $("backupStatus").textContent="Backup downloaded. Keep it somewhere safe.";
}
async function importBackup(file){
  if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    if(data.app!=="FinPilot"||data.formatVersion!==1||!Array.isArray(data.transactions))throw new Error("This is not a supported FinPilot backup.");
    const clean=data.transactions.map(t=>{
      if(!t||!["income","expense"].includes(t.type)||!Number.isFinite(Number(t.amount))||Number(t.amount)<=0||!/^\d{4}-\d{2}-\d{2}$/.test(t.date))throw new Error("Backup contains an invalid transaction.");
      return {id:String(t.id||uuid()),type:t.type,amount:Number(t.amount),category:String(t.category||"Other"),date:t.date,description:String(t.description||""),account:String(t.account||""),createdAt:Number(t.createdAt)||Date.now(),status:"confirmed"};
    });
    if(!confirm(`Restore ${clean.length} transactions? This replaces all current FinPilot transactions.`))return;
    await replaceAll(clean);transactions=await allRecords();render();$("backupStatus").textContent=`Restored ${clean.length} transactions successfully.`;
  }catch(err){alert("Could not restore backup: "+err.message);}
  $("importFile").value="";
}
function setTab(tab){
  activeTab=tab;
  document.querySelectorAll(".nav-item[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
  $("activityPanel").classList.toggle("hidden",tab!=="transactions");$("insightsPanel").classList.toggle("hidden",tab!=="insights");$("settingsPanel").classList.toggle("hidden",tab!=="settings");
  document.querySelector("main").classList.toggle("hidden",tab!=="home");
  if(tab==="transactions")renderAll();
}
function startVoice(){
  const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SpeechRecognition){$("voiceStatus").textContent="Speech recognition is not available in this browser. You can type the transaction instead.";$("voiceStatus").classList.add("error");return;}
  const rec=new SpeechRecognition();rec.lang="en-IN";rec.interimResults=false;rec.maxAlternatives=1;
  $("voiceStatus").textContent="Listening… speak your amount, category and description.";
  rec.onresult=e=>{
    const text=e.results[0][0].transcript;$("description").value=text;
    const nums=text.match(/(?:₹|rs\.?|rupees?\s*)?([\d,]+(?:\.\d{1,2})?)/i);
    if(nums)$("amount").value=nums[1].replace(/,/g,"");
    const lower=text.toLowerCase();
    const match=categories[currentType].find(c=>lower.includes(c.toLowerCase()));
    if(match)$("category").value=match;
    $("voiceStatus").textContent=`Heard: “${text}” — please check the amount and category before saving.`;
  };
  rec.onerror=()=>{$("voiceStatus").textContent="Could not recognise speech. Please type the details.";$("voiceStatus").classList.add("error");};
  rec.onend=()=>{};rec.start();
}

document.addEventListener("click",async e=>{
  const tab=e.target.closest("[data-tab]");if(tab)setTab(tab.dataset.tab);
  const type=e.target.closest(".type-btn");if(type){currentType=type.dataset.type;document.querySelectorAll(".type-btn").forEach(b=>b.classList.toggle("selected",b===type));$("formTitle").textContent=currentType==="expense"?"Add expense":"Add income";populateCategories(currentType);}
  const filter=e.target.closest("[data-filter]");if(filter){activeFilter=filter.dataset.filter;document.querySelectorAll(".filter-chip").forEach(b=>b.classList.toggle("selected",b===filter));renderAll();}
  const del=e.target.closest("[data-delete]");if(del&&confirm("Delete this transaction?")){await deleteRecord(del.dataset.delete);transactions=await allRecords();render();}
});
$("addNav").onclick=()=>openForm();$("addFromActivity").onclick=()=>openForm();$("closeModal").onclick=closeForm;$("modalBackdrop").addEventListener("click",e=>{if(e.target===$("modalBackdrop"))closeForm();});
$("transactionForm").addEventListener("submit",saveTransaction);$("voiceBtn").onclick=startVoice;$("viewAll").onclick=()=>setTab("transactions");$("searchInput").addEventListener("input",renderAll);
$("backupTop").onclick=()=>setTab("settings");$("exportBtn").onclick=exportBackup;$("importFile").addEventListener("change",e=>importBackup(e.target.files[0]));
$("clearBtn").onclick=async()=>{if(confirm("Permanently delete all FinPilot transactions stored in this browser? Export a backup first if you may need them.")){await replaceAll([]);transactions=[];render();$("backupStatus").textContent="All local transactions deleted.";}}
async function init(){
  try{if(!("indexedDB" in window))throw new Error("IndexedDB is not available.");db=await openDB();transactions=await allRecords();populateCategories("expense");$("date").value=today();render();
    if("serviceWorker" in navigator && location.protocol!=="file:"){navigator.serviceWorker.register("./sw.js").catch(()=>{});}
  }catch(err){alert("FinPilot could not open local storage: "+err.message);}
}
init();