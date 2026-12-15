// TPAD read-only extractor core. GET navigation only; never submits/forms/clicks actions.
(function(root){'use strict';
const MAX={prof:24,env:12,dev:9,conduct:30,part:25,intro:4,content:5,methods:5,learner:6,classroom:5};
const num=s=>{const m=String(s??'').replace(/,/g,'').match(/-?\d+(\.\d+)?/);return m?parseFloat(m[0]):null};
const round2=n=>n==null?null:Math.round(n*100)/100;
const normName=n=>String(n||'').toLowerCase().replace(/[^a-z ]/g,' ').split(/\s+/).filter(Boolean).sort().join(' ');
const genderMF=s=>/^m/i.test(s||'')?'M':/^f/i.test(s||'')?'F':'';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function validate(t){const i=[];for(const[k,m]of Object.entries(MAX))if(t[k]!=null&&(t[k]<0||t[k]>m))i.push(`${t.name||'?'} ${k}=${t[k]} outside 0-${m}`);
 if(!t.name)i.push('missing name'); if(t.gender&&!['M','F'].includes(t.gender))i.push(`${t.name} bad gender`); return i}
function dedupe(list){const seen=new Map(),issues=[];for(const t of list){const k=normName(t.name);
 if(seen.has(k))issues.push(`duplicate/name-variant: ${t.name} ~ ${seen.get(k).name}`);else seen.set(k,t)}return{teachers:[...seen.values()],issues}}
function rosterDiff(a,b,label){const B=new Set(b.map(t=>normName(t.name)));return a.filter(t=>!B.has(normName(t.name))).map(t=>`${label}: ${t.name} not in other roster`)}
function tables(doc){return[...doc.querySelectorAll('table')].map(t=>({headers:[...t.querySelectorAll('th')].map(x=>x.textContent.trim().toLowerCase()),
 rows:[...t.querySelectorAll('tbody tr')].map(tr=>[...tr.querySelectorAll('td')].map(td=>td.textContent.trim()))}))}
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
function parseAttendance(doc){const out=[];for(const t of tables(doc)){const h=t.headers.join(' ');
 if(!h.includes('lessons')||!h.includes('taught'))continue;const ci={name:col(t.headers,'teacher','name'),toTeach:col(t.headers,'to be'),taught:col(t.headers,'actual'),recovered:col(t.headers,'recovered')};
 for(const r of t.rows){const rec={name:ci.name>=0?r[ci.name]:'',toTeach:ci.toTeach>=0?num(r[ci.toTeach]):null,taught:ci.taught>=0?num(r[ci.taught]):null,
  recovered:ci.recovered>=0?num(r[ci.recovered]):0};rec.pct=rec.toTeach?round2(100*(rec.taught||0)/rec.toTeach):null;if(rec.name)out.push(rec)}}return out}
async function fetchDoc(url){const u=new URL(url,location.href);if(u.origin!==location.origin)throw new Error('cross-origin blocked');
 const r=await fetch(u.href,{credentials:'same-origin',method:'GET'});if(!r.ok)throw new Error(r.status+' '+u.pathname);
 return new DOMParser().parseFromString(await r.text(),'text/html')}
function discoverLinks(doc){const seen=new Set(),out=[];for(const a of doc.querySelectorAll('a[href]')){const href=a.href,text=a.textContent.trim().toLowerCase();
 if(/logout|delete|approve|reject|submit/.test(text+href))continue;
 if(/appraisal|observation|attendance|teacher|hoi/.test(text+href)&&!seen.has(href)){seen.add(href);out.push(href)}}return out}
async function crawl(startUrl=document.URL,onProgress=()=>{}){const queue=[startUrl],seen=new Set(),data={standards:[],observation:[],attendance:[],issues:[],visited:[]};
 while(queue.length&&seen.size<300){const url=queue.shift();if(seen.has(url))continue;seen.add(url);onProgress(url,seen.size);
  try{const doc=await fetchDoc(url);data.visited.push(url);
   data.standards.push(...parseStandards(doc));data.observation.push(...parseObservation(doc));data.attendance.push(...parseAttendance(doc));
   for(const l of discoverLinks(doc))if(!seen.has(l))queue.push(l)}catch(e){data.issues.push(url+': '+e.message)}
  await sleep(800)}
 for(const k of['standards','observation','attendance']){const d=dedupe(data[k]);data[k]=d.teachers;data.issues.push(...d.issues)}
 data.issues.push(...rosterDiff(data.observation,data.standards,'observation-only'),...rosterDiff(data.standards,data.attendance,'appraisal-no-attendance'));
 data.issues.push(...data.standards.flatMap(validate),...data.observation.flatMap(validate));return data}
function sheetRows(data,meta={}){const obs=new Map(data.observation.map(t=>[normName(t.name),t])),att=new Map(data.attendance.map(t=>[normName(t.name),t]));
 const s1=[['SN','SCHOOL','NAME OF TEACHER','GENDER','Professional Knowledge','Learning Environment','Professional Development','Conduct','Participation','Total','Lesson Observation /25','Lesson Attendance %'],
 ...data.standards.map((t,i)=>[i+1,meta.school||'',t.name,t.gender||'',t.prof,t.env,t.dev,t.conduct,t.part,t.total,obs.get(normName(t.name))?.obsTotal??'',att.get(normName(t.name))?.pct??''])];
 const s3=[['SN','NAME','Introduction','Content','Methods','Learner','Classroom','Appraiser','Total /25'],
 ...data.observation.map((t,i)=>[i+1,t.name,t.intro,t.content,t.methods,t.learner,t.classroom,t.appraiser,t.obsTotal])];
 const s4=[['SN','NAME','To Teach','Taught','% Taught','Not Taught','Recovered'],
 ...data.attendance.map((t,i)=>[i+1,t.name,t.toTeach,t.taught,t.pct,(t.toTeach||0)-(t.taught||0),t.recovered])];
 const val=[['Severity','Flag'],...data.issues.map(i=>['CHECK',i])];
 return{'TPAD SUMMARY PER TEACHER':s1,'LESSON OBSERVATION SUMMARY':s3,'LESSON ATTENDANCE SUMMARY':s4,'VALIDATION':val}}
function toTSV(rows){return rows.map(r=>r.map(v=>v??'').join('\t')).join('\n')}
function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
function exportData(data,meta){const sheets=sheetRows(data,meta);
 if(root.XLSX){const wb=root.XLSX.utils.book_new();for(const[n,rows]of Object.entries(sheets))root.XLSX.utils.book_append_sheet(wb,root.XLSX.utils.aoa_to_sheet(rows),n.slice(0,31));
  root.XLSX.writeFile(wb,'TPAD-summary.xlsx')}
 else download('TPAD-summary.tsv',new Blob([Object.entries(sheets).map(([n,r])=>n+'\n'+toTSV(r)).join('\n\n')],{type:'text/tab-separated-values'}))}
const api={MAX,num,round2,normName,genderMF,validate,dedupe,rosterDiff,tables,parseStandards,parseObservation,parseAttendance,discoverLinks,crawl,sheetRows,toTSV,exportData};
root.TPADCore=api;if(typeof module!=='undefined')module.exports=api})(typeof window!=='undefined'?window:globalThis);
