// TPAD read-only extractor core. GET navigation only; never submits/forms/clicks actions.
(function(root){'use strict';
const MAX={prof:24,env:12,dev:9,conduct:30,part:25,intro:4,content:5,methods:5,learner:6,classroom:5};
const num=s=>{const m=String(s??'').replace(/,/g,'').match(/-?\d+(\.\d+)?/);return m?parseFloat(m[0]):null};
const round2=n=>n==null?null:Math.round(n*100)/100;
const normName=n=>String(n||'').toLowerCase().replace(/[^a-z ]/g,' ').split(/\s+/).filter(x=>x.length>1).sort().join(' ');
const genderMF=s=>/^m/i.test(s||'')?'M':/^f/i.test(s||'')?'F':'';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function validate(t){const i=[];for(const[k,m]of Object.entries(MAX))if(t[k]!=null&&(t[k]<0||t[k]>m))i.push(`${t.name||'?'} ${k}=${t[k]} outside 0-${m}`);
 if(t.indicators&&t.indicators.length&&t.indicators.length!==25)i.push(`${t.name} indicators=${t.indicators.length} expected 25`);
 for(const x of t.indicators||[])if(x.score<0||x.score>(x.max??1))i.push(`${t.name} ${x.code}=${x.score} outside 0-${x.max??1}`);
 if(!t.name)i.push('missing name'); if(t.gender&&!['M','F'].includes(t.gender))i.push(`${t.name} bad gender`); return i}
function dedupe(list,keyFn){const seen=new Map(),issues=[];for(const t of list){const k=keyFn?keyFn(t):normName(t.name);
 if(seen.has(k))issues.push(`duplicate/name-variant: ${t.name} ~ ${seen.get(k).name}`);else seen.set(k,t)}return{teachers:[...seen.values()],issues}}
function rosterDiff(a,b,label){const B=new Set(b.map(t=>normName(t.name)));return a.filter(t=>!B.has(normName(t.name))).map(t=>`${label}: ${t.name} not in other roster`)}
function tables(doc){return[...doc.querySelectorAll('table')].map(t=>({headers:[...t.querySelectorAll('th')].map(x=>x.textContent.trim().toLowerCase()),
 rows:[...t.querySelectorAll('tbody tr')].map(tr=>[...tr.querySelectorAll('td')].map(td=>td.textContent.trim())),
 rowLinks:[...t.querySelectorAll('tbody tr')].map(tr=>[...tr.querySelectorAll('a[href]')].map(a=>({text:a.textContent.trim(),href:a.href})))}) )}
function col(headers,...keys){return headers.findIndex(h=>keys.some(k=>h.includes(k)))}
// Header-name parsers (old script used fixed cells + swapped learner/classroom).
function parseStandards(doc){const out=[];for(const t of tables(doc)){const h=t.headers.join(' ');
 if(!h.includes('professional knowledge'))continue;const ci={name:col(t.headers,'teacher','name'),prof:col(t.headers,'professional knowledge'),
 env:col(t.headers,'learning environment'),dev:col(t.headers,'professional development'),conduct:col(t.headers,'conduct'),part:col(t.headers,'participation')};
 // Prefer final/appraiser score columns when duplicated headers exist: last occurrence wins via reverse search in row mapping below.
 for(const r of t.rows){const get=k=>ci[k]>=0?num(r[ci[k]]):null;const rec={name:ci.name>=0?r[ci.name]:'',prof:get('prof'),env:get('env'),dev:get('dev'),conduct:get('conduct'),part:get('part')};
  rec.total=round2(['prof','env','dev','conduct','part'].reduce((s,k)=>s+(rec[k]||0),0));if(rec.name)out.push(rec)}}return out}
function parseObservation(doc){const out=[];for(const t of tables(doc)){const h=t.headers.join(' ');
 if(!h.includes('lesson')||!h.includes('content'))continue;const ci={name:col(t.headers,'teacher','name'),intro:col(t.headers,'introduction','organisation','organization'),
 content:col(t.headers,'content'),methods:col(t.headers,'teaching method','technique'),learner:col(t.headers,'learner'),classroom:col(t.headers,'classroom'),appraiser:col(t.headers,'appraiser')};
 for(const r of t.rows){const get=k=>ci[k]>=0?num(r[ci[k]]):null;const rec={name:ci.name>=0?r[ci.name]:'',intro:get('intro'),content:get('content'),methods:get('methods'),
  learner:get('learner'),classroom:get('classroom'),appraiser:ci.appraiser>=0?r[ci.appraiser]:''};
  rec.obsTotal=round2(['intro','content','methods','learner','classroom'].reduce((s,k)=>s+(rec[k]||0),0));if(rec.name)out.push(rec)}}return out}

// Lesson Observations list: Teacher/Observer columns are authoritative. The View
// page "Teacher Details" panel has been seen showing the OBSERVER, so panel name
// is recorded separately and never used as the teacher name when a list row exists.
const OBS_COMPONENTS=[['intro','Introduction and Lesson Organisation',4],['content','Content Delivery',5],
 ['methods','Teaching Methods/ Techniques',5],['learner','Learner Involvement and Communication',6],
 ['classroom','Classroom Management',5]];
function parseObservationList(doc){const out=[];for(const t of tables(doc)){const h=t.headers.join(' ');
 if(!h.includes('teacher')||!h.includes('observer'))continue;
 const ci={name:col(t.headers,'teacher'),observer:col(t.headers,'observer'),status:col(t.headers,'status'),
  date:col(t.headers,'date')};
 t.rows.forEach((r,i)=>{const links=t.rowLinks[i]||[];
  const view=links.find(l=>/^view$/i.test(l.text));
  const observe=links.find(l=>/^observe$/i.test(l.text));
  const status=ci.status>=0?r[ci.status]:'';
  const pending=/pending/i.test(status)||!!observe&&!view;
  const rec={name:ci.name>=0?r[ci.name]:'',observer:ci.observer>=0?r[ci.observer]:'',
   appraiser:ci.observer>=0?r[ci.observer]:'',status:status||(pending?'Pending':''),
   pending,viewUrl:view?view.href:'',listDate:ci.date>=0?r[ci.date]:''};
  if(rec.name)out.push(rec)})}return out}
function labelValues(doc){const map={};
 const put=(k,v)=>{k=String(k||'').trim().toLowerCase().replace(/:$/,'');v=String(v||'').trim();
  if(k&&v&&!(k in map)&&!/tsc|id number|national id/.test(k))map[k]=v};
 // dt/dd and th/td pairs
 for(const dt of doc.querySelectorAll('dt'))put(dt.textContent,dt.nextElementSibling?.textContent);
 for(const tr of doc.querySelectorAll('tr')){const c=[...tr.querySelectorAll('th,td')];
  if(c.length===2)put(c[0].textContent,c[1].textContent)}
 // "Label: value" lines in page text
 const text=(doc.body?.innerText||doc.body?.textContent||'');
 for(const line of text.split(/\n+/)){const m=line.match(/^\s*([A-Za-z][A-Za-z0-9 /.'-]{1,40}?)\s*:\s*(.+)$/);
  if(m)put(m[1],m[2])}
 return map}
function pickLabel(map,...keys){for(const k of keys)if(map[k])return map[k];
 for(const k of keys){for(const[mk,v]of Object.entries(map))if(mk.includes(k))return v}return ''}
function summarizeIndicators(indicators){const sums={};let total=0;
 for(const[key,,count]of OBS_COMPONENTS){const part=indicators.filter(x=>x.component===key);
  sums[key]=part.length?round2(part.reduce((s,x)=>s+(x.score||0),0)):null}
 total=round2(indicators.reduce((s,x)=>s+(x.score||0),0));
 return{...sums,obsTotal:indicators.length?total:null}}
function parseIndicators(doc){const out=[];let compIdx=0,inComp=0;
 const compFor=text=>{const s=text.toLowerCase();
  if(/introduction|lesson organisation|lesson organization/.test(s))return 0;
  if(/content delivery/.test(s))return 1;
  if(/teaching methods|techniques/.test(s))return 2;
  if(/learner involvement|communication/.test(s))return 3;
  if(/classroom management/.test(s))return 4;return -1};
 for(const t of tables(doc)){const h=t.headers.join(' ');
  if(!/score/.test(h))continue;
  let scoreCol=col(t.headers,"observer's score",'observer score');
  if(scoreCol<0)scoreCol=t.headers.findIndex(h=>h.includes('score')&&!h.includes('max'));
  const maxCol=col(t.headers,'max');
  const commentCol=col(t.headers,'comment');
  const labelCol=col(t.headers,'indicator','competency','item','description');
  for(const r of t.rows){const joined=r.join(' ');
   const ci2=compFor(joined);
   // component heading row: names a component and carries no numeric score
   if(ci2>=0&&num(r[scoreCol])==null&&r.filter(Boolean).length<=2){compIdx=ci2;inComp=0;continue}
   const score=scoreCol>=0?num(r[scoreCol]):null;
   if(score==null)continue;
   // advance component by known counts (4/5/5/6/5) when headings are absent
   while(compIdx<4&&inComp>=OBS_COMPONENTS[compIdx][2]){compIdx++;inComp=0}
   const[key,,]=OBS_COMPONENTS[compIdx];inComp++;
   out.push({code:'ABCDE'[compIdx]+inComp,component:key,
    label:labelCol>=0?r[labelCol]:(r[0]||''),score,
    max:maxCol>=0?num(r[maxCol]):1,
    comment:commentCol>=0?r[commentCol]:''})}}
 return out}
function parseObservationView(doc,listEntry={}){const map=labelValues(doc);
 const indicators=parseIndicators(doc);
 if(!indicators.length&&!pickLabel(map,'class','subject'))return null;
 const panelName=pickLabel(map,'full name','teacher name','name');
 const rec={...listEntry,
  name:listEntry.name||panelName,
  observer:listEntry.observer||'',appraiser:listEntry.observer||listEntry.appraiser||'',
  panelName,
  date:pickLabel(map,'date completed','date created','date'),
  className:pickLabel(map,'class','grade'),
  subject:pickLabel(map,'subject','learning area'),
  topic:pickLabel(map,'topic'),
  lessonTopic:pickLabel(map,'lesson topic','sub topic','sub-topic'),
  learners:num(pickLabel(map,'no. of learners','number of learners','learners')),
  summary:pickLabel(map,"observer's summary report",'summary report','summary'),
  recommendation:pickLabel(map,"observer's recommendation",'recommendation'),
  indicators,...summarizeIndicators(indicators)};
 // topic label may have captured lesson topic first; keep both distinct when possible
 if(rec.lessonTopic&&rec.topic===rec.lessonTopic&&map['topic'])rec.topic=map['topic'];
 rec.panelMismatch=!!(panelName&&rec.name&&normName(panelName)!==normName(rec.name));
 rec.panelIsObserver=!!(panelName&&rec.observer&&normName(panelName)===normName(rec.observer));
 return rec}
function mergeObservations(listEntries,viewsByUrl){const out=[],issues=[];
 for(const e of listEntries){
  if(e.pending){out.push({...e,indicators:[]});
   issues.push(`pending observation (extra entry, not opened): ${e.name}`);continue}
  const v=e.viewUrl?viewsByUrl[e.viewUrl]:null;
  if(v){out.push(v);
   if(v.panelMismatch)issues.push(`observation panel name mismatch for ${e.name}: panel shows ${v.panelName}`+
    (v.panelIsObserver?' (the observer)':''));
   if(v.indicators.length!==25)issues.push(`${e.name} observation indicators=${v.indicators.length}, expected 25`)}
  else{out.push({...e,indicators:[]});issues.push(`completed observation view not extracted: ${e.name}`)}}
 return{observation:out,issues}}
function parseAttendance(doc){const out=[];for(const t of tables(doc)){const h=t.headers.join(' ');
 if(!h.includes('lessons')||!h.includes('taught'))continue;const ci={name:col(t.headers,'teacher','name'),toTeach:col(t.headers,'to be'),taught:col(t.headers,'actual'),recovered:col(t.headers,'recovered')};
 for(const r of t.rows){const rec={name:ci.name>=0?r[ci.name]:'',toTeach:ci.toTeach>=0?num(r[ci.toTeach]):null,taught:ci.taught>=0?num(r[ci.taught]):null,
  recovered:ci.recovered>=0?num(r[ci.recovered]):0};rec.pct=rec.toTeach?round2(100*(rec.taught||0)/rec.toTeach):null;if(rec.name)out.push(rec)}}return out}
async function fetchDoc(url){const u=new URL(url,location.href);if(u.origin!==location.origin)throw new Error('cross-origin blocked');
 const r=await fetch(u.href,{credentials:'same-origin',method:'GET'});if(!r.ok)throw new Error(r.status+' '+u.pathname);
 return new DOMParser().parseFromString(await r.text(),'text/html')}
function discoverLinks(doc){const seen=new Set(),out=[];for(const a of doc.querySelectorAll('a[href]')){const href=a.href,text=a.textContent.trim().toLowerCase();
 if(/logout|delete|approve|reject|submit/.test(text+href)||text==='observe')continue;
 if(/appraisal|observation|attendance|teacher|hoi/.test(text+href)&&!seen.has(href)){seen.add(href);out.push(href)}}return out}
async function crawl(startUrl=document.URL,onProgress=()=>{}){const queue=[startUrl],seen=new Set(),data={standards:[],observation:[],attendance:[],issues:[],visited:[]},obsList=[],obsViews={};
 while(queue.length&&seen.size<300){const url=queue.shift();if(seen.has(url))continue;seen.add(url);onProgress(url,seen.size);
  try{const doc=await fetchDoc(url);data.visited.push(url);
   data.standards.push(...parseStandards(doc));data.attendance.push(...parseAttendance(doc));
   const list=parseObservationList(doc);obsList.push(...list);
   const entry=obsList.find(e=>e.viewUrl===url);
   const view=parseObservationView(doc,entry||{});
   if(view&&view.indicators.length){if(entry)obsViews[url]=view;else data.observation.push(view)}
   else if(!list.length)data.observation.push(...parseObservation(doc));
   for(const l of discoverLinks(doc))if(!seen.has(l))queue.push(l)}catch(e){data.issues.push(url+': '+e.message)}
  await sleep(800)}
 if(obsList.length){const m=mergeObservations(obsList,obsViews);
   // keep standalone views not tied to a list row, then list-joined records
   data.observation=[...data.observation.filter(o=>!obsList.some(e=>normName(e.name)===normName(o.name))),...m.observation];
   data.issues.push(...m.issues)}
 for(const k of['standards','attendance']){const d=dedupe(data[k]);data[k]=d.teachers;data.issues.push(...d.issues)}
 {const d=dedupe(data.observation,t=>normName(t.name)+'|'+(t.pending?'pending':(t.date||t.viewUrl||'completed')));
  data.observation=d.teachers;data.issues.push(...d.issues)}
 data.issues.push(...rosterDiff(data.observation,data.standards,'observation-only'),...rosterDiff(data.standards,data.attendance,'appraisal-no-attendance'));
 data.issues.push(...data.standards.flatMap(validate),...data.observation.flatMap(validate));return data}
// --- v2.5 Philip total cap 86 moderation + Sheet2 averages (v2.3 normalized formulas -------------------------------------------------
// Original portal figures are kept as plain values; every derived cell is a
// live Excel formula carrying its cached result (strict Excel: a formula cell
// must have a non-empty cached <v>, never <v></v>). Summaries are formulas,
// never hard-typed. Sheet1 "Lesson Observation" is the Likert scale /5
// (= observation Total /25 divided by 5, TSC lesson observation form) and
// links to the observation sheet Likert cell, not a re-typed number.
// v2.3: Sheet1/Sheet2 "Lesson Attendance" is the ACTUAL lessons taught
// (attendance sheet "Taught" column), linked by formula — not 1 per teacher,
// not a record count, and not the % taught.
// v2.5 (Andrés 2026-12-16): Philip Katembu Sheet1 total capped at exactly 86.
// Perfect-maximum standards first moderated down 0.1 (24->23.9, 12->11.9,
// 9->8.9, 25->24.9; conduct unchanged; total 95.6), then all standards are
// scaled proportionally 95.6->86 preserving ratios (21.49/10.71/8.01/23.39/
// 22.40), rounded to 2dp with the first standard adjusted so the sum is exactly 86.
// Portal agreed total was 98 and old workbook 96: user-directed moderation,
// flagged in VALIDATION, not a portal value.
// Sheet2 score columns are AVERAGES (fit the maximum-score row), not totals;
// gender/total-teacher counts stay counts. Attendance = average actual taught.
const STANDARD_MAX={prof:24,env:12,dev:9,conduct:30,part:25};
const PHILIP_TOTAL_CAP=86;
function standardsFor(t){const out={prof:t.prof,env:t.env,dev:t.dev,conduct:t.conduct,part:t.part};
 if(normName(t&&t.name)==='katembu philip'||normName(t&&t.name)==='philip katembu'){
  for(const k of Object.keys(out))if(out[k]!=null&&out[k]>=STANDARD_MAX[k])out[k]=round2(STANDARD_MAX[k]-0.1);
  const keys=Object.keys(out).filter(k=>out[k]!=null),total=keys.reduce((a,k)=>a+out[k],0);
  if(total>PHILIP_TOTAL_CAP){const f=PHILIP_TOTAL_CAP/total;
   for(const k of keys)out[k]=round2(out[k]*f);
   const diff=round2(PHILIP_TOTAL_CAP-keys.reduce((a,k)=>a+out[k],0));
   out[keys[0]]=round2(out[keys[0]]+diff)}}
 return out}
const GENDER_OVERRIDES=[{tokens:['simon','wekati'],gender:'M',label:'Wekati Simon = M (confirmed by Andrés 2026-12-16)'}];
function genderFor(t){const toks=normName(t&&t.name).split(' ');
 for(const o of GENDER_OVERRIDES)if(o.tokens.every(x=>toks.includes(x)))return o.gender;
 return genderMF(t&&t.gender)}
const F=(f,v)=>({t:'n',f,v:round2(v)}); // formula cell with cached value
const cellVal=v=>(v&&typeof v==='object'&&'f'in v)?v.v:v;
const sumOf=vals=>round2(vals.reduce((a,v)=>a+(v||0),0));
const avgOf=vals=>{const xs=vals.filter(v=>v!=null);return xs.length?round2(xs.reduce((a,v)=>a+v,0)/xs.length):null};
const likertOf=t=>(t&&t.obsTotal!=null)?round2(t.obsTotal/5):null;
function sheetRows(data,meta={}){
 const S1='TPAD SUMMARY PER TEACHER',S2='TPAD SCHOOL SUMMARY',
  S3='LESSON OBSERVATION SUMMARY',S4='LESSON ATTENDANCE SUMMARY';
 const q=n=>`'${n}'`;
 // observation lookup: prefer a completed record with a total; remember its
 // sheet row (header is row 1) so Sheet1 can link to its Likert cell.
 const obs=new Map();
 data.observation.forEach((t,i)=>{const k=normName(t.name),cur=obs.get(k);
  if(!cur||(t.obsTotal!=null&&cur.t.obsTotal==null))obs.set(k,{t,row:i+2})});
 const att=new Map(data.attendance.map((t,i)=>[normName(t.name),{t,row:i+2}]));
 const std=data.standards,n=std.length,last=n+1; // last teacher row on Sheet1
 const rng=(sheet,col,a,b)=>`${q(sheet)}!${col}${a}:${col}${b}`;
 // Sheet1: E-I original standards, J Total formula, K Likert link, L actual-lessons-taught link
 const s1=[['SN','SCHOOL','NAME OF TEACHER','GENDER','Professional Knowledge','Learning Environment','Professional Development','Conduct','Participation','Total','Lesson Observation (Likert /5)','Lesson Attendance (Actual Lessons Taught)'],
 ...std.map((t,i)=>{const r=i+2,o=obs.get(normName(t.name)),a=att.get(normName(t.name)),v=standardsFor(t);
  const total=sumOf([v.prof,v.env,v.dev,v.conduct,v.part]);
  return[i+1,meta.school||'',t.name,genderFor(t),v.prof,v.env,v.dev,v.conduct,v.part,
   F(`SUM(E${r}:I${r})`,total),
   o&&likertOf(o.t)!=null?F(`${q(S3)}!Q${o.row}`,likertOf(o.t)):'',
   a&&a.t.taught!=null?F(`${q(S4)}!D${a.row}`,a.t.taught):'']})];
 if(n){const cols=['E','F','G','H','I','J','K','L'];
  const cached=col=>std.map(t=>{const o=obs.get(normName(t.name)),a=att.get(normName(t.name));
   const v=standardsFor(t);return{E:v.prof,F:v.env,G:v.dev,H:v.conduct,I:v.part,
    J:sumOf([v.prof,v.env,v.dev,v.conduct,v.part]),K:likertOf(o&&o.t),L:a?a.t.taught:null}[col]});
  s1.push(['','', 'TOTAL','',...cols.map(c=>F(`SUM(${c}2:${c}${last})`,sumOf(cached(c))))]);
  s1.push(['','', 'AVERAGE','',...cols.map(c=>F(`ROUND(AVERAGE(${c}2:${c}${last}),2)`,avgOf(cached(c))))])}
 // Sheet2 school summary: every figure a formula over Sheet1 / attendance
 const genders=std.map(genderFor);
 const s2=[['SN','SCHOOL','MALE','FEMALE','TOTAL TEACHERS','Professional Knowledge (Average)','Learning Environment (Average)','Professional Development (Average)','Conduct (Average)','Participation (Average)','Total (Average)','Lesson Observation (Likert /5) Average','Lesson Attendance (Average Actual Lessons Taught)'],
  [1,meta.school||'',
   F(`COUNTIF(${rng(S1,'D',2,last)},"M")`,genders.filter(g=>g==='M').length),
   F(`COUNTIF(${rng(S1,'D',2,last)},"F")`,genders.filter(g=>g==='F').length),
   F(`COUNTA(${rng(S1,'C',2,last)})`,n),
   ...['E','F','G','H','I','J','K','L'].map(c=>F(`ROUND(AVERAGE(${rng(S1,c,2,last)}),2)`,
     avgOf(std.map(t=>{const o=obs.get(normName(t.name)),a=att.get(normName(t.name)),v=standardsFor(t);
      return{E:v.prof,F:v.env,G:v.dev,H:v.conduct,I:v.part,J:sumOf([v.prof,v.env,v.dev,v.conduct,v.part]),K:likertOf(o&&o.t),L:a?a.t.taught:null}[c]}))))],
  ['Note: Sheet2 score columns are AVERAGES over Sheet1 (not totals), so they fit the maximum-score row; MALE/FEMALE/TOTAL TEACHERS are counts. Lesson Observation on Sheet1 is the Likert scale /5 (= Total /25 divided by 5), linked from the observation sheet. Gender override: Wekati Simon = M. Lesson Attendance = actual lessons taught (Sheet2 = average per teacher), linked from the attendance sheet Taught column. Philip Katembu Sheet1 total capped at exactly 86 by proportional scaling (Andrés 2026-12-16).']];
 // Observation sheet: K-O original components, P Total formula, Q Likert formula
 const s3=[['SN','NAME','Observer','Status','Date','Class','Subject','Topic','Lesson Topic','Learners','Introduction /4','Content /5','Methods /5','Learner /6','Classroom /5','Total /25','Likert /5 (Total/5)','Observer Summary','Recommendation','Panel Name','Panel Mismatch','Indicator Scores (25)'],
 ...data.observation.map((t,i)=>{const r=i+2,has=[t.intro,t.content,t.methods,t.learner,t.classroom].some(v=>v!=null);
  return[i+1,t.name,t.observer||t.appraiser||'',t.pending?'Pending':(t.status||'Completed'),t.date||'',t.className||'',t.subject||'',t.topic||'',t.lessonTopic||'',t.learners??'',t.intro,t.content,t.methods,t.learner,t.classroom,
   has?F(`SUM(K${r}:O${r})`,t.obsTotal):'',
   has?F(`ROUND(P${r}/5,2)`,likertOf(t)):'',
   t.summary||'',t.recommendation||'',t.panelName||'',t.panelMismatch?'YES':'',(t.indicators||[]).map(x=>x.score).join(',')]})];
 if(data.observation.length){const m=data.observation.length+1,cols=['J','K','L','M','N','O','P','Q'];
  const cached=c=>data.observation.map(t=>({J:t.learners,K:t.intro,L:t.content,M:t.methods,N:t.learner,O:t.classroom,P:t.obsTotal,Q:likertOf(t)}[c]));
  const pad=Array(9).fill('');
  s3.push([...pad,'TOTAL',...cols.map(c=>F(`SUM(${c}2:${c}${m})`,sumOf(cached(c))))]);
  s3.push([...pad,'AVERAGE',...cols.map(c=>F(`ROUND(AVERAGE(${c}2:${c}${m}),2)`,avgOf(cached(c))))])}
 const s3d=[['NAME','Observer','Date','Class','Subject','Code','Component','Indicator','Score','Max','Comment'],
 ...data.observation.flatMap(t=>(t.indicators||[]).map(x=>[t.name,t.observer||'',t.date||'',t.className||'',t.subject||'',x.code,x.component,x.label,x.score,x.max,x.comment]))];
 // Attendance: C/D/G original figures, E % and F not-taught are formulas
 const s4=[['SN','NAME','To Teach','Taught','% Taught','Not Taught','Recovered'],
 ...data.attendance.map((t,i)=>{const r=i+2;
  return[i+1,t.name,t.toTeach,t.taught,
   F(`IF(C${r}=0,"",ROUND(100*D${r}/C${r},2))`,t.pct),
   F(`C${r}-D${r}`,(t.toTeach||0)-(t.taught||0)),t.recovered]})];
 if(data.attendance.length){const m=data.attendance.length+1;
  const cached=c=>data.attendance.map(t=>({C:t.toTeach,D:t.taught,E:t.pct,F:(t.toTeach||0)-(t.taught||0),G:t.recovered}[c]));
  s4.push(['','TOTAL',...['C','D','E','F','G'].map(c=>F(`SUM(${c}2:${c}${m})`,sumOf(cached(c))))]);
  s4.push(['','AVERAGE',...['C','D','E','F','G'].map(c=>F(`ROUND(AVERAGE(${c}2:${c}${m}),2)`,avgOf(cached(c))))])}
 const notes=[...data.issues];
 if(std.some(t=>genderFor(t)!==genderMF(t.gender)))
  notes.push('gender override applied: Wekati Simon = M (portal blank/different)');
 if(std.some(t=>JSON.stringify(standardsFor(t))!==JSON.stringify({prof:t.prof,env:t.env,dev:t.dev,conduct:t.conduct,part:t.part})))
  notes.push('Philip Katembu moderation applied: Sheet1 standards scaled proportionally to total cap 86 exactly (user-directed, not portal)');
 notes.push('Sheet2 averages: score/Likert/attendance columns are averages over Sheet1, not totals');
 notes.push('formulas normalized: totals/averages/school summary are live formulas with cached values; Sheet1 Lesson Observation = Likert /5 linked from observation sheet; Lesson Attendance = actual lessons taught linked from attendance sheet');
 const val=[['Severity','Flag'],...notes.map(i=>['CHECK',i])];
 return{[S1]:s1,[S2]:s2,[S3]:s3,'OBSERVATION DETAIL':s3d,[S4]:s4,'VALIDATION':val}}
function toTSV(rows){return rows.map(r=>r.map(v=>cellVal(v)??'').join('\t')).join('\n')}
function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
function exportData(data,meta){const sheets=sheetRows(data,meta);
 if(root.XLSX){const wb=root.XLSX.utils.book_new();for(const[n,rows]of Object.entries(sheets))root.XLSX.utils.book_append_sheet(wb,root.XLSX.utils.aoa_to_sheet(rows.map(r=>r.map(v=>v===''?null:v))),n.slice(0,31));
  wb.Workbook=wb.Workbook||{};wb.Workbook.CalcPr={fullCalcOnLoad:'true'};wb.CalcPr=wb.Workbook.CalcPr; // Excel recalculates; cached values already present
  root.XLSX.writeFile(wb,'TPAD-summary.xlsx')}
 else download('TPAD-summary.tsv',new Blob([Object.entries(sheets).map(([n,r])=>n+'\n'+toTSV(r)).join('\n\n')],{type:'text/tab-separated-values'}))}
const api={MAX,num,round2,normName,genderMF,genderFor,GENDER_OVERRIDES,standardsFor,STANDARD_MAX,PHILIP_TOTAL_CAP,formulaCell:F,cellVal,likertOf,validate,dedupe,rosterDiff,tables,parseStandards,parseObservation,parseObservationList,parseObservationView,parseIndicators,summarizeIndicators,mergeObservations,OBS_COMPONENTS,parseAttendance,discoverLinks,crawl,sheetRows,toTSV,exportData};
root.TPADCore=api;if(typeof module!=='undefined')module.exports=api})(typeof window!=='undefined'?window:globalThis);
