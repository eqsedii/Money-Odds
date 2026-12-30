/* Dashboard V40: sidebar pages + live overview over the existing admin cards */
(function(){
var css=':root{--bg:#160a1f;--bg-raised:#23102f;--bg-card:#2a1438;--line:#4a2a5e;--text:#f6eefb;--text-dim:#b7a0c6}body{background:radial-gradient(900px 600px at 80% -10%,#6d28a855,transparent),#160a1f!important;min-height:100vh}.wrap{max-width:1150px!important;margin:0 auto;padding:16px 16px 60px 226px!important}.wrap>h1{display:none}.card{border-radius:18px!important;background:linear-gradient(160deg,#321743,#23102f)!important;border:1px solid var(--line)!important;animation:v-in .35s ease}#vnav{position:fixed;top:12px;bottom:12px;left:12px;width:196px;background:#2a1438ee;border:1px solid var(--line);border-radius:24px;padding:16px 10px;z-index:100;display:flex;flex-direction:column;gap:6px}#vnav b{color:var(--gold);padding:4px 12px 14px;font-size:18px}#vnav button{border:0;border-radius:30px;padding:11px 14px;text-align:left;background:#ffffff0d;color:var(--text);font:600 14px Inter,sans-serif;cursor:pointer;white-space:nowrap;transition:.2s}#vnav button:hover{transform:translateX(4px)}#vnav button.on{background:#fff;color:#2a1438}#vo h2{font:400 34px Georgia,serif;margin:8px 0 16px}.vg{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin-bottom:12px}.vg div{background:#2a1438;border:1px solid var(--line);border-radius:16px;padding:16px;color:var(--text-dim);font-size:12px}.vg strong{display:block;font:400 30px Georgia,serif;color:var(--text);margin-top:6px}.vb{display:flex;gap:10px;align-items:center;margin:10px 0;font-size:13px}.vb span{width:70px}.vb i{height:10px;border-radius:9px;background:linear-gradient(90deg,#a855f7,#F5A623);transition:width .8s}#vr{border:0;border-radius:30px;padding:10px 20px;background:linear-gradient(90deg,#c084fc,#f0abfc);color:#2a1438;font-weight:700;cursor:pointer}@keyframes v-in{from{opacity:0;transform:translateY(10px)}}@media(max-width:760px){.wrap{padding:76px 12px 40px!important}#vnav{flex-direction:row;overflow-x:auto;bottom:auto;right:8px;left:8px;top:8px;width:auto;padding:8px;border-radius:18px}#vnav b{display:none}}';
var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
var wrap=document.querySelector('.wrap'),cards=[].slice.call(wrap.querySelectorAll(':scope>.card'));
var pages=[['Overview'],['Slips',/publish|live slip|past slips|scheduled/i],['Links',/bookmaker|special/i],['Ads',/ad manager/i],['Payments',/unlock/i],['Agents',/agent|withdrawal/i]];
function pageOf(c){var t=(c.querySelector('h2')||{}).textContent||'';for(var i=1;i<pages.length;i++)if(pages[i][1].test(t))return i;return 0;}
var vo=document.createElement('section');vo.id='vo';
var h=new Date().getHours();
vo.innerHTML='<h2>Good '+(h<12?'morning':h<17?'afternoon':'evening')+'</h2><button id="vr">Refresh figures</button><div class="vg" style="margin-top:14px"><div>Active agents<strong id="v1">–</strong></div><div>Commission owed (Ksh)<strong id="v2">–</strong></div><div>Pending withdrawals<strong id="v3">–</strong></div><div>Live ads<strong id="v4">–</strong></div></div><div class="card"><h3>Top agent balances</h3><div id="v5">Enter your admin key, then tap Refresh.</div></div>';
wrap.insertBefore(vo,cards[0]);
var nav=document.createElement('nav');nav.id='vnav';nav.innerHTML='<b>Money Odds</b>';
pages.forEach(function(p,i){var b=document.createElement('button');b.textContent=p[0];b.onclick=function(){go(i);};nav.appendChild(b);});
var ck=document.createElement('button');ck.textContent='Change key';ck.onclick=function(){localStorage.removeItem('moAdminKey');location.reload();};nav.appendChild(ck);document.body.appendChild(nav);
function go(n){cards.forEach(function(c){c.style.display=pageOf(c)===n?'':'none';});vo.style.display=n?'none':'';nav.querySelectorAll('button').forEach(function(b,i){b.className=i===n?'on':'';});scrollTo(0,0);}
function set(id,v){document.getElementById(id).textContent=v;}
async function get(path){var r=await fetch(WORKER_BASE+path,{headers:adminHeaders()});if(!r.ok)throw r.status;return r.json();}
async function refresh(){
  var box=document.getElementById('v5');
  try{
    var r=await Promise.all([get('/admin/agent-list?status=approved'),get('/admin/agent-withdrawals?status=pending'),get('/admin/ads-list')]);
    var a=r[0].applications||[];
    set('v1',a.length);set('v2',a.reduce(function(t,x){return t+(x.balance||0);},0));set('v3',(r[1].withdrawals||[]).length);set('v4',(r[2].ads||[]).filter(function(x){return x.status==='live';}).length);
    var top=a.filter(function(x){return x.balance>0;}).sort(function(x,y){return y.balance-x.balance;}).slice(0,5);
    box.textContent=top.length?'':'No balances owed yet.';
    top.forEach(function(x){var d=document.createElement('div');d.className='vb';d.innerHTML='<span></span><i></i><em></em>';d.children[0].textContent=x.code;d.children[1].style.width=(x.balance/top[0].balance*55)+'%';d.children[2].textContent=x.balance;box.appendChild(d);});
  }catch(e){box.textContent='Could not load. Check your admin key and try again.';}
}
document.getElementById('vr').onclick=refresh;
go(0);refresh();
})();
