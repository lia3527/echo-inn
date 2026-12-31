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
async function speak(text,who){text=voiced(text);if(!audio())return;hush();const me=said,buf=await clip(CAST[who]||'you',text);if(me!==said)return;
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
  place(first||(change&&o.cut!==false));dimTo(o.f);$('shade').style.opacity=o.dark||0;$('clock').classList.toggle('on',!!o.clock);$('clock').textContent=o.clock||'';$('names').hidden=img!=='ledger-name';if(img==='ledger-name')$('names').replaceChildren(...[0,1,2,3,4,5].map(()=>el('span','',S.name||'Host')));
  $('view').className=[o.live&&'onair',o.sig&&'sig',/^st-/.test(img)&&'lamps',o.k203&&'k203'].filter(Boolean).join(' ')}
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
17:['bus-box','play-928','tapes','room','lobby-plain','hall','st-ready','st-live']};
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
const fill=t=>t.replace(/\{name\}/g,S.name||'Host'),voiced=t=>t.replace(/(My name is )?\{name\}\.? ?/g,'').trim();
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
17:[["Next time, I will ask.","下一次，我會先問。"],["I'm sorry I ＿＿＿. Next time, I will ＿＿＿.","說一件你想道歉的小事，例如 was late（遲到了）","I'm sorry I was late. Next time, I will leave early."],[null,'用今天課裡學到的一句，或任何你想說的話']]};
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
  rec.ondataavailable=e=>e.data.size&&ch.push(e.data);rec.onstop=async()=>{recStop=null;clearInterval(timer);if(master)master.gain.value=S.mute?0:1;const bl=new Blob(ch,{type:rec.mimeType||'audio/webm'});stopStream();if(id!==run)return;if(bl.size<800)return pickUi('沒有錄到聲音，再試一次。');take=bl;S.norec=false;save();review()};
  clear();add(el('p','who','正在錄音'));sayIt();
  const t=el('p','time','0:00'),bar=el('div','bar'),f=el('i');t.setAttribute('aria-live','off');bar.append(f);const s=btn('說完了',()=>rec.state!=='inactive'&&rec.stop(),'go rec');add(t,bar,s);focus(s);
  let an,dt;if(ac){an=ac.createAnalyser();ac.createMediaStreamSource(stream).connect(an);dt=new Uint8Array(an.fftSize)}
  const t0=Date.now();if(master)master.gain.value=0;rec.start();recStop=()=>rec.state!=='inactive'&&rec.stop();timer=setInterval(()=>{const u=(Date.now()-t0)/1000;t.textContent=mmss(Math.floor(u));if(an){an.getByteTimeDomainData(dt);let p=0;for(const v of dt)p=Math.max(p,Math.abs(v-128));f.style.width=Math.min(100,p*2.2)+'%'}if(u>30&&rec.state!=='inactive')rec.stop()},90)}
 const review=()=>{clear();add(el('h2','','這是你的第 '+S.n+' 集'),el('p','s',S.n===1?'不用完美。這一版會留下來，以後可以回來聽自己的起點。':'不用完美，說出口就算完成。'),btn('聽聽看',()=>plain(take).catch(()=>{}),'go alt'),btn('再錄一次',()=>pickUi(),'go alt'));const b=btn('就用這一版',async b=>{b.disabled=true;hush();const ok=await dbDo('readwrite',s=>s.put(take,'n'+S.n)).then(()=>1,()=>0);S.rec=true;if(ok)S.eps[S.n]=today();save();if(id===run)next()});add(b);focus(b)};
 loadTake().then(b=>{if(id!==run)return;b?review():pickUi()})}
