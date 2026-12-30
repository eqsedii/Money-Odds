/* Money Odds Management: black and gold glass dashboard over the existing admin cards */
(function(){
var css=`:root{--bg:#050505;--bg-raised:#0f0d09;--bg-card:#141109;--line:#f5c5421f;--text:#f8f1de;--text-dim:#a89c7c;--gold:#f5c542;--cyan:#ffdf86}
html,body{overflow-x:hidden;max-width:100%}body{background:#050505!important;min-height:100vh}.card *{max-width:100%}@media(max-width:600px){.wrap .leg-grade-row{flex-wrap:wrap!important;gap:10px}.wrap .leg-grade-row>span:first-child{flex:1 1 100%}.wrap .leg-grade-row button{white-space:nowrap}}
.flow{position:fixed;z-index:-1;width:70vmax;height:70vmax;border-radius:42% 58% 63% 37%/45% 40% 60% 55%;background:radial-gradient(circle at 35% 35%,#f5c54255,#8a5a0022 45%,transparent 70%);filter:blur(30px);animation:flow 16s linear infinite;pointer-events:none}
.flow.a{top:-30vmax;right:-30vmax}.flow.b{background:radial-gradient(circle at 35% 35%,#8b5cf644,#4c1d9518 45%,transparent 70%);bottom:-35vmax;left:-35vmax;animation-duration:23s;animation-direction:reverse}
.wrap{max-width:1100px!important;margin:0 auto;padding:18px 14px 110px!important}
.card,.glass{position:relative;overflow:hidden;border-radius:22px!important;background:linear-gradient(145deg,#ffffff12,#ffffff05)!important;border:1px solid #f5c54238!important;backdrop-filter:blur(16px);box-shadow:inset 0 1px 0 #ffffff1f,0 14px 34px #0008}
.card{animation:rise .55s cubic-bezier(.2,.9,.3,1.2) both}
.glass:after{content:"";position:absolute;top:0;bottom:0;width:45%;left:-60%;background:linear-gradient(100deg,transparent,#ffe9a81f,transparent);transform:skewX(-18deg);animation:shine 6s ease-in-out infinite;pointer-events:none}
.wrap .btn-gold,.wrap .btn-cyan{background:linear-gradient(110deg,#b8860b,#ffe08a,#b8860b)!important;background-size:200% 100%!important;color:#140f00!important;animation:molten 4s linear infinite}
.hero-g{padding:24px 20px;margin-bottom:14px;display:flex;gap:14px;align-items:center}
.hero-g h2{margin:0;font-size:23px;line-height:1.25;background:linear-gradient(100deg,#fff,#f5c542,#fff2c0,#f5c542,#fff);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:molten 7s linear infinite}
.hero-g p{margin:8px 0 0;color:var(--text-dim);font-size:13px}
.logo{flex:none;width:92px;margin-left:auto;filter:drop-shadow(0 0 16px #f5c54266) drop-shadow(0 0 30px #8b5cf644);animation:float 3.5s ease-in-out infinite}.mark{position:fixed;z-index:-1;width:min(90vw,520px);left:50%;top:50%;transform:translate(-50%,-50%);opacity:.06;pointer-events:none}@keyframes float{50%{transform:translateY(-8px)}}.sale{padding:12px 0;border-bottom:1px solid var(--line);font-size:13px;line-height:1.7}.sale b{color:var(--gold)}.sale em{font-style:normal;color:#c4a6ff}.coin{flex:none;width:64px;height:64px;margin-left:auto;border-radius:50%;display:grid;place-items:center;font:800 20px Georgia,serif;color:#3b2900;background:radial-gradient(circle at 30% 30%,#fff4c2,#f5c542 45%,#8a6200);border:3px double #6b4c00;animation:coin 4s ease-in-out infinite}
.vg{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-bottom:14px}@media(min-width:800px){.vg{grid-template-columns:repeat(4,1fr)}}
.stat{padding:16px;color:var(--text-dim);font-size:12px;animation:rise .6s both}.stat:nth-child(2){animation-delay:.08s}.stat:nth-child(3){animation-delay:.16s}.stat:nth-child(4){animation-delay:.24s}
.stat strong{display:block;font:400 34px Georgia,serif;color:var(--gold);margin-top:8px}
.sec{padding:18px;margin-bottom:14px}.sec h3{margin:0 0 12px;font-size:15px}
.acts{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.wrap .acts button,#vr{border:1px solid #f5c54244;background:#f5c54212;color:var(--text);border-radius:14px;padding:13px;font-weight:600;cursor:pointer}
.vb{display:grid;grid-template-columns:28px 76px 1fr auto;gap:10px;align-items:center;margin:12px 0;font-size:13px}.vb b{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;border:1px solid var(--gold);color:var(--gold)}.vb i{height:10px;border-radius:9px;background:linear-gradient(90deg,#7a5200,#ffe08a,#7a5200);background-size:200% 100%;animation:molten 2.5s linear infinite;transform-origin:left;transition:width 1s}
#vnav{position:fixed;left:10px;right:10px;bottom:10px;max-width:520px;margin:auto;display:grid;grid-template-columns:repeat(7,1fr);padding:7px;border-radius:26px;background:#0d0b06cc;z-index:100}
#vnav button{background:none;border:0;border-radius:18px;padding:8px 0;color:var(--text-dim);font:600 10px Inter,sans-serif;cursor:pointer;transition:.35s cubic-bezier(.2,1.6,.4,1)}#vnav svg{display:block;margin:0 auto 4px;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#vnav button.on{background:linear-gradient(160deg,#ffe08a,#c8940f);color:#170f00;transform:translateY(-9px);box-shadow:0 8px 20px #f5c54266}
@keyframes flow{to{transform:rotate(360deg)}}@keyframes shine{60%,100%{left:130%}}@keyframes molten{to{background-position:-200% 0}}@keyframes rise{from{opacity:0;transform:perspective(700px) rotateX(-18deg) translateY(30px)}}@keyframes coin{0%,60%{transform:rotateY(0)}85%,100%{transform:rotateY(360deg)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}`;
var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
var mk=document.createElement('img');mk.src='logo-transparent.webp';mk.alt='';mk.className='mark';document.body.appendChild(mk);
['a','b'].forEach(function(c){var d=document.createElement('div');d.className='flow '+c;document.body.appendChild(d);});
var wrap=document.querySelector('.wrap'),cards=[].slice.call(wrap.querySelectorAll(':scope>.card'));
[].slice.call(wrap.children).some(function(el){if(el===cards[0])return true;if(!el.id&&!el.querySelector('input,button,[id]'))el.style.display='none';});
var pages=[['Home','M3 11l9-8 9 8v10h-6v-6H9v6H3z'],['Slips','M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',/publish|live slip|past slips|scheduled/i],['Links','M10 14l4-4M8 12l-3 3a3 3 0 004 4l3-3M16 12l3-3a3 3 0 00-4-4l-3 3',/bookmaker|special/i],['Ads','M4 10v4h4l9 5V5l-9 5zM20 9v6',/ad manager/i],['Unlock','M6 11h12v10H6zM8 11V8a4 4 0 018-1',/unlock/i],['Agents','M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-8 14-8 14 0M17 4a4 4 0 010 7M19 15c2 1 3 3 3 6',/agent|withdrawal/i],['Buyers','M3 7h18v13H3zM3 11h18M7 16h4']];
var wrapEl=document.querySelector('.wrap');
var buyers=[['vip','VIP Golden Slip buyers (Ksh 99)'],['weekly','Weekly plan buyers (Ksh 59)']].map(function(x){var c=document.createElement('div');c.className='card';c.style.padding='18px';c.dataset.p=6;c.innerHTML='<h2>'+x[1]+'</h2><div id="s-'+x[0]+'">Loading…</div>';wrapEl.appendChild(c);cards.push(c);return x[0];});
function pageOf(c){if(c.dataset.p)return +c.dataset.p;var t=(c.querySelector('h2')||{}).textContent||'';for(var i=1;i<pages.length;i++)if(pages[i][2].test(t))return i;return 0;}
var now=new Date(),vo=document.createElement('section');
function stat(id,label){return '<div class="stat glass">'+label+'<strong id="'+id+'">–</strong></div>';}
vo.innerHTML='<div class="hero-g glass"><div><h2>Hi, Welcome to Money Odds Management</h2><p>'+now.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})+' · Keep this page private</p></div><img class="logo" src="logo-transparent.webp" alt="Money Odds"></div><div class="vg">'+stat('v1','Active agents')+stat('v2','Commission owed (Ksh)')+stat('v3','Pending withdrawals')+stat('v4','Live ads')+'</div><div class="sec glass"><h3>Quick actions</h3><div class="acts"><button data-p="1">Publish a slip</button><button data-p="4">Unlock a customer</button><button data-p="5">Pay agents</button><button data-p="3">Manage ads</button></div></div><div class="sec glass"><h3>Agent leaderboard</h3><div id="v5">Loading…</div></div><div class="acts"><button id="vr">Refresh figures</button><button id="vk">Change key</button></div>';
wrap.insertBefore(vo,cards[0]);
var nav=document.createElement('nav');nav.id='vnav';nav.className='glass';nav.style.position='fixed';
pages.forEach(function(p,i){var b=document.createElement('button');b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+p[1]+'"/></svg>'+p[0];b.onclick=function(){go(i);};nav.appendChild(b);});
document.body.appendChild(nav);
function go(n){var k=0;cards.forEach(function(c){var on=pageOf(c)===n;c.style.display=on?'':'none';if(on)c.style.animationDelay=(k++*.09)+'s';});vo.style.display=n?'none':'';nav.querySelectorAll('button').forEach(function(b,i){b.className=i===n?'on':'';});scrollTo(0,0);}
vo.querySelectorAll('[data-p]').forEach(function(b){b.onclick=function(){go(+b.dataset.p);};});
function count(id,to){var el=document.getElementById(id),t0=performance.now();(function f(t){var p=Math.max(0,Math.min(1,(t-t0)/900));el.textContent=Math.round(to*(1-Math.pow(1-p,3))).toLocaleString();if(p<1)requestAnimationFrame(f);})(t0);}
async function get(path){var r=await fetch(WORKER_BASE+path,{headers:adminHeaders()});if(!r.ok)throw r.status;return r.json();}
async function sales(){
  var d;try{d=await get('/admin/sales');}catch(e){d=null;}
  buyers.forEach(function(plan){
    var box=document.getElementById('s-'+plan);if(!d){box.textContent='Could not load. Tap Refresh on Home.';return;}
    var list=d.sales.filter(function(x){return x.plan===plan;});
    box.textContent=list.length?'':'No sales recorded yet.';
    list.forEach(function(x){
      var a=d.agents[x.ref]||{},row=document.createElement('div');row.className='sale';
      [['b',x.name||'Name not given'],['div','Phone: '+x.phone],['div','M-Pesa code: '+(x.code||'not received')],['em',x.ref?'Agent link: '+x.ref+' · '+(a.name||'unknown agent')+' · '+(a.phone||''):'Direct link (no agent)'],['div',new Date(x.at).toLocaleString('en-GB')]].forEach(function(p){var e=document.createElement(p[0]);e.textContent=p[1];if(p[0]!=='div')e.style.display='block';row.appendChild(e);});
      box.appendChild(row);
    });
  });
}
async function refresh(){
  sales();
  var box=document.getElementById('v5');
  try{
    var r=await Promise.all([get('/admin/agent-list?status=approved'),get('/admin/agent-withdrawals?status=pending'),get('/admin/ads-list')]);
    var a=r[0].applications||[];
    count('v1',a.length);count('v2',a.reduce(function(t,x){return t+(x.balance||0);},0));count('v3',(r[1].withdrawals||[]).length);count('v4',(r[2].ads||[]).filter(function(x){return x.status==='live';}).length);
    var top=a.filter(function(x){return x.balance>0;}).sort(function(x,y){return y.balance-x.balance;}).slice(0,5);
    box.textContent=top.length?'':'No balances owed yet.';
    top.forEach(function(x,n){var d=document.createElement('div');d.className='vb';d.innerHTML='<b></b><span></span><i></i><em></em>';var c=d.children;c[0].textContent=n+1;c[1].textContent=x.code;c[2].style.width=(x.balance/top[0].balance*100)+'%';c[3].textContent='Ksh '+x.balance;box.appendChild(d);});
  }catch(e){box.textContent='Could not load. Check your connection or tap Change key.';}
}
document.getElementById('vr').onclick=refresh;
document.getElementById('vk').onclick=function(){localStorage.removeItem('moAdminKey');location.reload();};
go(0);refresh();
})();
