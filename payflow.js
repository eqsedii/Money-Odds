/* Live payment overlay + polling. PayFlow.watch(base, ref, amount, onPaid) */
(function(){
var css='.pf-on>:not(.pf):not(.modal-close){display:none!important}.pf{text-align:center;animation:pfin .35s ease}.pf-steps{display:flex;gap:6px;margin:30px 0 20px}.pf-steps i{flex:1;height:4px;border-radius:4px;background:var(--line);overflow:hidden;position:relative}.pf-steps i.on{background:var(--gold)}.pf-steps i.now:after{content:"";position:absolute;inset:0;background:var(--gold);animation:pffill 1.6s ease-in-out infinite}.pf svg{width:100%;max-width:220px;height:120px;fill:none;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}.pf h3{margin:14px 0 6px;font-size:19px;color:var(--text)}.pf p{margin:0;font-size:13.5px;color:var(--text-dim)}.pf button{margin-top:20px;width:100%;padding:13px;border-radius:10px;border:0;background:var(--gold);color:#1A1204;font-weight:700;cursor:pointer}.pf button.q{background:none;border:1px solid var(--line);color:var(--text-dim)}.pf .key{fill:var(--line);animation:pfkey 1.6s infinite}.pf .spin{animation:pfspin 1s linear infinite;transform-box:fill-box;transform-origin:center}.pf .roll{animation:pfroll 1.8s ease-in-out infinite alternate}.pf .net{stroke:var(--line);stroke-width:1.5}.pf .shot{animation:pfshot .8s cubic-bezier(.2,.7,.4,1) both}.pf .miss{animation:pfmiss 1s ease-out both}.pf .bulge{animation:pfbulge .5s .65s}@keyframes pfin{from{opacity:0;transform:translateY(12px)}}@keyframes pffill{from{transform:translateX(-100%)}to{transform:translateX(100%)}}@keyframes pfkey{25%{fill:var(--gold)}}@keyframes pfspin{to{transform:rotate(360deg)}}@keyframes pfroll{from{transform:translateX(-70px)}to{transform:translateX(70px)}}@keyframes pfshot{from{transform:translate(-90px,45px) scale(1.6)}}@keyframes pfmiss{0%{transform:translate(-90px,45px)}55%{transform:translate(55px,-25px)}100%{transform:translate(-20px,50px)}}@keyframes pfbulge{50%{transform:scale(1.06)}}';
var ball='<circle r="13" fill="var(--text)"/><path d="M0 -6l6 4-2 7h-8l-2-7z" fill="var(--bg)"/><path d="M0-6v-7M6-2l6-2M4 5l4 6M-4 5l-4 6M-6-2l-6-2" stroke="var(--bg)" stroke-width="1.5"/>';
var goal='<g class="bulge"><path class="net" d="M50 25v80M70 25v80M90 25v80M110 25v80M130 25v80M150 25v80M170 25v80M40 45h140M40 65h140M40 85h140"/></g><path stroke="var(--text)" d="M40 108V22h140v86"/>';
function art(kind){
  var h='<svg viewBox="0 0 220 120">';
  if(kind==='pin'){h+='<rect x="75" y="4" width="70" height="112" rx="12" stroke="var(--gold)"/><path stroke="var(--cyan)" d="M95 30h30"/>';for(var i=0;i<4;i++)h+='<circle class="key" style="animation-delay:'+i*.3+'s" cx="'+(89+i*14)+'" cy="65" r="5"/>';}
  if(kind==='roll')h+='<path stroke="var(--line)" d="M20 95h180"/><g class="roll"><g transform="translate(110 80)"><g class="spin">'+ball+'</g></g></g>';
  if(kind==='goal')h+=goal+'<g class="shot"><g transform="translate(110 68)">'+ball+'</g></g>';
  if(kind==='miss')h+=goal.replace('class="bulge"','')+'<g class="miss"><g transform="translate(125 48)">'+ball+'</g></g>';
  return h+'</svg>';
}
var box,host,hidden=false,styled=false;
function show(kind,step,title,text,btn,fn,quiet){
  if(!styled){styled=true;var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);}
  host=document.querySelector('.modal-box');
  host.parentNode.classList.add('open');host.classList.add('pf-on');
  if(!box){box=document.createElement('div');box.className='pf';box.setAttribute('aria-live','polite');host.appendChild(box);host.querySelector('.modal-close').addEventListener('click',function(){hidden=true;});}
  var steps='';for(var i=1;i<=3;i++)steps+='<i class="'+(i<step?'on':i===step?'now':'')+'"></i>';
  box.innerHTML='<div class="pf-steps">'+steps+'</div>'+art(kind)+'<h3>'+title+'</h3><p>'+text+'</p><button'+(quiet?' class="q"':'')+'>'+btn+'</button>';
  box.querySelector('button').onclick=fn;
}
function close(){host.classList.remove('pf-on');host.parentNode.classList.remove('open');if(box){box.remove();box=null;}}
function watch(base,ref,amount,onPaid,onFail){
  var start=Date.now(),done=false,busy=false,timer,stage=0;hidden=false;
  try{localStorage.setItem('mo_pending',JSON.stringify({ref:ref,amount:amount,at:start,page:location.pathname}));}catch(e){}
  function cancel(){hidden=true;close();}
  function waiting(){show('pin',2,'Check your phone','Enter your M-Pesa PIN to pay KSh '+amount+'.','Hide',cancel,true);}
  function end(){done=true;clearTimeout(timer);document.removeEventListener('visibilitychange',wake);try{localStorage.removeItem('mo_pending');}catch(e){}}
  function wake(){if(!document.hidden)poll();}
  async function poll(){
    if(done||busy)return;busy=true;clearTimeout(timer);
    var d={};
    try{d=await (await fetch(base+'/payhero-check?ref='+encodeURIComponent(ref)+'&_='+Date.now(),{cache:'no-store'})).json();}catch(e){}
    busy=false;if(done)return;
    if(d.status==='complete'&&d.token){
      end();show('goal',4,'Goal! Payment received','KSh '+amount+' paid. Your picks are unlocked.','View my picks',close);
      onPaid(d);return;
    }
    if(d.status==='failed'){
      end();show('miss',2,'Off the post','The payment was cancelled or failed.','Try again',close);
      if(onFail)onFail();return;
    }
    var age=Date.now()-start;
    if(age>15000&&stage<1&&!hidden){stage=1;show('roll',3,'Confirming payment','Waiting for M-Pesa. No need to refresh.','Hide',cancel,true);}
    if(age>180000){end();show('miss',3,'Still not confirmed','If you paid, use “Already paid” with your number.','OK',close);if(onFail)onFail();return;}
    timer=setTimeout(poll,2500);
  }
  document.addEventListener('visibilitychange',wake);waiting();poll();
}
window.PayFlow={watch:watch,pending:function(){try{var p=JSON.parse(localStorage.getItem('mo_pending'));if(p&&p.page===location.pathname&&Date.now()-p.at<600000)return p;}catch(e){}return null;}};
})();