function echo(){const id=run;look('inn-lit',774,430,2.2,{sig:1});const p=narr('塔亮了。\n八年來的第一次。');(async()=>{await wait(2600);if(id!==run)return;look('inn-lit',640,450,1,{sig:1});if(take===null&&!S.norec)await loadTake();if(id!==run)return;if(take&&!S.norec){p.textContent='過了幾秒，山谷把你的聲音還給你。';await onRadio(take,true);if(id!==run)return;p.textContent='過了幾秒，山谷把你的聲音還給你。\n\n聽起來有點陌生。\n但那是你的聲音，你真的說出來了。'}else p.textContent='山谷很安靜。\n\n但你真的說出來了。';cont('等等看有沒有人回應')})()}
// 播出：先說固定台詞，再放玩家的錄音。劇情只回應固定台詞，不判斷錄音內容。
const air=(intro,en,zh)=>{const f=function(){const id=run;look('st-ready',600,300,1.35);narr(intro);const b=btn('按下播出鍵',()=>{clear();click();look('st-live',600,250,1.7,{live:1});line(en,zh,'你');const go=btn('繼續說',async()=>{hush();clear();look('st-live',600,450,1,{live:1});const p=narr('');await loadTake();if(id!==run)return;const has=take&&!S.norec;p.textContent=has?'你的聲音傳出去了。':'現在，把想說的話說出口。';if(has)await onRadio(take);else{sayIt();await wait(1500)}if(id!==run)return;cont()});add(go);focus(go)});add(b);focus(b)};f.items=[['你',en,zh]];return f};
function finish(){const n=S.n;if(S.done<n)S.done=n;S.last=today();save();look(END[n][0],600,470,1,{f:'brightness(.55)'});add(el('h2','','第 '+n+' 晚結束'));
 loadTake().then(b=>{if(b&&!S.norec&&h.isConnected)h.after(btn('重聽今晚的節目',()=>{audio();onRadio(b)},'go alt'))});
 const h=el('p','s',END[n][1]);if(S.learn)add(el('p','s','今天帶回來的：'+S.learn));add(h);
 add(btn('回到旅社門口',()=>{click();home()},'go next'))}
const beep=(f,d,len,vol,type)=>{if(audio())tone(f,ac.currentTime+d,len,vol,type)};
// ---------- 去上英文課，再回來（不計時） ----------
const klass=(cam,why,back)=>{const f=function(){const id=run,url=()=>S.url||COURSE;document.body.classList.add('tall');place(true);look(...cam);
 const link=(t,c)=>{const a=el('a',c,t);a.href=url();return a};
 const home2=()=>{if(id!==run)return;clear();narr(back);const l=el('label','q','今天帶了什麼回來？'),i=el('input');i.id='learn';l.htmlFor='learn';i.type='text';i.maxLength=120;i.autocapitalize='off';i.placeholder='一個字或一句英文，不寫也可以';i.value=S.learn||'';i.oninput=()=>{S.learn=i.value;save()};
  add(l,i,link('回去再上一點','link'));const b=btn('我上完了',()=>{click();S.learn=i.value.trim();if(S.learn){S.words=S.words||{};S.words[S.n]=S.learn}next()});add(b)};
 if(S.went)return home2();
 narr(why);const a=link('去上英文課','go stick');a.onclick=()=>{audio();S.went=1;save();setTimeout(home2,900)};
 const d=el('details'),i=el('input');i.type='url';i.value=url();i.setAttribute('aria-label','課程網址');const m=el('p','err');m.setAttribute('aria-live','polite');i.oninput=()=>{const ok=/^https?:\/\/\S+\.\S+/i.test(i.value.trim());m.textContent=ok?'':'請貼上 http 或 https 開頭的網址。';if(ok){S.url=i.value.trim();save();a.href=S.url}};d.append(el('summary','','換一門課'),i,m);
 add(a,el('p','s sp','不計時，上多久都可以。上完按手機的「上一頁」，就會回到這裡。'),btn('我用別的 App 上課',()=>{click();S.went=1;save();home2()},'go alt'),d,btn('今天先不上課',()=>{click();next()},'link'))};f.klass=1;return f};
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
const CAST={'你':'you','你（心裡）':'you','你（小聲）':'you','Nora':'nora','旅社的人':'nora','客戶':'client','同事':'mate','紙上寫著':'eli','桌邊的小卡':'eli','小卡的背面':'eli','最後一行':'eli','門後的說明':'sign','Ben':'ben','Ben 的紙條':'ben','天氣紙條':'ben','Sam':'sam','Eli（錄音帶）':'eli','小標籤':'eli','盒蓋上的字':'eli','你（錄音）':'you','Nora 的字條':'nora','天氣卡':'sign','R.A. 的紙條':'ra','聽眾甲':'l1','聽眾乙':'l2','聽眾丙':'l3'};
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
const LASTN=17;
let steps=nights[1];
function begin(n){S={v:7,n,i:0,seen:[],done:S.done,eps:S.eps,last:S.last,url:S.url,mute:S.mute,name:S.name,words:S.words,clue:S.clue};take=null;save();preload(n);show()}
function home(){document.body.classList.remove('tall');document.body.classList.add('home');run++;const id=run;hush();clear();S.n=0;take=null;save();document.title='回聲旅社 Echo Inn';$('day').textContent='';
 const d=S.done,nx=d+1,scene=()=>look(d?'inn-lit':'arrive',d?640:610,470,1);place(true);scene();$('view').classList.toggle('lit',!!d);
 // 標題：收音機的刻度，指針滑到 97
 const hd=el('div','title'),dial=el('div','dial');dial.setAttribute('aria-hidden','true');for(let f=88;f<=106;f++){const t=el('i',f%3===1?'big':'');if(f%3===1)t.append(el('b','',f));dial.append(t)}dial.append(el('u'));
 hd.append(el('h1','','回聲旅社'),el('p','sub','ECHO INN'),dial);
 const box=el('div','cta');let going=0;
 // 按下去：標題淡出，鏡頭推向大門，再進入那一晚
 const enter=n=>()=>{if(going)return;going=1;click();preload(n);document.body.classList.add('enter');cam=d?[640,610,4.2]:[610,520,3];place();$('shade').style.opacity=1;wait(matchMedia('(prefers-reduced-motion:reduce)').matches?0:1500).then(()=>{if(id===run)begin(n)})};
 if(!d)box.append(el('p','s','夜裡的山路盡頭，有一家亮著燈的旅社。'),btn('走向旅社',enter(1)),el('p','s fine','一晚大約 10 分鐘，中間會去上一段英文課。\n會用到麥克風，建議戴耳機。'));
 else if(nx<=LASTN){const early=S.last===today();box.append(el('p','s',early?'今晚已經開口了，明天晚上再上塔吧。':'燈還亮著，電台在等你。'),btn(early?'想先看第 '+nx+' 晚':'推開門，第 '+nx+' 晚',enter(nx),early?'go alt':'go'))}
 else box.append(el('p','s','十七個晚上都播完了。第 18 晚還在準備中。'));
 if(d)box.append(btn('翻開節目冊',book,'link'));add(hd,box)}
