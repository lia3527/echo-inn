'use strict';
const $=i=>document.getElementById(i);
const KEY='echoInn.v3',COURSE='https://sat.cool/course/138';
// n：目前在第幾晚（0 是首頁）；done：玩完到第幾晚；其他欄位每晚重新開始
let S={n:0,i:0,seen:[],done:0,eps:{}};
try{const o=JSON.parse(localStorage[KEY]||'null');if(o)S=Object.assign(S,o);else{const v=JSON.parse(localStorage['echoInn.day1.v2']||'{}');if(v.url)S.url=v.url;S.mute=v.mute}}catch(e){}
if(S.v!==7){S.v=7;S.n=0;S.i=0} // 劇情改版後，從門口重新開始這一晚
const save=()=>{try{localStorage[KEY]=JSON.stringify(S)}catch(e){}};
const today=()=>new Date().toLocaleDateString('en-CA');
// ---------- 錄音存放 ----------
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('echoInn',1);r.onupgradeneeded=()=>r.result.createObjectStore('ep');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const dbDo=async(m,f)=>{const d=await db();try{return await new Promise((ok,no)=>{const t=d.transaction('ep',m),r=f(t.objectStore('ep'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})}finally{d.close()}};
const getEp=k=>dbDo('readonly',s=>s.get(k)).catch(()=>null);let take=null;const loadTake=async()=>take||(take=(S.rec&&await getEp('n'+S.n))||null);
// ---------- 聲音 ----------
let ac,master,bg,wind,playing=[];
const session=t=>{try{if(navigator.audioSession)navigator.audioSession.type=t}catch(e){}}; // iPhone 靜音鍵打開時也聽得到
function audio(){if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;session('playback');ac=new A();master=ac.createGain();master.gain.value=S.mute?0:1;master.connect(ac.destination);bg=ac.createGain();bg.gain.value=S.nomusic?0:1;bg.connect(ac.destination);
  wind=noise(4,true);const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=320;const g=ac.createGain();g.gain.value=.05;wind.connect(f).connect(g).connect(bg);wind.start();music()}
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
async function speak(text,who){text=voiced(text);if(!audio())return;hush();const me=said,buf=await clip(CAST[who]||'you',text);if(me!==said)return;
  if(buf){const s=ac.createBufferSource();s.buffer=buf;s.connect(master);s.start();playing.push(s);duck(buf.duration);return}
  if(!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.9;speechSynthesis.speak(u)}
async function plain(blob){hush();const a=new Audio(URL.createObjectURL(blob));playing.push(a);duck(60);a.onpause=()=>duck(0);await a.play();return new Promise(r=>{a.onended=a.onpause=r})}
async function onRadio(blob,echo){ // 收音機音色；echo 時加上山谷回聲
  if(!blob||!audio())return;hush();
  let buf;try{buf=await ac.decodeAudioData(await blob.arrayBuffer())}catch(e){return plain(blob).catch(()=>{})}
  const s=ac.createBufferSource(),hp=ac.createBiquadFilter(),lp=ac.createBiquadFilter(),g=ac.createGain();s.buffer=buf;hp.type='highpass';hp.frequency.value=echo?250:420;lp.type='lowpass';lp.frequency.value=echo?1900:3000;
  let pk=0;const d=buf.getChannelData(0);for(let i=0;i<d.length;i+=7)pk=Math.max(pk,Math.abs(d[i]));g.gain.value=Math.min(8,.75/(pk||1))*(echo?.45:1);
  s.connect(hp).connect(lp).connect(g);g.connect(master);
  if(echo){const dl=ac.createDelay(2),fb=ac.createGain();dl.delayTime.value=.48;fb.gain.value=.5;g.connect(dl);dl.connect(fb).connect(dl);dl.connect(master)}else hiss(buf.duration+.8,.05);
  s.start();playing.push(s);duck(buf.duration+1);const len=(buf.duration+(echo?1.8:.3))*1000;return new Promise(r=>setTimeout(r,len))}
// ---------- 背景音樂：跟著場景換曲，有人說話時變小聲 ----------
const DAY=/^(inn-day|fence|bus-day|bus-box|stop-day|box-day|lobby-(day|noon|vera|okafor|alder-day|sam-day)|sign-open|notes-five|map$|postcard|desk)/,NIGHT=/^(st-|valley|lamp-night|fog|poem|tapes|weather)/,HOME=/^(inn-lit|arrive|lobby|room|bus-|book|ledger)/,DARK=/^(corr|hall|inn-203|inn-off|inn-dark|notice-back|play-1025|log|office|map-three)/;
let mus={},mwant='',mtimer=0,mnow='';
const LV={inn:1,day:1.35,tower:.85,dark:.6};
const music=()=>{if(!ac||!mwant)return;const k=S.nomusic?'':mwant;if(k===mnow)return;const old=mus[mnow];mnow=k;const t=ac.currentTime;if(old){old.g.gain.cancelScheduledValues(t);old.g.gain.setTargetAtTime(0,t,.9);const o=old;setTimeout(()=>{if(mnow!==o.k){try{o.s.stop()}catch(e){}if(mus[o.k]===o)delete mus[o.k]}},5000)}
 if(!k)return;if(mus[k]){mus[k].g.gain.cancelScheduledValues(t);mus[k].g.gain.setTargetAtTime(LV[k],t,.9);return}
 fetch('music/'+k+'.m4a').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>ac.decodeAudioData(b)).then(b=>{if(mnow!==k||mus[k])return;const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;s.loop=true;g.gain.value=0;g.gain.setTargetAtTime(LV[k],ac.currentTime,1.2);s.connect(g).connect(mbus());s.start();mus[k]={k,s,g}}).catch(()=>{if(mnow===k)mnow=''})};
let mb;const MV=.34,mbus=()=>{if(!mb){mb=ac.createGain();mb.gain.value=MV;mb.connect(bg)}return mb};
let dt_=0;const duck=sec=>{if(!mb)return;const t=ac.currentTime;mb.gain.cancelScheduledValues(t);mb.gain.setTargetAtTime(sec?MV*.4:MV,t,.15);if(sec)mb.gain.setTargetAtTime(MV,t+sec+.3,.7)};
// 鏡頭停留夠久才換曲，免得一直跳
const mood=img=>{const k=DAY.test(img)?'day':NIGHT.test(img)?'tower':DARK.test(img)?'dark':HOME.test(img)?'inn':'';if(!k)return;clearTimeout(mtimer);if(!mwant){mwant=k;return music()}if(k===mwant)return;mtimer=setTimeout(()=>{mwant=k;music()},2500)};
// ---------- 畫面 ----------
let cam=[600,450,1],cur='';const dimTo=f=>$('stage').style.setProperty('--f',f||'none');
function place(cut){const v=$('view'),w=v.clientWidth,h=v.clientHeight;if(!w||!h)return;const k=Math.max(w/1200,h/900)*cam[2],c=(p,s,m)=>Math.min(0,Math.max(s-m*k,s/2-p*k)),st=$('stage');st.classList.toggle('cut',!!cut);st.style.transform=`translate(${c(cam[0],w,1200)}px,${c(cam[1],h,900)}px) scale(${k})`}
new ResizeObserver(()=>place(true)).observe($('view'));
function look(img,x,y,z,o={}){const first=!cur,change=img!==cur;cam=[x,y,z];if(change){const on=$('a').classList.contains('on')?'a':'b',off=on==='a'?'b':'a';$(off).src='img/'+img+'.jpg';$(off).classList.add('on');$(on).classList.remove('on');cur=img}
  place(first||(change&&o.cut!==false));dimTo(o.f);$('shade').style.opacity=o.dark||0;$('clock').classList.toggle('on',!!o.clock);$('clock').textContent=o.clock||'';const sg=img==='names-20'||(img==='names-19'&&(S.signed||S.n!==29||S.i>2));$('names').hidden=img!=='ledger-name'&&!sg;$('names').classList.toggle('sg',sg);if(sg)$('names').replaceChildren(el('span','',S.name||'Host'));if(img==='ledger-name')$('names').replaceChildren(...[0,1,2,3,4,5].map(()=>el('span','',S.name||'Host')));
  mood(img);$('view').className=[o.live&&'onair',o.sig&&'sig',/^st-/.test(img)&&'lamps',o.k203&&'k203'].filter(Boolean).join(' ')}
const IMG={1:['office','desk','notice','inn-dark','lobby-first','lobby','lobby-key','room','hall','st-empty','st-ready','st-live','inn-lit','lobby-book','lobby-radio'],2:['inn-day','lobby-plain','log','st-ready','st-live','log-new','lobby-empty'],3:['inn-day','lobby-plain','notice','st-ready','st-live','st-empty','lobby-empty','inn-203','inn-off'],
4:['lobby-day','lobby-noon','corr-dark','st-empty','st-live','corr-203','st-ready'],
5:['st-empty','corr-dark','st-ready','st-live'],
6:['stop-day','bus-day','fence0','valley','valley-car','st-ready','st-live'],
7:['fence','lobby-tea','ledger','lobby-empty','ledger-name','st-ready','st-live'],
8:['bus-day','lobby-noon','lobby-day','bus-eve','postcard','lobby-day0','map','st-ready','st-live'],
9:['box-day','note-ra','lobby-tea','st-ready','valley','st-live','note-rain'],
10:['fence','bus-box','box-day','notes-five','room','valley-car','valley','lobby-plain','st-ready','st-live'],
11:['hall','weather','lobby-tea','st-ready','st-live'],
12:['fog','lobby-plain','lamp-night','inn-off','lobby-sam','st-ready','st-live'],
13:['lobby-sam-day','bus-dusk','lamp-night','st-ready','st-live'],
14:['letter','st-ready','st-live','st-empty','tapes'],
15:['play-1','hall','lobby-empty','st-ready','st-live'],
16:['lobby-day','play-static','lobby-noon','room','st-ready','st-live'],
17:['bus-box','play-928','tapes','room','lobby-plain','hall','st-ready','st-live'],
18:['bus-dusk', 'lobby-alder', 'corr-dark', 'st-ready', 'st-live'],
19:['lobby-alder-day', 'play-920', 'lobby-tea', 'st-live', 'sign-open', 'st-ready'],
20:['box-day', 'poem', 'st-live', 'valley', 'st-ready'],
21:['postcard-lin', 'lobby-day', 'st-ready', 'st-live'],
22:['room', 'book-41', 'book-stamp', 'book-last', 'lobby-empty', 'st-ready', 'st-live'],
23:['lobby-noon', 'lobby-tea', 'st-live', 'lobby-empty', 'st-ready', 'lobby-day'],
24:['lobby-day', 'lobby-okafor', 'weather-story', 'st-ready', 'st-live'],
25:['lobby-table', 'play-1012', 'lobby-tea', 'st-ready', 'st-live'],
26:['sign-open', 'lobby-june', 'st-empty', 'st-ready', 'st-live'],
27:['lobby-noon', 'lobby-vera', 'map-three', 'valley', 'st-live', 'corr-203', 'st-ready', 'lobby-plain', 'lamp-night'],
28:['lobby-june', 'st-ready', 'st-live', 'valley', 'valley-car'],
29:['box-day', 'lobby-noon', 'note-vera', 'play-1025', 'names-19', 'lobby-plain', 'st-live', 'lobby-empty', 'st-ready'],
30:['log', 'lobby-alder-day', 'names-20', 'corr-dark', 'st-live', 'valley-car', 'notice', 'notice-back', 'corr-203', 'st-ready'],
31:['hall', 'lobby-tea', 'notice-back', 'play-1025', 'st-live', 'corr-203', 'corr-dark', 'st-ready']};
const preload=n=>{(IMG[n]||[]).forEach(x=>{new Image().src='img/'+x+'.jpg'})};
const ahead=()=>{if(!ac||!steps)return;[S.i,S.i+1].forEach(i=>(steps[i]&&steps[i].items||[]).forEach(x=>Array.isArray(x)&&clip(CAST[x[0]]||'you',voiced(x[1]))))};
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
function line(en,zh,who='旅社的人'){add(el('p','who',who),el('p','en',fill(en)),el('p','zh',fill(zh)),btn('再聽一次',()=>speak(en,who),'link'));auto(en,who)}
function cont(t='繼續'){const b=btn(t,()=>{click();next()});add(b);focus(b)}
const fill=t=>t.replace(/\{name\}/g,S.name||'Host').replace('{close}',CLOSE[S.close||0][0]).replace('{closezh}',CLOSE[S.close||0][1]),voiced=t=>t.replace('{close}',CLOSE[S.close||0][0]).replace(/(My name is )?\{name\}\.? ?/g,'').trim();
// 一場戲：每按一下多一句，前面說過的留在畫面上
function T(place,...items){const f=()=>{const id=run,log=el('div','log'),p=$('panel');let k=0;if(place)log.append(el('p','place',place));const b=btn('繼續',()=>{click();step()},'go next');add(log,b);
  const step=()=>{if(id!==run)return;if(k>=items.length)return next();log.querySelectorAll('.turn').forEach(x=>x.classList.add('old'));let label='繼續',shown=0;
   while(k<items.length){const x=items[k];if(x.cam){if(shown)break;look(...x.cam)}else if(x.fx){if(shown)break;x.fx()}else if(x.b)label=x.b;else{if(shown)break;shown=1;const t=el('div','turn');
     if(typeof x==='string')t.append(el('p','n',x));else{const[w,en,zh]=x;t.append(el('p','who'+(w[0]==='你'?' me':''),w),el('p','en',fill(en)),el('p','zh',fill(zh)),btn('再聽一次',()=>speak(en,w),'link'));auto(en,w)}
     log.append(t);if(log.children.length>1){const d=t.getBoundingClientRect().top-p.getBoundingClientRect().top;p.scrollTo({top:Math.max(0,p.scrollTop+d-Math.max(8,Math.min(96,p.clientHeight-t.offsetHeight-90))),behavior:'smooth'})}}k++}
   b.textContent=label;if(k>1)focus(b)};step()};f.items=items;return f}
const sayIt=()=>{const l=SAY[S.n][S.pick||0];if(l[0])add(el('p','en',l[0]),el('p','zh',l[1]));else if(S.learn)add(el('p','en',S.learn),el('p','zh','用它說一句話，或說任何你想說的'));else narr('說一句你自己的話。')};
const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
function opts(list,f){list.forEach(([en,zh],i)=>{const b=el('button','opt');b.type='button';b.append(el('b','',fill(en)),el('span','',fill(zh)));b.onclick=()=>{audio();click();f(i)};add(b)})}

// ---------- 每晚可以說的話：[英文, 中文, 朗讀用] ----------
const SAY={
1:[["Is anyone out there? This is my first night.",'有人在嗎？這是我的第一晚。'],["Is anyone out there? I'm ＿＿＿.",'換成你現在的心情，例如 a little nervous（有點緊張）',"Is anyone out there? I'm a little nervous."],[null,'用今天課裡學到的一句，或任何你想說的話']],
2:[["This is my second night. I'm still learning.",'這是我的第二晚，我還在學。'],["Today I ＿＿＿.",'換成你今天做的事，例如 cleaned the gutter（清了水溝）、went to work（去上班）',"Today I cleaned the gutter."],[null,'用今天課裡學到的一句，或任何你想說的話']],
3:[["I'm still here. Good night, everyone.",'我還在這裡。大家晚安。'],["I'm still here. Tonight I feel ＿＿＿.",'換成你今晚的感覺，例如 tired（累）、happy（開心）',"I'm still here. Tonight I feel tired."],[null,'用今天課裡學到的一句，或任何你想說的話']],
4:[["I'm still here. I like the quiet.","我還在這裡。我喜歡這份安靜。"],["Today I ＿＿＿.","換成你今天做的事，例如 cleaned the lamps（擦了燈）","Today I cleaned the lamps."],[null,'用今天課裡學到的一句，或任何你想說的話']],
5:[["It's okay. I don't talk much, either.","沒關係，我話也不多。"],["Are you ＿＿＿?","換成你想關心對方的話，例如 okay（還好嗎）、cold（會冷嗎）","Are you okay?"],[null,'用今天課裡學到的一句，或任何你想說的話']],
6:[["I didn't get on the bus today.","我今天沒有上公車。"],["I want to say hello to ＿＿＿.","換成你想打招呼的人，例如 my friend（我的朋友）","I want to say hello to my friend."],[null,'用今天課裡學到的一句，或任何你想說的話']],
7:[["Nice to meet you. Finally.","很高興認識你們。終於。"],["People call me that because ＿＿＿.","說說你的名字怎麼來的，例如 my mother chose it（我媽媽取的）","People call me that because my mother chose it."],[null,'用今天課裡學到的一句，或任何你想說的話']],
8:[["Please write to me. Short letters are okay.","請寫信給我，短短的也可以。"],["Please tell me about your ＿＿＿.","換成你想知道的事，例如 day（你的一天）、dog（你的狗）","Please tell me about your day."],[null,'用今天課裡學到的一句，或任何你想說的話']],
9:[["Thank you for the letter. I will try to be slow.","謝謝你的信，我會試著慢一點。"],["Tonight I want to thank ＿＿＿.","換成你想謝謝的人，例如 my old teacher（以前的老師）","Tonight I want to thank my old teacher."],[null,'用今天課裡學到的一句，或任何你想說的話']],
10:[["I read it too fast. I missed one word.","我讀得太快，漏掉了一個字。"],["I made a mistake. I ＿＿＿.","說一個你的小失誤，例如 took the wrong bus（搭錯車）","I made a mistake. I took the wrong bus."],[null,'用今天課裡學到的一句，或任何你想說的話']],
11:[["That's all for tonight. Stay warm.","今晚就這樣，注意保暖。"],["Tonight, please don't forget your ＿＿＿.","換成一樣東西，例如 coat（外套）、dinner（晚餐）","Tonight, please don't forget your coat."],[null,'用今天課裡學到的一句，或任何你想說的話']],
12:[["Walk slowly. We are here all night.","慢慢走，我們整晚都在。"],["When I feel lost, I ＿＿＿.","說說你迷惘時會做的事，例如 call a friend（打給朋友）","When I feel lost, I call a friend."],[null,'用今天課裡學到的一句，或任何你想說的話']],
13:[["He ate four pieces of burnt toast. He was happy.","他吃了四片烤焦的吐司，很開心。"],["Today I met ＿＿＿. We talked about ＿＿＿.","說說你今天遇到的人，和你們聊的事","Today I met a new friend. We talked about food."],[null,'用今天課裡學到的一句，或任何你想說的話']],
14:[["Tomorrow will be sunny. The letter is from a man with forty sheep.","明天會出太陽。這封信，是一位有四十隻羊的先生寄來的。"],["First, the weather. It is ＿＿＿. Then, a story about ＿＿＿.","用兩三句話，做你自己的節目","First, the weather. It is cold. Then, a story about my cat."],[null,'用今天課裡學到的一句，或任何你想說的話']],
15:[["On my first day here, I cleaned a gutter.","我在這裡的第一天，清了水溝。"],["On my first day at ＿＿＿, I ＿＿＿.","說一個你的「第一天」，例如 work（上班）、was so nervous（好緊張）","On my first day at work, I was so nervous."],[null,'用今天課裡學到的一句，或任何你想說的話']],
16:[["It means the noise between stations. I like it.","意思是電台和電台之間的雜訊。我很喜歡。"],["I once had a ＿＿＿. Its name was ＿＿＿.","說說你養過的動物或喜歡的東西，還有它的名字","I once had a dog. Its name was Lucky."],[null,'用今天課裡學到的一句，或任何你想說的話']],
17:[["Next time, I will ask.","下一次，我會先問。"],["I'm sorry I ＿＿＿. Next time, I will ＿＿＿.","說一件你想道歉的小事，例如 was late（遲到了）","I'm sorry I was late. Next time, I will leave early."],[null,'用今天課裡學到的一句，或任何你想說的話']],
18:[["You are never too old to be a new guest.", "當新客人，永遠不嫌老。"],["I tried ＿＿＿ today. It was ＿＿＿.", "說說你今天吃了什麼，例如 noodles（麵）、very salty（很鹹）", "I tried new noodles today. It was very salty."],[null,'用今天課裡學到的一句，或任何你想說的話']],
19:[["I tried five lines today. Four of them were bad.", "我今天試了五句，四句都不好。"],["Before I sleep, I always ＿＿＿.", "說說你睡前會做的事，例如 read a little（看一點書）", "Before I sleep, I always read a little."],[null,'用今天課裡學到的一句，或任何你想說的話']],
20:[["I know how it feels to be quiet. You can write to me again.", "我懂安靜的感覺。你可以再寫信給我。"],["When I can't say something, I ＿＿＿.", "說不出口的時候，你會怎麼做？例如 write it down（寫下來）", "When I can't say something, I write it down."],[null,'用今天課裡學到的一句，或任何你想說的話']],
21:[["Thank you for the tea. And for the open window.", "謝謝你的茶，還有那扇開著的窗。"],["Good evening, ＿＿＿. I hope you are ＿＿＿.", "跟一個人打招呼，例如 Mom（媽媽）、doing well（一切都好）", "Good evening, Mom. I hope you are doing well."],[null,'用今天課裡學到的一句，或任何你想說的話']],
22:[["It was in an old book. The joke was bad, but I laughed.", "寫在一本舊書裡。笑話很爛，可是我笑了。"],["Something funny happened. ＿＿＿.", "說一件好笑的小事，例如 I wore two different socks（我穿了兩隻不同的襪子）", "Something funny happened. I wore two different socks."],[null,'用今天課裡學到的一句，或任何你想說的話']],
23:[["I'm happy for the book. And for the person who missed it.", "我替那本書高興，也替想念它的人高興。"],["I once lost my ＿＿＿. I still think about it.", "說一樣你弄丟過的東西，例如 favorite pen（最喜歡的筆）", "I once lost my favorite pen. I still think about it."],[null,'用今天課裡學到的一句，或任何你想說的話']],
24:[["Also, we met a man who can fix clocks. He says our clock is sad.", "還有，我們遇見一位會修鐘的人。他說我們的鐘很難過。"],["I'm good at ＿＿＿. People don't know that.", "說一件你擅長、別人卻不知道的事，例如 making soup（煮湯）", "I'm good at making soup. People don't know that."],[null,'用今天課裡學到的一句，或任何你想說的話']],
25:[["The heater is broken. Nobody wants to go home.", "暖氣壞了，可是沒有人想回家。"],["My favorite dinner is ＿＿＿, with ＿＿＿.", "說說你最喜歡的晚餐，和誰一起吃", "My favorite dinner is hot pot, with my family."],[null,'用今天課裡學到的一句，或任何你想說的話']],
26:[["If you're nervous, you can just sit here. That's enough.", "如果你緊張，坐在這裡就好，那樣就夠了。"],["When I was a student, I was ＿＿＿.", "說說你學生時代的樣子，例如 very shy（很害羞）", "When I was a student, I was very shy."],[null,'用今天課裡學到的一句，或任何你想說的話']],
27:[["I burned nothing today. I fixed nothing. The cat is full.", "我今天沒燒壞東西，也沒修東西。貓很飽。"],["This place makes me think of ＿＿＿.", "說一個讓你想起過去的地方或人", "This place makes me think of my grandmother."],[null,'用今天課裡學到的一句，或任何你想說的話']],
28:[["Take your time. We will wait for you.", "慢慢來，我們會等你。"],["The first time I ＿＿＿, I was scared. But I did it.", "說一件你第一次做時很害怕的事", "The first time I drove a car, I was scared. But I did it."],[null,'用今天課裡學到的一句，或任何你想說的話']],
29:[["You don't have to be brave. You only need a pen.", "你不用很勇敢，只需要一枝筆。"],["If you could call me, I would ask about ＿＿＿.", "如果能接到電話，你想問什麼？例如 your town（你的小鎮）", "If you could call me, I would ask about your town."],[null,'用今天課裡學到的一句，或任何你想說的話']],
30:[["I didn't know anyone here. Now I know twenty names.", "我本來誰都不認識。現在，我認識二十個名字。"],["A month ago, I ＿＿＿. Now, I ＿＿＿.", "說說你一個月前和現在的不同", "A month ago, I was afraid to speak. Now, I talk every night."],[null,'用今天課裡學到的一句，或任何你想說的話']],
31:[["I was sure about something. I was wrong. That can be good news.", "我本來很確定一件事，結果我錯了。那也可能是好消息。"],["I used to think ＿＿＿. Now I think ＿＿＿.", "說一個你改變過的想法", "I used to think mistakes were bad. Now I think they are normal."],[null,'用今天課裡學到的一句，或任何你想說的話']]};
// ---------- 共用的步驟 ----------
function explore(){look('st-empty',600,450,1);
 const T={radio:['收音機','指針停在 97。\n\n玻璃上蒙著一層灰，\n沒有聲音。',[200,560,2],()=>hiss(2.2,.14)],phone:['電話','電話旁邊有一排小燈，\n寫著每個房間的號碼。\n\n哪個房間打來，\n哪一盞就會亮。',[130,800,2.3],click],mug:['杯子','杯子裡的咖啡，還有一點溫。\n\n可是 Nora 說，\n電台很久以前就停了。',[1000,760,2.4],null],mic:['麥克風','桌子上也積了一層灰。\n只有麥克風，擦得很乾淨。',[795,570,2.3],null]};
 const chair=()=>{clear();look('st-empty',600,560,1.25);narr('停了很多年的電台，\n今天有人來過。\n\n桌子前面，有一張空椅子。');add(btn('坐下來',()=>{click();next()}),btn('還是回房間好了',()=>{click();clear();look('st-empty',966,600,2.3);narr('你走到樓梯口。\n黑貓沒有動，只是看著你。\n\n你想起那間會議室。\n這裡沒有客戶，也沒有同事。\n而且明天早上，你就要走了。');const b=btn('走回去，坐下來',()=>{click();next()});add(b);focus(b)},'go alt'))};
 const menu=()=>{clear();const all=Object.keys(T).every(k=>S.seen.includes(k));if(all)return chair();narr('樓梯很長，每一階都很乾淨。\n\n塔頂是一間小小的播音室。\n你四處看了看。');const g=el('div','grid');Object.entries(T).forEach(([k,t])=>{g.append(btn('看看'+t[0],()=>{hush();look('st-empty',...t[2]);t[3]&&t[3]();if(!S.seen.includes(k))S.seen.push(k);save();clear();narr(t[1]);const b=btn('繼續',()=>{hush();look('st-empty',600,450,1);menu()});add(b);focus(b)},'go alt'+(S.seen.includes(k)?' seen':'')))});add(g)};menu()}
function record(){const id=run;document.title='回聲旅社｜第 '+S.n+' 晚';look('st-ready',760,560,1.5);hush();
 const L=SAY[S.n];
 let rec,stream,timer;S.pick=S.pick||0;
 const stopStream=()=>{stream&&stream.getTracks().forEach(t=>t.stop());stream=null;session('playback')};
 const pickUi=msg=>{clear();document.body.classList.add('tall');place(true);const hd=el('div','hd');hd.append(el('h2','','今晚想說什麼？'));add(hd);if(msg)add(el('p','err',msg));if(S.eps[S.n]&&!S.rec)add(el('p','s','這一晚錄過了。按「就用這一版」之後，才會換掉舊的。'));const os=L.map((l,i)=>{const b=el('button','opt');b.type='button';b.append(el('b','',l[0]||S.learn||'My own words'),el('span','',l[0]||!S.learn?l[1]:'你今天帶回來的，用它說一句話吧'));b.onclick=()=>{audio();S.pick=i;save();upd();if(l[0])auto(l[2]||l[0]);else hush()};add(b);return b});
  const ls=btn('再聽一次',()=>speak(L[S.pick][2]||L[S.pick][0]),'link'),upd=()=>{os.forEach((b,i)=>b.setAttribute('aria-pressed',i===S.pick));ls.style.visibility=L[S.pick][0]?'':'hidden'};hd.append(ls);const go=btn(msg?'再試一次':'開始錄音',start,'go rec'),no=btn(msg?'不錄音，直接說':'不錄音，我直接說出口',()=>{take=null;S.norec=true;S.rec=false;save();next()},msg?'go alt':'link mid');if(msg){const g=el('div','grid');g.append(go,no);add(g)}else add(go,no);
  upd()};
 async function start(b){hush();b.disabled=true;
  if(!navigator.mediaDevices||!window.MediaRecorder)return pickUi('這個瀏覽器不能錄音。');
  session('play-and-record');try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){return id===run&&pickUi(e.name==='NotFoundError'?'找不到麥克風。':'沒有麥克風權限。請在網址列旁允許麥克風，再試一次。')}
  if(id!==run)return stopStream();
  const ch=[];try{rec=new MediaRecorder(stream)}catch(e){stopStream();return pickUi('這個瀏覽器不能錄音。')}
  rec.ondataavailable=e=>e.data.size&&ch.push(e.data);rec.onstop=async()=>{recStop=null;clearInterval(timer);if(master){master.gain.value=S.mute?0:1;bg.gain.value=S.nomusic?0:1}const bl=new Blob(ch,{type:rec.mimeType||'audio/webm'});stopStream();if(id!==run)return;if(bl.size<800)return pickUi('沒有錄到聲音，再試一次。');take=bl;S.norec=false;save();review()};
  clear();add(el('p','who','正在錄音'));sayIt();
  const t=el('p','time','0:00'),bar=el('div','bar'),f=el('i');t.setAttribute('aria-live','off');bar.append(f);const s=btn('說完了',()=>rec.state!=='inactive'&&rec.stop(),'go rec');add(t,bar,s);focus(s);
  let an,dt;if(ac){an=ac.createAnalyser();ac.createMediaStreamSource(stream).connect(an);dt=new Uint8Array(an.fftSize)}
  const t0=Date.now();if(master)master.gain.value=bg.gain.value=0;rec.start();recStop=()=>rec.state!=='inactive'&&rec.stop();timer=setInterval(()=>{const u=(Date.now()-t0)/1000;t.textContent=mmss(Math.floor(u));if(an){an.getByteTimeDomainData(dt);let p=0;for(const v of dt)p=Math.max(p,Math.abs(v-128));f.style.width=Math.min(100,p*2.2)+'%'}if(u>30&&rec.state!=='inactive')rec.stop()},90)}
 const review=()=>{clear();add(el('h2','','這是你的第 '+S.n+' 集'),el('p','s',S.n===1?'不用完美。這一版會留下來，以後可以回來聽自己的起點。':'不用完美，說出口就算完成。'),btn('聽聽看',()=>plain(take).catch(()=>{}),'go alt'),btn('再錄一次',()=>pickUi(),'go alt'));const b=btn('就用這一版',async b=>{b.disabled=true;hush();const ok=await dbDo('readwrite',s=>s.put(take,'n'+S.n)).then(()=>1,()=>0);S.rec=true;if(ok)S.eps[S.n]=today();save();if(id===run)next()});add(b);focus(b)};
 loadTake().then(b=>{if(id!==run)return;b?review():pickUi()})}
function echo(){const id=run;look('inn-lit',774,430,2.2,{sig:1});const p=narr('塔亮了。\n八年來的第一次。');(async()=>{await wait(2600);if(id!==run)return;look('inn-lit',640,450,1,{sig:1});if(take===null&&!S.norec)await loadTake();if(id!==run)return;if(take&&!S.norec){p.textContent='過了幾秒，山谷把你的聲音還給你。';await onRadio(take,true);if(id!==run)return;p.textContent='過了幾秒，山谷把你的聲音還給你。\n\n聽起來有點陌生。\n但那是你的聲音，你真的說出來了。'}else p.textContent='山谷很安靜。\n\n但你真的說出來了。';cont('等等看有沒有人回應')})()}
// 播出：先說固定台詞，再放玩家的錄音。劇情只回應固定台詞，不判斷錄音內容。
const air=(intro,en,zh)=>{const f=function(){const id=run;look('st-ready',600,300,1.35);narr(intro);const b=btn('按下播出鍵',()=>{clear();click();look('st-live',600,250,1.7,{live:1});line(en,zh,'你');const go=btn('繼續說',async()=>{hush();clear();look('st-live',600,450,1,{live:1});const p=narr('');await loadTake();if(id!==run)return;const has=take&&!S.norec;p.textContent=has?'你的聲音傳出去了。':'現在，把想說的話說出口。';if(has)await onRadio(take);else{sayIt();await wait(1500)}if(id!==run)return;cont()});add(go);focus(go)});add(b);focus(b)};f.items=[['你',en,zh]];return f};
function finish(){const n=S.n,peek=n>S.done+1;if(S.done<n&&!peek)S.done=n;if(!peek)S.last=today();if(S.marks)delete S.marks[n];save();look(END[n][0],600,470,1,{f:'brightness(.55)'});add(el('h2','','第 '+n+' 晚結束'));
 loadTake().then(b=>{if(b&&!S.norec&&h.isConnected)h.after(btn('重聽今晚的節目',()=>{audio();onRadio(b)},'go alt'))});
 const h=el('p','s',peek?'這是偷看，所以進度沒有往前。\n第 '+(S.done+1)+' 晚還在等你。':END[n][1]);if(S.learn)add(el('p','s','今天帶回來的：'+S.learn));add(h);
 add(btn('回到旅社門口',()=>{click();home()},'go next'))}
const beep=(f,d,len,vol,type)=>{if(audio())tone(f,ac.currentTime+d,len,vol,type)};
// ---------- 去上英文課，再回來（不計時） ----------
const klass=(cam,why,back)=>{const f=function(){const id=run,url=()=>S.url||COURSE;document.body.classList.add('tall');place(true);look(...cam);
 const link=(t,c)=>{const a=el('a',c,t);a.href=url();return a};
 const home2=()=>{if(id!==run)return;clear();narr(back);const l=el('label','q','今天帶了什麼回來？'),i=el('input');i.id='learn';l.htmlFor='learn';i.type='text';i.maxLength=120;i.autocapitalize='off';i.placeholder='一個字或一句英文，不寫也可以';i.value=S.learn||'';i.oninput=()=>{S.learn=i.value;save()};
  const again=link('回去再上一點','link');again.id='course';add(l,i,again);const b=btn('我上完了',()=>{click();S.learn=i.value.trim();if(S.learn){S.words=S.words||{};S.words[S.n]=S.learn}next()});add(b)};
 if(S.went)return home2();
 narr(why);const a=link('去上英文課','go stick');a.id='course';a.onclick=()=>{audio();S.went=1;save();setTimeout(home2,900)};
 add(a,el('p','s sp','不計時，上多久都可以。上完按手機的「上一頁」，就會回到這裡。'),btn('我用別的 App 上課',()=>{click();S.went=1;save();home2()},'go alt'),btn('換一門課',settings,'link'),btn('今天先不上課',()=>{click();next()},'link'))};f.klass=1;return f};
// ---------- 其他玩法 ----------
const linesOf=x=>x.flatMap(y=>Array.isArray(y)?[y]:[]);
const tell=([w,en,zh])=>add(el('p','who'+(w[0]==='你'?' me':''),w),el('p','en',fill(en)),el('p','zh',fill(zh)));
// 聽聽看：先不給字幕，聽出缺的那個字
const hear=o=>{const f=function(){const id=run,[w,en,zh]=o.line;document.body.classList.add('tall');place(true);look(...o.cam);if(o.fx)o.fx();let miss=0,over=0;const ui=msg=>{clear();narr(msg||o.intro);add(el('p','who',w),el('p','en',o.show));
  add(btn('再聽一次',()=>{speak(en,w);hiss(3,.05)},'link'));o.opts.forEach((t,i)=>{const b=el('button','opt one');b.type='button';b.append(el('b','',t));b.onclick=()=>{audio();click();if(i===o.ok)return done(o.right);miss++;miss>1?done('你又聽了一次，這次聽清楚了。'):ui(o.wrong)};add(b)});
  add(btn('聽不到聲音，直接看文字',()=>done(o.right),'link mid'))};
  const done=t=>{if(id!==run)return;over=1;hush();clear();tell(o.line);add(btn('再聽一次',()=>speak(en,w),'link'));narr(t);cont();auto(en,w)};
  ui();if(!S.mute){wait(500).then(()=>{if(id===run&&!over&&!miss){speak(en,w);hiss(3.2,.05)}})}};f.items=[o.line];return f};

// 選一句回答，對方的反應會不同
const pick=(cam,ask,...list)=>{const f=function(){look(...cam);if(Array.isArray(ask)){tell(ask);add(btn('再聽一次',()=>speak(ask[1],ask[0]),'link'));auto(ask[1],ask[0])}else narr(ask);
  opts(list.map(l=>[l[0],l[1]]),i=>{S.ans=S.ans||{};S.ans[S.i]=i;save();clear();T('',['你',list[i][0],list[i][1]],...list[i].slice(2))()})};f.items=[...(Array.isArray(ask)?[ask]:[]),...list.flatMap(l=>[['你',l[0],l[1]],...linesOf(l.slice(2))])];return f};
// 找東西：看懂英文，才知道去哪裡找
const find=(cam,intro,clue,...spots)=>{const f=function(){const ui=msg=>{clear();look(...cam);narr(msg||intro);add(el('p','who',clue[0]),el('p','en',clue[1]));const z=btn('看中文',()=>{const p=el('p','zh',clue[2]);z.replaceWith(p)},'link');add(z);const g=el('div','grid');
   spots.forEach(([t,c,text,ok])=>g.append(btn(t,()=>{hush();click();look(...c);clear();narr(text);if(ok)cont();else{const b=btn('再找找看',()=>ui('不是這裡。再看一次那句話。'));add(b);focus(b)}},'go alt')));add(g)};ui();auto(clue[1],clue[0])};f.items=[clue];return f};
// 排節目：照自己喜歡的順序點
const order=(cam,intro,parts,after)=>{const f=function(){look(...cam);const got=[];const ui=()=>{clear();narr(got.length?'節目單：'+got.map((i,k)=>(k+1)+'. '+parts[i][0]).join('　'):intro);
   if(got.length)tell(['你',parts[got[got.length-1]][1],parts[got[got.length-1]][2]]);
   if(got.length===parts.length){S.order=got;save();add(el('p','s',after));return cont('就照這個順序')}
   parts.forEach((p,i)=>{if(!got.includes(i))add(btn(p[0],()=>{got.push(i);ui();auto(p[1],'你')},'go alt'))})};ui()};f.items=parts.map(p=>['你',p[1],p[2]]);return f};
// 輸入名字
function askName(){look('ledger',560,420,1.5);tell(['Nora','What do I write here?','這裡要寫什麼？']);auto('What do I write here?','Nora');const l=el('label','q','你想讓這裡的人怎麼叫你？'),i=el('input');i.id='nm';l.htmlFor='nm';i.type='text';i.maxLength=20;i.placeholder='英文名字或小名';i.value=S.name||'';add(l,i,btn('告訴她',()=>{click();S.name=i.value.trim()||'Host';save();next()}))}
askName.items=[['Nora','What do I write here?','這裡要寫什麼？']];
// ---------- 配音：每個角色一種聲音（電腦上先用 Kokoro 配好，存在 voice/） ----------
const CAST={'你':'you','你（心裡）':'you','你（小聲）':'you','Nora':'nora','旅社的人':'nora','客戶':'client','同事':'mate','紙上寫著':'eli','桌邊的小卡':'eli','小卡的背面':'eli','最後一行':'eli','門後的說明':'sign','Ben':'ben','Ben 的紙條':'ben','天氣紙條':'ben','Sam':'sam','Eli（錄音帶）':'eli','小標籤':'eli','盒蓋上的字':'eli','你（錄音）':'you','Nora 的字條':'nora','天氣卡':'sign','R.A. 的紙條':'ra','Mrs. Alder':'ra','Mr. Okafor':'okafor','June':'june','沒有名字的詩':'june','Vera':'vera','Vera 的紙條':'vera','錄音帶裡的女人':'vera','書邊的小字':'eli','聽眾甲':'l1','聽眾乙':'l2','聽眾丙':'l3'};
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
 '下面還有一行小字：\n「去學一句，再回來。我們等你。」',B('打開電源')),
