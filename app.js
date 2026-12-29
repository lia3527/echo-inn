'use strict';
const $=i=>document.getElementById(i),q=new URLSearchParams(location.search);
const KEY='echoInn.v3',COURSE='https://sat.cool/course/138',NEED=q.has('fast')?6:180;
// n：目前在第幾晚（0 是首頁）；done：玩完到第幾晚；其他欄位每晚重新開始
let S={n:0,i:0,seen:[],done:0,eps:{}};
try{const o=JSON.parse(localStorage[KEY]||'null');if(o)S=Object.assign(S,o);else{const v=JSON.parse(localStorage['echoInn.day1.v2']||'{}');if(v.url)S.url=v.url;S.mute=v.mute}}catch(e){}
const save=()=>{try{localStorage[KEY]=JSON.stringify(S)}catch(e){}};
const today=()=>new Date().toLocaleDateString('en-CA');
// ---------- 錄音存放 ----------
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('echoInn',1);r.onupgradeneeded=()=>r.result.createObjectStore('ep');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const dbDo=async(m,f)=>{const d=await db();try{return await new Promise((ok,no)=>{const t=d.transaction('ep',m),r=f(t.objectStore('ep'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})}finally{d.close()}};
const getEp=k=>dbDo('readonly',s=>s.get(k)).catch(()=>null);let take=null;const loadTake=async()=>take||(take=(S.rec&&await getEp('n'+S.n))||null);
// ---------- 聲音 ----------
let ac,master,wind,playing=[];
function audio(){if(!ac){const A=window.AudioContext||window.webkitAudioContext;if(!A)return null;ac=new A();master=ac.createGain();master.gain.value=S.mute?0:1;master.connect(ac.destination);
  wind=noise(4,true);const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=320;const g=ac.createGain();g.gain.value=.05;wind.connect(f).connect(g).connect(master);wind.start()}
  if(ac.state!=='running')ac.resume().catch(()=>{});return ac}
function noise(sec,loop){const b=ac.createBuffer(1,ac.sampleRate*sec,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const s=ac.createBufferSource();s.buffer=b;s.loop=!!loop;return s}
function tone(f,t,len,vol,type='sine'){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(master);o.start(t);o.stop(t+len+.05)}
function hiss(len,vol){if(!audio())return;const n=noise(len),f=ac.createBiquadFilter(),g=ac.createGain();f.type='bandpass';f.frequency.value=1700;f.Q.value=.6;g.gain.setValueAtTime(vol,ac.currentTime);g.gain.linearRampToValueAtTime(0,ac.currentTime+len);n.connect(f).connect(g).connect(master);n.start();playing.push(n)}
function breath(){if(!audio())return;for(let i=0;i<3;i++){const t=ac.currentTime+i*1.5,n=noise(1.4),f=ac.createBiquadFilter(),g=ac.createGain();f.type='bandpass';f.frequency.value=i%2?700:950;f.Q.value=.8;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.1,t+.55);g.gain.linearRampToValueAtTime(0,t+1.3);n.connect(f).connect(g).connect(master);n.start(t);playing.push(n)}}
function drip(){if(!audio())return;[0,.5,1.3].forEach((d,i)=>tone(900-i*120,ac.currentTime+d,.12,.09))}
function chime(){if(!audio())return;[392,494,587,784].forEach((f,i)=>tone(f,ac.currentTime+i*.13,1.2,.13))}
function click(){if(audio())tone(170,ac.currentTime,.07,.2,'triangle')}
function ring(){if(!audio())return;const t=ac.currentTime;for(let i=0;i<26;i++){tone(i%2?1180:940,t+i*.045,.22,.16);tone(i%2?2360:1880,t+i*.045,.12,.05)}}
function purr(){if(!audio())return;for(let i=0;i<24;i++)tone(i%8<4?52:46,ac.currentTime+i*.055,.07,.3,'triangle')}
function hush(){playing.forEach(x=>{try{x.stop?x.stop():x.pause()}catch(e){}});playing=[];if(window.speechSynthesis)speechSynthesis.cancel()}
function speak(text,who,rate=.9){if(!window.speechSynthesis)return;hush();const u=new SpeechSynthesisUtterance(text),v=speechSynthesis.getVoices().filter(v=>/^en[-_]/i.test(v.lang));u.lang='en-US';u.voice=v.find(x=>/Samantha|Ava|Allison|Google US/i.test(x.name))||v.find(x=>/en[-_]US/i.test(x.lang))||v[0]||null;u.rate=rate;u.pitch=who==='Nora'||who==='旅社的人'?.75:1;speechSynthesis.speak(u)}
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
const IMG={1:['office','notice','inn-dark','lobby','lobby-key','room','st-empty','st-ready','st-live','inn-lit','lobby-book','lobby-radio'],2:['inn-day','lobby-plain','log','st-ready','st-live','log-new'],3:['inn-day','lobby-plain','notice','st-ready','st-live','st-empty']};
const preload=n=>(IMG[n]||[]).forEach(x=>{new Image().src='img/'+x+'.jpg'});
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
const N=(img,x,y,z,t,b,o)=>()=>{look(img,x,y,z,o);narr(t);cont(b)};
const W=(img,x,y,z,en,zh,b,o)=>()=>{look(img,x,y,z,o);line(en,zh);cont(b)};
const mmss=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const DIM={f:'brightness(.62)'},LATE={f:'brightness(.72)'};
const V=(img,x,y,z,who,en,zh,aside,b,o)=>()=>{look(img,x,y,z,o);line(en,zh,who);if(aside)narr(aside);cont(b)};
function opts(list,f){list.forEach(([en,zh],i)=>{const b=el('button','opt');b.type='button';b.append(el('b','',en),el('span','',zh));b.onclick=()=>{audio();click();f(i)};add(b)})}

// ---------- 每晚可以說的話：[英文, 中文, 朗讀用] ----------
const SAY={
1:[["Is anyone out there? This is my first night.",'有人在嗎？這是我的第一晚。'],["Is anyone out there? I'm ＿＿＿.",'換成你現在的心情，例如 a little nervous（有點緊張）',"Is anyone out there? I'm a little nervous."],[null,'用今天課裡學到的一句，或任何你想說的話']],
2:[["Hello. This is Echo Inn.",'哈囉，這裡是回聲旅社。'],["This is Echo Inn. Today I ＿＿＿.",'換成你今天做的一件事，例如 went to work（去上班）',"This is Echo Inn. Today I went to work."],[null,'用今天課裡學到的一句，或任何你想說的話']],
3:[["I'm still here. Good night, everyone.",'我還在這裡。大家晚安。'],["I'm still here. Tonight I feel ＿＿＿.",'換成你今晚的感覺，例如 tired（累）、happy（開心）',"I'm still here. Tonight I feel tired."],[null,'用今天課裡學到的一句，或任何你想說的話']]};
// ---------- 共用的步驟 ----------
function explore(){look('st-empty',600,450,1);
 const T={radio:['收音機','指針停在 97。\n\n玻璃擦得很亮，\n只是沒有聲音。',[200,560,2],()=>hiss(2.2,.14)],phone:['電話','電話旁邊有一排小燈，\n寫著每個房間的號碼。\n\n哪個房間打來，\n哪一盞就會亮。',[130,800,2.3],click],mug:['杯子','杯子裡的咖啡，還有一點溫。',[1000,760,2.4],null],mic:['麥克風','桌面積了一層灰。\n只有麥克風，擦得很乾淨。',[795,570,2.3],null]};
 const chair=()=>{clear();look('st-empty',600,560,1.25);narr('停了很多年的電台，\n今天有人來過。\n\n桌子前面，有一張空椅子。');add(btn('坐下來',()=>{click();next()}),btn('還是回房間好了',()=>{click();clear();look('st-empty',966,600,2.3);narr('你走到樓梯口。\n黑貓沒有動，只是看著你。\n\n你想起那間會議室。\n這裡沒有客戶，也沒有同事。\n就算說得不好，也不會怎麼樣。');const b=btn('走回去，坐下來',()=>{click();next()});add(b);focus(b)},'go alt'))};
 const menu=()=>{clear();const all=Object.keys(T).every(k=>S.seen.includes(k));if(all)return chair();narr('塔頂是一間小小的播音室。\n你四處看了看。');const g=el('div','grid');Object.entries(T).forEach(([k,t])=>{g.append(btn('看看'+t[0],()=>{hush();look('st-empty',...t[2]);t[3]&&t[3]();if(!S.seen.includes(k))S.seen.push(k);save();clear();narr(t[1]);const b=btn('繼續',()=>{hush();look('st-empty',600,450,1);menu()});add(b);focus(b)},'go alt'+(S.seen.includes(k)?' seen':'')))});add(g)};menu()}
function study(){const id=run,url=()=>S.url||COURSE;const dim=p=>`brightness(${(.6+.4*p).toFixed(3)})`;look('st-ready',600,450,1,{f:dim(0)});
 const open=()=>{const a=el('a','go',S.start?'回到英文課':'打開英文課，開始暖機');a.href=url();return a};
 const skip=()=>btn('試玩用：這次先跳過上課',()=>{S.start=S.start||Date.now();S.charged='skip';save();done()},'link');
 const done=()=>{if(id!==run)return;clearInterval(tm);run++;clear();document.title='暖機完成｜回聲旅社';chime();look('st-ready',600,450,1);narr(S.charged==='skip'?'機器熱好了。':'機器熱好了。\n收音機的燈慢慢亮起來。\n\n你也學了一件小事。');add(el('p','s',S.charged==='skip'?'這次沒有上課，正式玩的時候再補。':'想繼續上課也可以，電台會等你。'));cont('準備開播')};
 let tm;
 const clock=()=>{clear();add(el('h2','','機器正在暖機'));const t=el('p','time'),bar=el('div','bar'),f=el('i');bar.append(f);t.setAttribute('aria-live','off');add(t,bar,el('p','s','離開這一頁也會繼續計時。上完課按「上一頁」就會回來，沒回來的話，重新打開回聲旅社也會停在這裡。'),open(),skip());
  const tick=()=>{if(id!==run)return clearInterval(tm);const u=Math.min(NEED,(Date.now()-S.start)/1000);t.textContent=mmss(Math.ceil(NEED-u));f.style.width=u/NEED*100+'%';dimTo(dim(u/NEED));if(u>=NEED){S.charged='class';save();done()}};tick();if(id===run)tm=setInterval(tick,500)};
 if(S.charged)return done();if(S.start)return clock();
 add(el('h2','','上 3 分鐘英文課'),el('p','s','趁機器暖機，學一件小事就好，一個字、一句話都算。要回來時，按手機的「上一頁」。\n進度和計時都會留著。'));const a=open();a.onclick=()=>{audio();S.start=Date.now();save();setTimeout(clock,50)};
 const d=el('details'),i=el('input');i.type='url';i.value=url();i.setAttribute('aria-label','課程網址');const m=el('p','err');m.setAttribute('aria-live','polite');i.oninput=()=>{const ok=/^https?:\/\/\S+\.\S+/i.test(i.value.trim());m.textContent=ok?'':'請貼上 http 或 https 開頭的網址。';if(ok){S.url=i.value.trim();save();a.href=S.url}};d.append(el('summary','','換一門課'),i,m);add(a,btn('我用別的 App 上課，只要計時',()=>{S.start=Date.now();save();clock()},'go alt'),d,skip())}
function record(){const id=run;document.title='回聲旅社｜第 '+S.n+' 晚';look('st-ready',760,560,1.5);hush();
 const L=SAY[S.n];
 let rec,stream,timer;S.pick=S.pick||0;
 const stopStream=()=>{stream&&stream.getTracks().forEach(t=>t.stop());stream=null};
 const pickUi=msg=>{clear();add(el('h2','','今晚想說什麼？'));if(S.eps[S.n]&&!S.rec)add(el('p','s','這一晚錄過了。按「就用這一版」之後，才會換掉舊的。'));const os=L.map((l,i)=>{const b=el('button','opt');b.type='button';b.append(el('b','',l[0]||'My own words'),el('span','',l[1]));b.onclick=()=>{audio();S.pick=i;save();upd();if(l[0])auto(l[2]||l[0]);else hush()};add(b);return b});
  const ls=btn('再聽一次',()=>speak(L[S.pick][2]||L[S.pick][0]),'link'),upd=()=>{os.forEach((b,i)=>b.setAttribute('aria-pressed',i===S.pick));ls.hidden=!L[S.pick][0]};add(ls);if(msg)add(el('p','err',msg));add(btn('開始錄音',start,'go rec'));
  if(msg)add(btn('不錄音，我直接說出口',()=>{take=null;S.norec=true;S.rec=false;save();next()},'go alt'));upd()};
 async function start(b){hush();b.disabled=true;
  if(!navigator.mediaDevices||!window.MediaRecorder)return pickUi('這個瀏覽器不能錄音。');
  try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){return id===run&&pickUi(e.name==='NotFoundError'?'找不到麥克風。':'沒有麥克風權限。請在網址列旁允許麥克風，再試一次。')}
  if(id!==run)return stopStream();
  const ch=[];try{rec=new MediaRecorder(stream)}catch(e){stopStream();return pickUi('這個瀏覽器不能錄音。')}
  rec.ondataavailable=e=>e.data.size&&ch.push(e.data);rec.onstop=async()=>{clearInterval(timer);if(master)master.gain.value=S.mute?0:1;const bl=new Blob(ch,{type:rec.mimeType||'audio/webm'});stopStream();if(id!==run)return;if(bl.size<800)return pickUi('沒有錄到聲音，再試一次。');take=bl;S.norec=false;save();review()};
  clear();add(el('p','who','正在錄音'));if(L[S.pick][0])add(el('p','en',L[S.pick][0]),el('p','zh',L[S.pick][1]));else add(narr('說一句你自己的話。'));
  const t=el('p','time','0:00'),bar=el('div','bar'),f=el('i');t.setAttribute('aria-live','off');bar.append(f);const s=btn('說完了',()=>rec.state!=='inactive'&&rec.stop(),'go rec');add(t,bar,s);focus(s);
  let an,dt;if(ac){an=ac.createAnalyser();ac.createMediaStreamSource(stream).connect(an);dt=new Uint8Array(an.fftSize)}
  const t0=Date.now();if(master)master.gain.value=0;rec.start();timer=setInterval(()=>{const u=(Date.now()-t0)/1000;t.textContent=mmss(Math.floor(u));if(an){an.getByteTimeDomainData(dt);let p=0;for(const v of dt)p=Math.max(p,Math.abs(v-128));f.style.width=Math.min(100,p*2.2)+'%'}if(u>30&&rec.state!=='inactive')rec.stop()},90)}
 const review=()=>{clear();add(el('h2','','這是你的第 '+S.n+' 集'),el('p','s',S.n===1?'不用完美。這一版會留下來，以後可以回來聽自己的起點。':'不用完美，說出口就算完成。'),btn('聽聽看',()=>plain(take).catch(()=>{}),'go alt'),btn('再錄一次',()=>pickUi(),'go alt'));const b=btn('就用這一版',async b=>{b.disabled=true;hush();const ok=await dbDo('readwrite',s=>s.put(take,'n'+S.n)).then(()=>1,()=>0);S.rec=true;if(ok)S.eps[S.n]=today();save();if(id===run)next()});add(b);focus(b)};
 loadTake().then(b=>{if(id!==run)return;b?review():pickUi()})}
function echo(){const id=run;look('inn-lit',774,430,2.2,{sig:1});const p=narr('塔亮了。\n八年來的第一次。');(async()=>{await wait(2600);if(id!==run)return;look('inn-lit',640,450,1,{sig:1});if(take===null&&!S.norec)await loadTake();if(id!==run)return;if(take&&!S.norec){p.textContent='過了幾秒，山谷把你的聲音還給你。';await onRadio(take,true);if(id!==run)return;p.textContent='過了幾秒，山谷把你的聲音還給你。\n\n聽起來有點陌生。\n但那是你的聲音，你真的說出來了。'}else p.textContent='山谷很安靜。\n\n但你真的說出來了。';cont('等等看有沒有人回應')})()}
// 播出：先說固定台詞，再放玩家的錄音。劇情只回應固定台詞，不判斷錄音內容。
const air=(intro,en,zh)=>function(){const id=run;look('st-ready',600,300,1.35);narr(intro);const b=btn('按下播出鍵',()=>{clear();click();look('st-live',600,250,1.7,{live:1});line(en,zh,'你');const go=btn('繼續說',async()=>{hush();clear();look('st-live',600,450,1,{live:1});const p=narr('');await loadTake();if(id!==run)return;const has=take&&!S.norec;p.textContent=has?'你的聲音傳出去了。':'現在，把想說的話說出口。';if(has)await onRadio(take);else await wait(4000);if(id!==run)return;cont()});add(go);focus(go)});add(b);focus(b)};
function finish(){const n=S.n;if(S.done<n)S.done=n;S.last=today();save();look(n===3?'st-empty':n===2?'log-new':'inn-lit',600,470,1,{f:'brightness(.55)'});add(el('h2','','第 '+n+' 晚結束'));
 loadTake().then(b=>{if(b&&!S.norec&&h.isConnected)h.after(btn('重聽今晚的節目',()=>{audio();onRadio(b)},'go alt'))});
 const h=el('p','s',n<3?'今晚到這裡就好。明天晚上，電台還會在。':'試玩版先做到這裡。你已經開口說了三個晚上。');add(h);
 if(n===3){[['你覺得 Nora 像剛認識你的人嗎？',['太熱情了','剛剛好','太冷淡了'],'q1'],['一個晚上的長度？',['太長','剛剛好','太短'],'q2']].forEach(([t,a,k])=>{add(el('p','n q',t));const g=el('div','three');a.forEach((x,i)=>{const b=el('button','opt',x);b.type='button';b.setAttribute('aria-pressed',S[k]===i);b.onclick=()=>{S[k]=i;save();g.querySelectorAll('.opt').forEach((y,j)=>y.setAttribute('aria-pressed',i===j))};g.append(b)});add(g)});add(el('p','s sp','答案只留在這支手機。想讓我知道，請到對話裡告訴 Claude。'))}
 add(btn('回到旅社門口',()=>{click();home()}))}
const nights={
// ---------------- 第 1 晚 ----------------
1:[
N('office',600,450,1,'三個星期前，公司和國外客戶開會。\n\n螢幕那頭問了一個問題，\n整間會議室都安靜下來。'),
V('office',600,240,2,'客戶','Does anyone know why this happened?','有人知道為什麼會這樣嗎？','你知道。排程用錯了月份，\n那份資料就是你做的。','開口回答'),
N('office',600,600,1.7,'你張開嘴，卻沒有聲音。\n\n三秒後，同事替你回答了。\n而且答錯了。'),
N('office',600,450,1,'沒有人怪你。\n沒有人知道你其實會。','繼續',{f:'brightness(.55)'}),
N('notice',560,450,1,'你請了兩個月的假。\n\n一天晚上，你翻一本講夜鳥的二手書，\n裡面掉出一張手寫的紙。','撿起來看'),
V('notice',650,430,1.55,'紙上寫著','Host wanted. Echo Inn. No experience needed. Just say hello.','誠徵 host。回聲旅社。不需要經驗，只要會說 hello。'),
N('notice',650,560,1.7,'Host，應該是接待客人的人吧。\n\n到一個沒有人認識你的地方，\n從 hello 開始。\n\n你把書和紙，都放進行李。','出發'),
()=>{look('arrive',600,560,1.2);narr('紙的背面畫著地圖。\n\n你搭最後一班公車上山，\n再走一小段林間小路。\n天快黑的時候，你看見了燈。');cont()},
V('inn-dark',650,600,3.1,'旅社的人',"Sorry, we're closed for the season.",'抱歉，這一季已經休息了。','一位女士提著燈，正要鎖門。'),
V('inn-dark',650,600,3.1,'你',"I'm here about the job.",'我是來應徵的。'),
V('inn-dark',655,590,3.6,'旅社的人','There is no job.','這裡沒有在徵人。',null,'把紙遞給她'),
V('inn-dark',655,590,4,'旅社的人','Where did you get this?','你從哪裡拿到的？','她本來只想看一眼。\n\n然後她把燈拿近，又看了一次。'),
V('inn-dark',650,600,3.1,'你','It was inside an old book.','夾在一本舊書裡。','遠處傳來公車開走的聲音。\n那是今天最後一班。'),
V('inn-dark',655,590,3.6,'旅社的人','One night. You pay like everyone else.','就一晚。房錢照算。','她看了看路，又看了看你。','走進旅社'),
N('lobby',600,450,1,'櫃台的名牌寫著：Nora Hale。\n\n她在登記簿上寫了 201，\n從爐子上的鍋子裡，盛了一碗湯。'),
V('lobby',860,400,2,'Nora','Soup is included.','湯含在房錢裡。'),
V('lobby',800,470,1.5,'你','I can greet guests. I can carry bags.','我可以接待客人，也可以搬行李。','她沒有回答，只指了指紙上的圖。'),
V('notice',640,330,2.6,'Nora',"That's not a chimney. That's our radio tower.",'那不是煙囪，是我們的電台塔。','你一直以為，\n畫的是屋頂上的煙囪。'),
V('lobby',860,400,2,'Nora','It wants a radio host.','上面找的是電台主持人。','Host 是接待客人的人，\n也是主持節目的人。\n\n你跑了這麼遠，原來弄錯了意思。'),
V('lobby',270,300,2.1,'你','Is the station still open?','電台還在嗎？','塔就在窗外，沒有燈。'),
V('lobby',860,400,2,'Nora','No.','沒有了。','她沒有打算多說。'),
V('lobby-key',900,720,1.35,'Nora','Room 201. The bus leaves at nine.','201 號房。公車九點開。','她把鑰匙放在桌上。\n\n沒有工作，也沒有人留你。'),
V('lobby-key',632,370,2.5,'Nora',"It's just for decoration. I don't listen to it.",'那是擺著好看的，我不聽。','她發現你在看櫃子上的收音機。\n\n你沒有問她這個。','上樓'),
()=>{look('room',975,330,2.4);line('Front desk: dial 1. Outside line: not in service.','櫃台請撥 1。外線停用。','門後的說明');cont()},
N('room',420,470,1.15,'你躺下來，又想起那場會議。\n那句話，你在心裡已經說得很順了。\n\n門外，傳來一聲貓叫。','開門看看',LATE),
N('inn-dark',770,450,2.6,'通往塔的門沒有關好。\n\n一隻黑貓坐在樓梯上，\n佔著第三階，沒有要讓路的意思。','從牠旁邊走上去'),
explore,
N('st-ready',760,560,1.5,'你戴上耳機，靠近麥克風。\n\n你以為沒有人在聽。\n應該很簡單才對。','說點什麼',LATE),
N('st-ready',600,560,1.7,'你張開嘴。\n\n又是那種安靜。\n跟那場會議一模一樣。','繼續',{f:'brightness(.5)'}),
V('st-ready',600,680,1.6,'桌邊的小卡','Nervous? Learn one small thing first. Then say hello.','緊張嗎？先學一件小事，再說 hello。','和那張紙，是同樣的字。\n\n下面還有一行小字：\n「機器要暖機 3 分鐘，剛好。」','打開電源',LATE),
study,record,
air('手指放在播出鍵上。\n你的心跳很快。','...Hello?','……哈囉？'),
echo,
N('st-live',600,450,1,'你等了十分鐘，沒有人回應。\n\n你的手還在抖。\n可是你發現，自己在笑。','關燈下樓',DIM),
V('lobby-book',860,700,1.35,'Nora',"The tower isn't for guests.",'塔不開放給房客。','Nora 還在櫃台對帳，沒有抬頭。',null,LATE),
V('lobby-book',860,700,1.35,'你',"I'm sorry. The door was open.",'對不起，門沒有關。',null,null,LATE),
V('lobby-book',860,400,2,'Nora',"Tower rule. Name first. People like to know who's talking.",'塔上的規矩，先報名字。大家會想知道是誰在說話。','她的筆停了一下。\n\n然後她闔上帳本，回房了。',null,LATE),
N('lobby-radio',600,450,1,'過了幾秒，你才想到：\n\n你沒有告訴她，\n你在塔上說了話。','繼續',LATE),
()=>{look('lobby-radio',632,370,2.4);hiss(5,.05);narr('櫃子上那台「擺著好看」的收音機，\n燈還亮著。');cont('第 1 晚結束')},
finish],
// ---------------- 第 2 晚 ----------------
2:[
N('inn-day',600,450,1,'早上八點半。\n你拖著行李下樓。\n\nNora 站在門口，\n把那張紙還給你。'),
V('inn-day',650,600,3.1,'Nora','The book. Do you have it with you?','那本書，你帶在身上嗎？'),
V('inn-day',650,600,3.1,'你',"It's in my bag. Do you want to see it?",'在行李裡。你想看嗎？'),
V('inn-day',655,590,3.6,'Nora','No.','不用。','她停了很久才回答。'),
()=>{look('inn-day',700,560,3);drip();narr('屋簷滴下一大片水，\n剛好落在她的鞋上。\n\n她看看水，又看看你。');cont()},
V('inn-day',690,590,3.2,'Nora','Can you climb a ladder?','你會爬梯子嗎？'),
V('inn-day',690,590,3.2,'你','Yes. Is that a job?','會。這算工作嗎？'),
V('inn-day',690,590,3.2,'Nora',"It's a gutter. Room and meals for four days.",'這是水溝。包吃住，四天。','山路那頭，九點的公車來了。'),
function(){look('inn-day',600,520,1.4);narr('你想怎麼回答她？');opts([["I'll stay.",'我留下來。'],['Just four days.','就四天。']],i=>{S.stay=i;save();clear();look('inn-day',655,590,3.2);if(i)line("That's what I said.",'我說的就是四天。','Nora');else line("Four days. Then we'll see.",'先四天，到時候再說。','Nora');narr('公車開走了。\n你把行李拿回 201。');cont()})},
N('inn-day',720,520,2.6,'白天，你清完一半的水溝，\n還順手把鬆掉的水管綁好。\n\nNora 站在下面看了一會兒，沒有說話。\n\n午餐的時候，\n你的盤子裡多了一個三明治。'),
V('lobby-plain',800,450,1.5,'你','May I use the tower tonight?','今晚我可以用那座塔嗎？','傍晚，你先開口了。'),
V('lobby-plain',860,400,2,'Nora','Nobody will hear you.','不會有人聽見的。'),
V('lobby-plain',800,450,1.5,'你',"That's why I'm asking.",'所以我才敢問。','她想了一下。'),
V('lobby-plain',860,400,2,'Nora',"Don't touch the red switch. And wipe your shoes.",'紅色開關別碰。還有，鞋底擦乾淨。','你在門口的墊子上，\n把鞋底擦了兩遍。','上塔'),
N('log',600,450,1,'今晚，你注意到桌上有一本節目紀錄。\n\n每天一行，寫了很多年。','看最後一行',LATE),
V('log',560,440,2,'最後一行','Clear night. At the end, I','晴朗的夜晚。最後，我','11 月 14 日，八年前。\n\n那一行，只寫到一半。','先把機器打開',LATE),
study,record,
air('昨天是偷偷上來的。\n今晚，你問過了。','Hello. This is Echo Inn.','哈囉，這裡是回聲旅社。'),
N('st-live',600,450,1,'沒有人回應，\n電話也沒有響。\n\n你看看自己的手。\n今晚，沒有抖。','拿起筆',DIM),
N('log-new',560,520,1.5,'你在紀錄本上，寫下今天的日期。\n\n八年來的第一行。','第 2 晚結束'),
finish],
// ---------------- 第 3 晚 ----------------
3:[
N('inn-day',720,520,2.6,'第二天，你清完另外一半水溝。\n\nNora 從頭到尾檢查了一遍，\n把一樣東西放到你手上。\n\n是一片葉子。'),
V('inn-day',655,590,3.6,'Nora','You missed one.','你漏了一片。','你不確定，\n這是批評還是玩笑。'),
V('lobby-plain',800,450,1.5,'你','Who was the last host?','上一個主持人是誰？','晚餐後，你還在想那行只寫一半的紀錄。'),
V('lobby-plain',860,400,2,'Nora',"His name was on the paper you didn't read.",'名字寫在你沒看仔細的那張紙上。',null,'把紙拿出來看'),
N('notice',510,650,3,'紙的角落，有一個很小的簽名。\n\nEli。'),
V('lobby-plain',800,450,1.5,'你','Where is he now?','他現在在哪裡？'),
V('lobby-plain',860,400,2,'Nora','Not here.','不在這裡。','她把你的空盤子收走了。\n\n你聽得出來，這一題到此為止。','上塔'),
V('st-ready',600,680,1.6,'小卡的背面',"Hello, this is Echo Inn. It's a quiet night.",'這裡是回聲旅社，今晚很安靜。','你把桌邊的小卡翻過來，\n背面是一句開場白。\n\n今晚，你想照著它念。','打開電源',LATE),
study,record,
air('你把小卡靠在麥克風旁邊，\n背面朝上。',"Hello, this is Echo Inn. It's a quiet night.",'這裡是回聲旅社，今晚很安靜。'),
N('st-live',600,450,1,'說完了。\n\n你把推桿一支一支推回去，\n把杯子擺正，坐下來休息一下。\n\n只休息一下。','閉上眼睛',DIM),
function(){look('st-empty',600,450,1,{dark:.94,clock:'02:03'});const id=run;wait(2600).then(()=>{if(id!==run)return;ring();look('st-empty',130,800,2.1,{dark:.25,k203:1});narr('電話響了。');const b=btn('看是哪個房間',()=>{click();next()});add(b);focus(b)})},
function(){look('st-empty',130,780,2.9,{k203:1,dark:.15});narr('亮著的是：203。');const id=run,b=btn('接起來',()=>{hush();clear();click();look('st-empty',130,800,2.3,{k203:1,dark:.35});const p=narr('沒有人說話。\n\n只有很輕的呼吸聲。');breath();wait(5200).then(()=>{if(id!==run)return;click();look('st-empty',130,800,2,{dark:.45});p.textContent='沒有人說話。\n\n只有很輕的呼吸聲。\n\n然後，對方掛斷了。';cont()})});add(b);focus(b)},
N('inn-dark',620,560,2.4,'旅社這一季已經休息。\n\n除了你，\n沒有別的客人。','第 3 晚結束',{f:'brightness(.6)'}),
finish]};
let steps=nights[1];
function begin(n){S={n,i:0,seen:[],done:S.done,eps:S.eps,last:S.last,url:S.url,mute:S.mute,q1:S.q1,q2:S.q2};take=null;save();preload(n);show()}
function home(){run++;const id=run;hush();clear();S.n=0;take=null;save();document.title='回聲旅社 Echo Inn';$('day').textContent='';look(S.done?'inn-lit':'arrive',S.done?640:610,S.done?470:430,1);
 add(el('h1','','回聲旅社'),el('p','en','Echo Inn'));const d=S.done,nx=d+1;
 if(!d)add(el('p','s','一晚大約 10 分鐘，中間有 3 分鐘英文課。會用到聲音和麥克風，建議戴耳機。'),btn('開始第 1 晚',()=>{click();begin(1)}));
 else if(nx<=3){const early=S.last===today();if(early){add(el('p','s','今晚已經開口了，明天晚上再上塔吧。'),btn('試玩用：現在就看第 '+nx+' 晚',()=>{click();begin(nx)},'go alt'))}else add(el('p','s','電台還在等你。'),btn('開始第 '+nx+' 晚',()=>{click();begin(nx)}))}
 else add(el('p','s','前三晚都播完了。第 4 晚還在準備中。'));
 const box=el('div','eps');add(box);(async()=>{const list=[];for(const n of[1,2,3])if(n<=d)list.push([n,'第 '+n+' 晚',await getEp('n'+n)]);const old=await getEp('day1-v2');if(old)list.push([0,'舊版試玩的錄音',old]);if(id!==run||!list.length)return;box.append(el('h3','','你的節目'));
  list.forEach(([n,t,b])=>{const r=el('div','ep');r.append(el('span','',t));if(b)r.append(btn('聽',()=>onRadio(b),'link'));if(n)r.append(btn('再玩一次',()=>{click();begin(n)},'link'));box.append(r)})})()}
function show(){if(!nights[S.n])return home();steps=nights[S.n];if(!(S.i>=0&&S.i<steps.length))S.i=0;run++;hush();clear();$('day').textContent='第 '+S.n+' 晚';document.title='回聲旅社｜第 '+S.n+' 晚';steps[S.i]()}
const mu=()=>{$('mute').textContent=S.mute?'聲音：關':'聲音：開';$('mute').setAttribute('aria-pressed',!!S.mute)};
// 從課程頁按上一頁回來時，馬上更新計時畫面
addEventListener('pageshow',e=>{if(e.persisted&&S.n&&steps[S.i]===study)show()});
$('mute').onclick=()=>{S.mute=!S.mute;save();mu();if(S.mute&&window.speechSynthesis)speechSynthesis.cancel();audio();if(master)master.gain.value=S.mute?0:1};
mu();if(window.speechSynthesis)speechSynthesis.getVoices();if(S.n)preload(S.n);show();
