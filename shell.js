/* Skeleton page loader (min 2s) + screen-fit fix */
(function(){
var s=document.createElement('style');
s.textContent='.fab-exclusive{animation:fabfloat 2.8s ease-in-out infinite!important;background-image:linear-gradient(110deg,#7c3aed 30%,#f5c542 50%,#7c3aed 70%)!important;background-size:250% 100%!important}.fab-exclusive .fab-icon{display:inline-block;animation:fabstar 2.8s ease-in-out infinite}@keyframes fabfloat{0%{background-position:100% 0;transform:translateY(0)}50%{transform:translateY(-9px);box-shadow:0 14px 30px #f5c54266}100%{background-position:-60% 0;transform:translateY(0)}}@keyframes fabstar{60%,100%{transform:rotate(360deg)}}html,body{max-width:100%;overflow-x:hidden}.hero{overflow:hidden}#loaderOverlay{display:none!important}#sk{position:fixed;inset:0;z-index:1500;background:#0A0E14;overflow:hidden;padding:18px;transition:opacity .35s}#sk>div{max-width:900px;margin:auto}#sk i{display:block;border-radius:10px;background:linear-gradient(100deg,#171e29 30%,#2b2740 45%,#3a2f1e 55%,#171e29 70%) 0 0/300% 100%;animation:sk 1.3s linear infinite}#sk .r{display:flex;gap:14px;align-items:center;margin-bottom:22px}#sk .r i:first-child{width:46px;height:46px;border-radius:50%;flex:none}#sk .r span{flex:1}#sk .r span i{height:13px;margin:6px 0}#sk .r span i+i{width:65%}#sk .h{height:30px;width:75%;margin:28px auto 12px}#sk .c{height:170px;margin-bottom:18px;border-radius:16px}@keyframes sk{from{background-position:100% 0}to{background-position:0 0}}';
document.head.appendChild(s);
function bar(w,h,extra){return '<i style="width:'+w+';height:'+h+'px;margin-bottom:12px;'+(extra||'')+'"></i>';}
function many(n,s){return new Array(n+1).join(s);}
var row='<div class="r"><i></i><span><i></i><i></i></span></div>',mid='margin-left:auto;margin-right:auto;';
function layout(p){
  var nav='<div style="display:flex;justify-content:space-between;margin-bottom:26px">'+bar('140px',34)+bar('34px',34)+'</div>',title=bar('75%',30,mid)+bar('55%',14,mid);
  if(/jackpots/.test(p))return nav+bar('100%',200)+bar('60%',30,mid)+bar('100%',62)+bar('100%',62);
  if(/pricing/.test(p))return nav+title+bar('100%',330,'margin-top:24px')+bar('100%',330);
  if(/exclusive/.test(p))return nav+title+'<div style="margin-top:22px">'+many(4,bar('100%',68))+'</div>'+bar('100%',50);
  if(/predictions|match/.test(p))return nav+title+'<div style="display:flex;gap:8px;margin:18px 0">'+many(4,bar('25%',36))+'</div>'+many(4,bar('100%',130));
  if(/track/.test(p))return nav+title+'<div style="display:flex;gap:10px;margin:18px 0">'+many(3,bar('33%',80))+'</div>'+many(5,row);
  if(/agents|contact/.test(p))return nav+title+many(4,bar('100%',48,'margin-top:8px'))+bar('50%',48,mid);
  if(/about/.test(p))return nav+title+many(4,bar('100%',13,'margin-top:22px')+bar('95%',13)+bar('70%',13));
  return nav+title+bar('60%',48,mid)+bar('100%',190,'margin-top:20px')+many(3,row);
}
var k=document.createElement('div');k.id='sk';k.setAttribute('aria-label','Loading');
var timer;
function show(ms,p){clearTimeout(timer);k.innerHTML='<div>'+layout(p||location.pathname)+'</div>';k.style.display='';k.style.opacity=1;if(!k.parentNode)document.body.appendChild(k);timer=setTimeout(hide,ms);}
function hide(){k.style.opacity=0;timer=setTimeout(function(){k.style.display='none';},350);}
show(2000);
document.addEventListener('DOMContentLoaded',function(){
  var f=document.createElement('div');f.id='floats';
  f.innerHTML=(/jackpots/.test(location.pathname)?'':'<a href="/jackpots" class="j">🏆 JACKPOTS</a>')+(/exclusive/.test(location.pathname)?'':'<a href="/exclusive" class="v">⭐ VIP GOLDEN SLIP</a>');
  var st=document.createElement('style');st.textContent='.fab-exclusive{display:none!important}#floats{position:fixed;right:14px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:150;display:flex;flex-direction:column;align-items:flex-end;gap:10px}#floats a{padding:13px 18px;border-radius:40px;font:800 13px Inter,sans-serif;text-decoration:none;color:#fff;background-size:250% 100%;box-shadow:0 10px 24px #0008;animation:fl 2.8s ease-in-out infinite}#floats .j{background-image:linear-gradient(110deg,#2746b8 30%,#7d97ff 50%,#2746b8 70%);animation-delay:-1.4s}#floats .v{background-image:linear-gradient(110deg,#7c3aed 30%,#f5c542 50%,#7c3aed 70%)}@keyframes fl{0%{background-position:100% 0}50%{transform:translateY(-6px)}100%{background-position:-150% 0}}';
  document.head.appendChild(st);document.body.appendChild(f);
  ['.nav-links','.footer-links'].forEach(function(q){var m=document.querySelector(q);if(m&&!m.querySelector('[href="/jackpots"]')){var a=document.createElement('a');a.href='/jackpots';a.textContent='Jackpots';m.appendChild(a);}if(m&&!m.querySelector('[href="/exclusive"]')){var v=document.createElement('a');v.href='/exclusive';v.textContent='VIP Golden Slip';m.appendChild(v);}});
});
var ref=(new URLSearchParams(location.search).get('ref')||'').trim().toUpperCase();
if(ref){try{localStorage.setItem('moneyOddsAgentRef',JSON.stringify({code:ref,at:Date.now()}));}catch(e){}}
document.addEventListener('click',function(e){
  var a=e.target.closest&&e.target.closest('a[href]');
  if(!a||e.defaultPrevented||a.target==='_blank'||e.ctrlKey||e.metaKey)return;
  var u=new URL(a.href,location.href);
  if(u.origin===location.origin&&u.pathname!==location.pathname)show(8000,u.pathname);
});
window.addEventListener('pageshow',function(e){if(e.persisted)hide();});
})();
