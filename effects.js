/* Money Odds — lightweight visual effects (no libraries).
   Celebrate.show({emoji,title,sub}) = confetti blast + celebration card.
   Also: scroll-reveal for cards, hover lift, animated confidence bars, CTA shimmer.
   Respects "reduce motion" settings. */
(function(){
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- styles ----------
  var css = `
  .fx-overlay{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(5,8,12,.72);backdrop-filter:blur(3px);animation:fxFade .25s ease both;padding:20px;}
  .fx-overlay.out{animation:fxFadeOut .35s ease both;}
  .fx-card{position:relative;z-index:2;max-width:360px;width:100%;text-align:center;padding:34px 26px 26px;border-radius:22px;background:linear-gradient(160deg,#162030,#0F1620);border:1px solid rgba(245,166,35,.45);box-shadow:0 0 0 1px rgba(255,255,255,.04),0 20px 70px rgba(0,0,0,.6),0 0 60px rgba(245,166,35,.25);animation:fxPop .55s cubic-bezier(.2,1.4,.4,1) both;}
  .fx-emoji{font-size:64px;line-height:1;display:inline-block;animation:fxBounce 1s ease .3s both;}
  .fx-title{font-family:'Space Grotesk',sans-serif;font-size:24px;font-weight:700;margin:14px 0 6px;color:#F5A623;}
  .fx-sub{font-size:14.5px;color:#C9CEDA;line-height:1.5;}
  .fx-btn{margin-top:20px;padding:11px 26px;border:none;border-radius:10px;background:#F5A623;color:#1A1204;font-weight:700;font-size:14px;cursor:pointer;}
  .fx-canvas{position:fixed;inset:0;z-index:99998;pointer-events:none;width:100%;height:100%;}
  @keyframes fxFade{from{opacity:0}to{opacity:1}}
  @keyframes fxFadeOut{to{opacity:0}}
  @keyframes fxPop{0%{transform:scale(.6) translateY(30px);opacity:0}100%{transform:none;opacity:1}}
  @keyframes fxBounce{0%{transform:scale(0) rotate(-30deg)}60%{transform:scale(1.25) rotate(8deg)}100%{transform:scale(1) rotate(0)}}
  /* scroll reveal */
  .fx-pre{opacity:0;transform:translateY(18px);}
  .fx-in{transition:opacity .5s ease,transform .5s cubic-bezier(.2,.8,.3,1);}
  /* hover lift + glow */
  .card,.multi-card,.plan-card{transition:transform .2s ease,border-color .2s ease,box-shadow .2s ease;}
  @media (hover:hover){.card:hover,.plan-card:hover{transform:translateY(-3px);box-shadow:0 10px 30px rgba(0,0,0,.35),0 0 24px rgba(45,225,232,.12);}}
  /* confidence bars fill in */
  .conf-fill{transform-origin:left;animation:fxFill .9s cubic-bezier(.2,.8,.3,1) both;}
  @keyframes fxFill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
  /* shimmer sweep on primary buttons */
  .nav-cta,.pay-btn,.btn-gold{position:relative;overflow:hidden;}
  .nav-cta::after,.pay-btn::after{content:'';position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);transform:skewX(-20deg);animation:fxShine 3.6s ease-in-out infinite;}
  @keyframes fxShine{0%,60%{left:-60%}100%{left:130%}}
  /* locked pick gentle pulse */
  .pick-value[style*="text-dim"]{animation:fxLock 2.4s ease-in-out infinite;}
  @keyframes fxLock{0%,100%{opacity:.75}50%{opacity:1}}
  @media (prefers-reduced-motion: reduce){.nav-cta::after,.pay-btn::after,.conf-fill,.pick-value{animation:none!important}.fx-pre{opacity:1;transform:none}}
  `;
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---------- confetti ----------
  var COLORS = ['#F5A623','#2DE1E8','#3DD68C','#C084FC','#E8536B','#FFFFFF'];
  function confetti(duration){
    if(reduce) return;
    var c = document.createElement('canvas'); c.className = 'fx-canvas'; document.body.appendChild(c);
    var ctx = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, dpr = 1;
    var P = [], n = Math.min(220, Math.round(W / 4));
    function burst(x, y, count, spread){
      for(var i=0;i<count;i++){
        var a = -Math.PI/2 + (Math.random()-.5)*spread, v = 7 + Math.random()*10;
        P.push({x:x,y:y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,w:6+Math.random()*7,h:4+Math.random()*6,
          r:Math.random()*6,vr:(Math.random()-.5)*.35,c:COLORS[(Math.random()*COLORS.length)|0],life:0,round:Math.random()<.3});
      }
    }
    burst(W*.2, H*.85, n/2, 1.3); burst(W*.8, H*.85, n/2, 1.3);
    setTimeout(function(){ burst(W*.5, H*.7, n/2, 2.2); }, 350);
    var t0 = performance.now(), raf;
    (function frame(t){
      ctx.clearRect(0,0,W,H);
      for(var i=P.length-1;i>=0;i--){
        var p = P[i]; p.life++; p.vy += .28; p.vx *= .992; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        if(p.y > H + 30){ P.splice(i,1); continue; }
        ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        ctx.globalAlpha = Math.max(0, 1 - p.life/220);
        if(p.round){ ctx.beginPath(); ctx.arc(0,0,p.w/2.2,0,6.3); ctx.fill(); } else ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);
        ctx.restore();
      }
      if(P.length && t - t0 < (duration||4500)) raf = requestAnimationFrame(frame);
      else { cancelAnimationFrame(raf); c.remove(); }
    })(t0);
  }

  // ---------- celebration card ----------
  var Celebrate = {
    show: function(o){
      o = o || {};
      var ov = document.createElement('div'); ov.className = 'fx-overlay';
      ov.innerHTML = '<div class="fx-card"><div class="fx-emoji">'+(o.emoji||'🎉')+'</div>'
        + '<div class="fx-title"></div><div class="fx-sub"></div><button class="fx-btn">'+(o.button||'Awesome!')+'</button></div>';
      ov.querySelector('.fx-title').textContent = o.title || 'Success!';
      ov.querySelector('.fx-sub').textContent = o.sub || '';
      document.body.appendChild(ov);
      confetti(4500);
      try { if(navigator.vibrate) navigator.vibrate([40,30,80]); } catch(e){}
      var done = false;
      function close(){ if(done) return; done = true; ov.classList.add('out'); setTimeout(function(){ ov.remove(); }, 350); }
      ov.addEventListener('click', close);
      setTimeout(close, o.duration || 4200);
      return { close: close };
    },
    confetti: confetti
  };
  window.Celebrate = Celebrate;

  // ---------- scroll reveal ----------
  if('IntersectionObserver' in window && !reduce){
    var SEL = '.card,.multi-card,.plan-card,.leg-row,.date-group-head,.about-card,.value-card';
    var io = new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.remove('fx-pre'); io.unobserve(e.target); } });
    }, {rootMargin:'0px 0px -6% 0px', threshold:.05});
    function watch(root){
      (root.querySelectorAll ? root.querySelectorAll(SEL) : []).forEach(function(el){
        if(el.__fx) return; el.__fx = 1;
        var r = el.getBoundingClientRect();
        if(r.top < innerHeight && r.bottom > 0) return;       // already on screen: leave alone
        el.classList.add('fx-pre','fx-in'); io.observe(el);
        setTimeout(function(){ el.classList.remove('fx-pre'); }, 6000); // safety: never stay hidden
      });
    }
    function start(){
      watch(document);
      new MutationObserver(function(ms){ ms.forEach(function(m){ m.addedNodes.forEach(function(n){ if(n.nodeType===1){ if(n.matches && n.matches(SEL)) watch({querySelectorAll:function(){return [n];}}); watch(n); } }); }); })
        .observe(document.body, {childList:true, subtree:true});
    }
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }
})();