klass(['st-ready',600,450,1],'燈一盞一盞亮起來，\n機器發出很輕的嗡嗡聲。\n\n小卡上說，先學一件小事。\n一個字、一句話都算。','你回到塔上。\n\n機器還亮著，椅子還是空的。\n小卡沒有騙你，它們真的在等。'),
record,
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
klass(['log',560,440,1.6,LATE],'旅社的名字，你會說了。\n\n可是說完名字之後呢？\n你想先去找一句，\n今天能用的話。','紀錄本還攤在桌上，\n停在寫了一半的那一行。\n\n你把它輕輕推到旁邊，\n拉近麥克風。'),
record,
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
klass(['st-ready',600,680,1.6,LATE],'開場白是借來的。\n\n至少後面那一句，\n你想用自己學來的。','你把學到的東西，\n在心裡又唸了一遍。\n\n小卡還立在桌邊，\n像在等你開始。'),
record,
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
// ---------- 第 4–17 晚 ----------
const ND=()=>at('lobby-day',860,400,2),YD=()=>at('lobby-day',760,450,1.5),NP=()=>at('lobby-plain',860,400,2),YP=()=>at('lobby-plain',760,450,1.5),WIDE=x=>at(x,600,450,1);
Object.assign(nights,{
4:[
T('第四天早上，大廳',at('lobby-day',640,760,2.2),
 '桌上有兩片吐司。\n黑的。',
 ND(),['Nora','Eat the middle part.','吃中間就好。'],
 '她做什麼都很準，\n這是你第一次看她把東西烤焦。\n\n她的眼睛有點紅，像沒睡好。',
 YD(),['你','The phone rang last night. At two in the morning.','昨天晚上電話響了。半夜兩點。'],
 ND(),'她倒茶的手，停了一下。',
 ['Nora','Which room?','哪個房間？'],['你','203. Is someone in 203?','203。203 有住人嗎？'],
 ['Nora','No. Old wires. They ring sometimes.','沒有。舊線路，有時候會響。'],
 '你想起那扇亮著、又暗掉的窗。\n舊線路，會自己關燈嗎？'),
pick(['lobby-day',860,400,2],'你要說出來嗎？',
 ['I saw a light in the window.','我看到窗戶有燈光。',['Nora','The moon does that.','月亮照的。'],'昨晚的月亮，在旅社的另一邊。\n\n你沒有再說下去。\n她也沒有看你。'],
 ['Old wires. I see.','舊線路，原來如此。',['Nora','Good.','很好。'],'她答得太快了。\n\n而且，她沒有問你\n電話接起來之後，聽見了什麼。']),
T('',ND(),['Nora','The lamps upstairs are dirty. You can clean them today.','樓上的燈髒了，你今天可以擦一擦。'],
 ['你','All of them?','全部嗎？'],
 ['Nora','Not the end of the hall.','走廊盡頭不用。'],
 '走廊盡頭，就是 203。',
 '她留了一張字條，\n就去後面劈柴了。',B('看字條')),
find(['lobby-noon',600,450,1],'擦燈要用的布和油，在哪裡？',['Nora 的字條','The cloth is on the shelf, under the radio.','布在架子上，收音機的下面。'],
 ['窗邊的椅子',['lobby-noon',252,650,2.6],'椅子上只有黑貓。\n牠壓著自己的尾巴，完全沒有要讓開。'],
 ['收音機下面',['lobby-noon',632,520,2.4],'布就摺在書的旁邊，\n還有一小罐油。\n\n你順手摸了一下收音機。\n上面一點灰塵都沒有。',1],
 ['爐子旁邊',['lobby-noon',1090,560,2.2],'爐子旁邊只有柴火，\n還有一個烤焦過很多次的烤盤。'],
 ['鑰匙板',['lobby-noon',634,180,2.6],'201 在你身上。\n202 和 204 掛得好好的。\n\n203 的鉤子，還是空的。']),
klass(['corr-dark',378,330,1.8],'你把二樓的燈罩一個一個拆下來。\n玻璃還很燙，要等它放涼才能擦。\n\n走廊很安靜。\n等的時候，剛好可以學一點東西。','燈罩涼了。\n\n你把它們一個一個擦亮，\n走廊比早上亮了很多。'),
T('走廊盡頭',WIDE('corr-dark'),
 '擦到最後一盞，你站在 203 前面。\n\n門關著，門縫下面是暗的。\n黑貓坐在門口，像在等人開門。',
 at('corr-dark',710,440,3),'門把很亮。\n\n別的房間，門把都有一層薄薄的灰。\n只有這一個沒有。',B('上塔')),
T('塔上，晚上',at('st-empty',700,560,2.6),
 '第一晚那個咖啡杯，\n今天是乾淨的，倒扣在盤子上。\n\n你今天沒有洗杯子。',
 '有人在你來之前上來過。\n擦乾淨，擺好，然後離開。',B('坐到麥克風前')),
record,
air('你不知道那個人是誰。\n\n不過今晚，你想讓那個人知道，\n你還在這裡。',"This is Echo Inn. I'm still here.",'這裡是回聲旅社。我還在這裡。'),
T('',at('st-live',600,450,1,DIM),'你關掉機器，下樓。\n\n經過二樓的時候，\n你往走廊盡頭看了一眼。',WIDE('corr-203'),'門縫下面，有一條光。',B('第 4 晚結束')),
finish],
5:[
T('第五天深夜，塔上',at('st-empty',130,800,2.1,LATE),
 '今晚你不是來做節目的。\n\n你坐在電話前面，\n已經看了它十分鐘。',
 '白天你劈了一整天的柴，\n心裡都是同一個問題：\n\n如果 203 可以打過來，\n那你也可以打過去。',B('拿起話筒')),
klass(['st-empty',130,800,2.3,{f:'brightness(.7)'}],'可是接通以後，要說什麼？\n\n你把話筒放回去。\n在打這通電話之前，\n你想先學一句能用的話。','你在心裡把要說的話排了一遍。\n\n這一次，你準備好了。'),
function(){look('st-empty',130,800,2.3,{dark:.15});narr('話筒裡是嗡嗡的長音。\n\n你要撥哪一間？');const g=el('div','grid');[201,202,203,204].forEach(n=>g.append(btn(String(n),()=>{click();const p=document.querySelector('#body .n');if(n===203)return next();p.textContent=n===201?'201 是你自己的房間。\n電話在樓下空空地響。\n\n不是這一間。':n+' 響了很久，沒有人接。\n\n不是這一間。'},'go alt')));add(g)},
function(){look('st-empty',130,780,2.9,{k203:1,dark:.2});const p=narr('嘟。'),id=run;beep(420,0,1,.1);(async()=>{await wait(1700);if(id!==run)return;p.textContent='嘟。\n\n嘟。';beep(420,0,1,.1);await wait(1700);if(id!==run)return;p.textContent='嘟。\n\n嘟。\n\n喀。有人接起來了。';click();await wait(900);if(id!==run)return;breath();cont('先不要出聲')})()},
T('',at('st-empty',130,780,2.9,{k203:1,dark:.2}),'沒有人說話。\n\n只有呼吸聲，很輕，很慢，\n跟第三晚一模一樣。',
 '你想起自己在會議室裡，\n張開嘴，沒有聲音的那三秒。\n\n也許電話那頭的人，\n也是這樣。',B('換你說')),
record,
function(){const id=run;look('st-empty',130,800,2.3,{k203:1,dark:.2});line("Hello. You don't have to answer.",'哈囉。你不用回答。','你');const b=btn('繼續說',async()=>{hush();clear();const p=narr('');await loadTake();if(id!==run)return;const has=take&&!S.norec;p.textContent=has?'你對著話筒，把想說的話說完。':'對著話筒，把想說的話說出口。';if(has)await onRadio(take);else{sayIt();await wait(1500)}if(id===run)cont()});add(b)},
T('',at('st-empty',130,800,2.3,{k203:1,dark:.2}),'對方沒有出聲。\n可是，也沒有掛斷。',{fx:()=>breath()},
 '過了很久，話筒那頭，\n很輕很輕地，喀了一聲。\n\n像是有人小心地把電話放好，\n怕吵到你。',B('下樓去看')),
T('二樓走廊',WIDE('corr-dark'),
 '從塔上走下來，要兩分鐘。\n\n你到的時候，走廊沒有人，\n203 的門鎖著，門縫是暗的。',
 at('corr-dark',600,800,2.6),'只有黑貓坐在門口，看著你。',
 ['你',"You know, don't you?",'你知道，對吧？'],
 '牠打了一個很大的呵欠。',B('第 5 晚結束')),
finish],
6:[
T('第六天早上，公車站',WIDE('stop-day'),
 '說好的四天到了。\n\n水溝清完了，燈擦亮了，柴也劈好了。',
 '沒有人叫你走，\n也沒有人叫你留下來。',
 '你把行李拖到站牌。\n今天早上 Nora 只說了一句：',
 ['Nora',"The bus is never late.",'公車從來不遲到。'],
 at('stop-day',400,560,2),'九點過三分。\n公車還沒來。'),
klass(['stop-day',330,560,1.7],'九點十分，還是沒來。\n\n站牌旁邊有一張長椅。\n你坐下來，拿出手機，\n反正也只能等。','遠遠地，你聽見引擎聲。\n\n遲到的公車，終於來了。'),
T('',at('bus-day',580,650,2.4),'車門打開。\n司機是個圓臉的男人，滿頭是汗。',
 ['Ben','Sorry, sorry! Sheep on the road. Forty sheep!','抱歉抱歉！路上有羊，四十隻！'],
 '你本來想點點頭就好，\n像第一天下車的時候那樣。\n\n可是這一次，話自己跑出來了。',
 ['你',"Good morning. That's a lot of sheep.",'早安。羊還真多。'],
 '司機突然不動了。'),
hear({cam:['bus-day',540,660,3],intro:'車上的收音機沙沙響著，\n他的聲音混在裡面。你只聽到一半。',line:['Ben','Wait. Say that again. I know your voice!','等等，再說一次。我認得你的聲音！'],show:'Wait. Say that again. I know your ＿＿＿!',opts:['voice','boys','bus'],ok:0,wrong:'好像不是。\n他一邊說，一邊指著自己的耳朵。',right:'你站在車門口，不知道該說什麼。\n\n從來沒有人，是先認得你的聲音。'}),
T('',at('bus-day',540,660,3),['Ben',"Echo Inn! You're the one on the radio!",'回聲旅社！你就是收音機裡的那個人！'],
 ['你','You... heard me?','你……有聽到我？'],
 ['Ben','Every night! The first night, I almost hit a sheep!','每天晚上！第一晚我差點撞到羊！'],
 '你的臉一下子熱了起來。\n\n原來山谷裡，真的有人在聽。',
 ['Ben',"Eight years, nothing. Then one night: \"Hello?\" I cried a little.",'八年沒聲音，那晚突然「哈囉？」我還哭了一下。'],
 ['你','Did you know Eli?','你認識 Eli 嗎？'],
 '他的笑，停了一下。',
 ['Ben','Ask Nora.','去問 Nora 吧。'],
 '然後他看看你的行李，\n又看看你。',
 ['Ben','So... are you getting on?','所以……你要上車嗎？']),
T('',at('fence0',655,640,2.4),'你回過頭。\n\nNora 站在旅社門口，\n手上拿著一把油漆刷。\n她好像已經站了一陣子。',
 ['Nora',"The fence won't paint itself.",'圍欄不會自己上漆。']),
pick(['fence0',655,640,2.4],'車門開著。公車在等你。\n你已經知道答案了，只是要怎麼說？',
 ['I can paint.','我會刷油漆。',['Nora','We will see.','看了才知道。'],'你把行李拎下車。\nBen 在後面按了兩聲喇叭。'],
 ['Is that a job?','這是工作嗎？',['Nora',"It's a fence.",'這是圍欄。'],'跟第二天一模一樣的語氣。\n\n你忍住笑，把行李拎下車。']),
T('',at('fence0',600,450,1),['Nora','Same deal. One week at a time.','條件一樣。一週一週算。'],
 ['你','Okay. One week.','好，一週。'],
 '她把刷子交給你，走了兩步，\n又停下來。',
 ['Nora','He was late today. That never happens.','他今天遲到了。從來沒有過。'],
 '她說完就進去了。\n\n你想了一下才聽懂，\n原來她一直在看時間。',B('刷油漆，等天黑')),
record,
air('今晚坐到麥克風前，\n感覺不太一樣。\n\n你知道有一個人在聽，\n也知道他長什麼樣子。','Good evening. Hello to the man on the bus.','晚安。跟公車上的那位先生說聲哈囉。'),
T('',WIDE('valley'),'你關掉麥克風，走到窗邊。\n\n山谷很黑，只有幾扇亮著的窗。',WIDE('valley-car'),'很遠的山路上，有一對車燈。\n\n它停下來，\n閃了兩下。',B('第 6 晚結束')),
finish],
7:[
T('第七天傍晚，圍欄邊',WIDE('fence'),
 '圍欄刷了兩天，終於全白了。\n你的鞋子、袖子、頭髮，也白了一點。',
 at('fence',655,640,2.4),['Nora','You missed a spot.','你漏了一塊。'],
 ['你','Where?','哪裡？'],['Nora','On your nose. Leave it.','鼻子上。不用擦了。'],
 '她沒有笑。\n可是她等你走過去，\n才一起往回走。'),
klass(['fence',300,760,1.6],'漆要等一下才會乾。\nNora 說在那之前，誰都不准靠近圍欄，\n包括貓。\n\n你坐在台階上顧著牠，\n一邊學點東西。','漆乾了。\n\n黑貓趁你不注意，\n還是在最後一根柱子上，\n留了一個腳印。'),
T('大廳',at('lobby-tea',860,400,2),'Nora 拿出一本帳本，\n翻開，轉過來給你看。',
 at('ledger',600,420,1.25),'裡面記著你每天做的工作。\n\n水溝，水溝，燈，柴，圍欄，圍欄。',
 at('ledger',480,400,2.2),'名字那一欄，六天都是同一個字：\nguest，客人。',
 '她拿著筆，等你。'),
askName,
T('',at('lobby-tea',860,400,2),['Nora','{name}. Is that how you say it?','{name}。是這樣唸嗎？'],
 '有一點不對。\n\n要是在公司，你會說沒關係，\n然後讓大家錯三年。'),
pick(['lobby-tea',860,400,2],'這一次，你想怎麼說？',
 ['Almost. Listen: {name}.','差一點。你聽：{name}。',['Nora','{name}. Again?','{name}。再一次？'],'她很認真地又唸了一次，\n嘴巴的形狀都擺好了，像在修一個零件。\n\n這次對了。'],
 ["It's a little different. Can I say it again?",'有一點不一樣。我可以再說一次嗎？',['Nora','Say it slowly.','慢慢說。'],'你慢慢說了一遍。\n她跟著唸，錯了，再唸一遍。\n\n第三次，對了。']),
T('',at('lobby-tea',860,400,2),'一個六十幾歲的人，\n在你面前唸錯外語，\n一點也沒有不好意思。',
 '原來唸錯，再唸一次就好了。\n就這樣而已。',
 at('lobby-tea',760,450,1.5),['你','Thank you for asking.','謝謝你問我。'],
 at('lobby-tea',860,400,2),['Nora','I need it for the book.','帳本要用。'],B('上塔')),
record,
air('塔上的規矩，先報名字。\n\n第一晚 Nora 就說過了。\n你一直只敢報旅社的。\n\n今晚，你想把它補上。','My name is {name}. This is Echo Inn.','我是 {name}，這裡是回聲旅社。'),
T('大廳，深夜',at('lobby-empty',600,450,1,LATE),'你下樓的時候，大廳沒有人。\n帳本還攤在櫃台上。',
 at('ledger-name',600,420,1.25),'六個 guest，都被改掉了。',
 at('ledger-name',480,400,2.2),'一行一行，都是你的名字。\n\n字寫得很用力，\n每一個字母都沒有錯。',B('第 7 晚結束')),
finish],
8:[
T('第八天早上，公車站',at('bus-day',540,600,2.2),
 'Ben 從車上搬下一塊木板、一把鋸子，\n還有一大堆意見。',
 ['Ben','A letter box! Here, at the stop. People want to write to you!','信箱！就放在站牌這裡。大家都想寫信給你！'],
 ['你','To me? Who?','寫給我？誰？'],
 ['Ben','Everyone! Well... six people.','大家！呃……六個人。'],
 '六個人。\n比會議室裡的人還多一個。',
 ['Ben','But first, we ask Nora.','不過，要先問過 Nora。'],
 '他說這句話的時候，\n往後退了半步。\n\n你發現，負責問的人是你。',B('回旅社')),
T('大廳',at('lobby-noon',600,450,1),'Nora 在擦一個已經很乾淨的鍋子。',
 YD(),['你','Ben wants to make a letter box.','Ben 想做一個信箱。'],
 ND(),['Nora','No.','不行。'],['你','You did not hear the reason.','你還沒聽理由。'],
 ['Nora','More letters will come. Then people will wait for you.','信會越來越多。然後，大家會等你。'],
 at('lobby-day',270,300,2.1),'她說的是「等你」。\n可是她看的，是窗外的塔。'),
klass(['lobby-noon',600,450,1],'你沒有馬上回答。\n\n以前在公司，別人說「不行」，\n你就點頭。\n\n這次，你想先想清楚再說。\n你走到一邊，給自己一點時間。','你回到櫃台前。\n\n鍋子還是那個鍋子，\n她還在擦。'),
pick(['lobby-day',860,400,2],['Nora','Well?','怎麼樣？'],
 ["Then I'll answer them. One by one.",'那我就一封一封回。',['Nora',"That's what he said.",'他以前也這麼說。'],'說完，她自己也愣了一下。'],
 ["I'll start with one letter.",'我先從一封開始。',['Nora','He started with one, too.','他也是從一封開始的。'],'說完，她自己也愣了一下。']),
T('',ND(),['你','He? You mean Eli?','他？你是說 Eli？'],
 '她低下頭，打開抽屜，\n開始找東西。\n翻得很大聲。',
 ['Nora','I am looking for nails.','我在找釘子。'],
 '她沒有說好。\n可是，也沒有再說不行。'),
T('傍晚，公車站',at('bus-eve',550,640,2.4),['Ben','While we wait... any letters from you?','趁現在……你有信要寄嗎？'],
 '你想了想，跟他買了一張明信片。\n\n寫給小林。\n就是散會那天，多看了你一眼的那個同事。',
 at('postcard',600,440,1.5),'「我在山裡的一家旅社休息，\n一切都好。」\n\n你看了看，\n沒有寫那場會議。',
 '「一切都好」這四個字，\n你寫得特別快。',B('上塔')),
record,
air('今晚有一件正經事要宣布。\n\n你把句子寫在紙上，\n練了三遍。',"There's a box at the bus stop. You can write to me.",'公車站有一個信箱。你可以寫信給我。'),
T('隔天早上，大廳',at('lobby-day0',860,810,2.4),'你的早餐旁邊，\n整整齊齊擺著四根釘子。\n\n沒有字條。',
 WIDE('map'),'櫃台上還攤著一張舊地圖。\n是這個山谷。',
 at('map',600,560,1.9),'從旅社到公車站的那條路，\n有人用黃色的筆，重新描過。\n\n顏色還很新。',B('第 8 晚結束')),
finish],
9:[
T('第九天傍晚，公車站',WIDE('box-day'),'信箱釘好的第一天。\n\n你中午去看了一次，\n下午去看了一次，\n現在是第三次。',
 at('box-day',415,650,2.6),'你打開蓋子。\n\n裡面有兩張紙。'),
T('',at('note-ra',600,430,1.7),['R.A. 的紙條','Please say good night more slowly.','晚安請說慢一點。'],
 '第一封聽眾來信，\n是來糾正你的。\n\n你看了三次。\n第三次，你笑了出來。',
 '因為這句話的意思是，\n有人每天晚上都聽到最後一句。',B('拿給 Nora 看')),
T('大廳',at('lobby-tea',860,400,2),['你','Who is R.A.?','R.A. 是誰？'],
 'Nora 看到那兩個字母，\n倒茶的手停在半空中。',
 ['Nora','She always was bossy.','她一直都這麼愛指揮人。'],
 ['你','So you know her.','所以你認識她。'],
 ['Nora','Everyone knows her. Drink your tea.','大家都認識她。喝你的茶。']),
klass(['note-ra',600,430,1.3],'說慢一點。\n\n聽起來很簡單，\n可是你一緊張就會變快。\n\n上塔之前，你想先去聽聽看，\n別人是怎麼慢慢說的。','你發現一件事：\n說得慢的人，\n不是因為不會，\n是因為不急。'),
hear({cam:['st-ready',600,450,1.2,{f:'brightness(.72)'}],intro:'塔上，你翻出昨晚的錄音，\n想聽聽自己的晚安到底有多快。\n\n收音機雜訊很大。',line:['你（錄音）',"That's all. Good night, everyone. Sleep well.",'今天就到這裡。大家晚安，睡個好覺。'],show:"That's all. Good night, everyone. ＿＿＿ well.",opts:['Sleep','Speak','Slip'],ok:0,wrong:'連你自己都聽錯了。\n\nR.A. 說得有道理。',right:'最後一個字，真的快到黏在一起。\n\n好吧，今晚慢慢來。'}),
record,
air('今晚的晚安，\n是要給一個人聽的。\n\n你吸一口氣，\n把每個字都放好。','Good... night. Was that slow enough?','晚……安。這樣夠慢嗎？'),
T('',WIDE('valley'),'說完，你走到窗邊。\n\n磨坊那邊，有一扇窗的燈\n慢慢地暗了。\n慢得像是故意的。',
 at('valley',915,400,2.4),'再過去，對面的山頭上，\n有一個直直的黑影。\n\n不像樹。\n你以前沒有注意過。'),
T('',at('st-ready',600,560,1.5,LATE),'對了，還有第二張紙。\n是 Ben 放的，明天的天氣。\n\n你重新打開麥克風，\n快速看了一眼。',
 at('st-live',600,250,1.7,{live:1}),['你','One more thing. Rain tomorrow. Take an umbrella!','還有一件事，明天會下雨，記得帶傘！'],
 at('st-live',600,450,1,DIM),'完成。\n天氣也報了，晚安也夠慢。\n\n你很滿意地關掉機器，\n把那張紙拿起來，準備收好。',
 at('note-rain',600,430,1.7),['天氣紙條','No rain tomorrow.','明天不會下雨。'],
 'No。\n\n前面有一個 No。',B('第 9 晚結束')),
finish],
10:[
T('第十天早上',WIDE('fence'),'太陽很大。\n天空藍得很過分。\n\n一朵雲都沒有。',
 at('bus-box',540,600,2.2),'九點，公車準時到站。\n\n車上每一個人，\n手上都拿著一把傘。',
 ['Ben','Good morning! Lovely rain!','早安！雨下得真好！'],
 '你想把自己埋進信箱裡。'),
T('',at('box-day',415,650,2.6),'Ben 指了指信箱。\n蓋子蓋不起來，\n被紙條塞滿了。',B('全部拿出來')),
T('',WIDE('notes-five'),'五張紙條，和一張畫。\n你站在路邊，一張一張看。',
 at('notes-five',270,230,2.6),['聽眾甲','I took my umbrella. It was sunny.','我帶了傘。結果出大太陽。'],
 at('notes-five',680,190,2.6),['聽眾乙','Best rain ever.','有史以來最棒的雨。'],
 at('notes-five',1010,330,2.6),['聽眾丙','My sheep say thank you.','我的羊說謝謝。']),
hear({cam:['notes-five',280,560,2.6],intro:'第四張，字太潦草了。\nBen 拿過去，大聲唸給你聽。',line:['Ben','Wrong. But nice voice.','報錯了。不過聲音很好聽。'],show:'Wrong. But nice ＿＿＿.',opts:['boys','voice','noise'],ok:1,wrong:'Ben 笑到咳嗽，\n又唸了一次。',right:'你又看了一次那張紙。\n\n「報錯了」，三個字。\n「不過」後面，還有五個字。'}),
klass(['room',420,470,1.15],'你還是躲回了房間。\n\n三個星期前，你一個字都沒說，\n還是難過了三個星期。\n昨天你說錯了，\n全山谷都聽見。\n\n你躺了一下，然後坐起來。\n今晚要好好說清楚，\n先去學一句。','你把五張紙條排在床上，\n又看了一遍。\n\n沒有一張說\n「你不要再播了」。'),
T('傍晚，大廳',YP(),['你','I made a mistake. Everyone heard it.','我說錯了，大家都聽到了。'],
 NP(),['Nora','Good.','很好。'],['你','Good?','很好？'],
 ['Nora',"Now you know they're listening.",'現在你知道，他們在聽。'],
 '她從櫃台後面拿出一把傘，\n放在你面前。\n\n是乾的。\n可是她今天出門，也帶了。',B('上塔')),
record,
air('全山谷都在等，\n看你今晚敢不敢開機。\n\n你發現自己，\n居然有點期待。',"I'm sorry. No rain today. But nice umbrellas.",'對不起，今天沒下雨。不過，你們的傘很好看。'),
T('',WIDE('valley-car'),'山路上，車燈閃了兩下。\n\n磨坊那邊，有一扇窗\n開了又關，開了又關。',
 WIDE('valley'),'你一直很怕的那件事，\n昨天真的發生了。\n\n大家都聽到你說錯。\n然後，今天有五個人寫信給你。',B('第 10 晚結束')),
finish],
11:[
T('第十一天，晚上',at('hall',600,500,1.3),'今天很累。\n你爬上塔頂，修了一下午那盞舊燈，\n手臂舉不太起來。\n\n今晚，簡單就好。',
 at('weather',600,470,1.4),'走到第三階，\n你看見一張紙，貼在樓梯上。\n\n字很硬，很整齊，像用尺畫的。',
 ['天氣卡','Tonight: cold and clear. No wind. Coats.','今晚：冷，晴朗。沒有風。外套。'],
 '不是 Ben 的字。\n\n而且有人把「No」\n用力畫了兩條底線。'),
klass(['weather',600,470,1.2],'你把紙條收好。\n\n今天只要學一個字就好，\n真的，一個就好。','一個字，也是學。\n\n你慢慢走上塔。'),
record,
air('今晚沒有故事，\n只有天氣。\n\n你把紙看了三遍，\n確定沒有漏掉任何一個字。','Tonight will be cold and clear. Please take a coat.','今晚會很冷，天氣晴朗。請帶一件外套。'),
T('',at('lobby-tea',860,400,2,LATE),'下樓的時候，\nNora 還坐在櫃台後面。',
 ['你','Did you write this?','這是你寫的嗎？'],
 ['Nora','The cat did.','貓寫的。'],
 at('lobby-tea',252,650,2.6,LATE),'你看看黑貓。\n黑貓看看你。\n\n沒有人笑。',
 at('lobby-tea',632,370,2.4,LATE),'她的椅子，\n今天離收音機很近。\n\n地板上，還有兩道\n剛拖過的痕跡。',B('第 11 晚結束')),
finish],
12:[
T('第十二天傍晚',WIDE('fog'),'霧是四點多開始來的。\n\n先是看不見對面的山，\n再來是看不見公車站，\n最後連圍欄都不見了。',
 at('lobby-plain',270,300,2),'Nora 站在窗前很久。',
 ['Nora','Did you fix the light on the tower?','塔上那盞燈，你修好了嗎？'],
 ['你','Yes. Yesterday. It was only a wire.','對，昨天修好的。只是一條線鬆了。'],
 ['Nora','Turn it on.','把它打開。'],
 at('lamp-night',763,420,2,{f:'brightness(.9)'}),'塔頂的燈，慢慢亮起來。\n\n霧裡只看得見它，\n像掛在半空中。'),
klass(['fog',763,430,1.6],'霧這麼大，今晚不會有人出門。\n\n離節目還有一段時間，\n你把毯子披在身上，\n在塔上學一點東西。','窗外還是一片白。\n\n你什麼都看不見。\n可是，說不定有人看得見你。'),
record,
air('你不知道現在有沒有人在外面。\n\n不過如果有，\n這句話，就是說給那個人聽的。',"The fog is thick tonight. If you're lost, look for our light.",'今晚霧很濃。如果你迷路了，就找我們的燈。'),
function(){look('fog',600,560,1.4);const id=run,p=narr('節目結束後十分鐘。\n\n你正在關機器。');wait(1800).then(()=>{if(id!==run)return;[0,.28,.56,1.7,1.98,2.26].forEach(d=>beep(95,d,.16,.5,'triangle'));look('inn-off',610,610,3,{f:'brightness(.9)'});p.textContent='節目結束後十分鐘。\n\n你正在關機器。\n\n樓下，有人在敲門。';cont('跑下去開門')})},
T('旅社大廳',WIDE('lobby-sam'),'門口站著一個年輕人，\n全身溼透，單腳站著。\n\n你還沒開口，\nNora 已經把毛巾披在他身上了。',
 at('lobby-sam',860,400,2),['Nora','Sit. Which ankle?','坐下。哪一隻腳？'],
 '熱水、夾板、繃帶。\n\n全都放在櫃台下面，伸手就拿得到。\n像是準備了很多年。',
 at('lobby-sam',500,430,2.2),['你','Are you okay? How did you find us?','你還好嗎？你怎麼找到這裡的？']),
hear({cam:['lobby-sam',500,430,2.4],intro:'他冷到牙齒一直打顫，\n聲音斷斷續續的。',line:['Sam','I saw a light, so I kept walking.','我看到燈，就一直往前走。'],show:'I saw a light, so I kept ＿＿＿.',opts:['waiting','talking','walking'],ok:2,wrong:'他搖搖頭，\n指了指自己受傷的腳。',right:'那盞燈，是你昨天修好的。\n\n你站在那裡，\n不知道手該放在哪裡。'}),
T('',at('lobby-sam',500,430,2.2),['Sam','And I heard a voice. From a cabin, I think. A radio.','我還聽到聲音。好像是從一間小屋傳出來的，收音機。'],
 ['Sam','"If you\'re lost, look for our light." So I did.','「如果你迷路了，就找我們的燈。」我就找了。'],
 at('lobby-sam',860,400,2),'Nora 綁繃帶的手，停住了。',
 '很久，她才開口。\n沒有抬頭。',
 ['Nora','Leave the tower light on tonight.','今晚，塔燈不要關。'],B('第 12 晚結束')),
finish],
13:[
T('第十三天早上，大廳',WIDE('lobby-sam-day'),'霧散了。\n\n那個年輕人叫 Sam，\n腳踝腫得像麵包，\n心情卻好得不得了。',
 at('lobby-sam-day',500,430,2.2),['Sam','This toast is great!','這吐司真好吃！'],
 '吐司是焦的。\n\nNora 看了他一眼，\n又多給了他一片。'),
pick(['lobby-sam-day',500,430,2.2],['Sam','So, are you from here?','所以，你是這裡的人嗎？'],
 ["No. I came for a job. By mistake.",'不是。我是來應徵的，搞錯了。',['Sam','Best mistake ever. For me!','最棒的搞錯。對我來說！'],'你從來沒有這樣想過。'],
 ["No. I'm from Taiwan. I'm resting here.",'不是，我從台灣來，在這裡休息。',['Sam','You call this resting? You saved me!','這叫休息？你救了我耶！'],'你的臉又熱了。\n這幾天，常常這樣。']),
T('',at('lobby-sam-day',500,430,2.2),['Sam','Why is there a tower on an inn?','為什麼旅社上面會有一座塔？'],
 '你也看向 Nora。\n這個問題，你一直不敢問。',
 at('lobby-sam-day',860,400,2),'她擦了擦手。\n你以為她又要去燒水了。',
 ['Nora','My father built it. Before phones came here.','我父親蓋的。那時候山裡還沒有電話。'],
 ['Nora','People got lost. The light brought them home.','有人會迷路。燈帶他們回家。'],
 at('lobby-sam-day',500,430,2.2),['Sam','So it saved my life.','那它救了我一命。'],
 at('lobby-sam-day',860,400,2),['Nora','It saved your other ankle. Eat.','它救了你另一隻腳踝。吃吧。']),
klass(['lobby-sam-day',500,430,1.6],'Sam 的公車五點才來。\n他很無聊，腳又不能動。\n\n「你每天都學英文嗎？」他問，\n「今天學什麼？等一下教我！」\n\n你答應了。\n現在，你得真的去學一點。','你把今天學到的東西，\n說給 Sam 聽。\n\n他很認真地聽完，\n然後說：「我都不知道可以這樣用！」\n\n你不確定他是不是在騙你，\n不過你很高興。'),
T('傍晚，公車站',at('bus-dusk',540,600,2),['Sam','My dad stayed here once. Eight years ago.','我爸住過這裡，八年前。'],
 ['Sam','He has a tape from the radio show. He plays it at Christmas.','他有一捲這個電台的錄音帶。每年聖誕節都放。'],
 ['你','A tape? With Eli on it?','錄音帶？裡面有 Eli 嗎？'],
 ["Sam","I think so. I'll send it to you.",'應該有。我再寄給你。'],
 '公車開走了。\nNora 站在你後面，揮了一下手。',
 ['Nora','Go slowly.','慢慢開。'],
 '聲音小到只有你聽得見。',B('上塔')),
record,
air('今天的節目，\n你一整天都在想要怎麼說。\n\n第一次，不是怕說錯，\n是想把它說好。','Today I met a man who followed a light. He is safe now.','今天我遇到一個跟著燈走的人。他現在平安了。'),
T('',at('lamp-night',763,420,1.6),'你關掉機器，\n手放在塔燈的開關上。\n\n想了想，你沒有關。',B('第 13 晚結束')),
finish],
14:[
T('第十四天下午，塔上',at('letter',600,430,1.5),'信箱裡有一張 Ben 的紙條。',
 ['Ben 的紙條','When is the real show? With weather, letters, everything!','什麼時候有正式節目？有天氣、有來信的那種！'],
 at('st-ready',600,450,1),'到今天為止，\n你每晚都只說一兩句話。\n\n正式的節目。',
 '你想了一個下午，\n最後拿出一張白紙。'),
klass(['st-ready',760,560,1.5],'開場、天氣、來信、晚安。\n\n四個部分，\n你一個一個想要怎麼說。\n先去找一點靈感。','紙上寫滿了，\n又擦掉一半。\n\n剩下的那一半，剛剛好。'),
order(['st-ready',600,680,1.6],'今晚的節目，想照什麼順序？\n點一下，就排進節目單。',[['開場','This is Echo Inn. Thank you for listening.','這裡是回聲旅社，謝謝收聽。'],['天氣','Tomorrow will be sunny. Yes, really sunny.','明天會出太陽。對，真的會出太陽。'],['來信','I have one letter tonight. It is about sheep.','今晚有一封信。是關於羊的。'],['晚安','Good night. I said it slowly.','晚安。我有慢慢說。']],'沒有標準答案，這是你的節目。'),
record,
air('你把節目單壓在麥克風旁邊。\n\n沒有人叫你做這件事。\n你就是想做。','This is Echo Inn. Here is the weather, and here is one letter.','這裡是回聲旅社。先報天氣，再唸一封信。'),
T('',at('st-live',600,450,1,DIM),'你照著節目單，一段一段說完。\n\n中間卡住兩次，唸錯一個字。\n沒有關係，再說一次就好。',
 '關機器的時候，\n你才發現過了二十分鐘。\n\n你說了二十分鐘的英文。',B('收拾桌子')),
find(['st-empty',600,560,1.25],'你要把節目單收好。\n麥克風的底座上，貼著一張小標籤，\n是 Eli 的字：',['小標籤','Old shows sleep under the logbook.','以前的節目，睡在紀錄本下面。'],
 ['檯燈',['st-empty',1085,600,2.4],'檯燈下面只有灰塵，\n和一根貓毛。'],
 ['紀錄本的抽屜',['tapes',600,450,1],'你拿起紀錄本。\n抽屜的底板，是活動的。\n\n下面，是滿滿的錄音帶。',1],
 ['收音機',['st-empty',200,560,2],'收音機後面什麼也沒有。\n指針還是停在 97。'],
 ['咖啡杯',['st-empty',1000,760,2.4],'你剛泡的茶，還在冒煙。\n杯子下面，什麼也沒有。']),
T('',at('tapes',600,260,1.6),'每一捲都寫著日期，\n排得很整齊。',
 at('tapes',600,640,1.6),'只有最後一個秋天，\n空了七格。\n\n有標籤，沒有帶子。',
 ['盒蓋上的字','Guests keep their night.','客人帶走自己的那一晚。'],
 at('tapes',222,190,2.8),'你拿起第一捲。\n\n上面寫著：night 1。',B('第 14 晚結束')),
finish],
15:[
T('第十五天晚上，塔上',at('play-1',600,450,1.1),'抽屜裡還有一台舊的錄音機。\n\n你把第一捲帶子放進去。\n這是你第一次，要聽見 Eli 的聲音。',B('按下播放')),
klass(['play-1',475,400,1.7],'喀，沒有動。\n\n帶子鬆了，\n要用鉛筆慢慢捲回去。\nEli 都等了這麼多年，\n不差這一下。\n\n捲好之前，你去學一點東西。','帶子捲好了。\n\n你按下播放鍵。\n沙沙沙……'),
hear({cam:['play-1',475,400,1.9],intro:'先是一陣雜訊，\n然後是一個很溫暖的聲音，\n聽起來緊張得要命。',line:['Eli（錄音帶）',"Good evening, night people. I'm Elly. No. Eli. Let me start again.",'晚安，夜貓子們。我是 Elly。不對，Eli。我重來一次。'],show:"I'm Elly. No. Eli. Let me ＿＿＿ again.",opts:['stand','start','stop'],ok:1,wrong:'他自己笑了出來，\n笑到聽不清楚。\n\n再聽一次。',right:'他把自己的名字說錯了。'}),
T('',at('play-1',475,400,1.9),['Eli（錄音帶）','I practiced all day. I can say everything but my own name!','我練了一整天。什麼都會說，就是說不好自己的名字！'],
 '他笑了很久。\n是真的覺得很好笑的那種笑。',
 '你也笑了。\n然後，不知道為什麼，\n眼睛有點酸。\n\n原來他的第一晚，也說錯了。'),
T('',at('hall',590,540,1.9,{f:'brightness(.8)'}),{fx:()=>purr()},'樓梯上傳來咚咚咚的聲音。\n\n黑貓從樓下衝上來，\n從來沒有跑得這麼快。',
 at('play-1',600,450,1.1),'牠跳上桌子，\n把整個頭貼在喇叭上，\n閉上眼睛。',
 ['Eli（錄音帶）','Well. That was my first show. If you heard it, thank you.','好啦，我的第一次節目。有聽到的話，謝謝你。'],
 '帶子停了。\n\n貓沒有動，\n一直等著下一句。',B('換你上節目')),
record,
air('今晚，你想用他的開場。\n\n不是模仿，\n是跟他打個招呼。','Good evening, night people. I have a story.','晚安，夜貓子們。我有一個故事。'),
T('',at('lobby-empty',600,450,1,LATE),'你下樓倒水。\n大廳沒有人。',
 at('lobby-empty',632,370,2.5,LATE),'收音機的燈還亮著，\n這次，連關都忘了關。',
 '旁邊的手帕，\n是濕的。',B('第 15 晚結束')),
finish],
16:[
T('第十六天早上，大廳',at('lobby-day',252,650,2.4),{fx:()=>drip()},'外面下雨。這次是真的下雨。\n\n黑貓坐在椅子上，\n盯著你口袋裡的錄音帶。',
 '昨晚你又聽了一捲，\n大約十年前錄的。\n標籤上寫著：small cat。'),
hear({cam:['play-static',475,400,1.9],intro:'帶子裡，有很小很小的喵喵叫。\nEli 的聲音壓得很低，\n像怕吵醒誰。',line:['Eli（錄音帶）',"I found a small cat in the rain. I call him Static.",'我在雨裡撿到一隻小貓。我叫牠 Static。'],show:'I found a small cat in the ＿＿＿. I call him Static.',opts:['train','rain','radio'],ok:1,wrong:'你看看窗外，\n再聽一次。',right:'Static，收音機的沙沙聲。\n\n原來牠有名字。'}),
T('',at('lobby-day',252,650,2.4),'你蹲下來，\n小聲試了一次。',['你','Static?','Static？'],{fx:()=>purr()},
 '牠的耳朵立刻豎起來。\n\n下一秒，牠整隻撞進你懷裡，\n呼嚕聲大得像引擎。',
 WIDE('lobby-day'),'匡啷。\n\n櫃台後面，\nNora 手上的盤子差點掉到地上。'),
pick(['lobby-day',860,400,2],['Nora','Where did you hear that name?','你從哪裡聽到這個名字？'],
 ['On a tape. From the tower.','錄音帶上。塔上的。',['Nora','You found the tapes.','你找到帶子了。'],'不是問句。'],
 ['Eli said it. On a tape.','Eli 說的，在錄音帶裡。',['Nora','You heard his voice.','你聽到他的聲音了。'],'她說得很慢，\n像在確認一件很遠的事。']),
T('',ND(),'她把手按在圍裙口袋上。\n\n口袋裡，有很輕的金屬聲。',
 ['你','What do you call him?','那你都叫牠什麼？'],['Nora','The cat.','貓。'],
 '八年來，她一直叫牠「貓」。\n\n你突然懂了，\n她不是不知道牠的名字。'),
klass(['lobby-noon',270,300,1.7],'她說要去看看柴房有沒有漏水，\n傘也沒拿就出去了。\n\n雨還很大。\nStatic 在你腿上睡著了，\n你不敢動。\n\n剛好，可以學點東西。','雨變小了。\n\n你的腿麻了，\nStatic 還在睡。'),
record,
air('Static 今晚跟著你上塔，\n趴在你的腳上。\n\n你想介紹牠給大家認識。',"The cat has a name. It's Static.",'貓有名字了，牠叫 Static。'),
T('半夜，201 號房',at('room',420,470,1.15,LATE),'你快睡著的時候，\n聽見樓下有聲音。\n\n很小聲，\n像是第一次練習說一個字。',
 ['Nora','Static.','Static。'],
 '過了一下，\n貓叫了一聲。',B('第 16 晚結束')),
finish],
17:[
T('第十七天，公車站',at('bus-box',540,600,2.2),['Ben','Package! From a man with a bad ankle!','包裹！一個腳踝受傷的人寄的！'],
 at('play-928',475,400,1.7),'是 Sam。\n\n裡面是一捲錄音帶，\n上面寫著 9/28。',
 at('tapes',197+134,640,2.6),'你認得這個日期。\n\n抽屜裡，七個空格的其中一個。',B('帶回塔上')),
T('大廳',NP(),'經過櫃台的時候，\nNora 叫住你。',
 ['Nora','The walls are thin.','牆壁很薄。'],['你','Sorry?','不好意思？'],
 ['Nora','At night. The tapes. I can hear them.','晚上。那些帶子。我聽得見。'],
 '她的聲音很平。\n可是她沒有在擦東西，\n手只是放在桌上。',
 '你想起前天晚上，\n那條濕掉的手帕。',
 '那是她認識的人的聲音。\n你從來沒有問過她，\n就讓它在她家裡響了兩個晚上。'),
klass(['room',235,280,1.6],'你回到房間。\n\n道歉的話，你會說 sorry。\n可是這一次，\n一個 sorry 不太夠。\n\n去找找看，\n有沒有更好的說法。','你把要說的話寫下來，\n又把紙收進口袋。\n\n這種話，不能用唸的。'),
pick(['lobby-plain',860,400,2],'她還在櫃台。',
 ["I'm sorry. I should have asked you first.",'對不起，我應該先問你的。',['Nora','Yes. You should.','對，你應該。'],'她沒有說沒關係。\n\n不過，她看著你說的。'],
 ["That was wrong. I didn't think about you.",'那樣不對，我沒有想到你。',['Nora','No. You did not.','對，你沒有。'],'她沒有說沒關係。\n\n不過，她看著你說的。']),
T('',YP(),['你','May I play just one? This one?','我可以只放一捲嗎？就這一捲？'],
 NP(),'她看著帶子上的日期，\n看了很久很久。\n\n久到爐子裡的柴，\n斷成兩半。',
 ['Nora','One. With the door closed.','一捲。門關上。'],B('上塔，把門關上')),
hear({cam:['play-928',475,400,1.9],intro:'你把門關好，把音量轉到最小。\n\nEli 的聲音，\n跟第一捲不太一樣。',line:['Eli（錄音帶）','You read the weather tonight. You have a better voice.','今晚換你唸天氣。你的聲音比較好。'],show:'You read the weather tonight. You have a ＿＿＿ voice.',opts:['bitter','better','butter'],ok:1,wrong:'他說得很輕，\n還咳了一聲。\n\n再聽一次。',right:'然後是另一個人，\n應該是 Sam 的爸爸，\n結結巴巴地唸完了天氣。\n\nEli 幫他鼓掌。'}),
function(){look('play-928',600,450,1.1);narr('一個那麼愛說話的人，\n為什麼要把話讓給別人說？\n\n你覺得呢？');opts([['He was tired.','他累了。'],['He was being kind.','他在對客人好。'],["I can't tell yet.",'現在還看不出來。']],i=>{S.clue=S.clue||{};S.clue['9/28']=i;save();clear();narr(['你在紙上寫下：He was tired.\n\n咳嗽聲，你記得很清楚。','你在紙上寫下：He was being kind.\n\n那個掌聲，聽起來很真心。',"你在紙上寫下：I can't tell yet.\n\n還有六捲不見的帶子。"][i]+'\n\n你把紙釘在牆上。');cont()})},
record,
air('道歉的對象只有一個。\n\n可是你想讓她知道，\n你是認真的。',"Tonight I want to say sorry. I used something, and I didn't ask first.",'今晚我想道歉。我用了別人的東西，沒有先問。'),
T('',at('play-928',600,450,1.1,LATE),'節目結束後，\n你把那捲帶子又放了一次。\n很小聲。\n\n放到一半，你聽見門外的樓梯\n吱呀響了一下。',
 at('hall',600,500,1.3,{f:'brightness(.6)'}),'有人坐在樓梯上。\n\n沒有敲門，也沒有走開。',
 '你把手放在門把上，\n又收了回來。',
 '你沒有開門。\n只是把音量，\n轉大了一格。',B('第 17 晚結束')),
finish]});
// 每晚的結束畫面：[圖, 給明天的一句話]
const END={1:['lobby-radio','公車明天早上九點開。\n可是你有點想知道，她為什麼說自己不聽收音機。'],2:['lobby-empty','明天，你想問她：\n那本紀錄，為什麼只寫到一半？'],3:['inn-off','203 裡，明明沒有住人。\n\n你已經開口說了三個晚上。'],
4:['corr-203','舊線路不會開燈。\n203 可以打給你，那你也可以打過去。'],5:['corr-dark','說好的四天，明天就到了。'],6:['valley-car','你留下來了，一週一週算。\n而且，山谷裡真的有人在聽。'],7:['ledger-name','帳本上有你的名字了。\n\n你已經開口說了七個晚上。'],8:['map','信箱明天就釘上去。\n會有人寫信來嗎？'],9:['note-rain','明天，全山谷的人都會帶傘出門。'],10:['notes-five','說錯了，天沒有塌下來。\n甚至連雨都沒下。'],11:['weather','每天晚上，都會有一張新的天氣卡。\n貓的字，真的很整齊。'],12:['fog','那盞燈，今晚會亮到早上。'],13:['lamp-night','Sam 說會寄一捲錄音帶來。\n裡面有 Eli 的聲音。'],14:['tapes','night 1。\n那也是他第一次，坐在這張椅子上。'],15:['play-1','還有很多捲。\n其中一捲，寫著「small cat」。'],16:['lobby-day','今晚，牠睡在櫃台旁邊。'],17:['play-928','還有六捲，不知道在誰的手上。\n\n第 18 晚還在準備中。你已經開口說了十七個晚上。']};
// ---------- 第 18–31 晚的新玩法 ----------
// 把打散的字排成一句話
const build=(cam,intro,[w,en,zh],after)=>{const f=function(){look(...cam);document.body.classList.add('tall');place(true);const words=en.split(' '),mix=words.map((x,i)=>i).sort((a,b)=>(a*7+3)%words.length-(b*7+3)%words.length||a-b);let got=[];
 const ui=msg=>{clear();narr(msg||intro);add(el('p','en slot',got.map(i=>words[i]).join(' ')||'……'),el('p','zh',zh));const g=el('div','chips');mix.filter(i=>!got.includes(i)).forEach(i=>g.append(btn(words[i],()=>{click();const k=got.length;if(words[i]===words[k]){got.push(got.includes(k)?i:k);if(got.length===words.length)return done();ui()}else ui('好像不是這個字。\n再想想看，前面是「'+(got.map(j=>words[j]).join(' ')||'開頭')+'」。')},'chip')));add(g,btn('直接看完整的句子',done,'link'))};
 const done=()=>{document.body.classList.remove('tall');clear();tell([w,en,zh]);add(btn('再聽一次',()=>speak(en,w),'link'));narr(after);cont();auto(en,w)};ui()};f.items=[[w,en,zh]];return f};
