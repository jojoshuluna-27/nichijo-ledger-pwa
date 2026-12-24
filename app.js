'use strict';
const STORAGE_KEY = 'nichijo-ledger-v1';
const DEFAULT_GOAL = 100000;
const SAVINGS_CATEGORY = '為存款';
const CATEGORIES = {
  income: ['薪水','薪資收入','獎金','投資收入','兼職收入','退款','其他收入'],
  expense: ['餐飲費','買菜費','家庭用品','文具與畫具','交通費','門票','餐飲','交通','居住','日用品','購物','娛樂','醫療','教育','旅遊','帳單','其他支出','為存款']
};
const DAILY_VERSES = [
  {text:'耶和華是我的牧者，我必不致缺乏。',ref:'詩篇 23:1'},
  {text:'你要專心仰賴耶和華，不可倚靠自己的聰明。',ref:'箴言 3:5'},
  {text:'在你一切所行的事上都要認定他，他必指引你的路。',ref:'箴言 3:6'},
  {text:'你的話是我腳前的燈，是我路上的光。',ref:'詩篇 119:105'},
  {text:'你們要休息，要知道我是上帝。',ref:'詩篇 46:10'},
  {text:'你要把你的重擔卸給耶和華，他必撫養你。',ref:'詩篇 55:22'},
  {text:'耶和華是我的亮光，是我的拯救，我還怕誰呢？',ref:'詩篇 27:1'},
  {text:'凡仰望他的，便有光榮；他們的臉必不蒙羞。',ref:'詩篇 34:5'},
  {text:'你們要嘗嘗主恩的滋味，便知道他是美善。',ref:'詩篇 34:8'},
  {text:'當將你的事交託耶和華，並倚靠他，他就必成全。',ref:'詩篇 37:5'},
  {text:'上帝是我們的避難所，是我們的力量。',ref:'詩篇 46:1'},
  {text:'我心裡多憂多疑，你安慰我，就使我歡樂。',ref:'詩篇 94:19'},
  {text:'你要以恩典為年歲的冠冕；你的路徑都滴下脂油。',ref:'詩篇 65:11'},
  {text:'喜樂的心乃是良藥。',ref:'箴言 17:22'},
  {text:'你所做的，要交託耶和華，你所謀的，就必成立。',ref:'箴言 16:3'},
  {text:'你不要害怕，因為我與你同在。',ref:'以賽亞書 41:10'},
  {text:'我必堅固你，我必幫助你。',ref:'以賽亞書 41:10'},
  {text:'那等候耶和華的必重新得力。',ref:'以賽亞書 40:31'},
  {text:'你們要先求他的國和他的義。',ref:'馬太福音 6:33'},
  {text:'不要為明天憂慮，因為明天自有明天的憂慮。',ref:'馬太福音 6:34'},
  {text:'凡勞苦擔重擔的人可以到我這裡來，我就使你們得安息。',ref:'馬太福音 11:28'},
  {text:'在人所不能的事，在上帝凡都能。',ref:'路加福音 18:27'},
  {text:'我留下平安給你們；我將我的平安賜給你們。',ref:'約翰福音 14:27'},
  {text:'你們要彼此相愛，像我愛你們一樣。',ref:'約翰福音 15:12'},
  {text:'我們曉得萬事都互相效力，叫愛上帝的人得益處。',ref:'羅馬書 8:28'},
  {text:'在指望中要喜樂，在患難中要忍耐，禱告要恆切。',ref:'羅馬書 12:12'},
  {text:'應當一無掛慮，只要凡事藉著禱告、祈求，和感謝。',ref:'腓立比書 4:6'},
  {text:'我靠著那加給我力量的，凡事都能做。',ref:'腓立比書 4:13'},
  {text:'我的上帝必使你們一切所需用的都充足。',ref:'腓立比書 4:19'},
  {text:'要常常喜樂，不住地禱告，凡事謝恩。',ref:'帖撒羅尼迦前書 5:16-18'},
  {text:'你們要將一切的憂慮卸給上帝，因為他顧念你們。',ref:'彼得前書 5:7'}
];
const PALETTE = ['#64866b','#b77a5e','#a99a62','#466451','#9ab09a','#d0a17e','#728c83','#c4b88e','#7d997f','#d9c5a4'];
const $ = (id) => document.getElementById(id);
let state = loadState();
let installPrompt = null;
let quickRecordType = 'expense';
let toastTimer = null;
let voiceRecognition = null;
let voiceIsListening = false;
let voiceRecognitionError = '';
let voiceDraftActive = false;
let currentCategoryType = 'expense';
let editingCategoryName = null;