/* ===== extras: toast, countdown, count-up, flame, live unlocks ===== */
(function(){
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var st = document.createElement('style');
  st.textContent = `
  .fx-toast-wrap{position:fixed;left:14px;bottom:84px;z-index:9000;display:flex;flex-direction:column;gap:8px;pointer-events:none;max-width:calc(100vw - 28px);}
  .fx-toast{pointer-events:auto;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:12px;background:rgba(19,26,36,.96);border:1px solid rgba(61,214,140,.4);box-shadow:0 8px 28px rgba(0,0,0,.45);font-size:13px;color:#E8EAED;animation:fxToastIn .45s cubic-bezier(.2,1.2,.4,1) both;}
  .fx-toast.out{animation:fxToastOut .35s ease both;}
  .fx-toast .dot{width:8px;height:8px;border-radius:50%;background:#3DD68C;box-shadow:0 0 10px #3DD68C;animation:fxPulse 1.4s infinite;flex:0 0 8px;}
  .fx-toast small{display:block;color:#8B92A5;font-size:11px;margin-top:1px;}
  @keyframes fxToastIn{from{opacity:0;transform:translateX(-30px)}to{opacity:1;transform:none}}
  @keyframes fxToastOut{to{opacity:0;transform:translateX(-30px)}}
  @keyframes fxPulse{0%,100%{opacity:1}50%{opacity:.35}}
  .fx-countdown{margin:12px 0;padding:10px 14px;border-radius:10px;background:rgba(232,83,107,.1);border:1px solid rgba(232,83,107,.3);text-align:center;font-size:13.5px;font-weight:600;color:#F2A0AE;letter-spacing:.2px;}
  .fx-countdown b{color:#fff;font-family:'Space Grotesk',sans-serif;font-size:16px;}
  .fx-flame{display:inline-block;animation:fxFlame 1.1s ease-in-out infinite;transform-origin:50% 90%;}
  @keyframes fxFlame{0%,100%{transform:scale(1) rotate(-3deg)}50%{transform:scale(1.18) rotate(4deg)}}
  @media (prefers-reduced-motion: reduce){.fx-flame,.fx-toast .dot{animation:none}}
  `;
  document.head.appendChild(st);

  var FX = window.FX = {};

  FX.toast = function(html, ms){
    var wrap = document.querySelector('.fx-toast-wrap');
    if(!wrap){ wrap = document.createElement('div'); wrap.className = 'fx-toast-wrap'; document.body.appendChild(wrap); }
    var t = document.createElement('div'); t.className = 'fx-toast'; t.innerHTML = '<span class="dot"></span><div>' + html + '</div>';
    wrap.appendChild(t);
    setTimeout(function(){ t.classList.add('out'); setTimeout(function(){ t.remove(); }, 360); }, ms || 5200);
  };

  // number count-up. FX.countUp(el, 87, {suffix:'%'})
  FX.countUp = function(el, to, o){
    o = o || {}; var suf = o.suffix || '', pre = o.prefix || '';
    if(reduce || !isFinite(to)){ el.textContent = pre + to + suf; return; }
    var t0 = performance.now(), d = o.duration || 1100;
    (function f(t){
      var p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + Math.round(to * e) + suf;
      if(p < 1) requestAnimationFrame(f);
    })(t0);
  };

  // countdown: any element with data-countdown="<ISO time>"
  function fmt(ms){
    var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, p = function(n){ return String(n).padStart(2, '0'); };
    return (d ? d + 'd ' : '') + p(h) + 'h ' + p(m) + 'm ' + p(x) + 's';
  }
  setInterval(function(){
    document.querySelectorAll('[data-countdown]').forEach(function(el){
      var ms = new Date(el.getAttribute('data-countdown')).getTime() - Date.now();
      if(isNaN(ms)) return;
      el.innerHTML = ms > 0 ? '⏱ First kickoff in <b>' + fmt(ms) + '</b>' : '🔴 Matches are underway';
    });
  }, 1000);

  // REAL recent unlocks only (first name, from actual payments). Nothing is shown if there are none.
  FX.liveUnlocks = function(workerBase){
    try { if(sessionStorage.getItem('fxLiveShown')) return; } catch(e){}
    fetch(workerBase + '/recent-unlocks').then(function(r){ return r.json(); }).then(function(d){
      var ev = (d && d.events || []).slice(0, 3);
      if(!ev.length) return;
      try { sessionStorage.setItem('fxLiveShown', '1'); } catch(e){}
      ev.forEach(function(x, i){
        setTimeout(function(){
          var what = x.kind === 'exclusive' ? 'the VIP Golden Slip' : 'full access';
          var ago = x.minutes_ago < 60 ? x.minutes_ago + ' min ago' : Math.round(x.minutes_ago / 60) + ' hr ago';
          var name = String(x.first).replace(/[<>&"]/g, '');
          FX.toast('<b>' + name + '</b> unlocked ' + what + '<small>' + ago + '</small>');
        }, 3500 + i * 9000);
      });
    }).catch(function(){});
  };
})();

/* ---- Promo ads: non-blocking cards managed from the admin Ad Manager.
   Several live ads play one after another (a queue), once per browser
   session. The admin panel uses window.MoAd.preview() to show the real look. ---- */
(function(){
  var API = 'https://money-odds-api.arphaxad98.workers.dev';
  var onAdminPage = /^\/(admin|agents)(\.html)?\/?$/.test(location.pathname);

  var css = document.createElement('style');
  css.textContent =
    '@keyframes moAdIn{0%{opacity:0;transform:translate(-50%,40px) scale(.92)}60%{opacity:1;transform:translate(-50%,-4px) scale(1.01)}100%{opacity:1;transform:translate(-50%,0) scale(1)}}' +
    '@keyframes moAdOut{to{opacity:0;transform:translate(-50%,30px) scale(.95)}}' +
    '@keyframes moAdSpin{to{transform:rotate(360deg)}}' +
    '@keyframes moAdShine{0%{transform:translateX(-120%) skewX(-18deg)}60%,100%{transform:translateX(220%) skewX(-18deg)}}' +
    '@keyframes moAdBar{from{transform:scaleX(1)}to{transform:scaleX(0)}}' +
    '@keyframes moAdPulse{0%,100%{box-shadow:0 0 0 0 rgba(45,225,232,.45)}50%{box-shadow:0 0 0 8px rgba(45,225,232,0)}}' +
    '.moad{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:100000;width:min(420px,94vw);max-height:calc(100vh - 28px);border-radius:18px;padding:2px;overflow:hidden;animation:moAdIn .55s cubic-bezier(.2,.9,.3,1.2) both;box-shadow:0 18px 50px rgba(0,0,0,.6),0 0 28px rgba(45,225,232,.2);}' +
    '.moad.out{animation:moAdOut .35s ease-in both}' +
    '.moad::before{content:"";position:absolute;left:-50%;top:-50%;width:200%;height:200%;background:conic-gradient(from 0deg,#2DE1E8,#7C5CFF,#F5B93A,#2DE1E8);animation:moAdSpin 4s linear infinite;}' +
    '.moad-in{position:relative;background:#101722;border-radius:16px;overflow:hidden;}' +
    '.moad-media{position:relative;overflow:hidden;line-height:0;background:#000;display:flex;justify-content:center;}' +
    '.moad-media img,.moad-media video{display:block;width:100%;height:auto;max-height:60vh;object-fit:contain;}' +
    '.moad-media::after{content:"";position:absolute;top:0;left:0;width:45%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.22),transparent);animation:moAdShine 3.2s ease-in-out .6s infinite;pointer-events:none;}' +
    '.moad-cap{color:#fff;font:700 15px/1.35 system-ui,sans-serif;padding:10px 14px 4px;text-align:center;}' +
    '.moad-go{display:block;margin:8px 14px 12px;padding:10px 0;border-radius:999px;background:#2DE1E8;color:#03181a;font:700 14px system-ui,sans-serif;text-align:center;text-decoration:none;animation:moAdPulse 2s ease-in-out infinite;}' +
    '.moad-bar{height:3px;background:linear-gradient(90deg,#2DE1E8,#7C5CFF);transform-origin:left;animation:moAdBar linear forwards;}' +
    '.moad-x,.moad-snd{position:absolute;top:8px;min-width:30px;height:30px;border-radius:999px;border:none;background:rgba(0,0,0,.6);color:#fff;font:600 18px/30px system-ui,sans-serif;padding:0 8px;cursor:pointer;z-index:3;}' +
    '.moad-x{right:8px}.moad-snd{left:8px;font-size:15px}' +
    '.moad-x.lock{font-size:11px;cursor:default;opacity:.85}' +
    '.moad-count{position:absolute;bottom:8px;left:8px;z-index:3;background:rgba(0,0,0,.6);color:#fff;font:700 11px/1 system-ui,sans-serif;padding:5px 9px;border-radius:999px;display:flex;gap:6px;align-items:center;}' +
    '.moad-dots{display:flex;gap:3px}.moad-dots i{width:6px;height:6px;border-radius:50%;background:rgba(255,255,255,.35)}.moad-dots i.on{background:#2DE1E8}' +
    '.moad-tag{position:absolute;bottom:8px;right:8px;z-index:3;background:rgba(0,0,0,.6);color:#cfd8e3;font:600 10px/1 system-ui,sans-serif;padding:5px 8px;border-radius:999px;letter-spacing:.04em}' +
    '.moad-toast{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:100000;background:#101722;color:#fff;border:1px solid #2DE1E855;box-shadow:0 10px 30px rgba(0,0,0,.5);border-radius:999px;padding:9px 16px;font:600 13px system-ui,sans-serif;display:flex;gap:8px;align-items:center;animation:moAdIn .4s ease both;white-space:nowrap}' +
    '.moad-toast b{color:#2DE1E8}' +
    '@media (prefers-reduced-motion:reduce){.moad,.moad::before,.moad-media::after,.moad-go,.moad-toast{animation:none!important}.moad{opacity:1;transform:translate(-50%,0)}}';
  document.head.appendChild(css);

  // Sound effects made with the Web Audio API (no audio files needed):
  // a pop when the ad appears, a soft melody while it is live, a whoosh on exit.
  var ctx = null, loopTimer = null;
  function ac(){ try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); } catch(e){} return ctx; }
  function running(){ return !!ac() && ctx.state === 'running'; }
  function tone(freq, delay, dur, gain, type, freqEnd){
    var t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur * 0.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function popSound(){
    tone(620, 0, 0.16, 0.55, 'sine', 140);
    tone(1400, 0, 0.06, 0.3, 'triangle', 700);
    tone(1318.5, 0.10, 0.5, 0.22, 'sine');
    tone(1760, 0.18, 0.6, 0.18, 'sine');
  }
  function loopStart(){
    var notes = [523.25, 659.25, 783.99, 659.25], i = 0;
    function step(){
      if (!running()) return;
      tone(notes[i % 4], 0, 0.95, 0.13, 'sine');
      tone(notes[i % 4] / 2, 0, 0.95, 0.07, 'triangle');
      i++;
    }
    loopStop(); step(); loopTimer = setInterval(step, 1100);
  }
  function loopStop(){ if (loopTimer) { clearInterval(loopTimer); loopTimer = null; } }
  function exitSound(){
    try {
      var len = Math.floor(ctx.sampleRate * 0.35), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
      src.buffer = buf; f.type = 'bandpass'; f.Q.value = 1.2;
      f.frequency.setValueAtTime(2200, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.35);
      g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      src.connect(f); f.connect(g); g.connect(ctx.destination); src.start(t);
    } catch(e){}
    tone(987.77, 0, 0.4, 0.24, 'sine');
    tone(659.25, 0.12, 0.5, 0.24, 'sine');
    tone(440, 0.24, 0.7, 0.2, 'sine');
  }

  var userMuted = false, audioArmed = false;
  // Phones only allow sound after a tap, so prepare audio on the visitor's
  // first touch anywhere on the page. The ad chime then plays when it shows.
  function armAudio(){
    if (audioArmed) return; audioArmed = true;
    var evs = ['pointerdown', 'touchstart', 'click', 'keydown'];
    var unlock = function(){
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        var done = function(){ if (ctx.state === 'running') evs.forEach(function(e){ window.removeEventListener(e, unlock, true); }); };
        if (ctx.state !== 'running') { var p = ctx.resume(); if (p && p.then) p.then(done); } else done();
      } catch(e){}
    };
    evs.forEach(function(e){ window.addEventListener(e, unlock, true); });
  }

  // Report views/clicks to the admin Ad Manager (fire-and-forget).
  function track(id, path){
    var payload = JSON.stringify({ id: id });
    try { if (navigator.sendBeacon && navigator.sendBeacon(API + path, payload)) return; } catch(e){}
    try { fetch(API + path, { method: 'POST', body: payload, keepalive: true }).catch(function(){}); } catch(e){}
  }

  // Small pill used to tell the visitor what's coming ("3 ads coming up").
  function toast(html, secs, done){
    var t = document.createElement('div'); t.className = 'moad-toast';
    document.body.appendChild(t);
    var left = secs;
    function draw(){ t.innerHTML = html.replace('{s}', '<b>' + left + 's</b>'); }
    draw();
    var iv = setInterval(function(){
      left--;
      if (left <= 0) { clearInterval(iv); t.remove(); done && done(); } else draw();
    }, 1000);
  }

  // Shows one ad card. pos = { index, total, preview }. Calls done() when closed.
  function showAd(ad, pos, done){
    var secs = Math.max(ad.duration || 10, 3);
    var lockSecs = Math.min(Math.max(parseInt(ad.skip_after, 10) || 0, 0), secs);
    var soundOn = ad.sound !== false;
    var o = document.createElement('div'); o.className = 'moad';
    var inner = document.createElement('div'); inner.className = 'moad-in';
    var media = document.createElement('div'); media.className = 'moad-media';
    var vid = null;
    if (ad.video_url) {
      vid = document.createElement('video');
      vid.src = ad.video_url; vid.muted = !soundOn || userMuted; vid.autoplay = true; vid.loop = true; vid.playsInline = true;
      vid.setAttribute('playsinline', '');
      if (ad.image) vid.poster = ad.image;
      media.appendChild(vid);
    } else {
      var img = document.createElement('img'); img.src = ad.image; img.alt = 'Ad'; media.appendChild(img);
    }
    inner.appendChild(media);

    // "Ad 2 of 3" with progress dots, so visitors know how many are coming.
    var cnt = document.createElement('div'); cnt.className = 'moad-count';
    if (pos.total > 1) {
      var dots = '<span class="moad-dots">';
      for (var i = 0; i < pos.total; i++) dots += '<i class="' + (i <= pos.index ? 'on' : '') + '"></i>';
      cnt.innerHTML = 'Ad ' + (pos.index + 1) + ' of ' + pos.total + ' ' + dots + '</span>';
    } else cnt.textContent = pos.preview ? 'Preview' : 'Ad';
    media.appendChild(cnt);
    if (pos.total > 1 && pos.index < pos.total - 1) {
      var tag = document.createElement('div'); tag.className = 'moad-tag';
      tag.textContent = (pos.total - pos.index - 1) + ' more after this';
      media.appendChild(tag);
    }

    // Close button: locked with a countdown for the first `skip_after` seconds.
    var x = document.createElement('button'); x.className = 'moad-x'; x.setAttribute('aria-label', 'Close');
    media.appendChild(x);
    var unlocked = lockSecs <= 0;
    function drawX(left){
      if (left > 0) { x.className = 'moad-x lock'; x.textContent = 'Close in ' + left; x.disabled = true; }
      else { x.className = 'moad-x'; x.textContent = '×'; x.disabled = false; unlocked = true; }
    }
    drawX(lockSecs);
    if (!unlocked) {
      var lockLeft = lockSecs;
      var lockIv = setInterval(function(){ lockLeft--; drawX(lockLeft); if (lockLeft <= 0) clearInterval(lockIv); }, 1000);
    }

    var started = false, closed = false, hint = null;
    function startSound(){
      if (started || closed || userMuted || !running()) return false;
      started = true;
      popSound();
      if (!vid) loopStart();
      if (hint) { hint.remove(); hint = null; }
      return true;
    }
    if (soundOn) {
      var sb = document.createElement('button'); sb.className = 'moad-snd'; sb.textContent = userMuted ? '🔕' : '🔔'; sb.setAttribute('aria-label', 'Sound');
      sb.onclick = function(){
        userMuted = !userMuted; sb.textContent = userMuted ? '🔕' : '🔔';
        if (vid) vid.muted = userMuted;
        if (userMuted) { loopStop(); return; }
        var c = ac(); if (c && c.resume) c.resume().then(function(){ if (!started) startSound(); else if (!vid) loopStart(); });
      };
      media.appendChild(sb);
    }
    if (ad.caption) { var c = document.createElement('div'); c.className = 'moad-cap'; c.textContent = ad.caption; inner.appendChild(c); }
    if (ad.link) {
      var a = document.createElement('a'); a.className = 'moad-go'; a.href = ad.link; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = 'Open';
      a.addEventListener('click', function(){ if (!pos.preview) track(ad.id, '/ads-click'); });
      inner.appendChild(a);
    }
    var bar = document.createElement('div'); bar.className = 'moad-bar'; bar.style.animationDuration = secs + 's';
    inner.appendChild(bar);
    o.appendChild(inner);

    var tapEvs = ['pointerdown', 'touchstart', 'click'];
    function offTap(){ tapEvs.forEach(function(e){ window.removeEventListener(e, onFirstTap, true); }); }
    var autoTimer = null;
    function close(){
      if (closed) return; closed = true;
      clearTimeout(autoTimer); loopStop(); offTap();
      if (vid) { try { vid.pause(); } catch(e){} }
      o.classList.add('out'); setTimeout(function(){ o.remove(); done && done(); }, 380);
      if (soundOn && !userMuted) {
        var c = ac();
        if (c) { if (c.state === 'running') exitSound(); else if (c.resume) c.resume().then(function(){ if (c.state === 'running') exitSound(); }).catch(function(){}); }
      }
    }
    x.onclick = function(){ if (unlocked) close(); };

    function onFirstTap(e){
      if (e && e.target && e.target.closest && e.target.closest('.moad-snd,.moad-x')) return;
      offTap();
      if (vid && !userMuted && soundOn) { vid.muted = false; vid.play && vid.play().catch(function(){}); }
      var c = ac(); if (c && c.resume) c.resume().then(function(){ startSound(); }).catch(function(){});
    }
    document.body.appendChild(o);
    if (!pos.preview) track(ad.id, '/ads-impression');

    autoTimer = setTimeout(close, secs * 1000);
    // A video longer than "stay for" plays to the end once instead of being cut off.
    if (vid) {
      vid.addEventListener('loadedmetadata', function(){
        var len = vid.duration;
        if (isFinite(len) && len > secs) {
          vid.loop = false; secs = Math.ceil(len);
          clearTimeout(autoTimer); autoTimer = setTimeout(close, secs * 1000 + 300);
          bar.style.animation = 'none'; void bar.offsetWidth;
          bar.style.animation = ''; bar.style.animationDuration = secs + 's';
        }
      });
      vid.addEventListener('ended', function(){ if (!vid.loop) close(); });
    }

    if (soundOn) {
      if (!startSound()) {
        hint = document.createElement('div');
        hint.textContent = '🔔 Tap anywhere for sound';
        hint.style.cssText = 'text-align:center;color:#8fa3b8;font:600 11px system-ui,sans-serif;padding:0 8px 8px;';
        inner.insertBefore(hint, bar);
        tapEvs.forEach(function(e){ window.addEventListener(e, onFirstTap, true); });
      }
      if (vid) {
        var p = vid.play();
        if (p && p.catch) p.catch(function(){ vid.muted = true; vid.play().catch(function(){}); });
      }
    }
    return close;
  }

  // Used by the admin Ad Manager to preview an ad before publishing.
  var previewClose = null;
  window.MoAd = {
    preview: function(ad){
      if (previewClose) previewClose();
      if (ad.sound !== false) armAudio();
      previewClose = showAd(ad, { index: 0, total: 1, preview: true }, function(){ previewClose = null; });
    }
  };

  if (onAdminPage) return;
  try { if (sessionStorage.getItem('moAdSeen')) return; } catch(e){}

  function seenIds(){ try { return JSON.parse(sessionStorage.getItem('moAdSeenIds') || '[]'); } catch(e){ return []; } }
  function markSeen(id){ try { var s = seenIds(); s.push(id); sessionStorage.setItem('moAdSeenIds', JSON.stringify(s)); } catch(e){} }
  function markDone(){ try { sessionStorage.setItem('moAdSeen', '1'); } catch(e){} }

  fetch(API + '/ads-current').then(function(r){ return r.json(); }).then(function(d){
    var list = (d && d.ads) || (d && d.ad ? [d.ad] : []);
    var seen = seenIds();
    var perVisit = (d && d.per_visit) || 3, gap = (d && d.gap) || 3;
    // If the visitor moved page mid-queue, carry on where they left off.
    list = list.filter(function(a){ return (a.image || a.video_url) && seen.indexOf(a.id) === -1; })
               .slice(0, Math.max(perVisit - seen.length, 0));
    if (!list.length) { if (seen.length) markDone(); return; }
    if (list.some(function(a){ return a.sound !== false; })) armAudio();
    var total = list.length + seen.length, base = seen.length;

    function play(i){
      if (i >= list.length) { markDone(); return; }
      markSeen(list[i].id);
      showAd(list[i], { index: base + i, total: total }, function(){
        if (i + 1 < list.length) {
          var left = list.length - i - 1;
          toast('⏭ Next ad in {s} · ' + left + ' left', gap, function(){ play(i + 1); });
        } else markDone();
      });
    }

    var delay = list[0].show_after || 5;
    // Heads-up before the first ad when more than one is coming.
    if (total > 1 && base === 0 && delay > 3) {
      setTimeout(function(){ toast('📣 ' + total + ' ads coming up in {s}', 3, function(){ play(0); }); }, (delay - 3) * 1000);
    } else setTimeout(function(){ play(0); }, delay * 1000);
  }).catch(function(){});
})();