// 線索牆：先寫下自己的猜想
const wall=(key,cam,intro,list)=>function(){look(...cam);narr(intro);opts(list.map(x=>x.slice(0,2)),i=>{S.clue=S.clue||{};S.clue[key]=i;save();clear();narr('你在紙上寫下：'+list[i][0]+'\n\n'+list[i][2]);cont()})};
// 選自己的結尾，之後每晚都用這一句
const CLOSE=[["That's all for tonight. Sleep well.",'今晚就到這裡，睡個好覺。'],["I'll be here tomorrow.",'明天我也會在這裡。'],['Good night. Take your time.','晚安，慢慢來。']];
const closing=function(){look('st-ready',600,680,1.6,LATE);narr('不是 Eli 的，\n也不是 Nora 挑的。\n\n選一句，當作你每晚的結尾。');opts(CLOSE,i=>{S.close=i;save();clear();tell(['你','{close}','{closezh}']);narr('你唸了三次。\n\n很普通的一句話。\n可是，它是你的。');cont();auto('{close}','你')})};closing.items=CLOSE.map(c=>['你',...c]);
// 閃三下塔燈
const flash=function(){let k=0;look('lamp-night',763,420,1.6,{f:'brightness(.55)'});const ui=()=>{clear();narr(['你把手放在塔燈的開關上。\n\n如果那邊有人，\n也許看得見。','一下。','兩下。','三下。\n\n你等了很久。\n對面的山，還是黑的。'][k]);if(k===3)return cont();const b=btn(k?'再閃一下':'閃一下燈',()=>{if(k>2)return;click();k++;dimTo('brightness(1.5)');const id=run;wait(350).then(()=>{if(id===run)dimTo('brightness(.55)')});ui()});add(b)};ui()};
// 在名單上簽名
const signUp=function(){look('names-19',780,640,1.9);narr('第 19 行是空的。\n\nBen 把筆遞給你。');add(btn('簽上你的名字',()=>{click();S.signed=1;save();look('names-19',780,640,1.9);clear();narr('你寫得很慢，每個字母都清楚。\n\n你不是這裡的人。\n可是 Ben 說，在這裡說話的人，就算。');cont()}))};
// ---------- 第 18–31 晚 ----------
Object.assign(nights,{
18:[
T('第十八天傍晚，公車站',at('bus-dusk',540,600,2),'最後一班車上，下來一位老太太。\n\n她很小，背很直，\n手上抱著一個玻璃罐，像抱著獎盃。',
 ['Mrs. Alder','You are shorter than your voice.','你比你的聲音矮。'],
 '你還沒想好怎麼回答，\n她就把罐子塞進你手裡。',
 ['Mrs. Alder','R.A. Ruth Alder. I wrote you a note.','R.A.，Ruth Alder。我給你寫過紙條。'],
 'Please say good night more slowly.\n\n就是她。'),
pick(['bus-dusk',540,600,2],['Mrs. Alder','So? Did you practice?','所以呢？有練習嗎？'],
 ['Every night. Was it better?','每天晚上都有。有比較好嗎？',['Mrs. Alder','Better than week one. Still too fast.','比第一週好。還是太快。'],'你不知道為什麼，\n覺得自己考了八十分。'],
 ['Yes. Good... night.','有。晚……安。',['Mrs. Alder','Now you sound like a door.','這樣像一扇門在叫。'],'她說完，自己先笑了。']),
T('大廳',at('lobby-alder',860,400,2),'Nora 看見她，擦手的布停了一下。',
 ['Nora','Ruth. The bus is leaving.','Ruth，公車要開了。'],
 at('lobby-alder',500,430,2.2),['Mrs. Alder','Oh dear. Is it?','哎呀，是嗎？'],
 '山路那頭，引擎聲越來越遠。\n\n她一點也不急。\n而且，她帶了睡衣。',
 at('lobby-alder',860,400,2),['Nora','Room 204. Soup is at seven.','204 號房。七點喝湯。']),
klass(['lobby-alder',640,790,2.2],'離喝湯還有一段時間。\n\nMrs. Alder 指指你的手機：\n「去用功。說得慢的人，\n要先知道自己在說什麼。」\n\n她說得很有道理，\n你一句都回不了。','你回到大廳。\n\n她看了看時鐘，點點頭，\n像在替你打分數。'),
T('晚餐',at('lobby-alder',640,820,2.2),'她的果醬，是紫色的，很漂亮。\n\n你吃了一口，\n眼睛閉起來就睜不開了。',
 ['Nora','Her jam is famous.','她的果醬很有名。'],['你','For what?','因為什麼有名？'],['Nora','People remember it.','吃過的人都忘不了。']),
hear({cam:['lobby-alder',500,430,2.2],intro:'喝完湯，Mrs. Alder 看著窗外的塔。\n\n「我聽了 Eli 二十二年。」\n她的聲音，忽然變得很輕。',line:['Mrs. Alder','Every night, he told us to leave a light on.','每天晚上，他都叫我們留一盞燈。'],show:'Every night, he told us to leave a ＿＿＿ on.',opts:['hat','light','coat'],ok:1,wrong:'她指了指桌上的檯燈。',right:'Leave a light on.\n\n二十二年，每晚都是這一句。'}),
T('',at('lobby-alder',500,430,2.2),['Mrs. Alder',"One night, he didn't say it.",'有一天晚上，他沒有說。'],['你','Why not?','為什麼？'],
 '她張開嘴，看了 Nora 一眼。',
 at('lobby-alder',860,400,2),['Nora','The water is boiling.','水開了。'],
 '你看看爐子。\n\n爐子上，沒有水。',B('上塔')),
record,
air('今晚有一位聽眾，\n就坐在樓下。\n\n你把每一個字，\n都放得很慢。','Mrs. Alder made jam. It is very sour. Thank you, Ruth.','Mrs. Alder 做了果醬，非常酸。謝謝你，Ruth。'),
T('',WIDE('corr-dark'),'你下樓的時候，\n204 的門縫，還有光。\n\n門裡有人小聲地說話，\n像在對誰道晚安。',
 at('corr-dark',600,800,2.6),['Mrs. Alder','Leave a light on, dear.','親愛的，留一盞燈。'],
 '你想，那應該是\n說給她先生聽的。',B('第 18 晚結束')),
finish],
19:[
T('第十九天早上，大廳',at('lobby-alder-day',500,430,2.2),['Mrs. Alder','You need a last line.','你需要一句結尾。'],
 ['你','Like "Leave a light on"?','像「留一盞燈」那樣嗎？'],
 ['Mrs. Alder','No. That light is his. Get your own.','不行。那盞燈是他的，你要有你自己的。'],
 '你想了一個早上。\n\nNora 在旁邊削馬鈴薯，\n你想到一句，就唸一句給她聽。'),
T('',at('lobby-alder-day',860,400,2),['你','Good night to every star and every tree and every sheep.','晚安，每一顆星星、每一棵樹、每一隻羊。'],['Nora','Too long.','太長。'],
 ['你','Dream of sweet, sweet things.','夢見甜甜的、甜甜的東西。'],['Nora','Too sweet.','太甜。'],
 ['你','Stay warm, from our home to yours.','願你溫暖，從我們家到你家。'],['Nora',"That's a soup advertisement.",'那是湯的廣告。'],
 'Mrs. Alder 笑到要扶桌子。\n\nNora 沒有笑，\n可是她削下來的皮，斷掉了。'),
klass(['lobby-alder-day',640,800,2],'「不要用想的，」Mrs. Alder 說，\n「去聽聽別人怎麼說再見。」\n\n你決定去上課，\n看看能不能帶一句回來。','你帶著新的句子回來。\n\n馬鈴薯已經變成湯了。'),
closing,
T('傍晚，旅社門口',at('lobby-alder-day',500,430,2.2),'Mrs. Alder 要回家了。\n\n臨走前，她從大衣口袋\n拿出一捲錄音帶。',
 at('play-920',475,400,1.7),['Mrs. Alder','He gave me my night. Now I lend it to you.','他把我的那一晚給了我。現在，我借給你。'],
 '標籤上寫著 9/20。\n\n七個空格裡，最早的一個。',B('問過 Nora，再上塔')),
T('',at('lobby-tea',860,400,2),['你','May I play this one? With the door closed?','我可以放這一捲嗎？門會關上。'],['Nora','...One.','……一捲。'],
 '她把臉轉向爐子。\n\n「一捲」，這次說得\n比上次快一點點。'),
hear({cam:['play-920',475,400,1.9],intro:'Eli 的聲音，沙沙的。\n說兩句，就停下來咳。',line:['Eli（錄音帶）',"Sorry. The tea is fighting me tonight.",'抱歉，今晚的茶在跟我吵架。'],show:'Sorry. The tea is ＿＿＿ me tonight.',opts:['finding','fighting','fixing'],ok:1,wrong:'他又咳了一下。\n\n再聽一次。',right:'他笑，你也笑了。\n\n可是整整二十分鐘，\n他咳了十一次。你數的。'}),
wall('9/20',['play-920',600,450,1.1],'他為什麼一直咳？\n\n你拿出紙和筆。',[['It was a cold.','只是感冒。','秋天本來就容易感冒。\n可是，他聽起來很小心。'],['It was something longer.','是更久的事。','9/20 在咳，9/28 也在咳。\n中間隔了八天。'],["I can't tell yet.",'現在還看不出來。','還有五捲不見的帶子。\n先不要急著決定。']]),
T('',at('play-920',475,400,1.7),{fx:()=>hiss(4,.12)},'帶子放完的時候，\n錄音機發出很難聽的聲音。\n\n沙沙沙，嘎。\n它卡住了。',B('先做今晚的節目')),
record,
air('今晚的節目，\n從第一句到最後一句，\n都是你自己的。','This is Echo Inn. And tonight, I have a last line.','這裡是回聲旅社。今晚，我有一句結尾了。'),
T('',at('st-live',600,450,1,DIM),['你','{close}','{closezh}'],
 at('lobby-tea',860,400,2,LATE),'你下樓。\n她一定聽見了，你也不拆穿。',['Nora',"It'll do.",'可以。'],
 '你走上樓梯的時候才想到，\n這是稱讚。',
 WIDE('sign-open'),'隔天早上，門口的牌子\n從 CLOSED 變成了 OPEN。\n\nNora 說，是風吹的。',
 at('sign-open',600,610,2.2),'牌子是用四根螺絲鎖住的。',B('第 19 晚結束')),
finish],
20:[
T('第二十天，信箱',at('box-day',415,650,2.6),'今天的信箱裡，\n只有一張紙，摺得很小很小。\n\n沒有名字。',
 '是一首詩。\n字很輕，像怕吵到紙。'),
build(['box-day',415,650,2],'第二行被雨水弄糊了，\n只看得出幾個字。\n\n把它排回來。',['沒有名字的詩','I am the only window.','我是唯一的一扇窗。'],'小鎮睡了。\n我是唯一的一扇窗。\n別告訴任何人。\n\n你把三行，看了三遍。'),
T('',at('poem',600,430,1.7),'你把紙翻過來。\n背面還有一行小字：',['沒有名字的詩',"Please don't read this on the air. I just wanted someone to see it.",'請不要在節目上念。我只是想讓人看到。'],
 '你想起那句\n在心裡說了二十遍的話。\n\nThe schedule had the wrong month.\n從來沒有人看到過。'),
klass(['poem',600,430,1.25],'你想回信。\n\n可是要怎麼跟一個\n不想被認出來的人說話？\n\n你先去學一點東西，\n順便讓自己慢下來。','你回來了。\n\n紙還在桌上，\n被你用杯子輕輕壓著。'),
pick(['poem',600,430,1.4],'今晚的節目，你要怎麼說？',
 ["I won't read it.",'我不會念出來。','答應別人的事，就要做到。\n\n可是，你想讓那個人知道，\n信有寄到。'],
 ["I'll only say thank you.",'我只說謝謝。','謝謝兩個字，\n不會洩漏任何秘密。\n\n聽得懂的人，就會聽懂。']),
record,
air('你把紙摺回原來的樣子，\n摺得一樣小，\n放進胸前的口袋。',"I have a letter tonight. I won't read it. But thank you.",'今晚有一封信。我不會念，但謝謝你。'),
T('',at('st-live',600,450,1,DIM),['你','{close}','{closezh}'],WIDE('valley'),'你走到窗邊。\n\n很遠的地方，有一扇窗，\n整個小鎮只剩它亮著。',
 at('valley',720,590,2.6,{f:'brightness(.75)'}),'它暗了。',at('valley',720,590,2.6),'然後，又亮了一下。',B('第 20 晚結束')),
finish],
21:[
T('第二十一天早上，大廳',at('postcard-lin',600,440,1.5),'Ben 帶來一張明信片。\n是你的。',
 '小林的字，還是跟以前一樣歪。\n\n「那天開會，\n你是不是有話想說？」',
 '你看了很久。\n\n然後把它塞進行李箱的最底下，\n拉上拉鍊。',B('下樓吃早餐')),
T('',ND(),'外面下著雨。\nNora 倒茶，倒得很慢。',
 ['Nora','That letter. Will you write back?','那封信，你會回嗎？'],
 '你嚇了一跳。\n她怎麼知道小林的事？',['你','What letter?','哪封信？'],
 ['Nora',"The one you won't read.",'你說不念的那封。']),
pick(['lobby-day',860,400,2],'等一下。\n\n那是你昨天晚上，\n在節目裡說的話。',
 ['How do you know about that?','你怎麼知道那件事？',['Nora','...The window was open.','……窗戶開著。']],
 ['So you were listening?','所以你有在聽？',['Nora','...The window was open.','……窗戶開著。']]),
T('',ND(),['你','It was raining.','昨天在下雨。'],['Nora','It was open a little.','開一點點。'],
 '你們誰都沒有再說話。\n\n她轉身去拿牛奶，\n把紅了耳朵的那一邊，\n轉過去。',
 at('lobby-day',632,370,2.5),'桌上已經有牛奶了。'),
klass(['lobby-day',632,370,2],'雨還在下。\n\n你假裝要去上課。\n好吧，你是真的要去上課。\n\n只是上課的時候，\n嘴角一直放不下來。','雨停了。\n\nNora 把每一扇窗都擦了一遍，\n除了「開著」的那一扇。'),
record,
build(['st-ready',600,300,1.35],'今晚的開場，你想換一句。\n\n要說給全山谷的人聽，\n也要說給一個人聽。',['你','Good evening, valley. Good evening, Nora.','晚安，山谷。晚安，Nora。'],'你把它寫在紙上，\n放到麥克風旁邊。'),
air('你按著播出鍵，\n忽然有點緊張。\n\n比第一晚還緊張。','Good evening, valley. Good evening, Nora. I know the window is open.','晚安，山谷。晚安，Nora。我知道窗戶開著。'),
T('',at('st-live',600,450,1,DIM),'樓下很安靜。\n\n安靜到你以為，\n自己說錯話了。',{fx:()=>hiss(3,.05)},
 '然後，樓下傳來收音機的聲音。\n\n是你自己的聲音，\n慢了半秒。',
 '有人把音量，\n轉大了一格。',B('第 21 晚結束')),
finish],
22:[
T('第二十二天深夜，201 號房',at('room',975,470,1.8),'睡不著。\n\n你從行李裡拿出那本書，\n《Night Birds》。\n帶著啟事來到你手上的那一本。',
 at('book-41',366,330,1.8),'講貓頭鷹的那一頁，\n空白的地方寫滿了鉛筆字。\n\n你一直以為，\n那是賞鳥的人做的筆記。',
 at('book-41',800,400,1.6),['書邊的小字','Page 41: owl joke. Too long? No. Keep it.','第 41 頁：貓頭鷹笑話。太長？不，留著。'],
 '這不是賞鳥筆記。\n\n這是節目稿。'),
klass(['book-41',600,450,1.1],'整本書，每一頁都有字。\n\n有些你看不懂。\n你把書蓋在胸口，\n決定先去學一點東西，\n再回來慢慢讀。','你重新翻開書。\n\n有幾個字，\n剛才還不認識，\n現在認識了。'),
hear({cam:['book-41',800,400,1.6],intro:'有一頁，寫著完整的笑話。\n\n你小聲唸出來，\n唸到最後一個字，卡住了。',line:['書邊的小字','Why do owls work at night? Because the day job was taken.','貓頭鷹為什麼晚上工作？因為白天的工作被搶走了。'],show:'Why do owls work at ＿＿＿? Because the day job was taken.',opts:['noon','night','nine'],ok:1,wrong:'白天的工作被搶走了，\n所以……',right:'不好笑。\n\n過了三秒，\n你笑到要把臉埋進枕頭裡。'}),
T('',at('book-stamp',366,560,2),'書名頁上，有一個藍色的印章：\nHarbor Books。\n\n下面是一組電話號碼。',at('book-stamp',800,360,1.7),
 ['書邊的小字','To Eli, so you sleep at night.','給 Eli，讓你晚上睡得著。'],'這是 Eli 的書。\n\n你翻到最後一頁。',at('book-last',800,340,1.7),
 ['書邊的小字','Find someone before winter.','冬天以前，找到一個人。'],'這幾個字，寫得很用力。\n\n鉛筆，斷過一次。',B('上塔')),
record,
air('時間很晚了。\n\n你本來不想開節目，\n可是這個笑話，\n一個人笑太可惜了。','I read something funny today. Someone wrote jokes about owls.','我今天讀到好笑的東西。有人寫了貓頭鷹的笑話。'),
T('',at('lobby-empty',632,370,2.4,LATE),'你下樓倒水。\n\n收音機旁邊，\n放著一張剛寫好的天氣卡。',at('lobby-empty',632,370,2.4,LATE),
 ['天氣卡','Tonight: clear. Too many owls.','今晚：晴朗。貓頭鷹太多。'],'你把手摀在嘴巴上，\n才沒有笑出聲音。',B('第 22 晚結束')),
finish],
23:[
T('第二十三天，早餐以後',ND(),'你把那本書，\n放在 Nora 面前。',
 ['你','I think this is yours. You can read it, or not.','我想這是你的。看不看都可以。'],
 '她沒有碰它。\n\n她看著封面，\n像看著一個很久沒回家的人。',
 ['你',"I'll wash the dishes.",'我去洗碗。']),
klass(['lobby-noon',640,800,1.8],'盤子只有四個。\n\n你洗了很久。\n洗完，又把已經乾淨的杯子\n再洗了一遍。\n\n洗到沒有東西可以洗了，\n你決定去上課。\n給她多一點時間。','你回來的時候，\n在門口停了一下。\n\n屋子裡很安靜，\n只有翻書的聲音。'),
T('大廳',at('lobby-tea',860,400,2),'她摸著那些鉛筆字，\n一行，一行。\n\n好像用摸的，就聽得見。',
 ['Nora','His jokes were always too long.','他的笑話，一直都太長。'],
 ['你','You knew him well.','你跟他很熟。'],
 '她沒有去燒水，\n沒有去擦桌子，\n也沒有說外面在下雨。'),
hear({cam:['lobby-tea',860,400,2],intro:'她說了一句話。\n很小聲。\n\n小聲到你以為自己聽錯了。',line:['Nora',"He's my brother.",'他是我弟弟。'],show:"He's my ＿＿＿.",opts:['brother','bother','border'],ok:0,wrong:'你沒有請她再說一次。\n\n你在心裡，把那句話\n重新聽了一遍。',right:'爐子裡的火，啪地響了一聲。'}),
T('',at('lobby-tea',760,450,1.5),'Old wires.\nAsk Nora.\nThe water is boiling.\n\n這三個星期，她換掉的每一個話題，\n一個一個，回到你的腦袋裡。',
 '你一直以為她很冷淡。\n\n不是。\n是每一次，都很痛。'),
pick(['lobby-tea',860,400,2],'你有很多問題。\n他在哪裡？為什麼離開？\n\n可是，你現在只想說一句。',
 ['Thank you for telling me.','謝謝你告訴我。',['Nora','Hm.','嗯。'],'她把書闔上，\n沒有放回桌上，\n而是抱在懷裡。'],
 ['The owl joke is not too long.','貓頭鷹那個笑話，不會太長。',['Nora','It is. He told it for eleven minutes.','很長。他講了十一分鐘。'],'她的嘴角動了一下。\n\n很小，可是你看見了。']),
record,
air('你不會說那是誰的書，\n也不會說她哭了沒有。\n\n你只想報告一個好消息。','I have good news. An old book was lost for years. Today it came home.','我有好消息。有一本舊書，不見了很多年。今天，它回家了。'),
T('',at('st-live',600,450,1,DIM),['你','{close}','{closezh}'],
 at('lobby-empty',600,450,1,LATE),'你下樓的時候，\n大廳的燈還亮著。\n\n桌上的書，不見了。',B('第 23 晚結束')),
finish],
24:[
T('第二十四天，修窗戶',at('lobby-day',270,300,2.1),'大廳的窗戶漏水。\n\n你扶著木條，嘴裡咬著釘子，\nNora 拿著錘子。\n你們兩個都沒辦法說話，\n氣氛很好。',
 at('lobby-day',860,400,2),'釘到第四根，她忽然開口。',
 ['Nora','Dad had the tower. Eli did the talking.','爸爸有塔，Eli 負責說話。'],
 ['Nora','He talked. I fixed. It worked for forty years.','他說話，我修東西。四十年都行得通。'],
 '你把嘴裡的釘子拿出來。',['你','And then?','然後呢？'],
 ['Nora','Hand me the hammer.','把錘子給我。'],'錘子在她手上。'),
T('中午',at('lobby-okafor',480,430,2),'公車帶來一位客人。\n\n他走路很慢，戴著一只很亮的懷錶，\n進門第一件事，\n是看牆上的時鐘。',
 ['Mr. Okafor','Your clock is four minutes sad.','你們的鐘，難過了四分鐘。'],['你','You mean slow?','你是說，慢了四分鐘？'],['Mr. Okafor','Slow clocks are sad clocks.','慢的鐘，就是難過的鐘。']),
hear({cam:['lobby-okafor',480,430,2.2],intro:'他從包包裡，\n拿出一個用手帕包好的東西。',line:['Mr. Okafor','I heard you on the bus, so I went home to get this.','我在公車上聽到你，所以回家拿了這個。'],show:'I heard you on the bus, so I went ＿＿＿ to get this.',opts:['phone','hope','home'],ok:2,wrong:'他慢慢地，又說了一次。\n每個字的間隔都一樣長。',right:'他沒有打開手帕，\n只是看著塔。\n\n「不過，」他說，\n「先讓我看看你的錄音機。」'}),
klass(['lobby-okafor',610,800,2],'他把卡住的錄音機\n拆成了四十幾個零件。\n\n「可能要很久喔。」\n\n你反正也幫不上忙。\n去上課吧，\n他說安靜一點，他修得比較快。','桌上的零件，\n從四十幾個，\n變成三個。\n\n然後，變成零個。'),
T('',at('lobby-okafor',480,430,2.2),['Mr. Okafor',"It isn't broken. It's only tired.",'它沒有壞，只是累了。'],
 '他換了一顆很大的電池，\n拍拍機器的背。',['Mr. Okafor','It has its own battery. No power? It keeps going.','它有自己的電池。停電了，也會繼續轉。'],
 at('lobby-okafor',860,400,2),'Nora 正在掃地上的木屑。\n\n掃把，停了一下。',B('上塔')),
record,
air('今晚的節目，\n沒有秘密，也沒有錄音帶。\n\n只有一扇窗。','We fixed a window today. I held the nails. I was good at it.','我們今天修了一扇窗。我負責拿釘子，我拿得很好。'),
T('',at('weather-story',600,470,1.4),'下樓的時候，\n今天的天氣卡，\n比平常多了一行。',
 at('weather-story',600,620,2.6),['天氣卡','Good story.','好故事。'],'被劃掉了。\n\n可是，只劃了一條線，\n看得很清楚。',B('第 24 晚結束')),
finish],
25:[
T('第二十五天晚上，大廳',WIDE('lobby-table'),'暖氣壞了。\n\n全旅社只剩大廳的爐子是熱的，\n所以全部的人，\n都擠到了這裡。',
 'Ben 說他只是來送信。\n那是兩個小時前的事。\n\nMrs. Alder 說她只是來拿罐子。\n她帶了三罐新的來。',
 at('lobby-table',282,460,2.4),['Ben','And then the radio said: "RAIN tomorrow! Take an umbrella!"','然後收音機說：「明天會下雨！記得帶傘！」'],
 '他學你的聲音，\n學得一點也不像。\n\n整張桌子的人都笑了。'),
pick(['lobby-table',282,460,2.4],'三個星期前，\n有人學你說錯話，\n你會想從窗戶跳出去。\n\n今天呢？',
 ['I was right! It rained... six days later.','我是對的！真的下雨了……六天後。',['Ben','A very slow weather report!','好慢的天氣預報！'],'你自己也笑了，\n笑到湯差點打翻。'],
 ['My sheep say thank you.','我的羊說謝謝。',['Ben','That was MY sheep!','那是「我的」羊！'],'原來那張紙條是他寫的。\n\nMrs. Alder 說，\n全山谷早就都知道了。']),
T('',at('lobby-table',480,450,2.2),['Mrs. Alder','This place was very quiet for a long time.','這裡安靜了好久。'],
 at('lobby-table',860,400,2),'沒有人接話。\n\nNora 站起來，\n給每個人都多盛了一碗湯。\n包括已經說吃飽的人。'),
klass(['lobby-table',640,800,1.6],'飯後，大家搶著洗碗。\n\n你被推了出來。\n「你不是每天都要上課嗎？」\nBen 說，「快去！\n等一下我們要考你！」','你回來了。\n\n四個人一起轉過頭，\n等著你說一句新學的。\n\n你說了。\n他們拍手拍得很大聲。'),
hear({cam:['play-1012',475,400,1.9],intro:'Mr. Okafor 打開手帕。\n裡面是一捲 10/12 的帶子。\n\nNora 說：「放吧。我去廚房。」\n\n錄音機修好了，\n連很小的聲音都聽得見。',line:['Eli（錄音帶）','A clock walks into a bar. The barman says, you look tense.','有個時鐘走進酒吧。老闆說，你看起來很緊繃。'],show:'A clock walks into a ＿＿＿. The barman says, you look tense.',opts:['bar','bear','bath'],ok:0,wrong:'Mr. Okafor 已經先笑了。\n他顯然聽過很多遍。',right:'Mr. Okafor 笑到擦眼淚。\n\n可是你注意到，\n笑話後面，還有別的聲音。'}),
hear({cam:['play-1012',475,400,2.3],intro:'你把音量轉大，倒回去。\n\n背景裡，有一個女人，\n說得很小聲。\n以前的機器，聽不到這個。',line:['錄音帶裡的女人','You should tell her.','你應該告訴她。'],show:'You should ＿＿＿ her.',opts:['call','tell','help'],ok:1,wrong:'再倒回去一次。',right:'她。\n\n你看向廚房。\n水聲很大，Nora 沒有聽見。'}),
wall('10/12',['play-1012',600,450,1.1],'那個女人是誰？',[['A guest?','一位客人？','那天晚上有很多客人。\n可是客人，不會用這種語氣說話。'],['A friend who knows him well?','很了解他的朋友？','她說得很輕，也很熟。\n像已經說過很多次了。'],["I can't tell yet.",'現在還看不出來。','你只聽到四個字。\n先把它釘在牆上。']]),
record,
air('大家都跟著你上了塔，\n擠在門口，\n說好不會出聲。\n\nBen 已經在笑了。','Tonight we had dinner together. It was loud. It was great.','今晚我們一起吃飯。很吵。很棒。'),
T('',at('lobby-tea',860,400,2,LATE),'送走大家以後，\nNora 一個人收碗。\n\n她在哼歌。',
 '哼了四個音，\n她忽然發現自己在做什麼，\n停住了。',
 '你站在樓梯上，沒有動。\n\n過了一會兒，\n她又哼了第五個音。',B('第 25 晚結束')),
finish],
26:[
T('第二十六天傍晚，旅社門口',WIDE('sign-open'),'最後一班車走了以後，\n門口站了一個人。\n\n五分鐘。八分鐘。十分鐘。\n她沒有敲門。',
 '你知道那種感覺。\n\n你也曾經站在這扇門前，\n把一句話練了五遍。',B('把門打開')),
T('大廳',at('lobby-june',500,430,2.2),'是一個高中女生，\n抱著書包，看著地板。',
 ['June','Hi. Um. Can I... see the tower?','嗨。呃，我可以……看看塔嗎？'],
 at('lobby-june',860,400,2),['Nora','Shoes.','鞋子。'],
 at('lobby-june',500,430,2.2),'女生嚇得僵住了。\n\n你小聲告訴她：\n「意思是鞋底擦乾淨，就可以。」'),
klass(['st-empty',600,450,1],'她在塔上慢慢地看，\n每一樣東西都不敢碰。\n\n你想，如果你一直看著她，\n她會更緊張。\n\n所以你坐到旁邊，\n假裝很忙，\n去上你的課。','你抬起頭。\n\n她已經坐在那張椅子上了。\n\n只坐了一點點，\n像隨時準備站起來。'),
T('塔上',at('st-empty',795,570,2.3),'她看著麥克風，\n又看著桌上那疊信。',
 ['June','Do people... laugh at you?','大家會……笑你嗎？']),
pick(['st-empty',795,570,2.3],'她問得很小聲。\n這個問題，她應該想了很久。',
 ['Yes. They sent me umbrellas.','會啊。他們還送我雨傘。',['June','Umbrellas?','雨傘？'],'你把那張畫拿給她看。\n\n她用手摀著嘴，\n肩膀抖了好幾下。'],
 ['Yes. And then I came back the next day.','會。然後隔天，我又來了。',['June','Why?','為什麼？'],['你','They were waiting.','因為他們在等。'],'她想了很久，\n點了一下頭。']),
build(['st-ready',760,560,1.5],'你想在節目上說一句話。\n\n不說她是誰，\n可是她會知道，是說給她的。',['你','The door is always open.','門一直都開著。'],'她看著你把這句寫下來，\n沒有說話。\n\n耳朵紅了。'),
record,
air('她站在門邊聽，\n離麥克風最遠的地方。','Someone visited the tower today. She was very quiet. The door is always open.','今天有人來參觀塔。她很安靜。門一直都開著。'),
T('旅社門口',at('lobby-june',500,430,2.2,LATE),'她爸爸的車在外面按喇叭。\n\n她走到門口，\n又跑回來。',
 ['June',"It's me. The window.",'是我。那扇窗。'],'說完，她就跑了。\n\n你摸摸胸前的口袋。\n那首詩，還在裡面。',B('第 26 晚結束')),
finish],
27:[
T('第二十七天，你一個人顧櫃台',at('lobby-noon',600,450,1),'Nora 下山買菜。\n出門前，她給你三個指示：',
 ['Nora',"Don't burn anything. Don't fix anything. Feed the cat.",'別燒壞東西，別修東西，餵貓。'],
 '第一個小時，很順利。\n\n第二個小時，門開了。',
 at('lobby-vera',480,430,2.2),['Vera','Good afternoon. Room 203, please.','午安。請給我 203 號房。']),
pick(['lobby-vera',480,430,2.2],'你的手停在登記簿上。',
 ["I'm sorry. That room doesn't open.",'對不起，那間打不開。',['Vera','No. I suppose not.','嗯，我想也是。'],'她一點也不驚訝。'],
 ['Why that room?','為什麼要那間？',['Vera','I used to drink tea there. With a friend.','我以前常在那裡喝茶，跟一個朋友。'],'她說「朋友」的時候，\n看了一眼窗外的塔。']),
T('',at('lobby-vera',480,430,2.2),'她在登記簿上簽了名：\nVera Lind。住 204。',
 ['Vera','Ruth wrote to me. She said there is a voice again.','Ruth 寫信給我，說這裡又有聲音了。'],
 ['你','Did you know the old host?','你認識以前的主持人嗎？'],['Vera','Well enough to keep quiet.','熟到知道，什麼時候不該說話。']),
hear({cam:['lobby-vera',480,430,2.4],intro:'你想再問。\n\n她把行李提起來，\n很溫和地搖搖頭。',line:['Vera','Some things are not mine to tell.','有些事，不該由我來說。'],show:'Some things are not ＿＿＿ to tell.',opts:['mind','nine','mine'],ok:2,wrong:'她很有耐心，\n又說了一次。\n\n這個聲音，你好像在哪裡聽過。',right:'這個聲音，\n你總覺得在哪裡聽過。\n\n想不起來。'}),
klass(['lobby-noon',252,650,2.2],'客人上樓休息了。\n\n你檢查了一遍：\n沒有東西燒壞，\n沒有東西被修理，\n貓也餵了。\n\n櫃台很安靜，\n剛好上課。','貓吃完了，\n又假裝沒有吃過。\n\n你沒有上當。'),
T('天黑以後，204 號房',at('map-three',600,440,1.2),'你送毛巾上去。\n\n204 的牆上，\n掛著一張手畫的地圖，\n紙都黃了。',
 at('map-three',610,280,2.2),'三座山。\n三個紅色的圓圈。\n\n中間那個，是旅社的塔。\n另外兩個呢？',
 at('valley',915,400,2.4),'右邊那座山，\n就是有黑影的那一座。'),
flash,
T('晚上，廚房',NP(),['你','There are three circles on the map.','地圖上有三個圓圈。'],
 ['Nora','Dad built three towers. The other two are dead, I think.','爸爸蓋了三座塔。另外兩座，應該早就壞了。'],
 ['你','And we have a guest. Vera Lind. She asked for 203.','還有，我們來了客人，Vera Lind。她說要 203。'],
 '切菜的聲音，停了。',['Nora','People ask for all kinds of rooms.','什麼房間都有人要。'],'那根紅蘿蔔，\n她沒有再切下去。',B('上塔')),
record,
air('204 的燈亮著，\n窗戶開了一條縫。\n\n現在你知道，\n那是什麼意思了。','We have a new guest. She remembers this place. Do you remember it too?','我們有一位新客人。她記得這個地方。你也記得嗎？'),
T('',at('st-live',600,450,1,DIM),['你','{close}','{closezh}'],WIDE('corr-203'),'你回房的時候，\n走廊盡頭站著一個人。\n\n是 Vera。',
 '她把手放在 203 的門上，\n很輕，\n像在量一個人的體溫。',B('第 27 晚結束')),
finish],
28:[
T('第二十八天傍晚，大廳',at('lobby-june',500,430,2.2),'June 又來了。\n這次，她只在門口站了兩分鐘。',
 ['June','I have a new one. Four lines.','我有一首新的。四行。'],['June','Can I read it? Me. Not you.','我可以念嗎？我自己念，不是你。'],
 '她說完，\n好像被自己嚇到了。'),
klass(['lobby-june',600,450,1.1],'離節目還有兩個小時。\n\nJune 說她要練習，\n可是有人看著，她就念不出來。\n\n「那我們一起，」你說，\n「你念你的，我上我的課。」','你們兩個，\n一人坐在爐子的一邊，\n各自小聲地唸著英文。\n\n貓坐在中間，\n看起來很困擾。'),
T('塔上，開播前五分鐘',at('st-ready',600,560,1.7,LOW),'June 坐在麥克風前，\n張開嘴。\n\n一秒。兩秒。三秒。\n沒有聲音。',
 '你認得這三秒。',
 ['June','What if I stop?','要是我停住了呢？']),
pick(['st-ready',600,560,1.7,{f:'brightness(.6)'}],'你可以說「你很棒」，\n也可以說「不要緊張」。\n\n可是當時的你，\n想聽到的不是那些。',
 ["Then we'll wait.",'那我們就等。',['June','How long?','等多久？'],['你','We have all night.','我們有一整晚。']],
 ['I stopped, too. Right here.','我也停過，就在這裡。',['June','Really? You?','真的？你？'],'你點點頭。\n比誰都久。']),
T('',at('st-ready',600,680,1.6,LATE),'你把桌邊那張小卡，\n推到她面前。',
 ['桌邊的小卡','Nervous? Learn one small thing first. Then say hello.','緊張嗎？先學一件小事，再說 hello。'],
 '門邊有人輕輕敲了兩下。\n是 Vera。'),
build(['st-ready',600,680,1.6,LATE],'她教 June 一件小事：\n怎麼呼吸。',['Vera','Breathe low and slow. Your voice will follow.','吸深一點，慢慢來。聲音會跟上的。'],'June 吸了一口氣。\n\n你也跟著吸了一口。\n這個聲音，你真的聽過。'),
record,
air('今晚，你只負責開場。\n\n剩下的，是她的。','Tonight we have a guest. She has four lines. Please listen.','今晚我們有一位來賓。她有四行詩。請聽。'),
T('',at('st-live',600,450,1),['June','I was a window in the night.','我是夜裡的一扇窗。'],['June','I thought no one could see.','我以為沒有人看得見。'],
 '然後，她停住了。',B('等她')),
T('',at('st-live',600,250,1.7,{live:1}),'三秒。',B('再等'),'六秒。\n\n你沒有幫她接話。\n沒有人替她回答。',B('再等'),'九秒。',
 ['June','Then someone turned a light on,','然後，有人點亮了一盞燈，'],['June','and said good night to me.','對我說了晚安。']),
T('',WIDE('valley'),'你走到窗邊。\n\n一扇窗，亮了。\n再一扇，再一扇。',WIDE('valley-car'),'山路上，車燈閃了四下。\n\n一行，一下。',B('第 28 晚結束')),
finish],
29:[
T('第二十九天早上',at('box-day',415,650,2.6),'信箱塞不下了。\n十四封信，\n全都是寫給「那扇窗」的。',
 at('lobby-noon',600,450,1),'Vera 很早就走了。\n\n204 的床鋪得很整齊，\n枕頭上放著一捲帶子，\n和一張紙條。',
 at('note-vera',600,430,1.6),['Vera 的紙條',"It isn't mine to tell. Play it for his sister, not for the valley.",'這不該由我說。請放給他姊姊聽，不要放給山谷聽。'],
 at('play-1025',475,400,1.7),'標籤上，寫著 10/25。'),
T('下午，大廳',at('names-19',600,450,1),['Ben','Twenty names! Then the town will fix the phone line!','二十個名字！鎮公所就會來修電話線！'],
 ['Ben','People can call in. On the air! Think about it!','大家就可以打電話進來，在節目上說話！你想想看！'],
 '名單上，已經有十八個名字。'),
signUp,
T('',at('lobby-plain',860,400,2),'名單傳到 Nora 面前。\n\n她拿起筆，看了很久。',
 ['Nora','This pen is dry.','這枝筆沒水了。'],['Ben',"It's a new pen.",'這是新的筆。'],['Nora',"Then it's a bad pen.",'那就是一枝爛筆。'],
 '如果是平常，大家會笑。\n今天沒有人笑。',
 '你看見她手邊，有一封信。\n信封上是一家電信公司的名字。\n\n她把信翻了過去。'),
klass(['names-19',600,450,1.1],'大家都走了。\n名單留在桌上，十九個名字。\n\n你想不通她為什麼不簽。\n\n想不通的時候，\n就先去做一件你做得到的事。','你回來了。\n\n第二十行，還是空的。'),
hear({cam:['play-1025',475,400,1.9],intro:'紙條上說，要放給 Nora 聽。\n\n你得先知道裡面是什麼。\n你把門關上，\n音量轉到最小。\n\n節目好像已經結束了，\n可是他忘了關錄音。',line:['Eli（錄音帶）','Vera, how long do I have?','Vera，我還有多久？'],show:'Vera, how ＿＿＿ do I have?',opts:['much','long','many'],ok:1,wrong:'你的手有點抖。\n\n你倒回去，再聽一次。',right:'房間忽然變得很冷。'}),
T('',at('play-1025',475,400,2.3),['Vera','Until the snow, maybe.','也許，到下雪的時候。'],
 '10/12 背景裡的那個女人。\n教 June 呼吸的那個聲音。\n\n是同一個人。'),
wall('10/25',['play-1025',600,450,1.1],'「我還有多久？」\n\n他在問什麼？',[["It's about his health.",'是他的身體。','咳嗽，喝茶，把話讓給別人說。\n一件一件，連在一起。'],["It's about leaving.",'是他要離開。','下雪以後，公車就上不來了。\n也許他在算日子。'],["I can't tell yet.",'現在還看不出來。','你不敢猜。\n這一次，猜錯了會很難受。']]),
T('',at('play-1025',600,450,1.1,LATE),'「放給他姊姊聽。」\n\n你把帶子收進口袋。\n你還不知道，\n要怎麼開口。',B('先做節目')),
record,
air('今晚，你有一句話\n要說給全山谷聽，\n還有一句，不能說。','We need twenty names. We want to fix the phone line. Will you write yours?','我們需要二十個名字。我們想修好電話線。你願意寫上你的嗎？'),
T('',at('st-live',600,450,1,DIM),['你','{close}','{closezh}'],at('lobby-empty',600,450,1,LATE),'你下樓的時候，\n名單還在桌上。\n\n那枝筆，被人試過了。\n旁邊的紙上，\n畫了好幾個圈。',
 '筆有水。',B('第 29 晚結束')),
finish],
30:[
T('第三十天，早上',at('log',560,440,2,LATE),'你翻開節目紀錄本，\n想寫今天的日期。\n\n11 月 14 日。',
 '你停住了。\n\n最後那一行，寫到一半的那一行，\n也是 11 月 14 日。',
 '整整八年。'),
T('大廳',at('lobby-alder-day',500,430,2.2),['Mrs. Alder','I brought number twenty.','我帶來第二十個。'],
 at('names-20',780,640,1.9),'第二十行，\n字很小，可是很清楚：\nJune Park。\n\n她寫了自己的名字。',
 at('lobby-alder-day',860,400,2),['Nora','I have a headache. Good night.','我頭痛，晚安。'],'那時候，是下午四點。',
 at('lobby-alder-day',500,430,2.2),['Mrs. Alder','She has a headache every year. On this day.','她每年都頭痛。就在今天。']),
klass(['corr-dark',600,450,1.2],'你把一杯茶放在她的門口。\n敲了兩下，沒有等她開門。\n\n今天的旅社，特別安靜。\n\n你坐在樓梯上，\n上完今天的課。','你經過她的門口。\n\n杯子是空的。\n\n你沒有說話，\n把杯子收走，\n換了一杯熱的。'),
record,
air('八年前的今天，\n也有一個人坐在這裡。\n\n他的最後一句話，\n沒有說完。','Eight years ago, this station went quiet. Tonight it is not quiet.','八年前，這個電台安靜了下來。今晚，它不安靜。'),
T('',at('st-live',600,450,1,DIM),['你','Thank you for listening.','謝謝你們收聽。'],['你','{close}','{closezh}'],WIDE('valley-car'),'車燈，閃了兩下。\n磨坊的窗，學校的窗，\n很遠的那一扇窗。\n\n今晚，全都亮著。',B('關機器')),
T('節目結束後',at('notice',650,440,1.4,LATE),'你想送 Nora 一樣東西。\n\n那張徵人啟事，\n你想把它裱起來，\n掛在大廳。'),
find(['notice-back',600,440,1.15],'你把紙攤平在燈下，翻到背面。\n\n是那張帶你來的地圖。\n你看過它一百遍。\n可是今天，好像有什麼不一樣。',['你','Look at the corner. There is a date.','看角落。那裡有一個日期。'],
 ['左上角的山',['notice-back',380,260,2.4],'只有一座山。\n鉛筆線畫得很輕鬆，\n像在哼歌。'],
 ['中間的路',['notice-back',620,560,2.2],'你走過這條路。\n從公車站，到這扇門。'],
 ['右下角',['notice-back',860,725,3],'很淡很淡的鉛筆字。\n\nNov 10。\n十一月十日。',1],
 ['旅社的名字',['notice-back',620,390,2.6],'Echo Inn。\n這個你認得。']),
T('',at('notice-back',860,725,3),'十一月十日。\n\n節目停掉，是十一月十四日。',
 ['你','He was looking for a new host... before that night.','他在那一晚之前……就在找新的主持人了。'],
 '你一直以為，\n是節目先停了，他才離開。\n\n順序，不是這樣的。',
 WIDE('corr-203'),'你拿著紙走下樓。\n\n二樓盡頭，\n燈亮著。',B('第 30 晚結束')),
finish],
31:[
T('第三十一天，下午兩點',at('hall',600,500,1.3),'今天，樓梯上\n沒有天氣卡。',
 at('lobby-tea',860,400,2),'Nora 坐在櫃台後面。\n你把那張紙，\n背面朝上，放在她面前。',
 ['你','I found something. On the back.','我發現一件事。在背面。'],
 '第一天晚上，她只看過正面。',at('notice-back',860,725,3),'她把紙拿近。\n再拿近。\n\nNov 10。'),
build(['lobby-tea',860,400,2],'她開口，又停下來。\n\n像是有一句話，\n順序全亂了。',['Nora','He left because of me.','他是因為我才離開的。'],'她說出來以後，\n自己也嚇了一跳。\n\n你沒有接話。\n九秒，你也等得起。'),
T('',at('lobby-tea',860,400,2),['Nora','But this is before. Four days before.','可是這是之前寫的。四天前。'],
 '你的口袋裡，\n還有一捲帶子。\n\n你想起一件事。\n你曾經沒有問過她，就放了帶子。\n你說過：下一次，我會先問。'),
pick(['lobby-tea',860,400,2],'你把 10/25 放在桌上。',
 ['There is a tape. It is for you. Do you want to hear it?','有一捲帶子，是給你的。你想聽嗎？',['Nora','Is it bad?','是不好的事嗎？'],['你',"I don't know. But you're not alone.",'我不知道。可是，你不是一個人。']],
 ["You don't have to. But I don't want to hide it.",'你不用聽。可是，我不想瞞你。',['Nora','You found it two days ago.','你兩天前就找到了。'],['你','Yes. I was afraid to tell you.','對。我不敢告訴你。']]),
T('',at('play-1025',600,450,1.1),'她點了一下頭。\n\n你按下播放。',['Eli（錄音帶）','Vera, how long do I have?','Vera，我還有多久？'],['Vera','Until the snow, maybe.','也許，到下雪的時候。'],
 at('lobby-tea',860,400,2),'Nora 慢慢地坐下來。\n\n她的手，\n找了兩次，\n才找到椅背。',
 ['Nora','Again.','再放一次。'],
 '你放了四次。'),
klass(['lobby-tea',632,370,1.8],'她說，她想一個人坐一會兒。\n\n你站在旁邊，什麼都幫不上。\n然後你發現，\n有時候能做的，就是不要走太遠。\n\n你坐到樓梯上，\n做今天該做的事。','你回來了。\n\n她還坐在那裡。\n可是桌上，多了兩杯茶。\n\n一杯是你的。'),
hear({cam:['lobby-tea',860,400,2.1],intro:'她看著窗外的塔，\n說得很慢。',line:['Nora','Eight years. I thought he was angry with me.','八年了。我以為他在生我的氣。'],show:'Eight years. I thought he was ＿＿＿ with me.',opts:['hungry','angry','happy'],ok:1,wrong:'她沒有看你。\n\n可是，她又說了一次。',right:'八年。\n\n你只吞回去一句話，\n就難過了三個星期。'}),
T('',at('lobby-tea',860,400,2),['你','Why would he be angry?','他為什麼要生氣？'],'她的手，放到了圍裙口袋上。\n\n那裡面，有很輕的金屬聲。',
 ['Nora',"It's late.",'很晚了。'],'那時候，是下午三點。',B('上塔')),
record,
air('你不會說出她的事。\n\n可是，你可以說你自己的。','Today I learned something new. Maybe we don\'t know the whole story.','今天我知道了一件新的事。也許，我們都還不知道完整的故事。'),
T('',at('st-live',600,450,1,DIM),['你','{close}','{closezh}'],WIDE('corr-203'),'深夜，你聽見走廊有聲音。\n\n你把門打開一條縫。',
 '二樓盡頭，Nora 站在 203 前面。\n手上，拿著一把鑰匙。',
 '她站了很久。',WIDE('corr-dark'),'然後，她把鑰匙\n放回口袋，\n走了。',
 at('corr-dark',600,800,2.6),'只有貓還坐在那裡。\n\n今晚，牠沒有打呵欠。',B('第 31 晚結束')),
finish]});
Object.assign(END,{17:['play-928','還有六捲，不知道在誰的手上。'],18:['lobby-alder','「有一天晚上，他沒有說。」\n\n那天晚上，發生了什麼事？'],19:['sign-open','旅社開門了。\n風，還會用螺絲起子。'],20:['valley','最遠的那扇窗，\n你還不知道是誰。'],21:['postcard-lin','Nora 不再假裝了。\n\n行李箱最底下，\n還有一張明信片，沒有回。'],22:['book-last','Find someone before winter.\n\n他找到了嗎？'],23:['book-41','弟弟。\n\n她只說了這一件事。\n你不急。'],24:['weather-story','錄音機修好了。\n明天，可以聽見更小的聲音。'],25:['lobby-table','四個音。\n你還不知道那是什麼歌。'],26:['poem','現在你知道，\n那扇窗是誰了。'],27:['map-three','三座塔。\n一座亮著，兩座沒有回應。'],28:['st-live','你第一次，陪別人\n走過你自己停住的地方。'],29:['names-19','十九個名字。\n還差一個。'],30:['notice-back','十一月十日，和十一月十四日。\n\n中間的四天，發生了什麼事？'],31:['corr-dark','你已經開口說了三十一個晚上。\n\n第 32 晚還在準備中。']});
const LASTN=31;
let steps=nights[1];
function begin(n){S={v:7,n,i:0,seen:[],done:S.done,eps:S.eps,last:S.last,url:S.url,mute:S.mute,nomusic:S.nomusic,name:S.name,words:S.words,clue:S.clue,close:S.close,marks:S.marks||{}};take=null;save();preload(n);show()}
// 玩到一半回首頁：記住這一晚停在哪裡
const KEEP=['i','seen','learn','went','rec','norec','pick','ans','order','signed','stay'];
function leave(){if(S.n&&steps[S.i]!==finish&&S.i>0){const m={};KEEP.forEach(k=>{if(S[k]!==undefined)m[k]=S[k]});(S.marks=S.marks||{})[S.n]=m}if(recStop)recStop();click();home()}
function resume(n){const m=S.marks&&S.marks[n];begin(n);if(m){Object.assign(S,m);take=null;save();show()}}
function home(){document.body.classList.remove('tall');document.body.classList.add('home');run++;const id=run;hush();clear();S.n=0;take=null;save();document.title='回聲旅社 Echo Inn';$('day').textContent='';
 const d=S.done,nx=d+1,scene=()=>look(d?'inn-lit':'arrive',d?640:610,470,1);place(true);scene();$('view').classList.toggle('lit',!!d);
 // 標題：收音機的刻度，指針滑到 97
 const hd=el('div','title'),dial=el('div','dial');dial.setAttribute('aria-hidden','true');for(let f=88;f<=106;f++){const t=el('i',f%3===1?'big':'');if(f%3===1)t.append(el('b','',f));dial.append(t)}dial.append(el('u'));
 hd.append(el('h1','','回聲旅社'),el('p','sub','ECHO INN'),dial);
 const box=el('div','cta');let going=0;
 // 按下去：標題淡出，鏡頭推向大門，再進入那一晚
 const half=!!(S.marks&&S.marks[nx]),enter=n=>()=>{if(going)return;going=1;click();preload(n);document.body.classList.add('enter');cam=d?[640,610,4.2]:[610,520,3];place();$('shade').style.opacity=1;wait(matchMedia('(prefers-reduced-motion:reduce)').matches?0:1500).then(()=>{if(id===run)resume(n)})};
 if(!d)box.append(el('p','s','夜裡的山路盡頭，有一家亮著燈的旅社。'),btn(half?'繼續第 1 晚':'走向旅社',enter(1)),el('p','s fine','一晚大約 10 分鐘，中間會去上一段英文課。\n會用到麥克風，建議戴耳機。'));
 else if(nx<=LASTN){const early=S.last===today();box.append(el('p','s',half?'第 '+nx+' 晚還沒結束，位子幫你留著。':early?'今晚已經開口了，明天晚上再上塔吧。':'燈還亮著，電台在等你。'),btn(half?'繼續第 '+nx+' 晚':early?'想先看第 '+nx+' 晚':'推開門，第 '+nx+' 晚',enter(nx),early&&!half?'go alt':'go'))}
 else box.append(el('p','s','三十一個晚上都播完了。第 32 晚還在準備中。'));
 box.append(btn(d?'翻開節目冊':'偷看後面的晚上',book,'link'));add(hd,box)}
