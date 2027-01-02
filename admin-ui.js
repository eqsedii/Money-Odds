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
.logo{flex:none;width:92px;margin-left:auto;filter:drop-shadow(0 0 16px #f5c54266) drop-shadow(0 0 30px #8b5cf644);animation:float 3.5s ease-in-out infinite}.mark{position:fixed;z-index:-1;width:min(90vw,520px);left:50%;top:50%;transform:translate(-50%,-50%);opacity:.06;pointer-events:none}@keyframes float{50%{transform:translateY(-8px)}}.sale{padding:12px 0;border-bottom:1px solid var(--line);font-size:13px;line-height:1.7}.sale b{color:var(--gold)}.tabs{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:12px 0}.wrap .tabs button,.wrap .more{border:1px solid #f5c54244;background:#f5c54212;color:var(--text);border-radius:12px;padding:10px 14px;font-weight:600;cursor:pointer}.wrap .tabs button.on{background:linear-gradient(110deg,#c8940f,#ffe08a);color:#170f00}.wrap .more{width:100%;margin-top:10px}.sale summary{cursor:pointer}.sale em{font-style:normal;color:#c4a6ff}.coin{flex:none;width:64px;height:64px;margin-left:auto;border-radius:50%;display:grid;place-items:center;font:800 20px Georgia,serif;color:#3b2900;background:radial-gradient(circle at 30% 30%,#fff4c2,#f5c542 45%,#8a6200);border:3px double #6b4c00;animation:coin 4s ease-in-out infinite}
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
var bc=document.createElement('div');bc.className='card';bc.style.padding='18px';bc.dataset.p=6;
bc.innerHTML='<h2>Buyers</h2><input id="bq" type="search" placeholder="Name, phone, M-Pesa code or agent code" style="width:100%;box-sizing:border-box"><div class="tabs"><button data-t="vip">VIP Slip</button><button data-t="weekly">Weekly</button><button data-t="jackpot">Jackpot</button></div><div id="bn"></div><div id="bl">Loading…</div><button id="bm" class="more">Show more</button>';
wrapEl.appendChild(bc);cards.push(bc);
var jc=document.createElement('div');jc.className='card';jc.style.padding='18px';jc.dataset.p=1;
jc.innerHTML='<h2>Jackpots</h2><div class="tabs" id="ji"><button data-j="sp-mega">SP Mega</button><button data-j="sp-jp">SP Jackpot</button><button data-j="mz">Mozzart</button></div><div id="jm" role="status" style="margin:10px 0;color:#f5c542"></div><details class="sec" open><summary>1. Upload pick screenshots</summary><input id="jf" type="file" accept="image/*" multiple></details><details class="sec" open><summary>2. Slip editor</summary><div id="jr"></div></details><details class="sec" open><summary>3. Publish</summary><small>Your work saves on this device as you go. Customers see nothing until you press Publish.</small><label>Grand prize<input id="jz"></label><label>Sales close<input id="jt" type="datetime-local"></label><button class="more" id="js">Publish</button> <button class="more" id="jd" style="color:#ff6b6b">Delete whole slip</button> <button class="more" id="ju">Discard unpublished changes</button></details><details class="sec" open><summary>Published jackpot</summary><div id="jp"></div></details><details class="sec" open><summary>4. After the games: upload results</summary><input id="jx" type="file" accept="image/*" multiple></details><details class="sec"><summary>Results (admin only)</summary><div id="jh"></div></details>';
wrapEl.appendChild(jc);cards.push(jc);
var jid='sp-mega',rows=[];try{jid=localStorage.getItem('moJid')||jid;}catch(e){}
function draft(id){try{return JSON.parse(localStorage.getItem('moJp_'+id));}catch(e){return null;}}
function store(id,d){try{d?localStorage.setItem('moJp_'+id,JSON.stringify(d)):localStorage.removeItem('moJp_'+id);}catch(e){}}
function keep(){store(jid,{rows:rows,prize:q('jz').value,close:q('jt').value});}
function local(t){return t?new Date(t-new Date(t).getTimezoneOffset()*60000).toISOString().slice(0,16):'';}
function restore(){var d=draft(jid);if(!d)return;rows=d.rows;q('jz').value=d.prize;q('jt').value=d.close;table();q('jm').textContent='Unpublished changes restored.';}
function published(j){var box=q('jp'),g=j.games||[],p=j.picks||[];box.textContent='';if(!g.length||p.length!==g.length||!p.every(Boolean)){box.textContent='Nothing published.';return;}box.appendChild(node('div',(j.close&&Date.now()>=j.close?'Sales closed':'On sale')+' | '+g.length+' games | '+(j.prize||'No prize set')+(j.close?' | closes '+when(j.close):''),'font-weight:600;color:#f5c542'));box.appendChild(slip(g.map(function(x,i){return {h:x.h,a:x.a,pick:p[i]};})));}
function q(i){return jc.querySelector('#'+i);}
function node(t,text,css){var e=document.createElement(t);if(text)e.textContent=text;if(css)e.style.cssText=css;return e;}
function when(t){return t?new Date(t).toLocaleString('en-GB',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';}
function table(){var box=q('jr');box.textContent=rows.length?'':'No games yet.';rows.forEach(function(g,i){var r=node('div','','padding:10px 0;border-bottom:1px solid var(--line)'),top=node('div','','display:flex;justify-content:space-between;gap:8px;align-items:center'),bot=node('div','','display:flex;justify-content:space-between;gap:8px;align-items:center;margin-top:6px'),x=node('button','✕','background:none;border:0;color:#ff6b6b;font-size:18px;padding:6px 10px'),s=node('select','','width:84px;flex:none');top.appendChild(node('small',[i+1,when(g.t),g.l].filter(Boolean).join(' | '),'opacity:.7'));x.setAttribute('aria-label','Delete game '+(i+1));x.onclick=function(){if(confirm('Delete '+g.h+' vs '+g.a+'? Publish to save the change.')){rows.splice(i,1);keep();table();}};top.appendChild(x);r.appendChild(top);r.appendChild(node('div',g.h+' vs '+g.a,'font-weight:600'));bot.appendChild(node('small',(g.o||[]).length?'1: '+g.o[0]+'   X: '+g.o[1]+'   2: '+g.o[2]:'No odds read'));['','1','X','2','1X','X2','12'].forEach(function(v){var o=node('option',v||'Pick');o.value=v;s.appendChild(o);});s.value=g.pick||'';s.onchange=function(){g.pick=s.value;keep();};bot.appendChild(s);r.appendChild(bot);box.appendChild(r);});}
function hit(g){var m=g.score.split(/[:-]/);return g.pick.indexOf(+m[0]>+m[1]?'1':+m[0]<+m[1]?'2':'X')>-1;}
function slip(games){var t=node('table');t.className='slip';var h=t.insertRow();['#','Match','Pick','Score'].forEach(function(x){h.appendChild(node('th',x));});games.forEach(function(g,i){var r=t.insertRow();[i+1,g.h+' v '+g.a,g.pick,g.score?g.score+(hit(g)?' ✅':' ❌'):'–'].forEach(function(x){r.insertCell().textContent=x;});});return t;}
function history(list){var box=q('jh');box.textContent=list.length?'':'No published rounds yet.';list.slice().sort(function(a,b){return b.at-a.at;}).forEach(function(r){var done=r.games.filter(function(g){return g.score;}),d=node('details');d.className='round';d.appendChild(node('summary',new Date(r.at).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})+' | '+r.games.length+' games | '+(done.length?done.filter(hit).length+'/'+done.length+' correct':'awaiting results')));d.appendChild(slip(r.games));if(done.length){var b=node('button','Copy for socials');b.className='more';b.onclick=function(){navigator.clipboard.writeText('Money Odds jackpot results: '+done.filter(hit).length+'/'+done.length+' correct\n'+done.map(function(g){return (hit(g)?'✅ ':'❌ ')+g.h+' '+g.score+' '+g.a;}).join('\n')+'\n18+ only').then(function(){toast(true,'Copied');});};d.appendChild(b);}var x=node('button','Delete these results');x.className='more danger';x.onclick=async function(){if(!confirm('Delete this round from results? This cannot be undone.'))return;var id=jid,res=await call('/admin/jackpot',{id:id,dropRound:r.round});if(res.jackpot&&jid===id)history(res.jackpot.history||[]);};d.appendChild(x);box.appendChild(d);});}
async function call(path,body){var r=await fetch(WORKER_BASE+path,{method:'POST',headers:adminHeaders(),body:JSON.stringify(body)});return r.json();}
function fill(j){rows=(j.games||[]).map(function(g,i){return Object.assign({},g,{pick:(j.picks||[])[i]||''});});q('jz').value=j.prize||'';q('jt').value=local(j.close);table();history(j.history||[]);published(j);restore();}
async function pickTab(id){jid=id;try{localStorage.setItem('moJid',id);}catch(e){}q('jp').textContent='';q('jh').textContent='';q('jz').value='';q('jt').value='';jc.querySelectorAll('[data-j]').forEach(function(b){b.className=b.dataset.j===id?'on':'';});q('jm').textContent='';rows=[];table();restore();try{var d=await call('/admin/jackpot',{id:id,load:true});if(jid===id&&d.jackpot)fill(d.jackpot);}catch(e){q('jm').textContent='Could not load.';}}
function shrink(file){return new Promise(function(ok,no){var i=new Image();i.onload=function(){var k=Math.min(1,1200/i.width,8000/i.height),c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);ok(c.toDataURL('image/jpeg',.85));};i.onerror=no;i.src=URL.createObjectURL(file);});}
async function upload(input,results){var m=q('jm'),id=jid;m.textContent='Reading screenshots…';try{var d=await call('/admin/jackpot-read',{images:await Promise.all([].slice.call(input.files).map(shrink))});if(!results&&d.games){var t0=d.games.map(function(g){return g.t;}).filter(Boolean);store(id,{rows:d.games,prize:d.prize,close:t0.length?local(Math.min.apply(null,t0)):''});}if(jid!==id)return;if(!d.games){m.textContent=d.error;}else if(results){var s=await call('/admin/jackpot',{id:id,results:d.games});m.textContent=s.message||s.error;if(s.jackpot)history(s.jackpot.history);}else{rows=d.games;q('jt').value='';q('jz').value=d.prize;var t=rows.map(function(g){return g.t;}).filter(Boolean);if(t.length){var c=Math.min.apply(null,t);q('jt').value=new Date(c-new Date(c).getTimezoneOffset()*60000).toISOString().slice(0,16);}keep();table();m.textContent='Read '+rows.length+' games. Check every pick, then Publish.';}}catch(e){m.textContent='Could not read. Try again.';}input.value='';}
q('jd').onclick=async function(){if(!confirm('Delete this whole jackpot slip?'))return;var d=await call('/admin/jackpot',{id:jid,remove:true});q('jm').textContent=d.message||d.error;if(d.jackpot){store(jid,null);fill(d.jackpot);}};
q('jf').onchange=function(){upload(this,false);};q('jx').onchange=function(){upload(this,true);};
q('js').onclick=async function(){var id=jid,v=q('jt').value,left=rows.filter(function(g){return !g.pick;}).length;if(!rows.length||left){var why=rows.length?left+' game(s) still need a pick.':'Add games first.';q('jm').textContent=why;toast(false,why);return;}try{var d=await call('/admin/jackpot',{id:id,games:rows,prize:q('jz').value,close:v?new Date(v).getTime():0});if(d.jackpot){store(id,null);if(jid===id)fill(d.jackpot);}q('jm').textContent=d.message||d.error;}catch(e){q('jm').textContent='Not published. Your work is saved, try again.';}};
q('jz').oninput=q('jt').oninput=keep;
q('ju').onclick=function(){if(confirm('Discard unpublished changes?')){store(jid,null);pickTab(jid);}};
jc.querySelectorAll('[data-j]').forEach(function(b){b.onclick=function(){pickTab(b.dataset.j);};});
jc.querySelectorAll('input').forEach(function(e){e.style.cssText='width:100%;box-sizing:border-box;margin:6px 0';});
pickTab(jid);
var data=null,tab='vip',shown=15;
function pageOf(c){if(c.dataset.p)return +c.dataset.p;var t=(c.querySelector('h2')||{}).textContent||'';for(var i=1;i<pages.length;i++)if(pages[i][2].test(t))return i;return 0;}
var now=new Date(),vo=document.createElement('section');
function stat(id,label){return '<div class="stat glass">'+label+'<strong id="'+id+'">–</strong></div>';}
vo.innerHTML='<div class="hero-g glass"><div><h2>Hi, Welcome to Money Odds Management</h2><p>'+now.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})+' · Keep this page private</p></div><img class="logo" src="logo-transparent.webp" alt="Money Odds"></div><div class="vg">'+stat('v1','Active agents')+stat('v2','Commission owed (Ksh)')+stat('v3','Pending withdrawals')+stat('v4','Live ads')+'</div><div class="sec glass"><h3>Quick actions</h3><div class="acts"><button data-p="1">Publish a slip</button><button data-p="4">Unlock a customer</button><button data-p="5">Pay agents</button><button data-p="3">Manage ads</button></div></div><div class="sec glass"><h3>Agent leaderboard</h3><div id="v5">Loading…</div></div><div class="acts"><button id="vr">Refresh figures</button><button id="vk">Change key</button></div>';
wrap.insertBefore(vo,cards[0]);
var nav=document.createElement('nav');nav.id='vnav';nav.className='glass';nav.style.position='fixed';
pages.forEach(function(p,i){var b=document.createElement('button');b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+p[1]+'"/></svg>'+p[0];b.onclick=function(){go(i);};nav.appendChild(b);});
document.body.appendChild(nav);
var slipTabs=[['Publish',/publish/i],['Live',/live slip/i],['Past',/past slips/i],['Scheduled',/scheduled/i],['Jackpots',/jackpots/i]],sub=0;
var bar=document.createElement('div');bar.style.cssText='display:flex;gap:8px;overflow-x:auto;margin-bottom:12px';wrapEl.insertBefore(bar,cards[0]);
slipTabs.forEach(function(x,i){var b=document.createElement('button');b.textContent=x[0];b.onclick=function(){sub=i;go(1);};bar.appendChild(b);});
function go(n){try{sessionStorage.setItem('moPage',n+','+sub);}catch(e){}var k=0;cards.forEach(function(c){var on=pageOf(c)===n&&(n!==1||slipTabs[sub][1].test(c.querySelector('h2').textContent));c.style.display=on?'':'none';if(on)c.style.animationDelay=(k++*.09)+'s';});vo.style.display=n?'none':'';bar.style.display=n===1?'flex':'none';[].forEach.call(bar.children,function(b,i){b.style.cssText='border:1px solid #f5c54244;border-radius:20px;padding:10px 16px;font-weight:600;white-space:nowrap;'+(i===sub?'background:#f5c542;color:#170f00':'background:#f5c54212;color:#f8f1de');});nav.querySelectorAll('button').forEach(function(b,i){b.className=i===n?'on':'';});scrollTo(0,0);}
vo.querySelectorAll('[data-p]').forEach(function(b){b.onclick=function(){go(+b.dataset.p);};});
function count(id,to){var el=document.getElementById(id),t0=performance.now();(function f(t){var p=Math.max(0,Math.min(1,(t-t0)/900));el.textContent=Math.round(to*(1-Math.pow(1-p,3))).toLocaleString();if(p<1)requestAnimationFrame(f);})(t0);}
async function get(path){var r=await fetch(WORKER_BASE+path,{headers:adminHeaders()});if(!r.ok)throw r.status;return r.json();}
function draw(){
  var box=document.getElementById('bl'),note=document.getElementById('bn'),more=document.getElementById('bm');more.style.display='none';
  if(!data){box.textContent='Could not load. Tap Refresh on Home.';note.textContent='';return;}
  var q=document.getElementById('bq').value.trim().toLowerCase(),num=q.replace(/[\s+-]/g,'').replace(/^0(?=[17])/,'254');
  var list=data.sales.filter(function(x){
    if(!q)return x.plan===tab;
    var a=data.agents[x.ref]||{};
    return [x.name,x.code,x.ref,a.name].join('|').toLowerCase().indexOf(q)>-1||(/^\d{4,}$/.test(num)&&String(x.phone).indexOf(num)>-1);
  });
  bc.querySelectorAll('[data-t]').forEach(function(t){var p=t.dataset.t;t.className=!q&&p===tab?'on':'';t.textContent=({vip:'VIP',weekly:'Weekly',jackpot:'Jackpot'})[p]+' ('+data.sales.filter(function(x){return x.plan===p;}).length+')';});
  note.textContent=q?list.length+' match'+(list.length===1?'':'es')+' across all plans':'';
  box.textContent=list.length?'':(q?'Nothing found.':'No sales recorded yet.');
  list.slice(0,shown).forEach(function(x){
    var a=data.agents[x.ref]||{},d=document.createElement('details');d.className='sale';
    var h=document.createElement('summary'),n=document.createElement('b');n.textContent=x.name||'Name not given';
    h.appendChild(n);h.appendChild(document.createTextNode(' · '+x.phone+(x.item?' · '+x.item:q?' · '+x.plan:'')));d.appendChild(h);
    ['M-Pesa code: '+(x.code||'not received'),new Date(x.at).toLocaleString('en-GB'),x.ref?'Agent: '+x.ref+' · '+(a.name||'unknown')+' · '+(a.phone||''):'Direct link (no agent)'].forEach(function(t){var e=document.createElement('div');e.textContent=t;d.appendChild(e);});
    if(x.ref){var all=document.createElement('button');all.className='more';all.textContent='All customers of '+x.ref;all.onclick=function(){document.getElementById('bq').value=x.ref;shown=15;draw();scrollTo(0,0);};d.appendChild(all);}
    box.appendChild(d);
  });
  more.style.display=list.length>shown?'':'none';
}
async function sales(){try{data=await get('/admin/sales');}catch(e){data=null;}draw();}
document.getElementById('bq').oninput=function(){shown=15;draw();};
bc.querySelectorAll('[data-t]').forEach(function(t){t.onclick=function(){tab=t.dataset.t;shown=15;document.getElementById('bq').value='';draw();};});
document.getElementById('bm').onclick=function(){shown+=15;draw();};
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
var at=[0,0];try{at=(sessionStorage.getItem('moPage')||'0,0').split(',').map(Number);}catch(e){}sub=at[1];go(at[0]);refresh();
})();