// 節目冊：聽以前的錄音，或再玩一次
async function book(){click();const id=++run;clear();document.body.classList.add('book');add(el('h2','','你的節目冊'));const box=el('div','eps');add(box,btn('闔上節目冊',()=>{click();document.body.classList.remove('book');home()},'go alt'));
 const list=[];for(let n=1;n<=Math.min(S.done,LASTN);n++)list.push([n,'第 '+n+' 晚',await getEp('n'+n)]);const old=await getEp('day1-v2');if(old)list.push([0,'舊版試玩的錄音',old]);if(id!==run)return;
 list.forEach(([n,t,b])=>{const r=el('div','ep'),sp=el('span','',t),wd=n&&S.words&&S.words[n];if(wd)sp.append(el('small','s wd',wd));r.append(sp);if(b)r.append(btn('聽',async x=>{if(x.textContent==='播放中')return;x.textContent='播放中';try{await onRadio(b)}finally{x.textContent='聽'}},'link'));else r.append(el('small','s','沒有錄音'));if(n)r.append(btn('再玩一次',()=>{click();begin(n)},'link'));box.append(r)})}
function show(){if(!nights[S.n])return home();document.body.classList.remove('tall','home','enter','book');steps=nights[S.n];if(!(S.i>=0&&S.i<steps.length))S.i=0;run++;hush();clear();$('day').textContent='第 '+S.n+' 晚';document.title='回聲旅社｜第 '+S.n+' 晚';steps[S.i]();ahead()}
const mu=()=>{$('mute').textContent=S.mute?'聲音：關':'聲音：開';$('mute').setAttribute('aria-pressed',!!S.mute)};
// 從課程頁按上一頁回來時，馬上接著往下走
addEventListener('pageshow',e=>{if(e.persisted&&S.n&&S.went&&steps[S.i].klass)show()});
$('mute').onclick=()=>{S.mute=!S.mute;save();mu();if(S.mute&&window.speechSynthesis)speechSynthesis.cancel();audio();if(master)master.gain.value=S.mute?0:1};
mu();if(window.speechSynthesis)speechSynthesis.getVoices();if(S.n)preload(S.n);show();
