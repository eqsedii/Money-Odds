/* Live payment overlay + polling. PayFlow.watch(base, ref, amount, onPaid) */
(function(){
var css='#pf{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;background:rgba(6,9,14,.86);padding:20px;font-family:Inter,sans-serif}#pf .c{width:100%;max-width:340px;background:#fff;color:#1c1650;border-radius:22px;padding:30px 22px;text-align:center;animation:pfin .45s cubic-bezier(.2,1.3,.4,1)}#pf h3{margin:18px 0 6px;font-size:20px}#pf p{margin:0;font-size:14px;color:#57527f}#pf button{margin-top:20px;border:0;border-radius:30px;padding:12px 30px;font-weight:700;color:#fff;background:#5b2df0;cursor:pointer}#pf .i{width:110px;height:110px;margin:auto;position:relative;display:flex;align-items:center;justify-content:center}#pf svg{width:100%;height:100%;fill:none;stroke-width:7;stroke-linecap:round;stroke-linejoin:round}#pf .ph{width:52px;height:88px;border:5px solid #5b2df0;border-radius:12px;display:flex;align-items:flex-end;justify-content:center;gap:4px;padding-bottom:30px;animation:pfbuzz 1.6s infinite}#pf .ph b{width:6px;height:6px;border-radius:50%;background:#5b2df0;animation:pftype 1.2s infinite}#pf .ph b:nth-child(2){animation-delay:.2s}#pf .ph b:nth-child(3){animation-delay:.4s}#pf .o{position:absolute;inset:0;animation:pfspin 1.4s cubic-bezier(.6,.2,.4,.8) infinite}#pf .o:before{content:"";position:absolute;top:0;left:47px;width:16px;height:16px;border-radius:50%;background:#5b2df0}#pf .o:nth-child(2){animation-delay:.12s;opacity:.6}#pf .o:nth-child(3){animation-delay:.24s;opacity:.3}#pf .d{stroke-dasharray:200;stroke-dashoffset:200;animation:pfdraw .7s .2s forwards}#pf .shake{animation:pfshake .6s .3s}#pf .f{position:absolute;top:50%;left:50%;width:8px;height:12px;animation:pffly 1s ease-out forwards;opacity:0}@keyframes pfin{from{transform:translateY(60px);opacity:0}}@keyframes pfbuzz{0%,50%,100%{transform:rotate(0)}10%,30%{transform:rotate(-9deg)}20%,40%{transform:rotate(9deg)}}@keyframes pftype{40%{transform:translateY(-9px)}}@keyframes pfspin{to{transform:rotate(360deg)}}@keyframes pfdraw{to{stroke-dashoffset:0}}@keyframes pfshake{20%,60%{transform:translateX(-10px)}40%,80%{transform:translateX(10px)}}@keyframes pffly{0%{opacity:1}100%{transform:translate(var(--x),var(--y)) rotate(400deg);opacity:0}}';
var box,hidden=false;
function svg(color,paths){return '<svg viewBox="0 0 110 110" stroke="'+color+'"><circle class="d" cx="55" cy="55" r="48"/>'+paths+'</svg>';}
function show(icon,title,text,btn,fn){
  if(!box){var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);box=document.createElement('div');box.id='pf';box.setAttribute('role','alertdialog');document.body.appendChild(box);}
  box.style.display='flex';
  box.innerHTML='<div class="c"><div class="i">'+icon+'</div><h3>'+title+'</h3><p>'+text+'</p>'+(btn?'<button>'+btn+'</button>':'')+'</div>';
  if(btn)box.querySelector('button').onclick=fn;
}
function close(){box.style.display='none';}
function watch(base,ref,amount,onPaid,onFail){
  var start=Date.now(),done=false,busy=false,timer,stage=0;hidden=false;
  try{localStorage.setItem('mo_pending',JSON.stringify({ref:ref,amount:amount,at:start,page:location.pathname}));}catch(e){}
  function cancel(){hidden=true;show(svg('#77719c','<path class="d" d="M40 40l30 30M70 40L40 70"/>'),'Window closed','If you already entered your PIN, access will still unlock here.','Got it',close);}
  function waiting(){show('<div class="ph"><b></b><b></b><b></b></div>','Check your phone','Enter your M-Pesa PIN to pay KSh '+amount+'.','Cancel',cancel);}
  function end(){done=true;clearTimeout(timer);document.removeEventListener('visibilitychange',wake);try{localStorage.removeItem('mo_pending');}catch(e){}}
  function wake(){if(!document.hidden)poll();}
  async function poll(){
    if(done||busy)return;busy=true;clearTimeout(timer);
    var d={};
    try{d=await (await fetch(base+'/payhero-check?ref='+encodeURIComponent(ref)+'&_='+Date.now(),{cache:'no-store'})).json();}catch(e){}
    busy=false;if(done)return;
    if(d.status==='complete'&&d.token){
      end();var bits='';for(var i=0;i<24;i++){var a=i/24*6.28;bits+='<i class="f" style="background:'+['#f5a623','#12a150','#3b82f6','#8b5cf6'][i%4]+';--x:'+Math.cos(a)*(70+i%3*30)+'px;--y:'+Math.sin(a)*(70+i%3*30)+'px"></i>';}
      show(svg('#12a150','<path class="d" d="M34 57l14 14 29-30"/>')+bits,'Payment successful!','KSh '+amount+' received.','Continue',close);
      onPaid(d);return;
    }
    if(d.status==='failed'){
      end();show('<div class="shake">'+svg('#d0021b','<path class="d" d="M55 33v27M55 76v1"/>')+'</div>','Payment not completed','It was cancelled or it failed. Please try again.','Try again',close);
      if(onFail)onFail();return;
    }
    var age=Date.now()-start;
    if(age>15000&&stage<1&&!hidden){stage=1;show('<div class="o"></div><div class="o"></div><div class="o"></div>','Confirming payment…','Waiting for M-Pesa. No need to refresh.','Close',cancel);}
    if(age>180000){end();show(svg('#d98a00','<path class="d" d="M55 33v24l17 10"/>'),'Still not confirmed','If you paid, use “Already paid” with your number.','OK',close);if(onFail)onFail();return;}
    timer=setTimeout(poll,2500);
  }
  document.addEventListener('visibilitychange',wake);waiting();poll();
}
window.PayFlow={watch:watch,pending:function(){try{var p=JSON.parse(localStorage.getItem('mo_pending'));if(p&&p.page===location.pathname&&Date.now()-p.at<600000)return p;}catch(e){}return null;}};
})();
