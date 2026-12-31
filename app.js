'use strict';
const $=i=>document.getElementById(i),q=new URLSearchParams(location.search);
const KEY='echoInn.v3',COURSE='https://sat.cool/course/138',NEED=q.has('fast')?6:180;
// n：目前在第幾晚（0 是首頁）；done：玩完到第幾晚；其他欄位每晚重新開始
let S={n:0,i:0,seen:[],done:0,eps:{}};
try{const o=JSON.parse(localStorage[KEY]||'null');if(o)S=Object.assign(S,o);else{const v=JSON.parse(localStorage['echoInn.day1.v2']||'{}');if(v.url)S.url=v.url;S.mute=v.mute}}catch(e){}
if(S.v!==6){S.v=6;S.n=0;S.i=0} // 劇情改版後，從門口重新開始這一晚
const save=()=>{try{localStorage[KEY]=JSON.stringify(S)}catch(e){}};
const today=()=>new Date().toLocaleDateString('en-CA');
// ---------- 錄音存放 ----------
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('echoInn',1);r.onupgradeneeded=()=>r.result.createObjectStore('ep');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const dbDo=async(m,f)=>{const d=await db();try{return await new Promise((ok,no)=>{const t=d.transaction('ep',m),r=f(t.objectStore('ep'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})}finally{d.close()}};
const getEp=k=>dbDo('readonly',s=>s.get(k)).catch(()=>null);let take=null;const loadTake=async()=>take||(take=(S.rec&&await getEp('n'+S.n))||null);
// ---------- 聲音 ----------
let ac,master,wind,playing=[];
const session=t=>{try{if(navigator.audioSession)navigator.audioSession.type=t}catch(e){}}; // iPhone 靜音鍵打開時也聽得到
function audio(){if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;session('playback');ac=new A();master=ac.createGain();master.gain.value=S.mute?0:1;master.connect(ac.destination);
  wind=noise(4,true);const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=320;const g=ac.createGain();g.gain.value=.05;wind.connect(f).connect(g).connect(master);wind.start()}
  if(!document.hidden&&ac.state!=='running')ac.resume().catch(()=>{});return ac}
// 離開畫面（切到別的 App、鎖螢幕、關掉分頁）就停掉所有聲音和錄音，回來才繼續
let recStop=null;
function quiet(){if(recStop)recStop();playing.forEach(x=>{if(x.pause)x.pause()});if(window.speechSynthesis)speechSynthesis.cancel();if(ac&&ac.state!=='closed')ac.suspend().catch(()=>{})}
document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet();else if(ac)ac.resume().catch(()=>{})});
addEventListener('pagehide',quiet);addEventListener('pageshow',()=>{if(ac&&!document.hidden)ac.resume().catch(()=>{})});
function noise(sec,loop){const b=ac.createBuffer(1,ac.sampleRate*sec,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=ac.createBufferSource();s.buffer=b;s.loop=!!loop;return s}
function tone(f,t,len,vol,type='sine'){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(master);o.start(t);o.stop(t+len+.05)}
function hiss(len,vol){if(!audio())return;const n=noise(len),f=ac.createBiquadFilter(),g=ac.createGain();f.type='bandpass';f.frequency.value=1700;f.Q.value=.6;g.gain.setValueAtTime(vol,ac.currentTime);g.gain.linearRampToValueAtTime(0,ac.currentTime+len);n.connect(f).connect(g).connect(master);n.start();playing.push(n)}
function breath(){if(!audio())return;for(let i=0;i<3;i++){const t=ac.currentTime+i*1.5,n=noise(1.4),f=ac.createBiquadFilter(),g=ac.createGain();f.type='bandpass';f.frequency.value=i%2?700:950;f.Q.value=.8;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.1,t+.55);g.gain.linearRampToValueAtTime(0,t+1.3);n.connect(f).connect(g).connect(master);n.start(t);playing.push(n)}}
function drip(){if(!audio())return;[0,.5,1.3].forEach((d,i)=>tone(900-i*120,ac.currentTime+d,.12,.09))}
function chime(){if(!audio())return;[392,494,587,784].forEach((f,i)=>tone(f,ac.currentTime+i*.13,1.2,.13))}
function click(){if(audio())tone(170,ac.currentTime,.07,.2,'triangle')}
function ring(){if(!audio())return;const t=ac.currentTime;for(let i=0;i<26;i++){tone(i%2?1180:940,t+i*.045,.22,.16);tone(i%2?2360:1880,t+i*.045,.12,.05)}}
function purr(){if(!audio())return;for(let i=0;i<24;i++)tone(i%8<4?52:46,ac.currentTime+i*.055,.07,.3,'triangle')}
function hush(){said++;playing.forEach(x=>{try{x.stop?x.stop():x.pause()}catch(e){}});playing=[];if(window.speechSynthesis)speechSynthesis.cancel()}
const vid=(w,t)=>{let h=5381;for(const c of w+'|'+t)h=(h*33^c.codePointAt(0))>>>0;return h.toString(36)},clips={};
const clip=(w,t)=>{const k=vid(w,t);return clips[k]||(clips[k]=fetch('voice/'+k+'.m4a').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>ac.decodeAudioData(b)).catch(()=>{delete clips[k];return null}))};
let said=0;
async function speak(text,who){if(!audio())return;hush();const me=said,buf=await clip(CAST[who]||'you',text);if(me!==said)return;
  if(buf){const s=ac.createBufferSource();s.buffer=buf;s.connect(master);s.start();playing.push(s);return}
  if(!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.9;speechSynthesis.speak(u)}
async function plain(blob){hush();const a=new Audio(URL.createObjectURL(blob));playing.push(a);await a.play();return new Promise(r=>{a.onended=a.onpause=r})}
async function onRadio(blob,echo){ // 收音機音色；echo 時加上山谷回聲
  if(!blob||!audio())return;hush();
  let buf;try{buf=await ac.decodeAudioData(await blob.arrayBuffer())}catch(e){return plain(blob).catch(()=>{})}
  const s=ac.createBufferSource(),hp=ac.createBiquadFilter(),lp=ac.createBiquadFilter(),g=ac.createGain();s.buffer=buf;hp.type='highpass';hp.frequency.value=echo?250:420;lp.type='lowpass';lp.frequency.value=echo?1900:3000;
  let pk=0;const d=buf.getChannelData(0);for(let i=0;i<d.length;i+=7)pk=Math.max(pk,Math.abs(d[i]));g.gain.value=Math.min(8,.75/(pk||1))*(echo?.45:1);
  s.connect(hp).connect(lp).connect(g);g.connect(master);
  if(echo){const dl=ac.createDelay(2),fb=ac.createGain();dl.delayTime.value=.48;fb.gain.value=.5;g.connect(dl);dl.connect(fb).connect(dl);dl.connect(master)}else hiss(buf.duration+.8,.05);
  s.start();playing.push(s);const len=(buf.duration+(echo?1.8:.3))*1000;return new Promise(r=>setTimeout(r,len))}
// ---------- 畫面 ----------
let cam=[600,450,1],cur='';const dimTo=f=>$('stage').style.setProperty('--f',f||'none');
function place(cut){const v=$('view'),w=v.clientWidth,h=v.clientHeight;if(!w||!h)return;const k=Math.max(w/1200,h/900)*cam[2],c=(p,s,m)=>Math.min(0,Math.max(s-m*k,s/2-p*k)),st=$('stage');st.classList.toggle('cut',!!cut);st.style.transform=`translate(${c(cam[0],w,1200)}px,${c(cam[1],h,900)}px) scale(${k})`}
new ResizeObserver(()=>place(true)).observe($('view'));
function look(img,x,y,z,o={}){const first=!cur,change=img!==cur;cam=[x,y,z];if(change){const on=$('a').classList.contains('on')?'a':'b',off=on==='a'?'b':'a';$(off).src='img/'+img+'.jpg';$(off).classList.add('on');$(on).classList.remove('on');cur=img}
  place(first||(change&&o.cut!==false));dimTo(o.f);$('shade').style.opacity=o.dark||0;$('clock').classList.toggle('on',!!o.clock);$('clock').textContent=o.clock||'';
  $('view').className=[o.live&&'onair',o.sig&&'sig',/^st-/.test(img)&&'lamps',o.k203&&'k203'].filter(Boolean).join(' ')}
const IMG={1:['office','desk','notice','inn-dark','lobby-first','lobby','lobby-key','room','hall','st-empty','st-ready','st-live','inn-lit','lobby-book','lobby-radio'],2:['inn-day','lobby-plain','log','st-ready','st-live','log-new','lobby-empty'],3:['inn-day','lobby-plain','notice','st-ready','st-live','st-empty','lobby-empty','inn-203','inn-off']};
const preload=n=>{(IMG[n]||[]).forEach(x=>{new Image().src='img/'+x+'.jpg'})};
const ahead=()=>{if(!ac||!steps)return;[S.i,S.i+1].forEach(i=>(steps[i]&&steps[i].items||[]).forEach(x=>Array.isArray(x)&&clip(CAST[x[0]],x[1])))};
// ---------- 介面小工具 ----------
let run=0;const wait=ms=>new Promise(r=>setTimeout(r,ms));
function el(t,c,x){const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function btn(x,f,c='go'){const b=el('button',c,x);b.type='button';b.onclick=()=>{audio();f(b)};return b}
const add=(...e)=>{$('body').append(...e);$('panel').scrollTop=0};
const clear=()=>$('body').replaceChildren();
const focus=b=>{if(run>1)b.focus({preventScroll:true})};
const next=()=>{S.i=Math.min(S.i+1,steps.length-1);save();show()};
function narr(t){const p=el('p','n',t);add(p);return p}
const auto=(t,who)=>{if(!S.mute)speak(t,who)}; // 點到有英文的畫面就直接念
function line(en,zh,who='旅社的人'){add(el('p','who',who),el('p','en',en),el('p','zh',zh),btn('再聽一次',()=>speak(en,who),'link'));auto(en,who)}
function cont(t='繼續'){const b=btn(t,()=>{click();next()});add(b);focus(b)}
// 一場戲：每按一下多一句，前面說過的留在畫面上
function T(place,...items){const f=()=>{const id=run,log=el('div','log'),p=$('panel');let k=0;if(place)log.append(el('p','place',place));const b=btn('繼續',()=>{click();step()},'go next');add(log,b);
  const step=()=>{if(id!==run)return;if(k>=items.length)return next();log.querySelectorAll('.turn').forEach(x=>x.classList.add('old'));let label='繼續',shown=0;
   while(k<items.length){const x=items[k];if(x.cam){if(shown)break;look(...x.cam)}else if(x.fx){if(shown)break;x.fx()}else if(x.b)label=x.b;else{if(shown)break;shown=1;const t=el('div','turn');
     if(typeof x==='string')t.append(el('p','n',x));else{const[w,en,zh]=x;t.append(el('p','who'+(w[0]==='你'?' me':''),w),el('p','en',en),el('p','zh',zh),btn('再聽一次',()=>speak(en,w),'link'));auto(en,w)}
     log.append(t);if(log.children.length>1){const d=t.getBoundingClientRect().top-p.getBoundingClientRect().top;p.scrollTo({top:Math.max(0,p.scrollTop+d-96),behavior:'smooth'})}}k++}
   b.textContent=label;if(k>1)focus(b)};step()};f.items=items;return f}
const sayIt=()=>{const l=SAY[S.n][S.pick||0];if(l[0])add(el('p','en',l[0]),el('p','zh',l[1]));else narr('說一句你自己的話。')};
const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
function opts(list,f){list.forEach(([en,zh],i)=>{const b=el('button','opt');b.type='button';b.append(el('b','',en),el('span','',zh));b.onclick=()=>{audio();click();f(i)};add(b)})}

// ---------- 每晚可以說的話：[英文, 中文, 朗讀用] ----------
const SAY={
1:[["Is anyone out there? This is my first night.",'有人在嗎？這是我的第一晚。'],["Is anyone out there? I'm ＿＿＿.",'換成你現在的心情，例如 a little nervous（有點緊張）',"Is anyone out there? I'm a little nervous."],[null,'用今天課裡學到的一句，或任何你想說的話']],
2:[["This is my second night. I'm still learning.",'這是我的第二晚，我還在學。'],["Today I ＿＿＿.",'換成你今天做的事，例如 cleaned the gutter（清了水溝）、went to work（去上班）',"Today I cleaned the gutter."],[null,'用今天課裡學到的一句，或任何你想說的話']],
3:[["I'm still here. Good night, everyone.",'我還在這裡。大家晚安。'],["I'm still here. Tonight I feel ＿＿＿.",'換成你今晚的感覺，例如 tired（累）、happy（開心）',"I'm still here. Tonight I feel tired."],[null,'用今天課裡學到的一句，或任何你想說的話']]};
// ---------- 共用的步驟 ----------
function explore(){look('st-empty',600,450,1);
 const T={radio:['收音機','指針停在 97。\n\n玻璃上蒙著一層灰，\n沒有聲音。',[200,560,2],()=>hiss(2.2,.14)],phone:['電話','電話旁邊有一排小燈，\n寫著每個房間的號碼。\n\n哪個房間打來，\n哪一盞就會亮。',[130,800,2.3],click],mug:['杯子','杯子裡的咖啡，還有一點溫。\n\n可是 Nora 說，\n電台很久以前就停了。',[1000,760,2.4],null],mic:['麥克風','桌子上也積了一層灰。\n只有麥克風，擦得很乾淨。',[795,570,2.3],null]};
 const chair=()=>{clear();look('st-empty',600,560,1.25);narr('停了很多年的電台，\n今天有人來過。\n\n桌子前面，有一張空椅子。');add(btn('坐下來',()=>{click();next()}),btn('還是回房間好了',()=>{click();clear();look('st-empty',966,600,2.3);narr('你走到樓梯口。\n黑貓沒有動，只是看著你。\n\n你想起那間會議室。\n這裡沒有客戶，也沒有同事。\n而且明天早上，你就要走了。');const b=btn('走回去，坐下來',()=>{click();next()});add(b);focus(b)},'go alt'))};
 const menu=()=>{clear();const all=Object.keys(T).every(k=>S.seen.includes(k));if(all)return chair();narr('樓梯很長，每一階都很乾淨。\n\n塔頂是一間小小的播音室。\n你四處看了看。');const g=el('div','grid');Object.entries(T).forEach(([k,t])=>{g.append(btn('看看'+t[0],()=>{hush();look('st-empty',...t[2]);t[3]&&t[3]();if(!S.seen.includes(k))S.seen.push(k);save();clear();narr(t[1]);const b=btn('繼續',()=>{hush();look('st-empty',600,450,1);menu()});add(b);focus(b)},'go alt'+(S.seen.includes(k)?' seen':'')))});add(g)};menu()}
function study(){const id=run,url=()=>S.url||COURSE;const dim=p=>`brightness(${(.6+.4*p).toFixed(3)})`;look('st-ready',600,450,1,{f:dim(0)});
 const open=()=>{const a=el('a','go',S.start?'回到英文課':'打開英文課，開始暖機');a.href=url();return a};
 const skip=()=>btn('試玩用：這次先跳過上課',()=>{S.start=S.start||Date.now();S.charged='skip';save();done()},'link');
 const done=()=>{if(id!==run)return;clearInterval(tm);run++;clear();document.title='暖機完成｜回聲旅社';chime();look('st-ready',600,450,1);narr(S.charged==='skip'?'機器熱好了。':'機器熱好了。\n收音機的燈慢慢亮起來。\n\n你也學了一件小事。');add(el('p','s',S.charged==='skip'?'這次沒有上課，正式玩的時候再補。':'想繼續上課也可以，電台會等你。'));cont('準備開播')};
 let tm;
 const clock=()=>{clear();add(el('h2','','機器正在暖機'));const t=el('p','time'),bar=el('div','bar'),f=el('i');bar.append(f);t.setAttribute('aria-live','off');add(t,bar,el('p','s',S.own?'去上課吧，這裡會繼續計時。時間到了，會自動往下走。':'離開這一頁也會繼續計時。上完課按「上一頁」就會回來，沒回來的話，重新打開回聲旅社也會停在這裡。'),...(S.own?[]:[open()]),skip());
  const tick=()=>{if(id!==run)return clearInterval(tm);const u=Math.min(NEED,(Date.now()-S.start)/1000);t.textContent=mmss(Math.ceil(NEED-u));f.style.width=u/NEED*100+'%';dimTo(dim(u/NEED));if(u>=NEED){S.charged='class';save();done()}};tick();if(id===run)tm=setInterval(tick,500)};
 if(S.charged)return done();if(S.start)return clock();
 add(el('h2','','上 3 分鐘英文課'),el('p','s','趁機器暖機，學一件小事就好，一個字、一句話都算。要回來時，按手機的「上一頁」。\n進度和計時都會留著。'));const a=open();a.onclick=()=>{audio();S.start=Date.now();save();setTimeout(clock,50)};
 const d=el('details'),i=el('input');i.type='url';i.value=url();i.setAttribute('aria-label','課程網址');const m=el('p','err');m.setAttribute('aria-live','polite');i.oninput=()=>{const ok=/^https?:\/\/\S+\.\S+/i.test(i.value.trim());m.textContent=ok?'':'請貼上 http 或 https 開頭的網址。';if(ok){S.url=i.value.trim();save();a.href=S.url}};d.append(el('summary','','換一門課'),i,m);add(a,btn('我用別的 App 上課，只要計時',()=>{S.start=Date.now();S.own=1;save();clock()},'go alt'),d,skip())}
function record(){const id=run;document.title='回聲旅社｜第 '+S.n+' 晚';look('st-ready',760,560,1.5);hush();
 const L=SAY[S.n];
 let rec,stream,timer;S.pick=S.pick||0;
 const stopStream=()=>{stream&&stream.getTracks().forEach(t=>t.stop());stream=null;session('playback')};
 const pickUi=msg=>{clear();document.body.classList.add('tall');place(true);const hd=el('div','hd');hd.append(el('h2','','今晚想說什麼？'));add(hd);if(msg)add(el('p','err',msg));if(S.eps[S.n]&&!S.rec)add(el('p','s','這一晚錄過了。按「就用這一版」之後，才會換掉舊的。'));const os=L.map((l,i)=>{const b=el('button','opt');b.type='button';b.append(el('b','',l[0]||'My own words'),el('span','',l[1]));b.onclick=()=>{audio();S.pick=i;save();upd();if(l[0])auto(l[2]||l[0]);else hush()};add(b);return b});
  const ls=btn('再聽一次',()=>speak(L[S.pick][2]||L[S.pick][0]),'link'),upd=()=>{os.forEach((b,i)=>b.setAttribute('aria-pressed',i===S.pick));ls.style.visibility=L[S.pick][0]?'':'hidden'};hd.append(ls);const go=btn(msg?'再試一次':'開始錄音',start,'go rec'),no=btn(msg?'不錄音，直接說':'不錄音，我直接說出口',()=>{take=null;S.norec=true;S.rec=false;save();next()},msg?'go alt':'link mid');if(msg){const g=el('div','grid');g.append(go,no);add(g)}else add(go,no);
  upd()};
 async function start(b){hush();b.disabled=true;
  if(!navigator.mediaDevices||!window.MediaRecorder)return pickUi('這個瀏覽器不能錄音。');
  session('play-and-record');try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){return id===run&&pickUi(e.name==='NotFoundError'?'找不到麥克風。':'沒有麥克風權限。請在網址列旁允許麥克風，再試一次。')}
  if(id!==run)return stopStream();
  const ch=[];try{rec=new MediaRecorder(stream)}catch(e){stopStream();return pickUi('這個瀏覽器不能錄音。')}
  rec.ondataavailable=e=>e.data.size&&ch.push(e.data);rec.onstop=async()=>{recStop=null;clearInterval(timer);if(master)master.gain.value=S.mute?0:1;const bl=new Blob(ch,{type:rec.mimeType||'audio/webm'});stopStream();if(id!==run)return;if(bl.size<800)return pickUi('沒有錄到聲音，再試一次。');take=bl;S.norec=false;save();review()};
  clear();add(el('p','who','正在錄音'));sayIt();
  const t=el('p','time','0:00'),bar=el('div','bar'),f=el('i');t.setAttribute('aria-live','off');bar.append(f);const s=btn('說完了',()=>rec.state!=='inactive'&&rec.stop(),'go rec');add(t,bar,s);focus(s);
  let an,dt;if(ac){an=ac.createAnalyser();ac.createMediaStreamSource(stream).connect(an);dt=new Uint8Array(an.fftSize)}
  const t0=Date.now();if(master)master.gain.value=0;rec.start();recStop=()=>rec.state!=='inactive'&&rec.stop();timer=setInterval(()=>{const u=(Date.now()-t0)/1000;t.textContent=mmss(Math.floor(u));if(an){an.getByteTimeDomainData(dt);let p=0;for(const v of dt)p=Math.max(p,Math.abs(v-128));f.style.width=Math.min(100,p*2.2)+'%'}if(u>30&&rec.state!=='inactive')rec.stop()},90)}
 const review=()=>{clear();add(el('h2','','這是你的第 '+S.n+' 集'),el('p','s',S.n===1?'不用完美。這一版會留下來，以後可以回來聽自己的起點。':'不用完美，說出口就算完成。'),btn('聽聽看',()=>plain(take).catch(()=>{}),'go alt'),btn('再錄一次',()=>pickUi(),'go alt'));const b=btn('就用這一版',async b=>{b.disabled=true;hush();const ok=await dbDo('readwrite',s=>s.put(take,'n'+S.n)).then(()=>1,()=>0);S.rec=true;if(ok)S.eps[S.n]=today();save();if(id===run)next()});add(b);focus(b)};
 loadTake().then(b=>{if(id!==run)return;b?review():pickUi()})}
function echo(){const id=run;look('inn-lit',774,430,2.2,{sig:1});const p=narr('塔亮了。\n八年來的第一次。');(async()=>{await wait(2600);if(id!==run)return;look('inn-lit',640,450,1,{sig:1});if(take===null&&!S.norec)await loadTake();if(id!==run)return;if(take&&!S.norec){p.textContent='過了幾秒，山谷把你的聲音還給你。';await onRadio(take,true);if(id!==run)return;p.textContent='過了幾秒，山谷把你的聲音還給你。\n\n聽起來有點陌生。\n但那是你的聲音，你真的說出來了。'}else p.textContent='山谷很安靜。\n\n但你真的說出來了。';cont('等等看有沒有人回應')})()}
// 播出：先說固定台詞，再放玩家的錄音。劇情只回應固定台詞，不判斷錄音內容。
const air=(intro,en,zh)=>function(){const id=run;look('st-ready',600,300,1.35);narr(intro);const b=btn('按下播出鍵',()=>{clear();click();look('st-live',600,250,1.7,{live:1});line(en,zh,'你');const go=btn('繼續說',async()=>{hush();clear();look('st-live',600,450,1,{live:1});const p=narr('');await loadTake();if(id!==run)return;const has=take&&!S.norec;p.textContent=has?'你的聲音傳出去了。':'現在，把想說的話說出口。';if(has)await onRadio(take);else{sayIt();await wait(1500)}if(id!==run)return;cont()});add(go);focus(go)});add(b);focus(b)};
function finish(){const n=S.n;if(S.done<n)S.done=n;S.last=today();save();look(n===3?'inn-off':n===2?'lobby-empty':'lobby-radio',600,470,1,{f:'brightness(.55)'});add(el('h2','','第 '+n+' 晚結束'));
 loadTake().then(b=>{if(b&&!S.norec&&h.isConnected)h.after(btn('重聽今晚的節目',()=>{audio();onRadio(b)},'go alt'))});
 const h=el('p','s',n===1?'公車明天早上九點開。\n可是你有點想知道，她為什麼說自己不聽收音機。':n===2?'明天，你想問她：\n那本紀錄，為什麼只寫到一半？':'203 裡，明明沒有住人。\n\n你已經開口說了三個晚上。');add(h);
 add(btn('回到旅社門口',()=>{click();home()},'go next'))}
// ---------- 配音：每個角色一種聲音（電腦上先用 Kokoro 配好，存在 voice/） ----------
const CAST={'你':'you','你（心裡）':'you','你（小聲）':'you','Nora':'nora','旅社的人':'nora','客戶':'client','同事':'mate','紙上寫著':'eli','桌邊的小卡':'eli','小卡的背面':'eli','最後一行':'eli','門後的說明':'sign'};
// ---------- 劇情：字串是敘述，[誰, 英文, 中文] 是對話，{at} 換鏡頭，{b} 改按鈕文字 ----------
const at=(...a)=>({cam:a}),B=b=>({b}),LATE={f:'brightness(.72)'},DIM={f:'brightness(.62)'},LOW={f:'brightness(.5)'};
const nights={
1:[
T('三個星期前，會議室',at('office',600,450,1),
 '星期二晚上，公司和國外客戶開視訊會議。\n有一批貨晚到，客戶很不高興。',
 '你坐在最靠近門的位子。\n這種會議你每次都在，但從來不說話。\n\n英文信你看得懂，也會寫。\n就是開不了口。',
 at('office',600,240,2),['客戶','The order was two weeks late. Does anyone know why this happened?','這批貨晚了兩個星期。有人知道為什麼會這樣嗎？'],
 '你知道。\n排程表填錯了月份，那份表就是你做的。\n\n答案很短，你在心裡已經排好了。',
 ['你（心裡）','The schedule had the wrong month.','排程表的月份填錯了。'],B('開口回答')),
T('',at('office',600,600,1.7),
 '你張開嘴，整間會議室都看過來。\n\n一秒。兩秒。三秒。\n沒有聲音。',
 ['同事','Maybe it was the weather.','可能是天氣的關係。'],
 '旁邊的同事替你回答了。\n答錯了，可是客戶點了點頭。',
 at('office',600,240,1.7),['客戶',"The weather. Okay, let's move on.",'天氣啊。好，那我們繼續。'],
 at('office',600,450,1),'散會後，沒有人怪你。\n因為沒有人知道，你其實會。\n\n只有坐你旁邊的小林，多看了你一眼。'),
T('接下來的兩個星期',at('office',600,450,1,{f:'brightness(.45)'}),
 '那天半夜，你躺在床上，\n把那句話說了二十遍。\n每一遍都很順。',
 '從那之後，手機一跳出會議通知，\n你的胃就先縮起來。\n\n你開始找理由不開會，\n連去茶水間都會繞路。',
 '兩個星期後，你把特休加上留職停薪，\n湊了兩個月的假。\n\n主管問你要去哪裡，\n你說還沒想好。這是實話。'),
T('休假第一天',at('desk',560,450,1),
 '下午下雨，你躲進一家二手書店，\n出來時手上多了一本講夜鳥的書。\n\n你對鳥沒有興趣，\n只是那本書看起來很安靜。',
 '晚上，你在家翻到一半，\n有一張紙從書裡滑出來。',B('撿起來看'),
 at('notice',650,430,1.55),['紙上寫著','Host wanted. Echo Inn. No experience needed. Just say hello.','誠徵 host。回聲旅社。不需要經驗，只要會說 hello。'],
 '紙已經發黃，下面幾行是手寫的，\n背面還畫著一張地圖。',
 'Host，應該是在門口接待客人的人吧。\n搬搬行李，說聲歡迎光臨。\n這種英文，你會。',
 at('notice',650,580,2),'最後那一句，你看了很久。\n\nJust say hello.\n\n很久沒有人對你的要求，\n低到你覺得自己做得到。',
 '你上網查，這家旅社沒有網站，\n只查到地圖上那個小鎮，在國外的山裡，\n一天有兩班公車。',
 '你不知道這張紙是哪一年寫的，\n也不知道那裡還缺不缺人。\n\n可是你有兩個月，\n而且那裡沒有人認識你。\n說錯了，也沒有人會記得。',B('收拾行李')),
T('一個星期後，傍晚的山路',at('arrive',600,560,1.2),
 '飛機，火車，再換一班上山的公車。\n開到最後，車上只剩你一個乘客。\n\n下車時，你想跟司機說謝謝。\n「Thank you」都到嘴邊了，\n結果只點了點頭。',
 '接下來要走一段林間小路。\n你一邊走，一邊練習等一下要說的話。',
 ['你（小聲）',"Hello. I'm here about the job.",'你好，我是來應徵的。'],
 at('arrive',620,430,1.7),'練到第五遍，天快黑了。\n\n樹林中間出現幾扇亮著的窗，\n旁邊有一座塔，塔上沒有燈。',
 at('arrive',704,680,3.4),'路燈下坐著一隻黑貓。\n牠打了個呵欠，沒有讓路。\n\n你從牠旁邊繞過去，走向門口。'),
T('回聲旅社門口',at('inn-dark',650,600,3.1),
 '一位女士提著燈，正要把門鎖上。\n聽見腳步聲，她轉過身來。',
 ['旅社的人',"Sorry, we're closed for the season.",'抱歉，這一季已經休息了。'],
 '練了一路的句子，你一下子全忘了，\n只想得起最後幾個字。',
 ['你',"Oh. I'm... I'm here about the job.",'喔，我……我是來應徵的。'],
 ['旅社的人',"What job? We're not hiring.",'什麼工作？我們沒有在徵人。'],
 '你想解釋，可是「徵人啟事」的英文怎麼說？\n腦袋一片空白。\n\n你只好把那張紙拿出來。',
 ['你','But... this. It says, "Host wanted."','可是……這個。上面寫「誠徵 host」。'],
 at('inn-dark',655,590,4),'她接過去，本來只想看一眼就還你，\n卻把燈拿近，從頭又看了一次。',
 ['旅社的人','Where did you get this?','你從哪裡拿到的？'],
 '你在心裡先排了一遍，才慢慢說出來。\n她沒有催你。',
 ['你','It was in a book. An old book. I buy... I bought it last week.','夾在一本書裡，一本舊書。我上個星期買……買的。'],
 ['旅社的人','And you came all this way? For a piece of paper?','你就為了一張紙，跑這麼遠？'],
 '你指著紙上最後一行。',
 ['你','"Just say hello." I thought... I can do that.','「只要會說 hello」。我想……這個我做得到。'],
 at('inn-dark',650,600,2.6),'她沒有笑。\n\n這時，山路那頭傳來引擎聲，\n越來越遠。',
 ['你','Was that the last bus?','那是最後一班車嗎？'],
 ['旅社的人','Yes, it was.','對，是最後一班。'],
 '她看看路，又看看你的行李箱，\n嘆了一口氣，把門重新打開。',
 at('inn-dark',655,590,3.6),['旅社的人','One night. You pay like everyone else.','就一晚。房錢照算。'],B('跟她進去')),
T('旅社大廳',at('lobby-first',600,450,1),
 '門一關上，風聲就不見了。\n大廳不大，爐子燒得很旺。\n\n牆上掛著房間鑰匙，\n有一個鉤子是空的。',
 '櫃台的名牌寫著：Nora Hale。\n\n她翻開登記簿，只寫了 201，\n沒有問你的名字。',
 at('lobby',800,470,1.5),'你剛坐下，\n她就在你面前放了一碗熱湯。',
 ['你',"Oh, I didn't order this.",'喔，我沒有點這個。'],
 at('lobby',860,400,2),['Nora','Soup is included.','湯算在房錢裡。'],
 '湯很燙，你一口一口慢慢喝。\n喝到一半，才想起自己是來找工作的。\n\n你又喝了三口，才把下一句想好。',
 ['你','I can greet guests. I can... carry bags, too.','我可以接待客人。也可以……搬行李。'],
 ['Nora','What guests?','什麼客人？'],
 at('lobby',600,450,1),'你看了看四周。\n真的，除了你，只有那隻貓。',
 ['Nora',"And it's not that kind of host. Look at the picture.",'而且不是那種 host。你看紙上的圖。'],
 at('notice',640,330,2.6),['你','A house, and a chimney?','一棟房子，還有煙囪？'],
 ['Nora',"That's not a chimney. That's our radio tower.",'那不是煙囪，是我們的電台塔。'],
 ['你','So the host is...','所以這個 host 是……'],
 ['Nora','A radio host.','電台主持人。'],
 'Host 是接待客人的人，\n也是主持節目的人。\n\n你跑了這麼遠，\n原來第一個字就看錯了。',
 at('lobby',800,470,1.5),['你',"A radio host? I can't even speak in meetings.",'電台主持人？我連開會都不敢說話。'],
 at('lobby',860,400,2),['Nora',"Then it's good there's no job.",'那幸好沒有這份工作。'],
 '你分不出來，她是不是在開玩笑。',
 at('lobby',270,300,2.1),'窗外就是那座塔，黑黑的。',
 ['你','Is the station closed, too?','電台也休息了嗎？'],
 at('lobby',860,400,2),['Nora','It closed a long time ago.','很久以前就停了。'],
 '她把那張紙摺好，壓在登記簿下面，\n沒有還給你。'),
T('',at('lobby-key',900,720,1.35),
 '你喝完湯，她把一把鑰匙放在桌上。',
 ['Nora','Room 201. The bus leaves at nine.','201 號房。公車九點開。'],
 ['你','Nine in the morning?','早上九點嗎？'],
 ['Nora',"Yes. It's never late.",'對。它從來不遲到。'],
 '意思就是，明天早上，你就該走了。',
 at('lobby-key',632,370,2.5),'你拿起鑰匙，看見櫃子上有一台收音機。\n很舊，但是擦得很亮。',
 ['Nora',"That's just for decoration. I don't listen to it.",'那是擺著好看的，我不聽。'],
 '你只是看了一眼，\n什麼都還沒問。',B('上樓')),
T('201 號房，晚上',at('room',420,470,1.15),
 '房間很小，很乾淨。\n你把行李放在床邊，沒有打開。',
 at('room',975,330,2.4),['門後的說明','Front desk: dial 1. Outside line: not in service.','櫃台請撥 1。外線停用。'],
 '手機也沒有訊號。\n今天晚上，沒有人找得到你。',
 at('room',420,470,1.15,LATE),'你躺下來算了算：\n飛機、火車、公車，走了一段山路，\n換到一碗湯，和一份不存在的工作。',
 '然後你又想起那場會議。\n\n你本來以為，離得夠遠，\n就會變得敢說話。\n可是剛才在門口，第一句還是差點說不出來。',
 '後面那幾句，\n你也想了很久，還說錯了一個字。\n\n可是她等你說完了。\n你也真的說完了。',
 at('room',235,280,2.2,LATE),'窗外的塔還是黑的。\n\n你翻了個身，\n聽見門外有一聲貓叫。',B('開門看看')),
T('走廊盡頭',at('hall',640,450,1.1),
 '走廊盡頭有一扇門，沒有關好，\n被風吹得一開一合。\n\n門後是往塔上的樓梯，\n黑貓就坐在第三階。',at('hall',590,540,1.9),
 '你本來只想把門關上。\n\n可是明天早上你就要走了。\n這麼遠都來了，\n只看一眼，應該沒關係。',B('走上去')),
explore,
T('塔上，麥克風前',at('st-ready',760,560,1.5,LATE),
 '你坐下來，戴上耳機。\n只是想知道，坐在這裡是什麼感覺。',
 '機器關著，整座山這麼安靜。\n沒有人在聽，\n說一句話，應該很簡單才對。',
 at('st-ready',600,560,1.7,LOW),'你張開嘴。\n\n一秒。兩秒。三秒。\n跟那場會議一模一樣。',
 at('st-ready',600,680,1.6,LATE),'你正要摘下耳機，\n看見桌邊壓著一張小卡。',
 ['桌邊的小卡','Nervous? Learn one small thing first. Then say hello.','緊張嗎？先學一件小事，再說 hello。'],
 '和那張徵人的紙，是同一個人的字。\n\n他好像早就知道，\n會有人坐在這裡，說不出話。',
 '下面還有一行小字：\n「機器要暖機 3 分鐘，剛好。」',B('打開電源')),
study,record,
air('燈一盞一盞亮起來。\n\n你的手指放在播出鍵上，心跳很快。\n這裡不是會議室，\n沒有人在等你的答案。','...Hello?','……哈囉？'),
echo,
T('',at('st-live',600,450,1,DIM),
 '你坐在那裡，等了十分鐘。\n沒有人回應，電話也沒有響。',
 '你的手還在抖，\n可是你發現，自己在笑。\n\n三個星期前卡住的地方，\n今天往前了一點點。',B('關燈下樓')),
T('大廳，深夜',at('lobby-book',860,700,1.35,LATE),
 '你放輕腳步下樓，\n想當作什麼都沒發生。\n\n可是大廳的燈還亮著。\nNora 坐在櫃台對帳，沒有抬頭。',
 ['Nora',"The tower isn't for guests.",'塔不開放給房客。'],
 ['你',"I'm... I'm sorry. The door was open.",'對、對不起，門沒有關好。'],
 ['Nora',"I'll fix the door.",'我會把門修好。'],
 ['你','I just wanted to look.','我只是想看看。'],
 at('lobby-book',860,400,2,LATE),'她的筆停了一下。',
 ['Nora',"Tower rule. Name first. People like to know who's talking.",'塔上的規矩，先報名字。大家會想知道是誰在說話。'],
 ['你','Okay. Good night.','好。晚安。'],
 at('lobby-radio',600,450,1,LATE),'她闔上帳本，提著燈回房了。\n\n你走到樓梯口，\n才覺得哪裡怪怪的。',
 '你剛才說，你只是想看看。\n\n你沒有告訴她，\n你在塔上說了話。',
 at('lobby-radio',632,370,2.4),{fx:()=>hiss(5,.05)},'櫃子上那台「擺著好看」的收音機，\n燈還亮著。',B('第 1 晚結束')),
finish],
2:[
T('第二天早上，旅社門口',at('inn-day',600,450,1),
 '你睡得比想像中好。\n\n八點半，你拖著行李下樓，\n準備搭九點的公車。',
 '經過大廳時，你看了一眼收音機。\n燈已經關了。',
 at('inn-day',650,600,3.1),'Nora 站在門口，手上拿著那張紙，\n看起來已經站了一陣子。\n\n昨晚的事，你們誰都沒有提。',
 ['Nora','This is yours.','這是你的。'],
 ['你','Thank you.','謝謝。'],
 ['Nora','The book it was in. Do you have it with you?','夾著這張紙的那本書，你帶在身上嗎？'],
 ['你',"Yes, it's in my bag. Do you want to see it?",'有，在行李裡。你想看嗎？'],
 '你蹲下來，準備打開行李箱。',
 at('inn-day',655,590,3.6),['Nora','No.','不用。'],
 '她答得很快。\n可是你把拉鍊拉回去的時候，\n她還看著那個行李箱。'),
T('',at('inn-day',700,560,3),{fx:()=>drip()},
 '這時，屋簷嘩地潑下一灘水，\n剛好落在她的鞋上。\n\n她看看鞋子，又抬頭看看屋頂。',
 ['你','Is the roof broken?','屋頂壞了嗎？'],
 ['Nora',"It's the gutter. It's full of leaves.",'是屋簷的水溝，塞滿了葉子。'],
 '她轉過來看你，\n像在看一把不知道好不好用的工具。',
 ['Nora','Can you climb a ladder?','你會爬梯子嗎？'],
 ['你','Yes. Is that a job?','會。這算是工作嗎？'],
 ['Nora',"It's a gutter. Room and meals for four days.",'這是水溝。包吃住，四天。'],
 at('inn-day',600,520,1.4),'山路那頭傳來引擎聲。\n九點整，公車來了。',
 '上了車，你就會回到\n那個一開會就胃痛的地方。\n\n留下來，你有四天，\n和一條水溝。'),
function(){look('inn-day',600,520,1.4);narr('Nora 還在等你回答。');opts([["Okay. I'll stay.",'好，我留下來。'],['Okay. Just four days.','好，就四天。']],i=>{S.stay=i;save();clear();look('inn-day',655,590,3.2);if(i)line("That's what I said.",'我說的就是四天。','Nora');else line("For four days. Then we'll see.",'先四天，之後再說。','Nora');cont()})},
T('',at('inn-day',600,520,1.4),
 '你對司機搖了搖頭。\n公車等了一下，開走了。\n\n你第一次覺得，\n錯過一班車也可以這麼輕鬆。'),
T('白天，屋頂邊的梯子上',at('inn-day',720,520,2.6),
 '葉子比看起來多很多。\n你清了大半天，手套全黑了，\n才清完一半。',
 '有一段水管鬆了，\n你順手把它綁好。\n\nNora 站在下面看了一會兒，\n什麼都沒說，又走進去了。',
 '午餐的時候，\n你的盤子裡多了一個三明治。'),
T('傍晚，大廳',at('lobby-plain',600,450,1),
 '洗完手，你在大廳坐了一會兒。\n\n其實你整天都在想塔上的事。\n昨晚是偷偷上去的，\n今天，你想先問。',
 at('lobby-plain',800,450,1.5),['你','May I use the tower tonight?','今晚我可以用那座塔嗎？'],
 at('lobby-plain',860,400,2),['Nora','What for?','要做什麼？'],
 ['你','I want to practice speaking.','我想練習說話。'],
 ['Nora','Nobody will hear you.','不會有人聽見的。'],
 at('lobby-plain',632,370,2.4),'你看了一眼櫃子上的收音機。\n昨晚，它的燈明明是亮的。\n\n你決定先不說破。',at('lobby-plain',860,400,2),
 ['你',"That's why I'm asking.",'所以我才敢問。'],
 '她想了很久，\n久到你以為她不會回答了。',
 ['Nora',"Don't touch the red switch. And wipe your shoes.",'紅色開關別碰。還有，鞋底擦乾淨。'],
 ['你','What does the red switch do?','紅色開關是做什麼的？'],
 ['Nora','Nothing you need.','你用不到。'],
 '她轉身去添柴火。\n這就是可以的意思了。',B('擦乾淨鞋底，上塔')),
T('塔上，晚上',at('log',600,450,1,LATE),
 '昨天那杯咖啡還在原位，已經涼了。\n\n你想找一枝筆，拉開抽屜，\n發現裡面有一本手寫的節目紀錄。',
 '一天一行，寫了好多年。\n你翻到最後一頁。',
 at('log',560,440,2,LATE),['最後一行','Clear night. At the end, I','晴朗的夜晚。最後，我'],
 '日期是 11 月 14 日，八年前。\n\n前面每一行都寫得好好的，\n只有這一行，停在一半。',
 '你想不出後面本來要寫什麼。\n先把機器打開吧。\n\n塔上的規矩，先報名字。\n你還不敢說自己的，\n今晚就先報旅社的名字。',B('打開電源')),
study,record,
air('昨天你是偷偷上來的。\n今晚，你問過了。\n\n先報名字。\n這一次，你知道第一句要說什麼。','Hello. This is Echo Inn.','哈囉，這裡是回聲旅社。'),
T('',at('st-live',600,450,1,DIM),
 '還是沒有人回應，\n電話也沒有響。\n\n你看看自己的手。\n今晚，沒有抖。',
 '關機器之前，你又翻開那本紀錄。\n最後一行下面，還有很多空格。',B('拿起筆'),
 at('log-new',560,520,1.5),'你寫上今天的日期，\n還有一句：Echo Inn. Hello.\n\n這是八年來的第一行。',B('關燈下樓')),
T('大廳，深夜',at('lobby-empty',600,450,1,LATE),
 '大廳沒有人，Nora 已經回房了。\n\n收音機關著，燈沒有亮。\n也許昨晚真的是你看錯了。',
 at('lobby-empty',632,370,2.5,LATE),'你走過去，\n用手背碰了一下收音機。',
 '還是溫的。',B('第 2 晚結束')),
finish],
3:[
T('第三天下午，屋簷下',at('inn-day',720,520,2.6),
 '另外一半水溝，今天終於清完了。\n\n你爬下梯子，\nNora 從頭到尾檢查了一遍，\n然後把一樣東西放到你手上。\n是一片葉子。',
 at('inn-day',655,590,3.6),['Nora','You missed one.','你漏了一片。'],
 ['你','One leaf?','才一片葉子？'],
 ['Nora','It always starts with one.','都是從一片開始的。'],
 '她說得很認真。\n你不確定這是批評，還是玩笑。'),
T('晚餐後，大廳',at('lobby-plain',600,450,1),
 '你幫忙擦盤子，\n心裡還在想那行只寫一半的紀錄。\n\n你決定問問看。',
 at('lobby-plain',800,450,1.5),['你','I saw the logbook in the tower. Who was the last host?','我在塔上看到節目紀錄。上一個主持人是誰？'],
 at('lobby-plain',860,400,2),['Nora',"His name is on your paper. You didn't read it carefully.",'名字就在你那張紙上，是你沒看仔細。'],B('把紙拿出來看'),
 at('notice',510,650,3),'你從頭看到尾。\n\n最下面的角落，\n有一個很小的簽名：Eli。',
 at('lobby-plain',800,450,1.5),['你','Eli. So he wrote this?','Eli。所以這是他寫的？'],
 at('lobby-plain',860,400,2),['Nora',"Yes. That's his writing.",'對，是他的字。'],
 ['你','Where is he now?','他現在在哪裡？'],
 ['Nora','Not here.','不在這裡。'],
 '她把你手上的盤子拿過去，\n又擦了一遍。\n\n那個盤子，本來就是乾的。',
 '你換了一個問題。',
 ['你','May I use the tower again?','今晚我還可以用塔嗎？'],
 ['Nora','You know where the stairs are.','樓梯在哪裡，你知道的。'],B('上塔')),
T('塔上，晚上',at('st-ready',600,680,1.6,LATE),
 'Eli。\n原來那張小卡，也是他寫的。\n\n你拿起小卡，翻過來看。\n背面還有一行字。',
 ['小卡的背面',"Hello, this is Echo Inn. It's a quiet night.",'哈囉，這裡是回聲旅社。今晚很安靜。'],
 '看起來是節目的開場白。\n\n你還沒想到今晚要說什麼，\n就先借他的來用。',B('打開電源')),
study,record,
air('你把小卡靠在麥克風旁邊，\n背面朝著自己。\n\n第一句，照著念就好。',"Hello, this is Echo Inn. It's a quiet night.",'哈囉，這裡是回聲旅社。今晚很安靜。'),
T('',at('st-live',600,450,1,DIM),
 '說完了。\n\n你把推桿一支一支推回去，\n在紀錄本寫下第二行。\n時間還早，你想坐一下再下樓。',
 '爬了兩天梯子，你真的累了。\n椅子很軟，風聲很輕。\n\n只閉一下眼睛就好。',B('閉上眼睛')),
function(){look('st-empty',600,450,1,{dark:.94,clock:'02:03'});const id=run;wait(2600).then(()=>{if(id!==run)return;ring();look('st-empty',130,800,2.1,{dark:.25});narr('一陣鈴聲把你吵醒。\n\n是塔上的電話。\n三個晚上以來，它第一次響。');const b=btn('看是哪個房間打來的',()=>{click();next()});add(b);focus(b)})},
function(){look('st-empty',130,780,2.9,{k203:1,dark:.15});narr('那一排小燈，亮了一盞：203。');const id=run,b=btn('接起來',()=>{hush();clear();click();look('st-empty',130,800,2.3,{k203:1,dark:.35});line('Hello? This is Echo Inn.','喂？這裡是回聲旅社。','你');wait(3400).then(()=>{if(id!==run)return;const p=narr('沒有人說話。\n只有很輕的呼吸聲。');breath();const c=btn('不要掛斷，繼續聽',()=>{click();document.querySelectorAll('#body>:not(.n):not(.go)').forEach(x=>x.remove());p.textContent='可是，對方沒有馬上掛斷。\n\n你也沒有。\n你們就這樣，誰都沒說話。';c.textContent='繼續';c.onclick=()=>{hush();click();clear();look('st-empty',130,800,2,{dark:.45});narr('然後，喀的一聲。\n\n燈熄了，電話斷了。');cont()}});add(c);focus(c)})});add(b);focus(b)},
T('',at('lobby-empty',640,190,2.7,{f:'brightness(.5)'}),
 '你想起大廳牆上那排鑰匙。\n空的那個鉤子，就是 203。',
 at('inn-203',620,500,1.25),'你走到塔的窗邊，往下看。\n\n整棟旅社都是暗的。\n只有二樓，有一扇窗亮著。',
 at('inn-203',654,546,3),'旅社這一季已經休息了。\n除了你，沒有別的客人。',
 at('inn-off',654,546,3,{cut:false}),'你還在看的時候，\n那扇窗，暗了。',B('第 3 晚結束')),
finish]};
let steps=nights[1];
function begin(n){S={v:6,n,i:0,seen:[],done:S.done,eps:S.eps,last:S.last,url:S.url,mute:S.mute,q1:S.q1,q2:S.q2};take=null;save();preload(n);show()}
function home(){document.body.classList.remove('tall');run++;const id=run;hush();clear();S.n=0;take=null;save();document.title='回聲旅社 Echo Inn';$('day').textContent='';look(S.done?'inn-lit':'arrive',S.done?640:610,S.done?470:430,1);
 add(el('h1','','回聲旅社'),el('p','en','Echo Inn'));const d=S.done,nx=d+1;
 if(!d)add(el('p','s','一晚大約 10 分鐘，中間有 3 分鐘英文課。會用到聲音和麥克風，建議戴耳機。'),btn('開始第 1 晚',()=>{click();begin(1)}));
 else if(nx<=3){const early=S.last===today();if(early){add(el('p','s','今晚已經開口了，明天晚上再上塔吧。'),btn('試玩用：現在就看第 '+nx+' 晚',()=>{click();begin(nx)},'go alt'))}else add(el('p','s','電台還在等你。'),btn('開始第 '+nx+' 晚',()=>{click();begin(nx)}))}
 else add(el('p','s','前三晚都播完了。第 4 晚還在準備中。'));
 const box=el('div','eps');add(box);(async()=>{const list=[];for(const n of[1,2,3])if(n<=d)list.push([n,'第 '+n+' 晚',await getEp('n'+n)]);const old=await getEp('day1-v2');if(old)list.push([0,'舊版試玩的錄音',old]);if(id!==run||!list.length)return;box.append(el('h3','','你的節目'));
  list.forEach(([n,t,b])=>{const r=el('div','ep');r.append(el('span','',t));if(b)r.append(btn('聽',async x=>{if(x.textContent==='播放中')return;x.textContent='播放中';try{await onRadio(b)}finally{x.textContent='聽'}},'link'));else r.append(el('small','s','沒有錄音'));if(n)r.append(btn('再玩一次',()=>{click();begin(n)},'link'));box.append(r)})})()}
function show(){if(!nights[S.n])return home();document.body.classList.remove('tall');steps=nights[S.n];if(!(S.i>=0&&S.i<steps.length))S.i=0;run++;hush();clear();$('day').textContent='第 '+S.n+' 晚';document.title='回聲旅社｜第 '+S.n+' 晚';steps[S.i]();ahead()}
const mu=()=>{$('mute').textContent=S.mute?'聲音：關':'聲音：開';$('mute').setAttribute('aria-pressed',!!S.mute)};
// 從課程頁按上一頁回來時，馬上更新計時畫面
addEventListener('pageshow',e=>{if(e.persisted&&S.n&&steps[S.i]===study)show()});
$('mute').onclick=()=>{S.mute=!S.mute;save();mu();if(S.mute&&window.speechSynthesis)speechSynthesis.cancel();audio();if(master)master.gain.value=S.mute?0:1};
mu();if(window.speechSynthesis)speechSynthesis.getVoices();if(S.n)preload(S.n);show();
