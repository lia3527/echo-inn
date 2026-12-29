'use strict';
const $=i=>document.getElementById(i),q=new URLSearchParams(location.search);
const KEY='echoInn.day1.v2',EP='day1-v2',COURSE='https://sat.cool/course/138',NEED=q.has('fast')?6:180;
let S={i:0,seen:[],asked:[]};try{S=Object.assign(S,JSON.parse(localStorage[KEY]||'{}'))}catch(e){}
const save=()=>{try{localStorage[KEY]=JSON.stringify(S)}catch(e){}};
// ---------- 錄音存放 ----------
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('echoInn',1);r.onupgradeneeded=()=>r.result.createObjectStore('ep');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const dbDo=async(m,f)=>{const d=await db();try{return await new Promise((ok,no)=>{const t=d.transaction('ep',m),r=f(t.objectStore('ep'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})}finally{d.close()}};
let take=null;const loadTake=async()=>take||(take=await dbDo('readonly',s=>s.get(EP)).catch(()=>null)||null);
// ---------- 聲音 ----------
let ac,master,wind,playing=[];
function audio(){if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;ac=new A();master=ac.createGain();master.gain.value=S.mute?0:1;master.connect(ac.destination);
  wind=noise(4,true);const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=320;const g=ac.createGain();g.gain.value=.05;wind.connect(f).connect(g).connect(master);wind.start()}
  if(ac.state==='suspended')ac.resume().catch(()=>{});return ac}
function noise(sec,loop){const b=ac.createBuffer(1,ac.sampleRate*sec,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=ac.createBufferSource();s.buffer=b;s.loop=!!loop;return s}
function tone(f,t,len,vol,type='sine'){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(master);o.start(t);o.stop(t+len+.05)}
function hiss(len,vol){if(!audio())return;const n=noise(len),f=ac.createBiquadFilter(),g=ac.createGain();f.type='bandpass';f.frequency.value=1700;f.Q.value=.6;g.gain.setValueAtTime(vol,ac.currentTime);g.gain.linearRampToValueAtTime(0,ac.currentTime+len);n.connect(f).connect(g).connect(master);n.start();playing.push(n)}
function chime(){if(!audio())return;[392,494,587,784].forEach((f,i)=>tone(f,ac.currentTime+i*.13,1.2,.13))}
function click(){if(audio())tone(170,ac.currentTime,.07,.2,'triangle')}
function ring(){if(!audio())return;const t=ac.currentTime;for(let i=0;i<26;i++){tone(i%2?1180:940,t+i*.045,.22,.16);tone(i%2?2360:1880,t+i*.045,.12,.05)}}
function purr(){if(!audio())return;for(let i=0;i<24;i++)tone(i%8<4?52:46,ac.currentTime+i*.055,.07,.3,'triangle')}
function hush(){playing.forEach(x=>{try{x.stop?x.stop():x.pause()}catch(e){}});playing=[];if(window.speechSynthesis)speechSynthesis.cancel()}
function speak(text,rate=.9){if(!window.speechSynthesis)return;hush();const u=new SpeechSynthesisUtterance(text),v=speechSynthesis.getVoices().filter(v=>/^en[-_]/i.test(v.lang));u.lang='en-US';u.voice=v.find(x=>/Samantha|Ava|Allison|Google US/i.test(x.name))||v.find(x=>/en[-_]US/i.test(x.lang))||v[0]||null;u.rate=rate;speechSynthesis.speak(u)}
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
  $('view').className=[o.live&&'onair',o.sig&&'sig',o.k203&&'k203'].filter(Boolean).join(' ')}
['office','notice','lobby','lobby-key','arrive','inn-dark','st-empty','st-ready','st-live','inn-lit'].forEach(n=>{new Image().src='img/'+n+'.jpg'});
// ---------- 介面小工具 ----------
let run=0;const wait=ms=>new Promise(r=>setTimeout(r,ms));
function el(t,c,x){const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function btn(x,f,c='go'){const b=el('button',c,x);b.type='button';b.onclick=()=>{audio();f(b)};return b}
const add=(...e)=>{$('body').append(...e);$('panel').scrollTop=0};
const clear=()=>$('body').replaceChildren();
const focus=b=>{if(run>1)b.focus({preventScroll:true})};
const next=()=>{S.i=Math.min(S.i+1,steps.length-1);save();show()};
function narr(t){const p=el('p','n',t);add(p);return p}
function line(en,zh,who='旅社的人'){add(el('p','who',who),el('p','en',en),el('p','zh',zh),btn('聽一次',()=>speak(en),'link'))}
function cont(t='繼續'){const b=btn(t,()=>{click();next()});add(b);focus(b)}
const N=(img,x,y,z,t,b,o)=>()=>{look(img,x,y,z,o);narr(t);cont(b)};
const W=(img,x,y,z,en,zh,b,o)=>()=>{look(img,x,y,z,o);line(en,zh);cont(b)};
const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
// ---------- 第 1 天 ----------
const DIM={f:'brightness(.62)'},LATE={f:'brightness(.72)'};
const V=(img,x,y,z,who,en,zh,aside,b,o)=>()=>{look(img,x,y,z,o);line(en,zh,who);if(aside)narr(aside);cont(b)};
function opts(list,f){list.forEach(([en,zh],i)=>{const b=el('button','opt');b.type='button';b.append(el('b','',en),el('span','',zh));b.onclick=()=>{audio();click();f(i)};add(b)})}
const steps=[
()=>{look('arrive',610,430,1);add(el('h1','','回聲旅社'),el('p','en','Echo Inn'),el('p','s','第 1 天，大約 10 分鐘，中間有 3 分鐘英文課。會用到聲音和麥克風，建議戴耳機。'));add(btn('開始',()=>{click();next()}))},
// 起：你為什麼來
N('office',600,450,1,'三個星期前，公司和國外客戶開會。\n螢幕那頭問了一個問題，\n整間會議室都安靜下來。'),
V('office',600,240,2,'客戶','Does anyone know why this happened?','有人知道為什麼會這樣嗎？','你知道。那份資料就是你做的。\n連句子，你都在心裡想好了。','開口回答'),
N('office',600,600,1.7,'你張開嘴，卻沒有聲音。\n\n三秒後，別人替你回答了。\n而且答錯了。'),
N('office',600,450,1,'沒有人怪你。沒有人知道你其實會。\n\n回家的路上，那句話你在心裡說了二十遍，\n每一遍都很順。','繼續',{f:'brightness(.55)'}),
N('notice',560,450,1,'你請了一個長假。\n\n某天翻一本二手書，\n裡面掉出一張舊紙。','撿起來看'),
V('notice',650,430,1.55,'紙上寫著','Host wanted. No experience needed. Just say hello.','誠徵 host。不需要經驗，只要會說 hello。'),
N('notice',650,560,1.9,'Host，\n應該是在門口接待客人的人吧。\n\n到一個沒有人認識你的地方，\n從 hello 開始，重新練習開口。\n這件事，你也許做得到。\n\n紙的背面，畫著一張地圖。','照著地圖出發'),
()=>{look('arrive',600,560,1.2);narr('你搭最後一班公車上山，\n又走了一段林間小路。\n\n天快黑的時候，你看見了燈。');cont()},
N('arrive',704,680,3.4,'路燈下坐著一隻黑貓。\n\n牠看了看你手上的紙，\n起身往門口走。','跟著牠走'),
// 承：Nora
V('inn-dark',650,600,3.1,'旅社的人',"We're not expecting anyone tonight.",'今晚沒有客人要來。','門口的人提著燈，看起來有點意外。','拿出那張紙'),
V('inn-dark',650,600,3.1,'你',"I'm here about the job.",'我是來應徵的。'),
V('inn-dark',655,590,4,'旅社的人',"This is Eli's handwriting. Where did you find it?",'這是 Eli 的字。你在哪裡找到的？','她看了很久，把紙小心摺好。'),
V('inn-dark',650,600,3.1,'旅社的人',"It's cold. Come in. I'm Nora.",'外面冷，進來吧。我叫 Nora。',null,'走進旅社'),
N('lobby',600,450,1,'大廳很暖。\nNora 沒有多問，先端來一碗湯。\n\n黑貓跳上窗邊的椅子，\n好像那一直是牠的位子。'),
V('lobby',800,470,1.5,'你','I can greet guests. I can carry bags.','我可以接待客人，也可以搬行李。'),
V('lobby',860,400,2,'Nora','Oh. Not that kind of host. A radio host.','喔，不是那種 host。是電台主持人。','Host 是接待客人的人，\n也是主持節目的人。\n\n你跑了這麼遠，原來想錯了意思。'),
function ask(){look('lobby',860,400,2);const Q=[
 ["A radio host? I can't even speak in meetings.",'電台主持人？我連開會都不敢開口。',"Then you're lucky. The station is closed.",'那你運氣很好，電台早就停了。','她把麵包推到你面前。\n你不確定她是不是在開玩笑。'],
 ['Who is Eli?','Eli 是誰？','Our host. One night he stopped in the middle of a show. He never came back.','我們的主持人。有一晚，他節目說到一半就停了，再也沒有回來。','她說得很平常。\n但擦桌子的手，停了一下。']];
 const left=[0,1].filter(i=>!S.asked.includes(i));if(!left.length)return next();
 narr(left.length===2?'你想先說什麼？':'你還想說：');
 opts(left.map(i=>Q[i]),k=>{const q=Q[left[k]];S.asked.push(left[k]);save();clear();line(q[2],q[3],'Nora');narr(q[4]);const c=btn('繼續',()=>{click();if(S.asked.length<2){clear();ask()}else next()});add(c);focus(c)})},
V('lobby',270,300,2.1,'Nora','They should tear that tower down.','那座塔早該拆了。','電台就在窗外那座塔上。\n\n她嘴上這麼說，\n眼睛卻一直看著它。'),
V('lobby',632,370,2.5,'Nora','That old thing? I never listen to it.','那台舊東西？我從來不聽。','她發現你在看櫃子上的收音機。'),
V('lobby',860,400,1.8,'Nora',"There's a bus at nine tomorrow. Stay the night.",'明天早上九點有公車下山。今晚先住下吧。','沒有工作，也沒有人留你。\n你點點頭，心裡有點失望。'),
V('lobby',640,190,2.7,'Nora','Take any room you like. Except 203.','房間隨你挑，除了 203。','牆上掛著房間鑰匙。\n203 的鉤子是空的。'),
V('lobby',860,400,2,'Nora','The line to town is dead, but the house phone works. Dial 1 for me.','打到山下的電話線斷了，不過旅社裡的內線還能用。撥 1 就能找到我。','「塔上很暗，走路小心。」\n\n可是，你沒說你要上去。'),
// 轉：塔上
N('inn-dark',770,450,2.6,'你躺在床上，睡不著。\n那句沒說出口的話，又在心裡跑了一遍。\n\n門外，黑貓輕輕叫了一聲。\n牠坐在通往塔的樓梯口，等你。','跟牠上塔'),
function explore(){look('st-empty',600,450,1);
 const T={radio:['收音機','指針停在 97。\n\nEli 說到一半的那一晚，\n用的就是這個頻率。',[200,560,2],()=>hiss(2.2,.14)],phone:['電話','話機上貼著一張小卡：\n\n「外線：已停用」\n「內線：1 大廳，其他請撥房號」\n\n旅社的每個房間，都能打到這裡。',[130,800,2.3],click],mug:['杯子','杯子裡的咖啡，還是溫的。\n\n不久前，有人上來過。',[1000,760,2.4],null],mic:['麥克風','桌面積了一層灰。\n只有麥克風，擦得很乾淨。',[795,570,2.3],null]};
 const chair=()=>{clear();look('st-empty',600,560,1.25);narr('電台停了很多年，\n卻有人一直在照顧它。\n\n桌子前面，有一張空椅子。');add(btn('坐下來',()=>{click();next()}),btn('還是回房間好了',()=>{click();clear();look('st-empty',966,600,2.3);narr('你走到樓梯口。\n黑貓沒有動，只是看著你。\n\n你想起那間會議室。\n這裡沒有客戶，也沒有同事。\n就算說得不好，也不會怎麼樣。');const b=btn('走回去，坐下來',()=>{click();next()});add(b);focus(b)},'go alt'))};
 const menu=()=>{clear();const all=Object.keys(T).every(k=>S.seen.includes(k));if(all)return chair();narr('這裡就是停播多年的電台。\n你四處看了看。');const g=el('div','grid');Object.entries(T).forEach(([k,t])=>{g.append(btn('看看'+t[0],()=>{hush();look('st-empty',...t[2]);t[3]&&t[3]();if(!S.seen.includes(k))S.seen.push(k);save();clear();narr(t[1]);const b=btn('繼續',()=>{hush();look('st-empty',600,450,1);menu()});add(b);focus(b)},'go alt'+(S.seen.includes(k)?' seen':'')))});add(g)};menu()},
N('st-ready',760,560,1.5,'你戴上耳機，靠近麥克風。\n\n沒有人在聽。\n應該很簡單才對。','說點什麼',LATE),
N('st-ready',600,560,1.7,'你張開嘴。\n\n又是那種安靜。\n跟那場會議一模一樣。','繼續',{f:'brightness(.5)'}),
V('st-ready',600,680,1.6,'桌邊的紙條，是 Eli 的字',"Can't speak? Learn one small thing first. Then say hello.",'說不出話？先學一件小事，再說 hello。','下面還有一行小字：\n「機器很老，要先暖機 3 分鐘。剛好。」','打開電源',LATE),
function study(){const id=run,url=()=>S.url||COURSE;const dim=p=>`brightness(${(.6+.4*p).toFixed(3)})`;look('st-ready',600,450,1,{f:dim(0)});
 const open=()=>{const a=el('a','go',S.start?'回到英文課':'打開英文課，開始暖機');a.href=url();a.target='_blank';a.rel='noopener';return a};
 const skip=()=>btn('試玩用：這次先跳過上課',()=>{S.start=S.start||Date.now();S.charged='skip';save();done()},'link');
 const done=()=>{if(id!==run)return;clearInterval(tm);run++;clear();document.title='暖機完成｜回聲旅社';chime();look('st-ready',600,450,1);narr(S.charged==='skip'?'機器熱好了。':'機器熱好了。\n收音機的燈慢慢亮起來。\n\n你也學了一件小事。');add(el('p','s',S.charged==='skip'?'這次沒有上課，正式玩的時候再補。':'想繼續上課也可以，電台會等你。'));cont('準備開播')};
 let tm;
 const clock=()=>{clear();add(el('h2','','機器正在暖機'));const t=el('p','time'),bar=el('div','bar'),f=el('i');bar.append(f);t.setAttribute('aria-live','off');add(t,bar,el('p','s','可以放心切到課程畫面，這裡會繼續計時。時間到會響一聲。'),open(),skip());
  const tick=()=>{if(id!==run)return clearInterval(tm);const u=Math.min(NEED,(Date.now()-S.start)/1000);t.textContent=mmss(Math.ceil(NEED-u));f.style.width=u/NEED*100+'%';dimTo(dim(u/NEED));if(u>=NEED){S.charged='class';save();done()}};tick();if(id===run)tm=setInterval(tick,500)};
 if(S.charged)return done();if(S.start)return clock();
 add(el('h2','','上 3 分鐘英文課'),el('p','s','趁機器暖機，學一件小事就好，一個字、一句話都算。課程會在新分頁打開，這裡同時計時。'));const a=open();a.onclick=()=>{audio();S.start=Date.now();save();setTimeout(clock,50)};
 const d=el('details'),i=el('input');i.type='url';i.value=url();i.setAttribute('aria-label','課程網址');const m=el('p','err');m.setAttribute('aria-live','polite');i.oninput=()=>{const ok=/^https?:\/\/\S+\.\S+/i.test(i.value.trim());m.textContent=ok?'':'請貼上 http 或 https 開頭的網址。';if(ok){S.url=i.value.trim();save();a.href=S.url}};d.append(el('summary','','換一門課'),i,m);add(a,d,skip())},
function record(){const id=run;document.title='回聲旅社｜第 1 天';look('st-ready',760,560,1.5);hush();
 const L=[["Hello? Is anyone out there?",'哈囉？有人在嗎？'],["This is Echo Inn. Hello, everyone.",'這裡是回聲旅社，大家好。'],[null,'用今天課裡學到的一句，或任何你想說的話']];
 let rec,stream,timer;S.pick=S.pick||0;
 const stopStream=()=>{stream&&stream.getTracks().forEach(t=>t.stop());stream=null};
 const pickUi=msg=>{clear();add(el('h2','','這一次，你想說什麼？'));const os=L.map((l,i)=>{const b=el('button','opt');b.type='button';b.append(el('b','',l[0]||'My own words'),el('span','',l[1]));b.onclick=()=>{audio();S.pick=i;save();upd()};add(b);return b});
  const ls=btn('先聽一次',()=>speak(L[S.pick][0]),'link'),upd=()=>{os.forEach((b,i)=>b.setAttribute('aria-pressed',i===S.pick));ls.hidden=!L[S.pick][0]};add(ls);if(msg)add(el('p','err',msg));add(btn('開始錄音',start,'go rec'));
  if(msg)add(btn('不錄音，我直接說出口',()=>{take=null;S.norec=true;save();next()},'go alt'));upd()};
 async function start(b){hush();b.disabled=true;
  if(!navigator.mediaDevices||!window.MediaRecorder)return pickUi('這個瀏覽器不能錄音。');
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){return id===run&&pickUi(e.name==='NotFoundError'?'找不到麥克風。':'沒有麥克風權限。請在網址列旁允許麥克風，再試一次。')}
  if(id!==run)return stopStream();
  const ch=[];try{rec=new MediaRecorder(stream)}catch(e){stopStream();return pickUi('這個瀏覽器不能錄音。')}
  rec.ondataavailable=e=>e.data.size&&ch.push(e.data);rec.onstop=async()=>{clearInterval(timer);if(master)master.gain.value=S.mute?0:1;const bl=new Blob(ch,{type:rec.mimeType||'audio/webm'});stopStream();if(id!==run)return;if(bl.size<800)return pickUi('沒有錄到聲音，再試一次。');take=bl;S.norec=false;save();await dbDo('readwrite',s=>s.put(bl,EP)).catch(()=>{});review()};
  clear();add(el('p','who','正在錄音'));if(L[S.pick][0])add(el('p','en',L[S.pick][0]),el('p','zh',L[S.pick][1]));else add(narr('說一句你自己的話。'));
  const t=el('p','time','0:00'),bar=el('div','bar'),f=el('i');t.setAttribute('aria-live','off');bar.append(f);const s=btn('說完了',()=>rec.state!=='inactive'&&rec.stop(),'go rec');add(t,bar,s);focus(s);
  let an,dt;if(ac){an=ac.createAnalyser();ac.createMediaStreamSource(stream).connect(an);dt=new Uint8Array(an.fftSize)}
  const t0=Date.now();if(master)master.gain.value=0;rec.start();timer=setInterval(()=>{const u=(Date.now()-t0)/1000;t.textContent=mmss(Math.floor(u));if(an){an.getByteTimeDomainData(dt);let p=0;for(const v of dt)p=Math.max(p,Math.abs(v-128));f.style.width=Math.min(100,p*2.2)+'%'}if(u>30&&rec.state!=='inactive')rec.stop()},90)}
 const review=()=>{clear();add(el('h2','','這是你的第 1 集'),el('p','s','不用完美。這一版會留下來，以後可以回來聽自己的起點。'),btn('聽聽看',()=>plain(take).catch(()=>{}),'go alt'),btn('再錄一次',()=>pickUi(),'go alt'));const b=btn('就用這一版',()=>{hush();next()});add(b);focus(b)};
 loadTake().then(b=>{if(id!==run)return;b?review():pickUi()})},
function air(){const id=run;look('st-ready',600,300,1.35);narr('手指放在推桿上。\n\n你的心跳很快，\n但這一次，話已經準備好了。');const b=btn('開始播出',async()=>{clear();click();await loadTake();look('st-live',600,250,1.7,{live:1});const p=el('p','n','LIVE 亮了。');add(p);await wait(1500);if(id!==run)return;look('st-live',600,450,1,{live:1});p.textContent=take&&!S.norec?'你的聲音傳出去了。':'現在，把那句話說出口。';if(take&&!S.norec)await onRadio(take);else await wait(4000);if(id!==run)return;cont('看看窗外')});add(b);focus(b)},
function echo(){const id=run;look('inn-lit',774,430,2.2,{sig:1});const p=narr('塔亮了。\n這麼多年來的第一次。');(async()=>{await wait(2600);if(id!==run)return;look('inn-lit',640,450,1,{sig:1});if(take===null&&!S.norec)await loadTake();if(id!==run)return;if(take&&!S.norec){p.textContent='過了幾秒，山谷把你的聲音還給你。';await onRadio(take,true);if(id!==run)return;p.textContent='過了幾秒，山谷把你的聲音還給你。\n\n聽起來有點陌生。\n但那是你的聲音，你真的說出來了。'}else p.textContent='山谷很安靜，好像在聽。\n\n這一次，你真的說出來了。';cont('等等看有沒有人回應')})()},
N('st-live',600,450,1,'十分鐘過去，沒有人回應。\n\n你有點失望，又有點想笑。\n三個星期前卡住的地方，\n今天過去了一點點。','關燈下樓',DIM),
// 合：有人聽見
N('lobby',600,520,1.2,'大廳還留著一盞燈。\n\nNora 還沒睡。\n桌上的湯，重新熱過了。\n\n你把房間鑰匙放在桌上，\n想著明天早上該還她。','坐下來',LATE),
()=>{look('lobby',860,400,2,LATE);if(S.pick===2)line('You sounded like you meant it.','你剛才說的話，聽起來很真心。','Nora');else if(S.pick===1)line('"Echo Inn." You said it like you meant it.','「回聲旅社。」你說得很真心。','Nora');else line('You said hello like you meant it.','你那句 hello，說得很真心。','Nora');cont()},
N('lobby',632,370,2.2,'你愣了一下。\n\n塔上說的話，要打開收音機才聽得到。\n她明明說過，她從來不聽。','繼續',LATE),
function stay(){look('lobby',860,400,2,LATE);line('The bus leaves at nine. Will you be on it?','公車九點開。你會搭嗎？','Nora');
 opts([["No. I'd like to try again tomorrow.",'不搭了。我明天想再試一次。'],["I don't know yet. Maybe one more night.",'還不知道。也許再住一晚。']],i=>{S.stay=i;save();clear();if(i)line("One more night. That's what Eli said, too.",'再住一晚。Eli 當初也是這麼說的。','Nora');else line("Then keep the key.",'那鑰匙你就留著吧。','Nora');narr(i?'她差一點笑出來，\n然後把你的房間鑰匙推回來。\n\n你還沒答應當 host。\n但你知道，明晚你會再上塔。':'她把你的房間鑰匙推回來，沒有問為什麼。\n\n從明天起，你就是這裡的 host 了。\n這一次，是你自己決定的。');const b=btn('收下鑰匙',()=>{click();next()});add(b);focus(b)})},
()=>{look('lobby-key',600,450,1,LATE);narr('Nora 上樓了。\n大廳只剩下你和黑貓。');const id=run;wait(2600).then(()=>{if(id!==run)return;look('lobby-key',632,370,2.4);hiss(5,.05);clear();narr('這時你才看見，\n她說從來不聽的那台收音機，\n燈還亮著。');cont('第 1 天結束')})},
function end(){look('inn-lit',640,480,1.1,{f:'brightness(.7)'});add(el('h2','','第 1 天結束'));loadTake().then(b=>{if(b&&!S.norec&&h.isConnected)h.after(btn('重聽你的第 1 集',()=>{audio();onRadio(b)},'go alt'))});
 const h=el('p','n','現在，你最想知道什麼？');add(h);['Nora 為什麼要說謊','Eli 為什麼突然離開','203 裡面有什麼','都還好，沒有特別想知道'].forEach((t,i)=>{const b=el('button','opt',t);b.type='button';b.setAttribute('aria-pressed',S.want===i);b.onclick=()=>{S.want=i;save();document.querySelectorAll('.opt').forEach((x,j)=>x.setAttribute('aria-pressed',i===j));m.textContent='記下來了。回到對話告訴 Claude 你的選擇。'};add(b)});
 const m=el('p','s');m.style.marginTop='12px';add(m);let sure=false;add(btn('從頭再玩一次',b=>{if(!sure){sure=true;b.textContent='會刪除這次的錄音，再按一次確定';return}hush();dbDo('readwrite',s=>s.delete(EP)).catch(()=>{});take=null;S={i:0,seen:[],asked:[],mute:S.mute,url:S.url};save();show()},'link'))}
];
function show(){run++;hush();clear();document.title='回聲旅社｜第 1 天';steps[S.i]()}
const mu=()=>{$('mute').textContent=S.mute?'聲音：關':'聲音：開';$('mute').setAttribute('aria-pressed',!!S.mute)};
$('mute').onclick=()=>{S.mute=!S.mute;save();mu();audio();if(master)master.gain.value=S.mute?0:1};
if(!(S.i>=0&&S.i<steps.length))S.i=0;mu();show();
