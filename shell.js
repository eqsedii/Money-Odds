/* Skeleton page loader (min 2s) + screen-fit fix */
(function(){
var s=document.createElement('style');
s.textContent='html,body{max-width:100%;overflow-x:hidden}.hero{overflow:hidden}#loaderOverlay{display:none!important}#sk{position:fixed;inset:0;z-index:1500;background:#0A0E14;overflow:hidden;padding:18px;transition:opacity .35s}#sk>div{max-width:900px;margin:auto}#sk i{display:block;border-radius:10px;background:linear-gradient(100deg,#171e29 30%,#2b2740 45%,#3a2f1e 55%,#171e29 70%) 0 0/300% 100%;animation:sk 1.3s linear infinite}#sk .r{display:flex;gap:14px;align-items:center;margin-bottom:22px}#sk .r i:first-child{width:46px;height:46px;border-radius:50%;flex:none}#sk .r span{flex:1}#sk .r span i{height:13px;margin:6px 0}#sk .r span i+i{width:65%}#sk .h{height:30px;width:75%;margin:28px auto 12px}#sk .c{height:170px;margin-bottom:18px;border-radius:16px}@keyframes sk{from{background-position:100% 0}to{background-position:0 0}}';
document.head.appendChild(s);
var row='<div class="r"><i></i><span><i></i><i></i></span></div>';
var cards=/pricing|exclusive|agents|about|contact/.test(location.pathname);
var k=document.createElement('div');k.id='sk';k.setAttribute('aria-label','Loading');
k.innerHTML='<div>'+row+'<i class="h"></i>'+(cards?'<i class="c" style="margin-top:28px"></i><i class="c"></i><i class="c"></i>':'<div style="margin-top:28px">'+row+row+row+row+row+row+row+'</div>')+'</div>';
var timer;
function show(ms){clearTimeout(timer);k.style.display='';k.style.opacity=1;if(!k.parentNode)document.body.appendChild(k);timer=setTimeout(hide,ms);}
function hide(){k.style.opacity=0;timer=setTimeout(function(){k.style.display='none';},350);}
show(2000);
document.addEventListener('DOMContentLoaded',function(){
  ['.nav-links','.footer-links'].forEach(function(q){var m=document.querySelector(q);if(m&&!m.querySelector('[href="/jackpots"]')){var a=document.createElement('a');a.href='/jackpots';a.textContent='Jackpots';m.appendChild(a);}});
});
var ref=(new URLSearchParams(location.search).get('ref')||'').trim().toUpperCase();
if(ref){try{localStorage.setItem('moneyOddsAgentRef',JSON.stringify({code:ref,at:Date.now()}));}catch(e){}}
document.addEventListener('click',function(e){
  var a=e.target.closest&&e.target.closest('a[href]');
  if(!a||e.defaultPrevented||a.target==='_blank'||e.ctrlKey||e.metaKey)return;
  var u=new URL(a.href,location.href);
  if(u.origin===location.origin&&u.pathname!==location.pathname)show(8000);
});
window.addEventListener('pageshow',function(e){if(e.persisted)hide();});
})();
