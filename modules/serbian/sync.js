/* Синхронизация прогресса между устройствами через Telegram CloudStorage.
   Работает только внутри Telegram; в обычном браузере ничего не делает. */
(function(){
  var KEYS=['srpski_a1_progress_v1','srpski_a2_progress_v1','srpski_rechnik_v1','srpski_exam_v1','srpski_games_v1','srpski_games_src','srpski_games_lvl','srpski_games_glvl'];
  var META='srpski_sync_meta',CH=3000;
  var tg=window.Telegram&&window.Telegram.WebApp;
  var LS=window.localStorage,nativeSet=Storage.prototype.setItem;
  var applying=false,timers={},busy=false,status='off';
  var ok=false;
  try{ok=!!(tg&&tg.CloudStorage&&tg.initData&&(!tg.isVersionAtLeast||tg.isVersionAtLeast('6.9')));}catch(e){}

  function meta(){try{return JSON.parse(LS.getItem(META)||'{}')||{};}catch(e){return {};}}
  function saveMeta(m){applying=true;try{nativeSet.call(LS,META,JSON.stringify(m));}catch(e){}applying=false;}
  function setStatus(s){status=s;var el=document.getElementById('syncbadge');if(el){el.textContent=({off:'📱 Прогресс хранится только на этом устройстве',sync:'☁️ Синхронизирую…',ok:'☁️ Прогресс синхронизирован с Telegram',err:'⚠️ Не удалось синхронизировать — нажми, чтобы повторить'})[s]||'';}}
  window.SrpskiSync={status:function(){return status;},now:function(){return pull(true);}};
  if(!ok){document.addEventListener('DOMContentLoaded',function(){setStatus('off');});return;}

  // --- слежение за записью ---
  Storage.prototype.setItem=function(k,v){
    nativeSet.apply(this,arguments);
    if(this===LS&&!applying&&KEYS.indexOf(k)>=0){var m=meta();m[k]=Date.now();saveMeta(m);schedule(k);}
  };
  function schedule(k){clearTimeout(timers[k]);timers[k]=setTimeout(function(){push(k);},1500);}
  function flush(){Object.keys(timers).forEach(function(k){clearTimeout(timers[k]);delete timers[k];push(k);});}
  document.addEventListener('visibilitychange',function(){if(document.hidden)flush();else pull(false);});
  window.addEventListener('pagehide',flush);

  // --- облако: ключ K хранится кусками K__0..K__n-1, описание — K__m = {t,n} ---
  function cset(k,v){return new Promise(function(res,rej){tg.CloudStorage.setItem(k,v,function(e,r){e?rej(e):res(r);});});}
  function cget(keys){return new Promise(function(res,rej){tg.CloudStorage.getItems(keys,function(e,r){e?rej(e):res(r||{});});});}
  function push(k){
    var raw=LS.getItem(k);if(raw==null)return Promise.resolve();
    var t=meta()[k]||Date.now(),n=Math.ceil(raw.length/CH)||1,p=Promise.resolve();
    setStatus('sync');
    for(var i=0;i<n;i++)(function(i){p=p.then(function(){return cset(k+'__'+i,raw.slice(i*CH,(i+1)*CH));});})(i);
    return p.then(function(){return cset(k+'__m',JSON.stringify({t:t,n:n}));}).then(function(){setStatus('ok');}).catch(function(){setStatus('err');});
  }
  function fetchValue(k,n){
    var ks=[];for(var i=0;i<n;i++)ks.push(k+'__'+i);
    return cget(ks).then(function(r){var s='';for(var i=0;i<n;i++){if(r[ks[i]]==null)throw new Error('chunk');s+=r[ks[i]];}return s;});
  }

  // --- объединение при первой синхронизации: ничего не теряем ---
  function isObj(x){return x&&typeof x==='object'&&!Array.isArray(x);}
  function merge(a,b){
    if(isObj(a)&&isObj(b)){var o={},k;for(k in a)o[k]=a[k];for(k in b)o[k]=(k in a)?merge(a[k],b[k]):b[k];return o;}
    if(typeof a==='number'&&typeof b==='number')return Math.max(a,b);
    if(typeof a==='boolean'&&typeof b==='boolean')return a||b;
    if(Array.isArray(a)&&Array.isArray(b))return b.length>a.length?b:a;
    if(typeof a==='string'&&typeof b==='string')return a||b;
    return a!=null?a:b;
  }

  function apply(k,str,t){applying=true;try{nativeSet.call(LS,k,str);}catch(e){}applying=false;var m=meta();m[k]=t;saveMeta(m);}

  function pull(force){
    if(busy)return Promise.resolve();busy=true;setStatus('sync');
    return cget(KEYS.map(function(k){return k+'__m';})).then(function(R){
      var m=meta(),changed=false,p=Promise.resolve();
      KEYS.forEach(function(k){p=p.then(function(){
        var rm=null;try{rm=R[k+'__m']?JSON.parse(R[k+'__m']):null;}catch(e){}
        var local=LS.getItem(k),lt=m[k];
        if(!rm){ if(local!=null){if(!lt){m[k]=Date.now();saveMeta(m);}return push(k);} return; }
        if(local==null){return fetchValue(k,rm.n).then(function(s){apply(k,s,rm.t);changed=true;});}
        if(!lt){ // первое знакомство: объединяем
          return fetchValue(k,rm.n).then(function(s){
            var merged;try{merged=JSON.stringify(merge(JSON.parse(local),JSON.parse(s)));}catch(e){merged=rm.t>0?s:local;}
            var t=Date.now();apply(k,merged,t);if(merged!==local)changed=true;return push(k);});
        }
        if(rm.t>lt){return fetchValue(k,rm.n).then(function(s){apply(k,s,rm.t);changed=true;});}
        if(lt>rm.t){return push(k);}
      });});
      return p.then(function(){
        busy=false;setStatus('ok');
        if(changed){
          var last=+(sessionStorage.getItem('srpski_sync_rl')||0);
          if(Date.now()-last>15000){try{sessionStorage.setItem('srpski_sync_rl',String(Date.now()));}catch(e){}location.reload();}
        }
      });
    }).catch(function(){busy=false;setStatus('err');});
  }

  document.addEventListener('DOMContentLoaded',function(){
    var el=document.getElementById('syncbadge');if(el)el.addEventListener('click',function(){pull(true);});
  });
  pull(false);
})();