// 節目冊：聽以前的錄音，或再玩一次
async function book(){click();const id=++run;clear();document.body.classList.add('book');add(el('h2','','你的節目冊'));const box=el('div','eps');add(box,btn('闔上節目冊',()=>{click();document.body.classList.remove('book');home()},'go alt'));
 const list=[];for(let n=1;n<=Math.min(S.done,LASTN);n++)list.push([n,'第 '+n+' 晚',await getEp('n'+n)]);const old=await getEp('day1-v2');if(old)list.push([0,'舊版試玩的錄音',old]);if(id!==run)return;
 list.forEach(([n,t,b])=>{const r=el('div','ep'),sp=el('span','',t),wd=n&&S.words&&S.words[n];if(wd)sp.append(el('small','s wd',wd));r.append(sp);if(b)r.append(btn('聽',async x=>{if(x.textContent==='播放中')return;x.textContent='播放中';try{await onRadio(b)}finally{x.textContent='聽'}},'link'));else r.append(el('small','s','沒有錄音'));if(n)r.append(btn('再玩一次',()=>{click();begin(n)},'link'));box.append(r)});
 const nx=S.done+1;if(nx>LASTN)return;box.append(el('h3','','還沒播的晚上'));for(let n=nx;n<=Math.min(nx+3,LASTN);n++){const r=el('div','ep'),half=S.marks&&S.marks[n];r.append(el('span','','第 '+n+' 晚'+(n===nx?'（現在這一晚）':'')));if(half)r.append(btn('從頭開始',()=>{click();delete S.marks[n];begin(n)},'link'));r.append(btn(half?'繼續':n===nx?'開始':'偷看',()=>{click();resume(n)},'link'));box.append(r)}box.append(el('p','s sp','偷看不會影響進度，首頁還是會等你播完第 '+nx+' 晚。'))}
