// Shadow-DOM panel, read-only scan/export.
(function(){if(window.__tpadPanel)return;window.__tpadPanel=1;
const host=document.createElement('div');host.style.cssText='position:fixed;right:16px;bottom:16px;z-index:2147483647';
const sh=host.attachShadow({mode:'open'});sh.innerHTML=`<style>div{font:14px system-ui;background:#14213D;color:#F3E9D2;padding:12px;border-radius:12px;max-width:320px}button{background:#FFB020;border:0;padding:9px 12px;border-radius:8px;font-weight:700;cursor:pointer}pre{white-space:pre-wrap;max-height:180px;overflow:auto}</style><div><b>TPAD Extractor v2.2</b><p>Read-only scan. Never submits.</p><button id="s">Scan portal</button> <button id="x" disabled>Download XLSX/TSV</button><pre id="o"></pre></div>`;
document.body.appendChild(host);let data=null;const o=sh.querySelector('#o');
sh.querySelector('#s').onclick=async()=>{o.textContent='Scanning…';try{data=await TPADCore.crawl(document.URL,(u,n)=>o.textContent=`${n} pages…`);
 o.textContent=`Standards ${data.standards.length}, observation ${data.observation.length}, attendance ${data.attendance.length}\nIssues:\n`+(data.issues.join('\n')||'none');
 sh.querySelector('#x').disabled=false}catch(e){o.textContent='Error: '+e.message}};
sh.querySelector('#x').onclick=()=>data&&TPADCore.exportData(data,{school:document.title});})();