function todayISO(){ const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function currentMonth(){ return todayISO().slice(0,7); }
function monthLabel(ym){ const [y,m]=ym.split('-').map(Number); return `${y} 年 ${m} 月`; }
function money(n){ return new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2,minimumFractionDigits:0}).format(Number(n)||0); }
function signedMoney(n){ return `${n<0?'-':''}$${money(Math.abs(n))}`; }
function normaliseCategories(savedCategories,records=[]){
  const result={};
  ['income','expense'].forEach(type=>{
    const hasSaved=savedCategories && Array.isArray(savedCategories[type]);
    const base=hasSaved?savedCategories[type]:CATEGORIES[type];
    const cleaned=base.map(value=>String(value||'').trim()).filter(Boolean);
    result[type]=[...new Set(cleaned)];
    if(type==='expense'&&!result[type].includes(SAVINGS_CATEGORY))result[type].push(SAVINGS_CATEGORY);
    if(!hasSaved){
      records.filter(record=>record.type===type).forEach(record=>{
        const category=String(record.category||'').trim();
        if(category&&!result[type].includes(category))result[type].push(category);
      });
    }
  });
  return result;
}
function loadState(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return {goal:DEFAULT_GOAL,records:[],categories:normaliseCategories(null,[])};
    const parsed = JSON.parse(raw);
    const records=Array.isArray(parsed.records)?parsed.records.filter(validRecord):[];
    return {
      goal:Number(parsed.goal)>0?Number(parsed.goal):DEFAULT_GOAL,
      records,
      categories:normaliseCategories(parsed.categories,records)
    };
  } catch(e){ return {goal:DEFAULT_GOAL,records:[],categories:normaliseCategories(null,[])}; }
}
function validRecord(r){ return r && typeof r.date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && ['income','expense'].includes(r.type) && typeof r.item==='string' && typeof r.category==='string' && Number.isFinite(Number(r.amount)) && Number(r.amount)>0; }
function saveState(){ try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}catch(e){showToast('儲存空間不足，請先匯出備份。');} }
function recordsForMonth(ym){return state.records.filter(r=>r.date.slice(0,7)===ym);}
function totals(records){return records.reduce((a,r)=>{a[r.type]+=Number(r.amount);return a;},{income:0,expense:0});}
function aggregateByMonth(ym){
  const all = state.records.filter(r=>r.date.slice(0,7)<=ym);
  const map = new Map();
  all.forEach(r=>{const m=r.date.slice(0,7);if(!map.has(m))map.set(m,{income:0,expense:0});map.get(m)[r.type]+=Number(r.amount);});
  return [...map.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([month,v])=>({...v,month,balance:v.income-v.expense}));
}
function monthWindow(endMonth,count=6){const [y,m]=endMonth.split('-').map(Number);const end=new Date(y,m-1,1);const out=[];for(let i=count-1;i>=0;i--){const d=new Date(end.getFullYear(),end.getMonth()-i,1);out.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);}return out;}
function monthlyStats(ym){const t=totals(recordsForMonth(ym));return {...t,balance:t.income-t.expense};}
function cumulativeSavings(ym){return aggregateByMonth(ym).reduce((sum,m)=>sum+m.balance,0);}
function goalSavings(ym){return state.records.filter(r=>r.date.slice(0,7)<=ym&&r.type==='expense'&&r.category===SAVINGS_CATEGORY).reduce((sum,r)=>sum+Number(r.amount),0);}
function showToast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600);}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function setMonthInputs(){const m=currentMonth();$('overviewMonth').value=m;$('analysisMonth').value=m;}
function renderDailyVerse(){
  const [year,month,day]=todayISO().split('-').map(Number);
  const dayNumber=Math.floor((Date.UTC(year,month-1,day)-Date.UTC(year,0,1))/86400000);
  const verse=DAILY_VERSES[(dayNumber)%DAILY_VERSES.length];
  $('pageTitle').textContent=verse.text;
  $('dailyVerseReference').textContent='— '+verse.ref+'｜聖經和合本';
  $('dailyVerseReference').hidden=false;
}
function setView(view){
  document.querySelectorAll('.view-section').forEach(el=>el.classList.remove('active'));
  $(`${view}View`).classList.add('active');
  document.querySelectorAll('[data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===view));
  if(view==='overview')renderDailyVerse();
  else{
    $('pageTitle').textContent={records:'把日常，好好記下來。',analysis:'看見每一分努力。'}[view];
    $('dailyVerseReference').hidden=true;
  }
  if(view==='records')renderRecords();
  if(view==='analysis')renderAnalysis();
  window.scrollTo({top:0,behavior:'smooth'});
}
function renderOverview(){
  const ym=$('overviewMonth').value||currentMonth(); const t=monthlyStats(ym); const goalSaved=goalSavings(ym); const goal=state.goal||DEFAULT_GOAL; const pct=goalSaved/goal*100; const shownPct=Math.max(0,pct);
  $('monthIncome').textContent=`$${money(t.income)}`;$('monthExpense').textContent=`$${money(t.expense)}`;$('monthBalance').textContent=signedMoney(t.balance);
  $('monthBalance').style.color=t.balance<0?'#b77e6b':'#49392f';$('balanceCaption').textContent=t.balance<0?'這個月支出比收入多一些':'收入扣除支出後的餘額';
  $('savedAmount').textContent=`${money(goalSaved)}`;$('goalAmount').textContent=`${money(goal)}`;$('goalPercent').textContent=`${Math.max(0,pct).toFixed(1).replace(/\.0$/,'')}% 已達成`;$('goalRemaining').textContent=goalSaved>=goal?`已超過目標 ${signedMoney(goalSaved-goal)}`:`距離目標還有 ${money(Math.max(0,goal-goalSaved))}`;
  $('goalProgressFill').style.width=`${Math.min(100,shownPct)}%`;$('goalProgress').setAttribute('aria-valuenow',String(Math.min(100,Math.max(0,pct))));
  renderBarChart($('sixMonthChart'),ym,'income-expense');renderSavingsChart($('savingsChart'),ym);
}
function svgText(x,y,text,attrs=''){return `<text x="${x}" y="${y}" ${attrs}>${escapeHTML(text)}</text>`;}
function renderBarChart(container,endMonth,mode){
  const months=monthWindow(endMonth,6);const data=months.map(m=>{const t=monthlyStats(m);return {...t,month:m};});const max=Math.max(1,...data.flatMap(d=>[d.income,d.expense]));const w=620,h=214,left=43,right=12,top=12,bottom=31,plotH=h-top-bottom,plotW=w-left-right;const ticks=4;
  let s=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="近六個月收入與支出長條圖">`;
  for(let i=0;i<=ticks;i++){const val=max*i/ticks,y=top+plotH-(plotH*i/ticks);s+=`<line x1="${left}" y1="${y}" x2="${w-right}" y2="${y}" stroke="#eee7dd" stroke-width="1"/>`;s+=svgText(left-7,y+3,compact(val),`text-anchor="end" fill="#b2a291" font-size="9"`);}
  const group=plotW/6,bw=Math.min(23,group*.27);
  data.forEach((d,i)=>{const cx=left+group*(i+.5);const hi=plotH*d.income/max,he=plotH*d.expense/max;s+=`<rect x="${cx-bw-2}" y="${top+plotH-hi}" width="${bw}" height="${hi}" rx="3" fill="#64866b"><title>${monthLabel(d.month)} 收入 ${money(d.income)}</title></rect>`;s+=`<rect x="${cx+2}" y="${top+plotH-he}" width="${bw}" height="${he}" rx="3" fill="#b77a5e"><title>${monthLabel(d.month)} 支出 ${money(d.expense)}</title></rect>`;s+=svgText(cx,h-9,`${Number(d.month.slice(5))}月`,`text-anchor="middle" fill="#a99582" font-size="10"`);});
  s+='</svg>';container.innerHTML=s;
}
function compact(v){if(v>=1000000)return `${(v/1000000).toFixed(1)}M`;if(v>=10000)return `${(v/10000).toFixed(v>=100000?0:1)}萬`;if(v>=1000)return `${(v/1000).toFixed(1)}k`;return String(Math.round(v));}
function renderSavingsChart(container,endMonth){const months=monthWindow(endMonth,6);let running=0;const monthly=aggregateByMonth(endMonth);const map=new Map(monthly.map(m=>[m.month,m.balance]));const values=months.map(m=>{running+=map.get(m)||0;return {month:m,value:running};});
  // Include the balance carried into the first visible month for a truthful cumulative line.
  const first=months[0];const before=aggregateByMonth(first).filter(m=>m.month<first).reduce((s,m)=>s+m.balance,0);let acc=before;const points=values.map(v=>{acc+=map.get(v.month)||0;return {month:v.month,value:acc};});
  const w=430,h=190,l=42,r=10,t=13,b=29,ph=h-t-b,pw=w-l-r;const vals=points.map(p=>p.value);let min=Math.min(0,...vals),max=Math.max(1,...vals);if(max===min)max=min+1;const pad=(max-min)*.12;min-=pad;max+=pad;
  const xy=points.map((p,i)=>({x:l+pw*(i/(Math.max(1,points.length-1))),y:t+ph*(1-(p.value-min)/(max-min)),...p}));
  let svg=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="存款累積折線圖">`;
  [0,.5,1].forEach(f=>{const y=t+ph*f;const val=max-(max-min)*f;svg+=`<line x1="${l}" y1="${y}" x2="${w-r}" y2="${y}" stroke="#eee7dd"/>`;svg+=svgText(l-6,y+3,compact(val),`text-anchor="end" fill="#b2a291" font-size="9"`);});
  if(xy.length){const line=xy.map(p=>`${p.x},${p.y}`).join(' ');const area=`${l},${t+ph} ${line} ${w-r},${t+ph}`;svg+=`<polygon points="${area}" fill="#8eaa8e" opacity=".13"/><polyline points="${line}" fill="none" stroke="#58765e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;xy.forEach(p=>{svg+=`<circle cx="${p.x}" cy="${p.y}" r="3.5" fill="#fffdf8" stroke="#58765e" stroke-width="2"><title>${monthLabel(p.month)}：${signedMoney(p.value)}</title></circle>`;svg+=svgText(p.x,h-8,`${Number(p.month.slice(5))}月`,`text-anchor="middle" fill="#a99582" font-size="9"`);});}
  svg+='</svg>';container.innerHTML=svg;
}
function renderBalanceChart(container,endMonth){const months=monthWindow(endMonth,6);const data=months.map(m=>({...monthlyStats(m),month:m}));const max=Math.max(1,...data.map(d=>Math.abs(d.balance)));const w=430,h=190,l=43,r=10,t=13,b=29,ph=h-t-b,pw=w-l-r,zero=t+ph/2;let svg=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="每月結餘長條圖"><line x1="${l}" y1="${zero}" x2="${w-r}" y2="${zero}" stroke="#dcd1c4"/>`;
  data.forEach((d,i)=>{const x=l+pw*(i+.5)/6-13;const bh=Math.abs(d.balance)/max*(ph*.42);const y=d.balance>=0?zero-bh:zero;svg+=`<rect x="${x}" y="${y}" width="26" height="${Math.max(1,bh)}" rx="3" fill="${d.balance>=0?'#64866b':'#b77a5e'}"><title>${monthLabel(d.month)} 結餘 ${signedMoney(d.balance)}</title></rect>`;svg+=svgText(x+13,h-8,`${Number(d.month.slice(5))}月`,`text-anchor="middle" fill="#a99582" font-size="9"`);});svg+='</svg>';container.innerHTML=svg;}
function renderCategoryBars(container,records,label){const by=new Map();records.forEach(r=>by.set(r.category,(by.get(r.category)||0)+Number(r.amount)));const rows=[...by.entries()].sort((a,b)=>b[1]-a[1]);const total=rows.reduce((s,r)=>s+r[1],0);if(!total){container.innerHTML=`<div class="empty-chart">本月尚無${label}紀錄。</div>`;return;}
  const bars=rows.map((r,i)=>{const pct=r[1]/total*100;const color=PALETTE[i%PALETTE.length];return `<div class="category-bar-row"><div class="category-bar-heading"><span class="category-bar-name"><i style="background:${color}"></i>${escapeHTML(r[0])}</span><span class="category-bar-values"><strong>${money(r[1])}</strong><b>${pct.toFixed(1)}%</b></span></div><div class="category-bar-track"><span style="width:${pct}%;background:${color}"></span></div></div>`;}).join('');
  container.innerHTML=`<div class="category-bars" role="list" aria-label="本月${label}分類長條圖"><div class="category-bars-total">本月${label}合計 <strong>${money(total)}</strong></div>${bars}</div>`;
}
function renderAnalysis(){const ym=$('analysisMonth').value||currentMonth();const t=monthlyStats(ym);const goalSaved=goalSavings(ym);const rate=goalSaved/(state.goal||DEFAULT_GOAL)*100;const kpis=[['本月收入',`${money(t.income)}`,'收入總額'],['本月支出',`${money(t.expense)}`,'支出總額'],['本月結餘',signedMoney(t.balance),'收入 − 支出'],['為存款累計',`${money(goalSaved)}`,`${Math.max(0,rate).toFixed(1)}% 目標達成`]];$('analysisKpis').innerHTML=kpis.map((k,i)=>`<div class="analysis-kpi"><span>${k[0]}</span><strong style="color:${i===1?'#b77e6b':i===3?'#71866a':'#49392f'}">${k[1]}</strong><small>${k[2]}</small></div>`).join('');renderBarChart($('analysisSixMonthChart'),ym,'income-expense');renderBalanceChart($('balanceChart'),ym);renderCategoryBars($('analysisIncomePie'),recordsForMonth(ym).filter(r=>r.type==='income'),'收入');renderCategoryBars($('analysisExpensePie'),recordsForMonth(ym).filter(r=>r.type==='expense'),'支出');}
function allCategories(){return [...new Set(state.records.map(r=>r.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-Hant'));}
function renderCategoryFilters(){const sel=$('categoryFilter');const current=sel.value||'all';sel.innerHTML='<option value="all">全部類別</option>'+allCategories().map(c=>`<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('');if([...sel.options].some(o=>o.value===current))sel.value=current;}
function filteredRecords(){const kw=$('keywordFilter').value.trim().toLocaleLowerCase();const type=$('typeFilter').value;const cat=$('categoryFilter').value;const from=$('startDateFilter').value;const to=$('endDateFilter').value;return state.records.filter(r=>(!kw||r.item.toLocaleLowerCase().includes(kw)||r.category.toLocaleLowerCase().includes(kw))&&(type==='all'||r.type===type)&&(cat==='all'||r.category===cat)&&(!from||r.date>=from)&&(!to||r.date<=to)).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt);}
function renderRecords(){renderCategoryFilters();const rows=filteredRecords();$('filterCount').textContent=`共 ${rows.length} 筆紀錄`;const list=$('recordsList');$('recordsEmpty').hidden=rows.length!==0;list.innerHTML=rows.map(r=>{const d=new Date(`${r.date}T12:00:00`);const mm=String(d.getMonth()+1).padStart(2,'0');const dd=String(d.getDate()).padStart(2,'0');const day=['日','一','二','三','四','五','六'][d.getDay()];return `<article class="record-row"><div class="record-date"><strong>${dd}</strong><small>${mm}月・${day}</small></div><div class="record-description"><strong>${escapeHTML(r.item)}</strong><small>${escapeHTML(r.category)}　·　${r.date}</small></div><strong class="record-amount ${r.type}">${r.type==='income'?'+':'−'}$${money(r.amount)}</strong><div class="record-controls"><button class="tiny-action" data-edit="${r.id}" aria-label="編輯 ${escapeHTML(r.item)}" title="編輯">✎</button><button class="tiny-action" data-delete="${r.id}" aria-label="刪除 ${escapeHTML(r.item)}" title="刪除">×</button></div></article>`;}).join('');}
function updateCategoryOptions(selectedCategory=''){
  const type=$('recordType').value;
  const select=$('recordCategorySelect');
  const custom=$('recordCategoryCustom');
  const hidden=$('recordCategory');
  const categories=state.categories[type]||[];
  select.innerHTML='<option value="">請選擇類別</option>'+categories.map(c=>`<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('')+'<option value="__custom__">＋新增自訂類別</option>';
  custom.value='';
  custom.hidden=true;
  custom.required=false;
  if(selectedCategory && categories.includes(selectedCategory)){
    select.value=selectedCategory;
    hidden.value=selectedCategory;
  }else if(selectedCategory){
    select.value='__custom__';
    custom.hidden=false;
    custom.required=true;
    custom.value=selectedCategory;
    hidden.value=selectedCategory;
  }else{
    select.value='';
    hidden.value='';
  }
}
function setRecordType(type,selectedCategory=''){
  $('recordType').value=type;
  document.querySelectorAll('.type-option').forEach(b=>b.classList.toggle('selected',b.dataset.type===type));
  updateCategoryOptions(selectedCategory);
}
function handleCategorySelection(){
  const selected=$('recordCategorySelect').value;
  const custom=$('recordCategoryCustom');
  if(selected==='__custom__'){
    custom.hidden=false;
    custom.required=true;
    custom.value='';
    $('recordCategory').value='';
    custom.focus();
  }else{
    custom.hidden=true;
    custom.required=false;
    custom.value='';
    $('recordCategory').value=selected;
  }
}
function openTransaction(record=null){
  $('transactionForm').reset();
  $('recordId').value=record?.id||'';
  $('recordDate').value=record?.date||todayISO();
  $('recordItem').value=record?.item||'';
  $('recordAmount').value=record?.amount||'';
  setRecordType(record?.type||'expense',record?.category||'');
  $('transactionModalTitle').textContent=record?'編輯紀錄':'新增一筆紀錄';
  $('saveRecordBtn').textContent=record?'儲存變更':'儲存紀錄';
  $('transactionModal').hidden=false;
  setTimeout(()=>$('recordItem').focus(),80);
}
function updateQuickCategoryOptions(selected=''){
  const select=$('quickCategorySelect');
  const custom=$('quickCategoryCustom');
  const categories=state.categories[quickRecordType]||[];
  select.innerHTML='<option value="">請選擇類別</option>'+categories.map(c=>`<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join('')+'<option value="__custom__">＋新增自訂類別</option>';
  custom.hidden=true;custom.required=false;custom.value='';
  if(selected && categories.includes(selected)) select.value=selected;
  else if(selected){select.value='__custom__';custom.hidden=false;custom.required=true;custom.value=selected;}
  else select.value='';
  $('quickCategory').value=selected;
}

function ensureCategoryExists(type,name){
  const value=String(name||'').trim();
  if(!value||!['income','expense'].includes(type))return;
  if(!state.categories[type].some(item=>item.toLocaleLowerCase()===value.toLocaleLowerCase()))state.categories[type].push(value);
}
function openCategoryManager(){
  cancelCategoryEdit();
  setCategoryManagerType('expense');
  $('categoryModal').hidden=false;
}
function setCategoryManagerType(type){
  currentCategoryType=type;
  document.querySelectorAll('[data-category-type]').forEach(button=>{
    const active=button.dataset.categoryType===type;
    button.classList.toggle('is-active',active);
    button.setAttribute('aria-pressed',String(active));
  });
  cancelCategoryEdit();
  renderCategoryManager();
}
function renderCategoryManager(){
  const categories=state.categories[currentCategoryType]||[];
  $('categoryList').innerHTML=categories.length?categories.map(category=>{
    const isGoalCategory=currentCategoryType==='expense'&&category===SAVINGS_CATEGORY;
    const used=state.records.filter(record=>record.type===currentCategoryType&&record.category===category).length;
    const subtitle=isGoalCategory?'存款目標計算專用・固定類別':(used?used+' 筆歷史紀錄':'尚無使用紀錄');
    const actions=isGoalCategory?'<span class="category-fixed-label">固定</span>':
      '<button type="button" class="tiny-action" data-edit-category="'+escapeHTML(category)+'" aria-label="修改 '+escapeHTML(category)+'" title="修改">✎</button>'+
      '<button type="button" class="tiny-action category-delete-action" data-delete-category="'+escapeHTML(category)+'" aria-label="刪除 '+escapeHTML(category)+'" title="刪除">×</button>';
    return '<div class="category-manage-row">'+
      '<div class="category-manage-name"><strong>'+escapeHTML(category)+'</strong><small>'+subtitle+'</small></div>'+
      '<div class="category-manage-actions">'+actions+'</div></div>';
  }).join(''):'<p class="category-empty">目前沒有類別，請先新增一個類別。</p>';
}
function cancelCategoryEdit(){
  editingCategoryName=null;
  if(!$('categoryForm'))return;
  $('categoryForm').reset();
  $('categorySubmitBtn').textContent='新增類別';
  $('cancelCategoryEdit').hidden=true;
}
function handleCategoryFormSubmit(event){
  event.preventDefault();
  const name=$('categoryName').value.trim();
  if(!name){showToast('請輸入類別名稱。');return;}
  const categories=state.categories[currentCategoryType];
  const duplicate=categories.some(category=>category.toLocaleLowerCase()===name.toLocaleLowerCase()&&category!==editingCategoryName);
  if(duplicate){showToast('這個類別已經存在，請使用其他名稱。');return;}
  if(editingCategoryName){
    const oldName=editingCategoryName;
    const index=categories.indexOf(oldName);
    if(index<0){cancelCategoryEdit();renderCategoryManager();return;}
    categories[index]=name;
    state.records=state.records.map(record=>record.type===currentCategoryType&&record.category===oldName?{...record,category:name}:record);
    showToast('類別名稱已修改，既有紀錄也已同步更新。');
  }else{
    categories.push(name);
    showToast('已新增類別。');
  }
  cancelCategoryEdit();
  saveState();
  updateQuickCategoryOptions();
  updateCategoryOptions();
  renderCategoryManager();
  refreshAll();
}
function handleCategoryListClick(event){
  const edit=event.target.closest('[data-edit-category]');
  const remove=event.target.closest('[data-delete-category]');
  if((currentCategoryType==='expense'&&edit?.dataset.editCategory===SAVINGS_CATEGORY)||(currentCategoryType==='expense'&&remove?.dataset.deleteCategory===SAVINGS_CATEGORY)){showToast('「為存款」是存款目標計算專用類別，無法修改或刪除。');return;}
  if(edit){
    editingCategoryName=edit.dataset.editCategory;
    $('categoryName').value=editingCategoryName;
    $('categorySubmitBtn').textContent='儲存修改';
    $('cancelCategoryEdit').hidden=false;
    $('categoryName').focus();
    return;
  }
  if(remove){
    const name=remove.dataset.deleteCategory;
    const categories=state.categories[currentCategoryType];
    if(categories.length<=1){showToast('請至少保留一個類別。');return;}
    const used=state.records.filter(record=>record.type===currentCategoryType&&record.category===name).length;
    const detail=used?'\n已有 '+used+' 筆歷史紀錄會保留，不會被刪除。':'';
    if(!confirm('確定刪除類別「'+name+'」嗎？'+detail+'\n刪除後，新紀錄將不能再選取這個類別。'))return;
    state.categories[currentCategoryType]=categories.filter(category=>category!==name);
    if(editingCategoryName===name)cancelCategoryEdit();
    saveState();
    updateQuickCategoryOptions();
    updateCategoryOptions();
    renderCategoryManager();
    refreshAll();
    showToast('類別標籤已刪除，歷史紀錄已保留。');
  }
}

function setQuickRecordType(type){
  quickRecordType=type;
  document.querySelectorAll('[data-quick-type]').forEach(button=>{
    const active=button.dataset.quickType===type;
    button.classList.toggle('is-active',active);
    button.setAttribute('aria-pressed',String(active));
  });
  updateQuickCategoryOptions();
}
function handleQuickCategorySelection(){
  const selected=$('quickCategorySelect').value;
  const custom=$('quickCategoryCustom');
  if(selected==='__custom__'){
    custom.hidden=false;custom.required=true;custom.value='';$('quickCategory').value='';custom.focus();
  }else{
    custom.hidden=true;custom.required=false;custom.value='';$('quickCategory').value=selected;
  }
}

function chineseAmountToNumber(value){
  const digits={'零':0,'〇':0,'一':1,'二':2,'兩':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9};
  const parts=String(value).replace(/億/g,'萬萬').split(/[點点]/);
  const whole=parts[0];
  let total=0,section=0,number=0;
  for(const ch of whole){
    if(Object.prototype.hasOwnProperty.call(digits,ch)){number=digits[ch];}
    else if(ch==='十'||ch==='百'||ch==='千'){
      const unit=ch==='十'?10:ch==='百'?100:1000;
      section+=(number||1)*unit;number=0;
    }else if(ch==='萬'){
      section+=number;total+=(section||1)*10000;section=0;number=0;
    }
  }
  let result=total+section+number;
  if(parts.length>1){
    const decimal=parts[1].split('').map(ch=>digits[ch]).filter(n=>n!==undefined).join('');
    if(decimal)result+=Number('0.'+decimal);
  }
  return result;
}
function formatLocalDate(date){
  return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
}
function parseVoiceDate(text){
  const now=new Date();
  const relative=[['大前天',-3],['前天',-2],['昨天',-1],['明天',1],['後天',2],['今天',0]];
  for(const [word,offset] of relative){
    if(text.includes(word)){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+offset);return formatLocalDate(d);}
  }
  let m=text.match(/(20\d{2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?/);
  if(m)return formatLocalDate(new Date(Number(m[1]),Number(m[2])-1,Number(m[3])));
  m=text.match(/(20\d{2})[-/](\d{1,2})[-/](\d{1,2})/);
  if(m)return formatLocalDate(new Date(Number(m[1]),Number(m[2])-1,Number(m[3])));
  m=text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
  if(m)return formatLocalDate(new Date(now.getFullYear(),Number(m[1])-1,Number(m[2])));
  return todayISO();
}
function extractVoiceAmount(text){
  const withoutDates=String(text)
    .replace(/20\d{2}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日?/g,' ')
    .replace(/20\d{2}[-/]\d{1,2}[-/]\d{1,2}/g,' ')
    .replace(/\d{1,2}\s*月\s*\d{1,2}\s*日/g,' ');
  const numeric='\\d[\\d,]*(?:\\.\\d+)?';
  const chinese='[零〇一二兩三四五六七八九十百千萬億]+(?:[點点][零〇一二三四五六七八九]+)?';
  let match=withoutDates.match(new RegExp('('+numeric+'|'+chinese+')\\s*(元|圓|塊錢|塊)'));
  if(!match)match=withoutDates.match(new RegExp('(?:花了|花費|支付|付了|收到|領到|賺了|收入|支出)\\s*('+numeric+'|'+chinese+')(?=\\s|$|[，。！？])'));
  if(!match)return {amount:null,raw:''};
  const raw=match[0];
  const token=match[1];
  const amount=/^[0-9,]/.test(token)?Number(token.replace(/,/g,'')):chineseAmountToNumber(token);
  return {amount:Number.isFinite(amount)&&amount>0?amount:null,raw};
}
function detectVoiceCategory(text,type){
  const source=String(text);
  const aliases=type==='income'?[
    ['薪水',['薪水','薪資','月薪','薪資收入']],
    ['獎金',['獎金','年終']],
    ['投資收入',['投資收入','股息','利息']],
    ['兼職收入',['兼職','打工收入']],
    ['退款',['退款','退費']]
  ]:[
    ['餐飲費',['餐飲費','餐飲','早餐','午餐','晚餐','宵夜','吃飯','便當','咖啡','飲料','外送']],
    ['買菜費',['買菜費','買菜','菜市場','食材','採買']],
    ['家庭用品',['家庭用品','家用品','清潔用品','衛生紙','洗衣精']],
    ['文具與畫具',['文具與畫具','文具','畫具','畫紙','顏料']],
    ['交通費',['交通費','交通','捷運','公車','計程車','火車','加油','停車']],
    ['門票',['門票','票券','入場券']]
  ];
  const active=state.categories[type]||[];
  for(const [category,words] of aliases){
    if(active.includes(category)&&words.some(word=>source.includes(word)))return category;
  }
  return active.slice().sort((a,b)=>b.length-a.length).find(category=>source.includes(category))||'';
}
function parseVoiceEntry(text){
  const source=String(text).trim();
  const incomeWords=['收入','進帳','入帳','收到','領到','薪水','薪資','獎金','退款','退費','賺了'];
  const expenseWords=['支出','花了','花費','買了','買','購買','付了','支付','刷卡','消費','餐飲費','買菜費','家庭用品','文具與畫具','交通費','門票','早餐','午餐','晚餐','宵夜','吃飯','買菜','捷運','公車'];
  const hasIncome=incomeWords.some(word=>source.includes(word))||(state.categories.income||[]).some(category=>source.includes(category));
  const hasExpense=expenseWords.some(word=>source.includes(word))||(state.categories.expense||[]).some(category=>source.includes(category));
  const type=hasIncome&&!hasExpense?'income':hasExpense?'expense':quickRecordType;
  const amountInfo=extractVoiceAmount(source);
  const category=detectVoiceCategory(source,type);
  let item=source
    .replace(/20\d{2}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日?/g,' ')
    .replace(/20\d{2}[-/]\d{1,2}[-/]\d{1,2}/g,' ')
    .replace(/\d{1,2}\s*月\s*\d{1,2}\s*日/g,' ');
  if(amountInfo.raw)item=item.replace(amountInfo.raw,' ');
  if(category)item=item.split(category).join(' ');
  item=item.replace(/大前天|前天|昨天|後天|明天|今天|剛剛|早上|上午|中午|下午|晚上|今晚|我|幫我|請|麻煩|新增|記一筆|記帳|記錄|一筆|收入|支出|進帳|入帳|花了|花費|買了|購買|付了|支付|刷卡|消費|收到|領到|賺了|總共|共|新台幣|新臺幣|台幣|元|圓|塊錢|塊/g,' ');
  item=item.replace(/[，,。！？!?、：:；;]+/g,' ').replace(/\s+/g,' ').trim();
  if(!item)item=category||'';
  return {type,date:parseVoiceDate(source),amount:amountInfo.amount,item:item.slice(0,80),category};
}
function applyVoiceTranscript(){
  const transcript=$('voiceTranscript').value.trim();
  if(!transcript){$('voiceStatus').textContent='請先說一筆記帳內容，或在辨識文字欄輸入內容。';return;}
  const parsed=parseVoiceEntry(transcript);
  setQuickRecordType(parsed.type);
  $('quickDate').value=parsed.date;
  $('quickAmount').value=parsed.amount===null?'':String(parsed.amount);
  $('quickItem').value=parsed.item;
  updateQuickCategoryOptions(parsed.category);
  voiceDraftActive=true;
  $('quickSaveBtn').textContent='✓ 確認內容並儲存';
  $('voiceStatus').textContent='已先填入表單，請逐項檢查日期、收支類型、項目、類別與金額；確認無誤後再按「確認內容並儲存」。';
  $('quickAmount').focus();
}
function setVoiceListening(listening){
  voiceIsListening=listening;
  $('voiceEntryBtn').classList.toggle('is-listening',listening);
  $('voiceEntryBtn').innerHTML=listening?'<span aria-hidden="true">■</span> 停止辨識':'<span aria-hidden="true">🎙️</span> 語音記帳';
}
function isIOSDevice(){
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
}
function startIOSKeyboardDictation(){
  setVoiceListening(false);
  voiceRecognition=null;
  voiceRecognitionError='';
  voiceDraftActive=false;
  $('voiceTranscript').value='';
  $('voiceResultPanel').hidden=false;
  $('voiceStatus').textContent='iPhone App 版請使用鍵盤聽寫：點一下文字框，等鍵盤出現後，按鍵盤上的麥克風圖示開始說話。說完後按「重新填入欄位」；資料不會自動儲存。若鍵盤沒有麥克風，請到「設定 → 一般 → 鍵盤」開啟「啟用聽寫」。';
  setTimeout(()=>{
    $('voiceTranscript').focus();
    $('voiceTranscript').scrollIntoView({behavior:'smooth',block:'center'});
  },180);
}
function startVoiceEntry(){
  if(isIOSDevice()){
    startIOSKeyboardDictation();
    return;
  }
  if(voiceIsListening&&voiceRecognition){voiceRecognition.stop();return;}
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Recognition){
    $('voiceResultPanel').hidden=false;
    $('voiceStatus').textContent='這個瀏覽器沒有內建語音辨識。請點文字框並使用裝置鍵盤的麥克風聽寫，完成後按「重新填入欄位」。';
    setTimeout(()=>$('voiceTranscript').focus(),120);
    return;
  }
  try{
    const recognition=new Recognition();
    voiceRecognition=recognition;
    voiceRecognitionError='';
    $('voiceTranscript').value='';
    $('voiceResultPanel').hidden=false;
    recognition.lang='zh-TW';
    recognition.continuous=false;
    recognition.interimResults=true;
    recognition.maxAlternatives=1;
    recognition.onstart=()=>{
      setVoiceListening(true);
      $('voiceStatus').textContent='正在聆聽，請說出例如「今天午餐花了兩百元」；說完後會先填入表單。';
    };
    recognition.onresult=event=>{
      let transcript='';
      for(let i=0;i<event.results.length;i++){
        if(event.results[i]&&event.results[i][0])transcript+=event.results[i][0].transcript;
      }
      $('voiceTranscript').value=transcript.trim();
    };
    recognition.onerror=event=>{
      voiceRecognitionError=event.error||'unknown';
      const messages={
        'not-allowed':'尚未允許麥克風或語音辨識。請檢查瀏覽器麥克風權限，或改用鍵盤麥克風聽寫。',
        'service-not-allowed':'目前無法使用網頁語音服務。請改用裝置鍵盤上的麥克風聽寫。',
        'audio-capture':'找不到可用的麥克風，請檢查裝置麥克風權限。',
        'no-speech':'沒有聽到聲音，請再試一次，或使用鍵盤麥克風聽寫。',
        'network':'語音辨識需要網路服務，請確認網路連線後再試。',
        'language-not-supported':'目前語音服務不支援繁體中文，請改用鍵盤麥克風聽寫。'
      };
      $('voiceStatus').textContent=messages[voiceRecognitionError]||'語音辨識沒有成功，請改用鍵盤麥克風聽寫。';
    };
    recognition.onend=()=>{
      setVoiceListening(false);
      if(voiceRecognitionError)return;
      const transcript=$('voiceTranscript').value.trim();
      if(transcript)applyVoiceTranscript();
      else $('voiceStatus').textContent='沒有辨識到文字，請再試一次。';
    };
    recognition.start();
  }catch(error){
    setVoiceListening(false);
    $('voiceResultPanel').hidden=false;
    $('voiceStatus').textContent='無法啟動網頁語音辨識。請使用文字框內的裝置鍵盤麥克風聽寫。';
    setTimeout(()=>$('voiceTranscript').focus(),120);
  }
}function resetVoiceEntry(){
  voiceDraftActive=false;
  $('voiceResultPanel').hidden=true;
  $('voiceTranscript').value='';
  $('quickSaveBtn').textContent='＋ 儲存這筆紀錄';
  $('voiceStatus').textContent='按「語音記帳」後說出日期、項目與金額。辨識結果只會先填入表單，不會自動儲存。';
}

function saveQuickTransaction(event){
  event.preventDefault();
  const category=$('quickCategorySelect').value==='__custom__'
    ? $('quickCategoryCustom').value.trim()
    : $('quickCategorySelect').value;
  const record={
    id:`r_${Date.now()}_${Math.random().toString(36).slice(2,7)}`,
    date:$('quickDate').value,
    type:quickRecordType,
    item:$('quickItem').value.trim(),
    category,
    amount:Number($('quickAmount').value),
    createdAt:Date.now()
  };
  if(!validRecord(record)){showToast('請確認日期、項目、類別與金額。');return;}
  const wasVoiceDraft=voiceDraftActive;
  ensureCategoryExists(record.type,record.category);
  state.records.push(record);
  saveState();
  $('quickEntryForm').reset();
  $('quickDate').value=todayISO();
  updateQuickCategoryOptions();
  resetVoiceEntry();
  refreshAll();
  showToast(wasVoiceDraft?'已確認並儲存在這台裝置！':(quickRecordType==='income'?'收入已記錄！':'支出已記錄！'));
}
function closeModal(id){$(id).hidden=true;}
function saveTransaction(e){e.preventDefault();const id=$('recordId').value;const item={id:id||`r_${Date.now()}_${Math.random().toString(36).slice(2,7)}`,date:$('recordDate').value,type:$('recordType').value,item:$('recordItem').value.trim(),category:$('recordCategory').value.trim(),amount:Number($('recordAmount').value),createdAt:Date.now()};if(!validRecord(item)){showToast('請確認日期、項目、類別與金額是否填寫正確。');return;}ensureCategoryExists(item.type,item.category);if(id){const i=state.records.findIndex(r=>r.id===id);if(i>=0)state.records[i]=item;}else state.records.push(item);saveState();closeModal('transactionModal');refreshAll();showToast(id?'紀錄已更新。':'已新增一筆紀錄。');}
function deleteRecord(id){const r=state.records.find(x=>x.id===id);if(!r)return;if(!confirm(`確定刪除「${r.item}」這筆紀錄嗎？`))return;state.records=state.records.filter(x=>x.id!==id);saveState();refreshAll();showToast('紀錄已刪除。');}
function refreshAll(){renderOverview();renderRecords();if($('analysisView').classList.contains('active'))renderAnalysis();}
function editGoal(){ $('goalInput').value=state.goal;$('goalModal').hidden=false;setTimeout(()=>$('goalInput').focus(),80); }
function saveGoal(e){e.preventDefault();const n=Number($('goalInput').value);if(!Number.isFinite(n)||n<=0){showToast('請輸入大於 0 的目標金額。');return;}state.goal=n;saveState();closeModal('goalModal');refreshAll();showToast('存款目標已更新。');}
function csvCell(v){const s=String(v??'');return /[",\n\r]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;}
function download(name,content,type){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportCSV(){const headers=['date','type','item','category','amount'];const lines=[headers.join(','),...state.records.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(r=>headers.map(h=>csvCell(r[h])).join(','))];download(`日常帳_紀錄_${todayISO()}.csv`,'\ufeff'+lines.join('\r\n'),'text/csv;charset=utf-8');showToast('CSV 已匯出。');}
function exportJSON(){download(`日常帳_備份_${todayISO()}.json`,JSON.stringify({app:'日常帳',version:2,exportedAt:new Date().toISOString(),goal:state.goal,categories:state.categories,records:state.records},null,2),'application/json');showToast('備份檔已匯出。');}

function openReportModal(){
  const dates=state.records.map(r=>r.date).sort();
  $('reportStartDate').value=dates[0]||(currentMonth()+'-01');
  $('reportEndDate').value=todayISO();
  $('reportModal').hidden=false;
}
function reportCategoryTable(records,type){
  const group=new Map();
  records.filter(r=>r.type===type).forEach(r=>group.set(r.category,(group.get(r.category)||0)+Number(r.amount)));
  const rows=[...group.entries()].sort((a,b)=>b[1]-a[1]);
  const total=rows.reduce((sum,row)=>sum+row[1],0);
  if(!rows.length)return '<tr><td colspan="3" class="empty-cell">此區間沒有相關紀錄</td></tr>';
  return rows.map(row=>'<tr><td>'+escapeHTML(row[0])+'</td><td class="number">$ '+money(row[1])+'</td><td class="number">'+(total?(row[1]/total*100).toFixed(1):'0.0')+'%</td></tr>').join('');
}
function exportReport(event){
  event.preventDefault();
  const start=$('reportStartDate').value,end=$('reportEndDate').value;
  if(!start||!end){showToast('請選擇開始與結束日期。');return;}
  if(start>end){showToast('開始日期不能晚於結束日期。');return;}
  const rows=state.records.filter(r=>r.date>=start&&r.date<=end).sort((a,b)=>a.date.localeCompare(b.date)||(a.createdAt||0)-(b.createdAt||0));
  const t=totals(rows),balance=t.income-t.expense;
  const incomeCount=rows.filter(r=>r.type==='income').length,expenseCount=rows.length-incomeCount;
  const detailRows=rows.length?rows.map(r=>'<tr><td>'+escapeHTML(r.date)+'</td><td class="'+r.type+'">'+(r.type==='income'?'收入':'支出')+'</td><td>'+escapeHTML(r.item)+'</td><td>'+escapeHTML(r.category)+'</td><td class="number '+r.type+'">'+(r.type==='income'?'+':'−')+'$ '+money(r.amount)+'</td></tr>').join(''):'<tr><td colspan="5" class="empty-cell">此日期區間沒有收支紀錄</td></tr>';
  const rangeLabel=start+' 至 '+end;
  const reportTitle='日常帳_收支報表_'+start+'_至_'+end;
  const reportHTML=[
'<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+reportTitle+'</title>',
'<style>*{box-sizing:border-box}body{margin:0;padding:28px;color:#263b30;background:#fff;font-family:-apple-system,BlinkMacSystemFont,"Noto Sans TC","Microsoft JhengHei",sans-serif;font-size:12px;line-height:1.6}.sheet{max-width:980px;margin:0 auto}.top{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;border-bottom:2px solid #476b50;padding-bottom:15px;margin-bottom:18px}h1{font-size:25px;margin:0 0 5px;letter-spacing:1px}.sub{color:#607764;font-size:12px}.generated{color:#728374;text-align:right;font-size:10px}.actions{display:flex;justify-content:flex-end;margin-bottom:14px}.print-btn{border:0;border-radius:7px;padding:9px 15px;background:#466b50;color:#fff;font-size:12px;cursor:pointer}.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:16px 0 22px}.metric{border:1px solid #d8e3d5;border-radius:8px;padding:12px;background:#f7faf5}.metric span{display:block;color:#637968;font-size:10px}.metric strong{display:block;font-size:19px;margin-top:3px;font-variant-numeric:tabular-nums}.metric.income strong{color:#527b59}.metric.expense strong{color:#a76550}.metric.balance strong{color:#466b50}h2{font-size:15px;margin:20px 0 8px;padding-left:9px;border-left:3px solid #8eaa8e}.category-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.category-box{break-inside:avoid}table{width:100%;border-collapse:collapse;font-size:11px}th,td{padding:7px 8px;border-bottom:1px solid #e4ebe1;text-align:left}th{background:#edf3e9;color:#405b46;font-weight:700}td.number,th.number{text-align:right;font-variant-numeric:tabular-nums}.income{color:#527b59}.expense{color:#a76550}.empty-cell{text-align:center;color:#8a9a8b;padding:16px}.details th:nth-child(1){width:15%}.details th:nth-child(2){width:9%}.details th:nth-child(3){width:34%}.details th:nth-child(4){width:22%}.details th:nth-child(5){width:20%}.footer{margin-top:22px;padding-top:10px;border-top:1px solid #d8e3d5;color:#778879;font-size:9px;display:flex;justify-content:space-between;gap:12px}@page{size:A4;margin:13mm}@media print{body{padding:0}.sheet{max-width:none}.actions{display:none}thead{display:table-header-group}tr,.metric,.category-box{break-inside:avoid}}@media(max-width:620px){body{padding:16px}.top{display:block}.generated{text-align:left;margin-top:8px}.summary{grid-template-columns:1fr 1fr}.category-grid{grid-template-columns:1fr}}</style></head><body><main class="sheet">',
'<div class="actions"><button class="print-btn" id="printReport">列印／儲存 PDF</button></div>',
'<header class="top"><div><h1>日常帳｜收支報表</h1><div class="sub">報表區間：'+rangeLabel+'</div></div><div class="generated">產生日期：'+todayISO()+'<br>共 '+rows.length+' 筆紀錄（收入 '+incomeCount+' 筆／支出 '+expenseCount+' 筆）</div></header>',
'<section class="summary"><div class="metric income"><span>區間總收入</span><strong>$ '+money(t.income)+'</strong></div><div class="metric expense"><span>區間總支出</span><strong>$ '+money(t.expense)+'</strong></div><div class="metric balance"><span>區間結餘</span><strong>'+(balance<0?'-':'')+'$ '+money(Math.abs(balance))+'</strong></div><div class="metric"><span>紀錄筆數</span><strong>'+rows.length+'</strong></div></section>',
'<h2>收支分類統計</h2><section class="category-grid"><div class="category-box"><h3 class="income">收入分類</h3><table><thead><tr><th>類別</th><th class="number">金額</th><th class="number">占比</th></tr></thead><tbody>'+reportCategoryTable(rows,'income')+'</tbody></table></div><div class="category-box"><h3 class="expense">支出分類</h3><table><thead><tr><th>類別</th><th class="number">金額</th><th class="number">占比</th></tr></thead><tbody>'+reportCategoryTable(rows,'expense')+'</tbody></table></div></section>',
'<h2>收支明細</h2><table class="details"><thead><tr><th>日期</th><th>類型</th><th>項目</th><th>類別</th><th class="number">金額</th></tr></thead><tbody>'+detailRows+'</tbody></table>',
'<footer class="footer"><span>日常帳・本機資料報表</span><span>本報表依所選日期區間產生</span></footer></main><script>document.getElementById("printReport").addEventListener("click",()=>window.print());</script></body></html>'
  ].join('');
  const reportWindow=window.open('','_blank');
  if(!reportWindow){showToast('瀏覽器封鎖了報表視窗，請允許此網站開啟彈出式視窗後再試。');return;}
  reportWindow.document.open();reportWindow.document.write(reportHTML);reportWindow.document.close();
  closeModal('reportModal');
  showToast('報表已開啟，可在列印視窗選擇「儲存為 PDF」。');
  setTimeout(()=>{try{reportWindow.focus();reportWindow.print();}catch(error){}},500);
}
function parseCSV(text){const rows=[];let row=[],field='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"'){quoted=false;}else field+=c;}else if(c==='"'){quoted=true;}else if(c===','){row.push(field);field='';}else if(c==='\n'){row.push(field.replace(/\r$/,''));rows.push(row);row=[];field='';}else field+=c;}if(field.length||row.length){row.push(field.replace(/\r$/,''));rows.push(row);}return rows;}
function importCSV(text){const rows=parseCSV(text.replace(/^\ufeff/,''));if(rows.length<2)throw new Error('CSV 檔案沒有可匯入的紀錄。');const headers=rows.shift().map(x=>x.trim().toLowerCase());const idx=Object.fromEntries(['date','type','item','category','amount'].map(k=>[k,headers.indexOf(k)]));if(Object.values(idx).some(i=>i<0))throw new Error('CSV 欄位需包含 date、type、item、category、amount。');const fresh=[];rows.forEach(cols=>{const typeRaw=cols[idx.type]?.trim().toLowerCase();const r={id:`r_${Date.now()}_${Math.random().toString(36).slice(2,9)}`,date:cols[idx.date]?.trim(),type:typeRaw==='收入'?'income':typeRaw==='支出'?'expense':typeRaw,item:cols[idx.item]?.trim(),category:cols[idx.category]?.trim(),amount:Number(cols[idx.amount]),createdAt:Date.now()};if(validRecord(r))fresh.push(r);});if(!fresh.length)throw new Error('找不到格式正確的紀錄，請確認日期與收支類型（income／expense）。');state.records.push(...fresh);fresh.forEach(record=>ensureCategoryExists(record.type,record.category));return fresh.length;}
function importJSON(text){const data=JSON.parse(text);if(!data||!Array.isArray(data.records))throw new Error('JSON 備份格式不正確。');const valid=data.records.filter(validRecord).map(r=>({...r,id:r.id||`r_${Date.now()}_${Math.random().toString(36).slice(2,8)}`,createdAt:Number(r.createdAt)||Date.now()}));if(!valid.length&&data.records.length)throw new Error('備份中沒有可還原的有效紀錄。');if(!confirm(`即將以備份內容取代目前帳本（${valid.length} 筆紀錄），並套用備份中的存款目標。是否繼續？`))return null;state={goal:Number(data.goal)>0?Number(data.goal):DEFAULT_GOAL,records:valid,categories:normaliseCategories(data.categories,valid)};return valid.length;}
async function handleImport(file){try{const text=await file.text();let count;if(file.name.toLowerCase().endsWith('.json')){count=importJSON(text);if(count===null)return;}else{if(!confirm('CSV 匯入會將檔案中的紀錄新增到目前帳本，不會刪除既有紀錄。是否繼續？'))return;count=importCSV(text);}saveState();refreshAll();showToast(`成功匯入 ${count} 筆紀錄。`);}catch(e){showToast(e.message||'匯入失敗，請檢查檔案格式。');}finally{$('importFile').value='';}}
function bindEvents(){
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  $('quickEntryForm').addEventListener('submit',saveQuickTransaction);
  $('voiceEntryBtn').addEventListener('click',startVoiceEntry);
  $('applyVoiceText').addEventListener('click',applyVoiceTranscript);
  $('manageCategoriesBtn').addEventListener('click',openCategoryManager);
  $('categoryTypeSwitch').addEventListener('click',event=>{const button=event.target.closest('[data-category-type]');if(button)setCategoryManagerType(button.dataset.categoryType);});
  $('categoryForm').addEventListener('submit',handleCategoryFormSubmit);
  $('cancelCategoryEdit').addEventListener('click',cancelCategoryEdit);
  $('categoryList').addEventListener('click',handleCategoryListClick);
  document.querySelectorAll('[data-quick-type]').forEach(b=>b.addEventListener('click',()=>setQuickRecordType(b.dataset.quickType)));
  $('quickCategorySelect').addEventListener('change',handleQuickCategorySelection);
  $('quickCategoryCustom').addEventListener('input',e=>$('quickCategory').value=e.target.value.trim());
  ['quickAddBtn','mobileAddBtn','emptyAddBtn'].forEach(id=>$(id).addEventListener('click',()=>openTransaction()));
  $('editGoalBtn').addEventListener('click',editGoal);$('goalForm').addEventListener('submit',saveGoal);$('transactionForm').addEventListener('submit',saveTransaction);
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>closeModal(b.dataset.close)));
  document.querySelectorAll('.modal-backdrop').forEach(back=>back.addEventListener('click',e=>{if(e.target===back)back.hidden=true;}));
  document.querySelectorAll('.type-option').forEach(b=>b.addEventListener('click',()=>setRecordType(b.dataset.type)));
  $('recordCategorySelect').addEventListener('change',handleCategorySelection);
  $('recordCategoryCustom').addEventListener('input',e=>$('recordCategory').value=e.target.value.trim());
  $('overviewMonth').addEventListener('change',renderOverview);$('analysisMonth').addEventListener('change',renderAnalysis);
  ['keywordFilter','typeFilter','categoryFilter','startDateFilter','endDateFilter'].forEach(id=>$(id).addEventListener(id==='keywordFilter'?'input':'change',renderRecords));
  $('resetFiltersBtn').addEventListener('click',()=>{['keywordFilter','startDateFilter','endDateFilter'].forEach(id=>$(id).value='');$('typeFilter').value='all';$('categoryFilter').value='all';renderRecords();});
  $('recordsList').addEventListener('click',e=>{const edit=e.target.closest('[data-edit]');const del=e.target.closest('[data-delete]');if(edit){const r=state.records.find(x=>x.id===edit.dataset.edit);if(r)openTransaction(r);}if(del)deleteRecord(del.dataset.delete);});
  $('reportExportBtn').addEventListener('click',openReportModal);$('reportForm').addEventListener('submit',exportReport);$('exportBtn').addEventListener('click',exportCSV);$('backupBtn').addEventListener('click',exportJSON);$('importBtn').addEventListener('click',()=>$('importFile').click());$('importFile').addEventListener('change',e=>{if(e.target.files[0])handleImport(e.target.files[0]);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.modal-backdrop:not([hidden])').forEach(m=>m.hidden=true);});
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('installBtn').hidden=false;});
  $('installBtn').addEventListener('click',async()=>{if(!installPrompt){showToast('可使用瀏覽器選單中的「安裝應用程式」或「加入主畫面」。');return;}installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('installBtn').hidden=true;});
  window.addEventListener('appinstalled',()=>{showToast('日常帳已安裝完成。');$('installBtn').hidden=true;});
}
function registerServiceWorker(){
  if(!('serviceWorker' in navigator)||!location.protocol.startsWith('http'))return;
  // When an installed app receives a new worker, reload once so it uses the new cached assets.
  if(navigator.serviceWorker.controller){
    let refreshing=false;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      if(refreshing)return;
      refreshing=true;
      window.location.reload();
    },{once:true});
  }
  navigator.serviceWorker.register('./sw.js?v=20',{updateViaCache:'none'})
    .then(registration=>registration.update().catch(()=>{}))
    .catch(()=>{});
}
function init(){setMonthInputs();$('quickDate').value=todayISO();updateQuickCategoryOptions();const now=new Date();$('todayLabel').textContent=now.toLocaleDateString('zh-TW',{year:'numeric',month:'long',day:'numeric',weekday:'long'}).toUpperCase();renderDailyVerse();bindEvents();refreshAll();registerServiceWorker();}
init();