function show(){if(!nights[S.n])return home();document.body.classList.remove('tall','home','enter','book');steps=nights[S.n];if(!(S.i>=0&&S.i<steps.length))S.i=0;run++;hush();clear();$('day').textContent='第 '+S.n+' 晚';document.title='回聲旅社｜第 '+S.n+' 晚';steps[S.i]();ahead()}
// ---------- 設定：課程連結、名字、音樂、聲音 ----------
const fixUrl=t=>{t=t.trim();if(!t)return '';if(!/^[a-z][a-z0-9+.-]*:/i.test(t))t='https://'+t;try{const u=new URL(t);return /^https?:$/.test(u.protocol)&&/\./.test(u.hostname)?u.href:null}catch(e){return null}};
function settings(){const d=$('dlg');if(d.open)return;d.replaceChildren();const h=el('h2','','設定');h.id='dlgt';
 const l=el('label','','英文課的連結'),i=el('input'),m=el('p','err');i.id='curl';l.htmlFor='curl';i.type='url';i.inputMode='url';i.autocapitalize='off';i.placeholder='貼上課程網址';i.value=S.url||COURSE;m.setAttribute('aria-live','polite');
 const put=()=>{const c=$('course');if(c)c.href=S.url||COURSE};
 const keep=()=>{const u=fixUrl(i.value);if(u===null){m.textContent='這個網址好像不完整，再檢查一下。';return false}S.url=u===COURSE?'':u;save();put();m.textContent='';return true};
 const def=btn('改回原本的課程',()=>{i.value=COURSE;keep()},'link');i.oninput=()=>{m.textContent=''};
 const nl=el('label','','你的名字'),n=el('input');n.id='cname';nl.htmlFor='cname';n.type='text';n.maxLength=20;n.value=S.name||'';n.placeholder='第 7 晚會問你，也可以先不填';
 const row=(t,k,after)=>{const r=el('div','row'),b=btn('',()=>{S[k]=!S[k];save();up();after()},'tg'),up=()=>{b.textContent=S[k]?'關':'開';b.setAttribute('aria-pressed',!S[k]);b.setAttribute('aria-label',t+(S[k]?'：關':'：開'))};up();r.append(el('span','',t),b);return r};
 const close=btn('存好，回到旅社',()=>{if(!keep()){i.focus();return}const v=n.value.trim();if(v||S.name)S.name=v;save();d.close()});
 d.append(h,l,i,m,el('p','s hint','改了以後，每一晚的「去上英文課」都會打開這個連結。'),def,nl,n,row('背景音樂','nomusic',()=>{audio();if(bg)bg.gain.value=S.nomusic?0:1;music()}),row('說話和音效','mute',()=>{if(S.mute&&window.speechSynthesis)speechSynthesis.cancel();audio();if(master)master.gain.value=S.mute?0:1}),close);d.showModal();close.focus({preventScroll:true})}
$('back').onclick=leave;$('set').onclick=()=>{audio();settings()};
// 從課程頁按上一頁回來時，馬上接著往下走
addEventListener('pageshow',e=>{if(e.persisted&&S.n&&S.went&&steps[S.i].klass)show()});
if(window.speechSynthesis)speechSynthesis.getVoices();if(S.n)preload(S.n);show();