// Every admin button shows that it is working, then whether it worked and why.
var tapped=null,tappedAt=0,toastTimer;
function toast(ok,msg){var t=document.getElementById('toast');if(!t){t=document.createElement('div');t.id='toast';t.setAttribute('role','status');document.body.appendChild(t);}clearTimeout(toastTimer);t.className=ok===null?'wait':ok?'ok':'bad';t.textContent=(ok===null?'⏳ ':ok?'✓ ':'✕ ')+msg;if(ok!==null)toastTimer=setTimeout(function(){t.className='';t.textContent='';},ok?4000:8000);}
document.addEventListener('click',function(e){var b=e.target.closest('button');if(b){tapped=b;tappedAt=Date.now();}},true);
document.addEventListener('change',function(e){if(e.target.type==='file'){tapped=null;tappedAt=Date.now();}},true);
var plainFetch=window.fetch.bind(window);
window.fetch=async function(url,opt){if(!opt||opt.method!=='POST'||Date.now()-tappedAt>20000)return plainFetch(url,opt);var b=tapped,quiet=String(opt.body||'').indexOf('"load":true')>-1;if(quiet)return plainFetch(url,opt);if(b)b.classList.add('busy');toast(null,'Working…');try{var r=await plainFetch(url,opt),d=await r.clone().json().catch(function(){return {};}),ok=r.ok&&!d.error&&d.ok!==false;toast(ok,d.message||d.detail||d.error||(ok?'Done':'Failed (error '+r.status+')'));return r;}catch(x){toast(false,'No connection. Try again.');throw x;}finally{if(b)b.classList.remove('busy');}};
