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
function hush(){said++;due++;playing.forEach(x=>{try{x.stop?x.stop():x.pause()}catch(e){}});playing=[];if(window.speechSynthesis)speechSynthesis.cancel()}
const vid=(w,t)=>{let h=5381;for(const c of w+'|'+t)h=(h*33^c.codePointAt(0))>>>0;return h.toString(36)},clips={};
const clip=(w,t)=>{const k=vid(w,t);return clips[k]||(clips[k]=fetch('voice/'+k+'.m4a').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>ac.decodeAudioData(b)).catch(()=>{delete clips[k];return null}))};
let said=0,due=0;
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
const DAY=/^(inn-day|inn-snowday|roof|fence|bus-day|bus-box|stop-day|box-day|lobby-(day|reyes|noon|vera|okafor|alder-day|sam-day)|sign-open|notes-five|map$|postcard|desk)/,NIGHT=/^(st-|line-|notice-wall|valley|lamp-night|fog|poem|tapes|weather)/,HOME=/^(inn-lit|alder-home|letter|paper|note-names|inn-snow$|arrive|lobby|room|bus-|book|ledger)/,DARK=/^(corr|switch|contract|play-nora|note-june|key|hall|inn-203|inn-off|inn-dark|notice-back|play-1025|log|office|map-three)/;
// 劇情音樂：第幾晚、第幾步到第幾步，用哪一首（none＝刻意安靜）
const SCORE={1:[[0,2,'tense']],3:[[7,10,'tense']],17:[[1,3,'sad']],23:[[2,4,'sad'],[5,5,'warm']],25:[[1,5,'warm']],28:[[2,2,'tense'],[8,11,'warm']],29:[[6,8,'tense']],30:[[0,1,'sad'],[7,9,'tense']],31:[[1,4,'tense'],[5,7,'sad'],[10,11,'tense']],
32:[[1,1,'tense'],[4,5,'tense'],[8,9,'tense']],33:[[1,2,'tense'],[7,8,'tense']],34:[[3,3,'tense'],[8,9,'sad']],35:[[1,2,'tense'],[3,9,'sad']],36:[[0,4,'tense'],[5,10,'sad']],37:[[0,9,'sad']],38:[[0,0,'sad'],[1,9,'tense']],39:[[0,5,'tense'],[6,11,'warm']],40:[[0,1,'sad'],[7,8,'warm']],42:[[2,5,'sad'],[8,9,'warm']],43:[[1,2,'sad'],[5,6,'warm'],[9,10,'warm']],45:[[2,4,'sad'],[8,9,'warm']],46:[[0,1,'sad'],[2,3,'warm']],47:[[5,6,'warm'],[9,10,'warm']],
48:[[4,4,'none'],[5,8,'sad'],[9,13,'warm']],49:[[5,7,'warm'],[10,11,'warm']],50:[[1,3,'sad']],51:[[4,6,'warm'],[8,9,'warm']],53:[[5,8,'warm']],57:[[2,3,'tense'],[7,7,'none'],[8,11,'warm']],58:[[0,1,'sad'],[5,7,'warm']],59:[[4,5,'warm'],[8,9,'warm']],60:[[5,7,'none'],[8,18,'finale']]};
const hum=(ns,d=0)=>ns.forEach((f,i)=>beep(f,d+i*.62,.95,.09,'triangle'));
let mus={},mwant='',mtimer=0,mnow='';
const LV={tense:.85,sad:1.05,warm:1,finale:1.15,inn:1,day:1.35,tower:.85,dark:.6};
const music=()=>{if(!ac||!mwant)return;const k=S.nomusic||mwant==='none'?'':mwant;if(k===mnow)return;const old=mus[mnow];mnow=k;const t=ac.currentTime;if(old){old.g.gain.cancelScheduledValues(t);old.g.gain.setTargetAtTime(0,t,.9);const o=old;setTimeout(()=>{if(mnow!==o.k){try{o.s.stop()}catch(e){}if(mus[o.k]===o)delete mus[o.k]}},5000)}
 if(!k)return;if(mus[k]){mus[k].g.gain.cancelScheduledValues(t);mus[k].g.gain.setTargetAtTime(LV[k],t,.9);return}
 fetch('music/'+k+'.m4a').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>ac.decodeAudioData(b)).then(b=>{if(mnow!==k||mus[k])return;const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;s.loop=true;g.gain.value=0;g.gain.setTargetAtTime(LV[k],ac.currentTime,1.2);s.connect(g).connect(mbus());s.start();mus[k]={k,s,g}}).catch(()=>{if(mnow===k)mnow=''})};
let mb;const MV=.34,mbus=()=>{if(!mb){mb=ac.createGain();mb.gain.value=MV;mb.connect(bg)}return mb};
let dt_=0;const duck=sec=>{if(!mb)return;const t=ac.currentTime;mb.gain.cancelScheduledValues(t);mb.gain.setTargetAtTime(sec?MV*.4:MV,t,.15);if(sec)mb.gain.setTargetAtTime(MV,t+sec+.3,.7)};
// 鏡頭停留夠久才換曲，免得一直跳
const mood=img=>{const im=img.replace(/-(low|worry|away|smile)$/,'').replace(/^inn-(fix|winter)$/,'inn-day').replace('bus-thaw','bus-day').replace('roof-dusk','inn-lit'),sc=(SCORE[S.n]||[]).find(r=>S.i>=r[0]&&S.i<=r[1]),k=sc?sc[2]:DAY.test(im)?'day':NIGHT.test(im)?'tower':DARK.test(im)?'dark':HOME.test(im)?'inn':'';if(!k)return;clearTimeout(mtimer);if(!mwant){mwant=k;return music()}if(k===mwant)return music();mtimer=setTimeout(()=>{mwant=k;music()},sc?600:2500)};
// ---------- 畫面 ----------
let cam=[600,450,1],cur='';const dimTo=f=>$('stage').style.setProperty('--f',f||'none');
const SHORT=[[/^bus-(snow|lights)/,640,690,1.5],[/^bus-/,640,690,1.5],[/^play-/,475,385,1.25],[/^st-two/,700,590,1.05],[/^st-crowd/,600,560,1],[/^st-(ready|live)/,640,560,1.1],[/^roof$/,600,590,1.05]];
function low(){const r=SHORT.find(r=>r[0].test(cur));if(r)return r.slice(1);let[x,y,z]=cam;if(/^lobby/.test(cur)&&y>360&&y<480&&z>1.9)return[x,x>800?345:375,1.5];if(/^inn-/.test(cur)&&x>740)return[740,425,1.5];if(cur==='lobby-crowd')return[x,430,Math.max(z,1.15)];return[x,y,Math.min(z,1.7)]}
let pan=0;
function homeView(w){const t=document.querySelector('.dial'),c=document.querySelector('.cta');if(!t||!c)return;const o=$('view').getBoundingClientRect().top,T=t.getBoundingClientRect().bottom-o+4,C=c.getBoundingClientRect().top-o-6,[x,top,bot]=cur==='arrive'?[620,325,850]:[592,322,818],k=Math.max(w/1200,C/bot,Math.min((C-T)/(bot-top),w/480)),X=Math.min(0,Math.max(w-1200*k,w/2-x*k));$('view').style.setProperty('--c',C+'px');return`translate(${X}px,${C-bot*k}px) scale(${k})`}
function place(cut){const v=$('view'),w=v.clientWidth,h=v.clientHeight;if(!w||!h)return;const bc=document.body.classList,hv=bc.contains('home')&&!bc.contains('enter')&&homeView(w);if(hv){$('stage').classList.toggle('cut',!!cut);$('stage').style.transform=hv;return}const q=h<215&&w<600?low():cam,k=Math.max(w/1200,h/900)*q[2],c=(p,s,m)=>Math.min(0,Math.max(s-m*k,s/2-p*k)),st=$('stage');st.classList.toggle('cut',!!cut);st.style.transform=`translate(${c(q[0],w,1200)}px,${c(q[1],h,900)}px) scale(${k})`}
new ResizeObserver(()=>place(performance.now()>pan)).observe($('view'));
function look(img,x,y,z,o={}){const first=!cur,change=img!==cur;cam=[x,y,z];if(change){const on=$('a').classList.contains('on')?'a':'b',off=on==='a'?'b':'a';$(off).src='img/'+img+'.jpg';$(off).classList.add('on');$(on).classList.remove('on');cur=img}
  const ct=first||(change&&o.cut!==false);pan=ct?0:performance.now()+1800;place(ct);dimTo(o.f);$('shade').style.opacity=o.dark||0;$('clock').classList.toggle('on',!!o.clock);$('clock').textContent=o.clock||'';const sg=img==='names-20'||(img==='names-19'&&(S.signed||S.n!==29||S.i>2));const lg=img==='ledger-36'||img==='ledger-40'||img==='ledger-49';$('names').hidden=img!=='ledger-name'&&!sg&&!lg;$('names').classList.toggle('l5',img==='ledger-36');$('names').classList.toggle('l4',img==='ledger-40');$('names').classList.toggle('sg',sg);if(sg)$('names').replaceChildren(el('span','',S.name||'Host'));if(img==='ledger-name'||lg)$('names').replaceChildren(...[0,1,2,3,4,5].map(()=>el('span','',S.name||'Host')));
  mood(img);$('view').className=[o.live&&'onair',o.sig&&'sig',/^st-(?!crowd)/.test(img)&&'lamps',o.end&&'end',o.k203&&'k203'].filter(Boolean).join(' ')}
const IMG={1:['office','desk','notice','inn-dark','lobby-first','lobby','lobby-key','room','hall','st-empty','st-ready','st-live','inn-lit','lobby-book','lobby-radio','arrive'],
2:['inn-day','lobby-plain','log','st-ready','st-live','log-new','lobby-empty'],
3:['inn-day','lobby-plain','notice','st-ready','st-live','st-empty','lobby-empty','inn-203','inn-off'],
4:['lobby-day','lobby-noon','corr-dark','st-empty','st-live','corr-203','st-ready'],
5:['st-empty','corr-dark','st-ready','st-live'],
6:['stop-day','bus-day','fence0','valley','valley-car','st-ready','st-live'],
7:['fence','lobby-tea','ledger','lobby-empty','ledger-name','st-ready','st-live'],
8:['bus-day','lobby-noon','lobby-day','bus-eve','postcard','lobby-day0','map','st-ready','st-live','lobby-day-low'],
9:['box-day','note-ra','lobby-tea','st-ready','valley','st-live','note-rain'],
10:['fence','bus-box','box-day','notes-five','room','valley-car','valley','lobby-plain','st-ready','st-live','lobby-empty'],
11:['hall','weather','lobby-tea','st-ready','st-live'],
12:['fog','lobby-plain','lamp-night','inn-off','lobby-sam','st-ready','st-live','lobby-sam-low'],
13:['lobby-sam-day','bus-dusk','lamp-night','st-ready','st-live'],
14:['letter','st-ready','st-live','st-empty','tapes','st-ready-day'],
15:['play-1','hall','lobby-empty','st-ready','st-live'],
16:['lobby-day','play-static','room','st-ready','st-live','lobby-day-rain','lobby-day-rain-worry','lobby-day-rain-low','lobby-noon-rain'],
17:['bus-box','play-928','tapes','room','lobby-plain','hall','st-ready','st-live','lobby-plain-low'],
18:['bus-dusk','lobby-alder','corr-dark','st-ready','st-live'],
19:['lobby-alder-day','play-920','lobby-tea','st-live','sign-open','st-ready','lobby-tea-low'],
20:['box-day','poem','st-live','valley','st-ready'],
21:['postcard-lin','st-ready','st-live','lobby-day-rain','lobby-day-rain-low','room'],
22:['room','book-41','book-stamp','book-last','lobby-empty','st-ready','st-live'],
23:['lobby-noon','lobby-tea','st-live','lobby-empty','st-ready','lobby-day-low','lobby-tea-low','lobby-tea-worry'],
24:['lobby-day','lobby-okafor','weather-story','st-ready','st-live','lobby-okafor-low'],
25:['lobby-table','play-1012','st-ready','st-live','lobby-table-low','lobby-tea-away'],
26:['sign-open','lobby-june','st-empty','st-ready','st-live'],
27:['lobby-noon','lobby-vera','map-three','valley','st-live','corr-203','st-ready','lobby-plain','lobby-plain-low'],
28:['lobby-june','st-ready','st-live','valley','valley-car'],
29:['box-day','lobby-noon','note-vera','play-1025','names-19','st-live','lobby-empty','st-ready','lobby-plain-low'],
30:['log','lobby-alder-day','names-20','corr-dark','st-live','valley-car','notice','notice-back','corr-203','st-ready'],
31:['hall','lobby-tea','notice-back','play-1025','st-live','corr-203','corr-dark','st-ready','lobby-tea-low','lobby-tea-worry','lobby-tea-away'],
32:['alder-home','bus-day','play-1113','hall','st-ready','st-live'],
33:['hall','st-ready','lobby-empty','switch','lobby-plain','st-live','lobby-plain-low'],
34:['fuse','office','room','st-ready','lobby-empty','st-live','lobby-day-low'],
35:['inn-day','lobby-reyes','st-ready','st-empty','lobby-empty','st-live','lobby-reyes-n-worry'],
36:['room','ledger-36','st-ready','st-live','lobby-plain-low'],
37:['note-june','room','notes-five','poem','inn-day','play-me','lobby-empty','corr-dark','st-ready','st-live'],
38:['bus-eve','bus-snow','st-ready','st-live'],
39:['bus-snow','bus-lights','st-ready','st-live'],
40:['inn-snow','lobby','st-empty','valley-snow','ledger-40','st-ready','st-live','lobby-plain-worry'],
41:['inn-snowday','lobby-day','map-roads','valley-snow','st-ready','st-live','st-two-day'],
42:['st-empty','st-two','st-two-live','st-ready','st-live'],
43:['office','lobby-tea','postcard-lin','lobby-empty','st-ready','st-live','lobby-tea-low'],
44:['key','corr-203','room','corr-dark','st-ready','st-live','lobby-plain-low','lobby-plain-worry'],
45:['corr-203','corr-open','room-203','letters3','play-nora','room-203-cat','st-ready','st-live'],
46:['play-nora','room-203','st-ready','st-live','lobby-plain-worry','lobby-plain-low'],
47:['bus-dusk','note-names','lobby-wed','play-112','lobby-tea','st-ready','st-live','lobby-plain-low','lobby-tea-worry'],
48:['lobby-wed-day','lobby-day','st-two','play-nora','tapes-full','lamp-night','st-ready','st-live','lobby-day-worry'],
49:['notice','lobby-tea','notice-wall','ledger-49','st-ready','st-live','inn-fix','lobby-tea-smile'],
50:['letters3','letter-1','letter-3','lobby-tea','room-203-cat','st-ready','st-live','lobby-plain-low'],
51:['paper-balls','notice','lobby-day','letter-eli','postcard-lin','letter-lin','st-ready','st-live','lobby-day-low','bus-thaw'],
52:['fuse','inn-snowday','lobby-day','st-two','st-two-live','line-off','st-ready','st-live','lobby-day-worry','st-two-day'],
53:['line-off','st-ready','line-on','st-live'],
54:['lobby-reyes','contract','lobby-reyes-n','line-on','st-ready','st-live','lobby-plain','lobby-reyes-n-worry','lobby-tea-worry'],
55:['lobby-reyes','line-on','office','room','hall','st-ready','st-live'],
56:['lobby-crowd','line-on','st-live','valley','st-ready'],
57:['st-two','line-off','line-on','office','valley-car','st-ready','st-live','st-two-day','lobby-plain-away'],
58:['letter-back','log','names-20','book-stamp','line-on','hall','lobby-empty','st-ready','st-live','bus-thaw','lobby-day-low','lobby-day-worry'],
59:['line-on','contract','roof','letter','lobby-crowd','corr-open','inn-lit','line-off','st-ready','st-live','inn-winter','lobby-day-smile','roof-dusk'],
60:['inn-lit','st-crowd','line-off','line-on','st-two','st-two-live','lamp-night','st-empty','valley','valley-flash','st-ready','st-live','hall','lobby-plain-low','lobby-plain-smile','lobby-plain-worry']};
const preload=n=>{(IMG[n]||[]).forEach(x=>{new Image().src='img/'+x+'.jpg'})};
const ahead=()=>{if(!ac||!steps)return;[S.i,S.i+1].forEach(i=>(steps[i]&&steps[i].items||[]).forEach(x=>Array.isArray(x)&&clip(CAST[x[0]]||'you',voiced(x[1]))))};
// ---------- 介面小工具 ----------
let run=0;const wait=ms=>new Promise(r=>setTimeout(r,ms));
function el(t,c,x){const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function btn(x,f,c='go'){const b=el('button',c,x);b.type='button';b.onclick=()=>{audio();f(b)};return b}
// 小喇叭：放在英文句子最後一個字的旁邊，不會自己掉到下一行
const ear=f=>{const b=btn('',f,'ear');b.setAttribute('aria-label','再聽一次');b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.2L12 18.5v-13L7.2 9.5z" fill="currentColor" stroke="currentColor"/><path d="M15.2 9a4.2 4.2 0 0 1 0 6M17.8 6.4a8 8 0 0 1 0 11.2" fill="none" stroke="currentColor"/></svg>';return b};
const withEar=(p,f)=>{const n=p.lastChild,g=el('span','nb');if(n&&n.nodeType===3){const k=n.data.trimEnd().lastIndexOf(' ')+1;g.append(n.data.slice(k).trimEnd());n.data=n.data.slice(0,k)}g.append(ear(f));p.append(g);return p},ears=f=>withEar([...document.querySelectorAll('#body .en')].pop(),f);
const add=(...e)=>{$('body').append(...e);$('panel').scrollTop=0};
const clear=()=>{due++;$('body').replaceChildren()};
const focus=b=>{if(run>1)b.focus({preventScroll:true})};
const next=()=>{S.i=Math.min(S.i+1,steps.length-1);save();show()};
function narr(t){const p=el('p','n');t.split('\n\n').forEach((x,i)=>{p.append(el('span','pa',x))});add(p);return p}
const auto=(t,who,ms=0)=>{const k=++due,id=run;if(S.mute)return;if(!ms)return speak(t,who);audio();wait(ms).then(()=>{if(k===due&&id===run&&!document.hidden)speak(t,who)})};
// 旁白先讀完，按「繼續」才出台詞和語音；很短的旁白不用多按，語音等一下再出來
const SHORTN=10,len=t=>t.replace(/\s/g,'').length,readMs=n=>n?600+n*180:0,tail=t=>{const p=narr(t.split('\n\n').pop());p.classList.add('read')};
const lead=(t,go)=>{if(len(t)<=SHORTN)return go(t,readMs(len(t)));narr(t);const b=btn('繼續',()=>{click();clear();go(null,350)});add(b);focus(b)}; // 點到有英文的畫面就直接念
function line(en,zh,who='旅社的人'){add(el('p','who',who),withEar(el('p','en',fill(en)),()=>speak(en,who)),el('p','zh',fill(zh)));auto(en,who)}
function cont(t='繼續'){const b=btn(t,()=>{click();next()});add(b);focus(b)}
const fill=t=>t.replace(/\{name\}/g,S.name||'Host').replace('{close}',CLOSE[S.close||0][0]).replace('{closezh}',CLOSE[S.close||0][1]),voiced=t=>t.replace('{close}',CLOSE[S.close||0][0]).replace(/(My name is )?\{name\}\.? ?/g,'').trim();
// 一場戲：每按一下多一句，前面說過的留在畫面上
function T(place,...items){const f=()=>{const id=run,log=el('div','log'),p=$('panel');let k=0;if(place)log.append(el('p','place',place));const b=btn('繼續',()=>{click();step()},'go next');add(log,b);
  const step=()=>{if(id!==run)return;due++;let moved=0;if(k>=items.length)return next();log.querySelectorAll('.turn').forEach(x=>x.classList.add('old'));let label='繼續',shown=0;
   while(k<items.length){const x=items[k];if(x.cam){if(shown)break;moved=1;look(...x.cam)}else if(x.fx){if(shown)break;x.fx()}else if(x.b)label=x.b;else if(x.try){label='在心裡說就好';const w=btn('小聲說一次',()=>{hush();w.replaceWith(el('p','n','旁邊只有樹。\n現在，小聲說一次。'));b.textContent='我說了';p.scrollTo({top:p.scrollHeight,behavior:'smooth'})},'go alt');log.lastChild.append(w);p.scrollTo({top:p.scrollHeight,behavior:'smooth'})}else{if(shown)break;shown=1;const t=el('div','turn'),put=x=>{const n=t.childElementCount;if(typeof x==='string')t.append(el('p','n',x));else{const[w,en,zh]=x;t.append(el('p','who'+(w[0]==='你'?' me':''),w),withEar(el('p','en',fill(en)),()=>speak(en,w)),el('p','zh',fill(zh)))}return n};
     const told=()=>[...t.querySelectorAll('.n')].reduce((a,e)=>a+len(e.textContent),0);let wt=0;put(x);log.append(t);let say=typeof x==='string'?null:x;
     // 前兩晚字多：放得下就把下一句一起放出來，少按幾下
     if(S.n<3)for(let c=0;c<2;c++){const x=items[k],y=items[k+1],z=items[k+2];if(!(typeof y==='string'||Array.isArray(y))||(Array.isArray(y)&&(say||told()>SHORTN))||/秒/.test(x)||(z&&z.try))break;const n=put(y);if(t.offsetHeight>p.clientHeight-104){while(t.childElementCount>n)t.lastChild.remove();break}k++;if(Array.isArray(y)){say=y;wt=readMs(told())}}
     if(say)auto(say[1],say[0],Math.max(wt,moved?700:0));if(log.children.length>1){const d=t.getBoundingClientRect().top-p.getBoundingClientRect().top;p.scrollTo({top:Math.max(0,p.scrollTop+d-Math.max(8,Math.min(96,p.clientHeight-t.offsetHeight-90))),behavior:'smooth'})}}k++}
   b.textContent=label;if(k>1)focus(b)};step()};f.items=items;return f}
const sayIt=()=>{const l=SAY[S.n][S.pick||0];if(l[0])add(withEar(el('p','en',l[0]),()=>speak(l[2]||l[0],'你')),el('p','zh',l[1]));else if(S.learn)add(el('p','en',S.learn),el('p','zh','用它說一句話，或說任何你想說的'));else narr('說一句你自己的話。')};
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
9:[["Thank you for the letter. I will try to speak slowly.","謝謝你的信，我會試著慢一點。"],["Tonight I want to thank ＿＿＿.","換成你想謝謝的人，例如 my old teacher（以前的老師）","Tonight I want to thank my old teacher."],[null,'用今天課裡學到的一句，或任何你想說的話']],
10:[["I read it too fast. I missed one word.","我讀得太快，漏掉了一個字。"],["I made a mistake. I ＿＿＿.","說一個你的小失誤，例如 took the wrong bus（搭錯車）","I made a mistake. I took the wrong bus."],[null,'用今天課裡學到的一句，或任何你想說的話']],
11:[["That's all for tonight. Stay warm.","今晚就這樣，注意保暖。"],["Tonight, please don't forget your ＿＿＿.","換成一樣東西，例如 coat（外套）、dinner（晚餐）","Tonight, please don't forget your coat."],[null,'用今天課裡學到的一句，或任何你想說的話']],
12:[["Walk slowly. We are here all night.","慢慢走，我們整晚都在。"],["When I feel lost, I ＿＿＿.","說說你迷惘時會做的事，例如 call a friend（打給朋友）","When I feel lost, I call a friend."],[null,'用今天課裡學到的一句，或任何你想說的話']],
13:[["He ate four pieces of burnt toast. He was happy.","他吃了四片烤焦的吐司，很開心。"],["Today I met ＿＿＿. We talked about ＿＿＿.","說說你今天遇到的人，和你們聊的事","Today I met a new friend. We talked about food."],[null,'用今天課裡學到的一句，或任何你想說的話']],
14:[["Tomorrow will be sunny. The letter is from a man with forty sheep.","明天會出太陽。這封信，是一位有四十隻羊的先生寄來的。"],["First, the weather. It is ＿＿＿. Then, a story about ＿＿＿.","用兩三句話，做你自己的節目","First, the weather. It is cold. Then, a story about my cat."],[null,'用今天課裡學到的一句，或任何你想說的話']],
15:[["On my first day here, I cleaned a gutter.","我在這裡的第一天，清了水溝。"],["On my first day at ＿＿＿, I ＿＿＿.","說一個你的「第一天」，例如 work（上班）、was so nervous（好緊張）","On my first day at work, I was so nervous."],[null,'用今天課裡學到的一句，或任何你想說的話']],
16:[["It means the noise between stations. I like it.","意思是電台和電台之間的雜訊。我很喜歡。"],["I once had a ＿＿＿. Its name was ＿＿＿.","說說你養過的動物或喜歡的東西，還有它的名字","I once had a dog. Its name was Lucky."],[null,'用今天課裡學到的一句，或任何你想說的話']],
17:[["Next time, I will ask.","下一次，我會先問。"],["I'm sorry I ＿＿＿. Next time, I will ＿＿＿.","說一件你想道歉的小事，例如 was late（遲到了）","I'm sorry I was late. Next time, I will leave early."],[null,'用今天課裡學到的一句，或任何你想說的話']],
18:[["You are never too old to be a new guest.", "當新客人，永遠不嫌老。"],["I tried ＿＿＿ today. It was ＿＿＿.", "說說你今天吃了什麼，例如 a new soup（一種新的湯）、very salty（很鹹）", "I tried a new soup today. It was very salty."],[null,'用今天課裡學到的一句，或任何你想說的話']],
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
31:[["I was sure about something. I was wrong. That can be good news.", "我本來很確定一件事，結果我錯了。那也可能是好消息。"],["I used to think ＿＿＿. Now I think ＿＿＿.", "說一個你改變過的想法", "I used to think mistakes were bad. Now I think they are normal."],[null,'用今天課裡學到的一句，或任何你想說的話']],
32:[["I want to know what comes next.", "我想知道後來怎麼了。"],["I never finished ＿＿＿. I want to know the ending.", "說一個你沒看完的故事，例如 that movie（那部電影）", "I never finished that movie. I want to know the ending."],[null,'用今天課裡學到的一句，或任何你想說的話']],
33:[["So I will sleep first, and think tomorrow.", "所以我先睡覺，明天再想。"],["When I have a big question, I ＿＿＿.", "遇到大問題時你會怎麼做？例如 take a walk（去散步）", "When I have a big question, I take a walk."],[null,'用今天課裡學到的一句，或任何你想說的話']],
34:[["I should have said so. I didn't, and I feel bad.", "我應該說出來的。我沒說，所以很難受。"],["I should have ＿＿＿.", "說一件你應該做、卻沒做的事", "I should have called my mother."],[null,'用今天課裡學到的一句，或任何你想說的話']],
35:[["It was a long day. I don't have any more words.", "今天好長。我沒有別的話了。"],["Today was ＿＿＿. I need ＿＿＿.", "說說今天過得如何，你需要什麼", "Today was hard. I need some quiet time."],[null,'用今天課裡學到的一句，或任何你想說的話']],
36:[["I'm angry because I trusted you. I wanted to hear it from you.", "我生氣，是因為我相信你。我想聽你親口說。"],["I'm angry because ＿＿＿.", "說一件讓你生氣的事和原因", "I'm angry because nobody listened to me."],[null,'用今天課裡學到的一句，或任何你想說的話']],
37:[["You were wrong. I was wrong too. I should have asked you.", "你錯了，我也錯了。我應該問你的。"],["I was wrong, too. I should have ＿＿＿.", "說說自己做得不好的地方", "I was wrong, too. I should have listened first."],[null,'用今天課裡學到的一句，或任何你想說的話']],
38:[["Hello? Is anyone out there? We are on the mill road.", "哈囉？有人在嗎？我們在磨坊路上。"],["Can you help me? I'm at ＿＿＿.", "說說你在哪裡、需要什麼幫忙", "Can you help me? I'm at the train station."],[null,'用今天課裡學到的一句，或任何你想說的話']],
39:[["She came on the radio. She was scared, and she still did it. I want to go back.", "她上了廣播。她很害怕，可是還是做了。我想回去。"],["＿＿＿ helped me. I want to say thank you.", "說一個幫過你的人", "My neighbor helped me. I want to say thank you."],[null,'用今天課裡學到的一句，或任何你想說的話']],
40:[["We are home now. Please stay inside tonight.", "我們到家了。今晚請待在家裡。"],["I'm safe. I'm ＿＿＿ now.", "跟擔心你的人報平安", "I'm safe. I'm at home now."],[null,'用今天課裡學到的一句，或任何你想說的話']],
41:[["Please check on your neighbor. If you need help, call us.", "請去看看你的鄰居。如果需要幫忙，告訴我們。"],["Please don't ＿＿＿. It's not safe.", "提醒別人一件事，例如 drive tonight（今晚開車）", "Please don't drive tonight. It's not safe."],[null,'用今天課裡學到的一句，或任何你想說的話']],
42:[["I didn't say it was okay. I just stayed.", "我沒有說沒關係。我只是留下來。"],["When my friend is sad, I ＿＿＿.", "朋友難過時你會做什麼？", "When my friend is sad, I make some tea and listen."],[null,'用今天課裡學到的一句，或任何你想說的話']],
43:[["I was afraid of the silence. But silence is not so bad.", "我怕那片安靜。可是，安靜也沒那麼糟。"],["I was afraid of ＿＿＿. Next time, I want to ＿＿＿.", "說一件你怕過的事，和下次想怎麼做", "I was afraid of making mistakes. Next time, I want to try."],[null,'用今天課裡學到的一句，或任何你想說的話']],
44:[["I know a door like that. Someone is standing next to it.", "我知道一扇那樣的門。有人站在門邊陪著。"],["I'm not ready to ＿＿＿ yet. But one day, I will.", "說一件你還沒準備好的事", "I'm not ready to speak in a meeting yet. But one day, I will."],[null,'用今天課裡學到的一句，或任何你想說的話']],
45:[["You want to talk, but you can't. Next time, I will say hello first.", "你想說話，可是說不出口。下一次，我會先說 hello。"],["I want to call ＿＿＿. I want to say ＿＿＿.", "說一個你想打電話給他的人，和想說的話", "I want to call my old friend. I want to say I miss you."],[null,'用今天課裡學到的一句，或任何你想說的話']],
46:[["I have one like that, too. It has been in my suitcase for weeks.", "我也有一個那樣的東西，在行李箱裡放了好幾個星期。"],["＿＿＿ helps me start.", "說說是什麼幫你跨出第一步", "A cup of coffee helps me start."],[null,'用今天課裡學到的一句，或任何你想說的話']],
47:[["I have something to say, too. I am still practicing. But I will say it.", "我也有話想說。我還在練習，可是我會說的。"],["Today I want to tell ＿＿＿ that ＿＿＿.", "有話今天就說：對誰？說什麼？", "Today I want to tell my sister that I love her."],[null,'用今天課裡學到的一句，或任何你想說的話']],
48:[["Someone made this place warm. I never said thank you. So I'm saying it now.", "有人讓這個地方變得溫暖，我從來沒有說過謝謝。所以，我現在說。"],["Thank you, ＿＿＿, for ＿＿＿.", "謝謝一個人，說清楚是為了什麼", "Thank you, Dad, for waiting for me every night."],[null,'用今天課裡學到的一句，或任何你想說的話']],
49:[["I didn't plan this. I read one small piece of paper, and I got on a bus.", "我沒有計畫過這一切。我看了一張小紙條，就上了公車。"],["I started ＿＿＿ by chance. Now I ＿＿＿.", "說一件偶然開始、後來喜歡上的事", "I started running by chance. Now I run every weekend."],[null,'用今天課裡學到的一句，或任何你想說的話']],
50:[["They are waiting for a voice. Maybe it will take a long time. Keep the radio on.", "他們在等一個聲音。也許要很久，請讓收音機開著。"],["I still keep ＿＿＿. It makes me think of ＿＿＿.", "說一樣你一直留著的東西，和它讓你想起誰", "I still keep an old watch. It makes me think of my grandfather."],[null,'用今天課裡學到的一句，或任何你想說的話']],
51:[["I had many reasons. I took them all out. The letter is better now.", "我本來有很多理由，我把它們全拿掉了。現在這封信好多了。"],["Dear ＿＿＿, ＿＿＿.", "用兩三句話，念一封短信給一個人", "Dear Amy, I'm sorry I was busy. Let's have dinner soon."],[null,'用今天課裡學到的一句，或任何你想說的話']],
52:[["Tomorrow the phone line opens. Then we will wait together.", "明天電話線就通了。然後，我們一起等。"],["I'm waiting for ＿＿＿. While I wait, I ＿＿＿.", "說說你在等什麼，等的時候做什麼", "I'm waiting for spring. While I wait, I study English."],[null,'用今天課裡學到的一句，或任何你想說的話']],
53:[["Don't worry about your English. Don't worry about your voice. Just say hello.", "別擔心你的英文，別擔心你的聲音。說 hello 就好。"],["Hello, this is ＿＿＿. I'm calling because ＿＿＿.", "練習打一通電話：你是誰？為什麼打來？", "Hello, this is Amy. I'm calling because I have a question."],[null,'用今天課裡學到的一句，或任何你想說的話']],
54:[["I wanted you to know. You don't have to fix it. But I didn't want to hide it.", "我想讓你們知道。你們不用解決它，可是我不想隱瞞。"],["I have a problem with ＿＿＿. I don't have an answer yet.", "說一個你還沒有答案的難題", "I have a problem with my schedule. I don't have an answer yet."],[null,'用今天課裡學到的一句，或任何你想說的話']],
55:[["I'm still nervous. My hands are cold. But I want to answer this time.", "我還是很緊張，手很冰。可是這一次，我想回答。"],["I have ＿＿＿ in two days. I'm nervous because ＿＿＿.", "說一件快到的事，和你緊張的原因", "I have a test in two days. I'm nervous because I want to do well."],[null,'用今天課裡學到的一句，或任何你想說的話']],
56:[["First, we will fix the schedule. Then two people will check it. We will not miss it again.", "首先，我們會改好排程表。然後由兩個人檢查。不會再漏掉了。"],["The problem was ＿＿＿. Now we will ＿＿＿.", "說一個工作上的問題，和你的解決方法", "The problem was the date. Now we will check it twice."],[null,'用今天課裡學到的一句，或任何你想說的話']],
57:[["Yes. I know why. The schedule had the wrong month. I made that schedule. Now two people will check every date.", "有，我知道為什麼。排程表的月份錯了，那份表是我做的。現在，每個日期都會有兩個人檢查。"],["Yes, I know. It happened because ＿＿＿. We will ＿＿＿.", "用你自己的工作來回答：原因是什麼？接下來怎麼做？", "Yes, I know. It happened because we were too busy. We will make a new plan."],[null,'用今天課裡學到的一句，或任何你想說的話']],
58:[["If you are far away, that's okay. If you are late, that's okay. We will keep the light on.", "如果你在很遠的地方，沒關係。如果你來晚了，也沒關係。我們會讓燈亮著。"],["This Sunday, I want to ＿＿＿ with ＿＿＿.", "邀請一個人：這個星期天，你想做什麼？", "This Sunday, I want to have lunch with my family."],[null,'用今天課裡學到的一句，或任何你想說的話']],
59:[["I came here alone. Today, fourteen people stood on our roof. See you tomorrow night.", "我是一個人來的。今天，有十四個人站在我們的屋頂上。明天晚上見。"],["Today, ＿＿＿ helped me ＿＿＿. I will never forget it.", "把一件別人幫你的事，從頭到尾說一遍", "Today, my friends helped me move. I will never forget it."],[null,'用今天課裡學到的一句，或任何你想說的話']],
60:[["I made mistakes, and you sent me umbrellas. I learned that silence is not so bad. If you're listening, just say hello.", "我犯過錯，你們寄了雨傘給我。我學會了，安靜也沒那麼可怕。如果你在聽，只要說 hello 就好。"],["Sixty nights ago, I ＿＿＿. Now, I ＿＿＿.", "說說六十個晚上以前的你，和現在的你", "Sixty nights ago, I was afraid to speak. Now, I have a voice."],[null,'用今天課裡學到的一句，或任何你想說的話']]};
// ---------- 共用的步驟 ----------
function explore(){look('st-empty',600,450,1);
 const T={radio:['收音機','指針停在 97。\n\n玻璃上蒙著一層灰，\n沒有聲音。',[200,560,2],()=>hiss(2.2,.14)],phone:['電話','電話旁邊有一排小燈，\n寫著每個房間的號碼。\n\n哪個房間打來，\n哪一盞就會亮。',[130,800,2.3],click],mug:['杯子','杯子裡的咖啡，還有一點溫。\n\n可是 Nora 說，\n電台很久以前就停了。',[1000,760,2.4],null],mic:['麥克風','桌子上也積了一層灰。\n只有麥克風，擦得很乾淨。',[795,570,2.3],null]};
 const chair=()=>{clear();look('st-empty',600,560,1.25);narr('停了很多年的電台，\n今天有人來過。\n\n桌子前面，有一張空椅子。');add(btn('坐下來',()=>{click();next()}),btn('還是回房間好了',()=>{click();clear();look('st-empty',966,600,2.3);narr('你走到樓梯口。\n黑貓沒有動，只是看著你。\n\n你想起那間會議室。\n這裡沒有客戶，也沒有同事。\n而且明天早上，你就要走了。');const b=btn('走回去，坐下來',()=>{click();next()});add(b);focus(b)},'go alt'))};
 const menu=()=>{clear();const all=Object.keys(T).every(k=>S.seen.includes(k));if(all)return chair();narr('樓梯很長，每一階都很乾淨。\n\n塔頂是一間小小的播音室。\n你四處看了看。');const g=el('div','grid');Object.entries(T).forEach(([k,t])=>{g.append(btn('看看'+t[0],()=>{hush();look('st-empty',...t[2]);t[3]&&t[3]();if(!S.seen.includes(k))S.seen.push(k);save();clear();narr(t[1]);const b=btn('繼續',()=>{hush();look('st-empty',600,450,1);menu()});add(b);focus(b)},'go alt'+(S.seen.includes(k)?' seen':'')))});add(g)};menu()}
const REC={36:['room',420,470,1.4,{f:'brightness(.72)'}],37:['play-me',600,450,1.1,{f:'brightness(.72)'}],38:['bus-snow',640,650,2.2,{f:'brightness(.75)'}],39:['bus-lights',640,650,1.8],57:['st-ready-day',760,560,1.5]};
function record(){const id=run;document.title='回聲旅社｜第 '+S.n+' 晚';look(...(REC[S.n]||['st-ready',760,560,1.5]));hush();
 const L=SAY[S.n];
 let rec,stream,timer;S.pick=S.pick||0;
 const stopStream=()=>{stream&&stream.getTracks().forEach(t=>t.stop());stream=null;session('playback')};
 const pickUi=msg=>{clear();document.body.classList.add('tall');place(true);const hd=el('div','hd');hd.append(el('h2','','今晚想說什麼？'));add(hd,el('p','s tiny','錄音只留在這支手機，不會上傳。'+(S.n>54?'\n太長的話，只說第一句也可以。':'')));if(msg)add(el('p','err',msg));if(S.eps[S.n]&&!S.rec)add(el('p','s','這一晚錄過了。按「就用這一版」之後，才會換掉舊的。'));const os=L.map((l,i)=>{const b=el('button','opt');b.type='button';b.append(el('b','',l[0]||S.learn||'My own words'),el('span','',l[0]||!S.learn?l[1]:'你今天帶回來的，用它說一句話吧'));b.onclick=()=>{audio();S.pick=i;save();upd();if(l[0])auto(l[2]||l[0]);else hush()};const o=el('div','say');o.append(b);add(o);return b});
  const ls=ear(()=>speak(L[S.pick][2]||L[S.pick][0])),upd=()=>{os.forEach((b,i)=>b.setAttribute('aria-pressed',i===S.pick));ls.style.visibility=L[S.pick][0]?'':'hidden';os[S.pick].after(ls)};const go=btn(msg?'再試一次':'開始錄音',start,'go rec'),no=btn(msg?'不錄音，直接說':'不錄音，我直接說出口',()=>{take=null;S.norec=true;S.rec=false;save();next()},msg?'go alt':'link mid');if(msg){const g=el('div','grid');g.append(go,no);add(g)}else add(go,no);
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
  const t0=Date.now();if(master)master.gain.value=bg.gain.value=0;rec.start();recStop=()=>rec.state!=='inactive'&&rec.stop();timer=setInterval(()=>{const u=(Date.now()-t0)/1000;t.textContent=mmss(Math.floor(u));if(an){an.getByteTimeDomainData(dt);let p=0;for(const v of dt)p=Math.max(p,Math.abs(v-128));f.style.width=Math.min(100,p*2.2)+'%'}if(u>(S.n===60?90:S.n>44?45:30)&&rec.state!=='inactive')rec.stop()},90)}
 const review=()=>{clear();add(el('h2','','這是你的第 '+S.n+' 集'),el('p','s',S.n===1?'不用完美。這一版會留下來，以後可以回來聽自己的起點。':'不用完美，說出口就算完成。'),btn('聽聽看',()=>plain(take).catch(()=>{}),'go alt'),btn('再錄一次',()=>pickUi(),'go alt'));const b=btn('就用這一版',async b=>{b.disabled=true;hush();const ok=await dbDo('readwrite',s=>s.put(take,'n'+S.n)).then(()=>1,()=>0);S.rec=true;if(ok)S.eps[S.n]=today();save();if(id===run)next()});add(b);focus(b)};
 loadTake().then(b=>{if(id!==run)return;b?review():pickUi()})}
function echo(){const id=run;look('inn-lit',774,430,2.2,{sig:1});const p=narr('塔亮了。\n八年來的第一次。');(async()=>{await wait(2600);if(id!==run)return;look('inn-lit',640,450,1,{sig:1});if(take===null&&!S.norec)await loadTake();if(id!==run)return;if(take&&!S.norec){p.textContent='過了幾秒，山谷把你的聲音還給你。';await onRadio(take,true);if(id!==run)return;p.textContent='過了幾秒，山谷把你的聲音還給你。\n\n聽起來有點陌生。\n但那是你的聲音，你真的說出來了。'}else p.textContent='山谷很安靜。\n\n但你真的說出來了。';cont('等等看有沒有人回應')})()}
// 播出：先說固定台詞，再放玩家的錄音。劇情只回應固定台詞，不判斷錄音內容。
const air=(intro,en,zh)=>{const f=function(){const id=run;look('st-ready',600,300,1.35);narr(intro);
 const out=async()=>{hush();clear();look('st-live',600,450,1,{live:1});const p=narr('');await loadTake();if(id!==run)return;const has=take&&!S.norec;p.textContent=has?'你的聲音傳出去了。':'麥克風還開著。\n現在，把想說的話說出口。';if(has){await onRadio(take);if(id===run)cont()}else{sayIt();cont('我說完了')}};
 const b=btn('按下播出鍵',()=>{clear();click();look('st-live',600,S.n<3?300:333,S.n<3?1:1.35,{live:1});if(S.n<4)line(en,zh,'你');else{add(el('p','s','這一句，換你自己說。'));tell(['你',en,zh]);}const go=btn(S.n<4?'繼續說':'我說完了',out);add(go);focus(go)});add(b);focus(b)};f.items=[['你',en,zh]];return f};
function finish(){const n=S.n,peek=n>S.done+1;if(S.done<n&&!peek){S.done=n;S.last=today()}if(S.marks)delete S.marks[n];save();look(END[n][0],600,470,1,n===60?{}:{f:'brightness(.82) saturate(1.05)',end:1});add(el('h2','','第 '+n+' 晚結束'));
 loadTake().then(b=>{if(b&&!S.norec&&h.isConnected)h.after(btn('重聽今晚的節目',()=>{audio();onRadio(b)},'go alt'))});
 const h=el('p','s',peek?'這是偷看，所以進度沒有往前。\n第 '+(S.done+1)+' 晚還在等你。':END[n][1]);if(S.learn)add(el('p','s','今天帶回來的：'+S.learn));add(h);
 new Image().src='img/room.jpg';const away=n===38||n===39;
 add(btn(away?'先停在這裡，休息一下':'回到房間',()=>{click();if(away)return home();run++;hush();clear();look('room',420,470,1.15,{f:'brightness(.85)'});narr('窗外，山谷的燈\n一盞一盞暗下來。\n\n今天，到這裡就好。');const b=btn('關燈，晚安',()=>{click();home()},'go next');add(b);focus(b)},'go next'))}
const beep=(f,d,len,vol,type)=>{if(audio())tone(f,ac.currentTime+d,len,vol,type)};
// ---------- 去上英文課，再回來（不計時） ----------
const BACK=['你把它小聲說了兩次。\n\n第二次，比第一次順。','黑貓聽你說了一遍，\n眨了一下眼睛。\n\n應該是聽懂了。','你對著窗戶說了一次。\n\n玻璃上，起了一小塊霧。','你把它寫在手心。\n\n走上樓梯的時候，\n又看了一眼。','第一次，說得有點快。\n你慢下來，再說一次。\n\n這次，像是你自己的話了。','你把它寫在紙條上，\n壓在杯子底下。\n\n今晚說不定用得到。'];
const klass=(cam,why,back)=>{const f=function(){const id=run,url=()=>S.url||COURSE;document.body.classList.add('tall');place(true);look(...cam);
 const link=(t,c)=>{const a=el('a',c,t);a.href=url();return a};
 const home2=()=>{if(id!==run)return;clear();narr(back);const l=el('label','q','今天帶了什麼回來？'),i=el('input');i.id='learn';l.htmlFor='learn';i.type='text';i.maxLength=120;i.autocapitalize='off';i.placeholder='一個字或一句英文，不寫也可以';i.value=S.learn||'';i.oninput=()=>{S.learn=i.value;save()};
  const again=link('回去再上一點','link');again.id='course';add(l,i,again);const b=btn('我回來了',()=>{click();S.learn=i.value.trim();if(!S.learn)return next();S.words=S.words||{};S.words[S.n]=S.learn;save();clear();add(el('p','who me','你帶回來的'),el('p','en',S.learn));narr(S.n<4||S.n>35&&S.n<40?BACK[0]:BACK[S.n%BACK.length]);cont()});add(b)};
 if(S.went)return home2();
 narr(why);const a=link('去上課，帶一句話回來','go stick');a.id='course';a.onclick=()=>{audio();S.went=1;save();setTimeout(home2,900)};
 add(a,el('p','s sp','不計時。上完按手機的「上一頁」就會回來。'),(()=>{const r=el('div','links');r.append(btn('換課程連結',settings,'link'),btn('我用別的 App',()=>{click();S.went=1;save();home2()},'link'),btn('今天先不上課',()=>{click();next()},'link'));return r})())};f.klass=1;return f};
// ---------- 其他玩法 ----------
const linesOf=x=>x.flatMap(y=>Array.isArray(y)?[y]:[]);
const tell=([w,en,zh])=>add(el('p','who'+(w[0]==='你'?' me':''),w),withEar(el('p','en',fill(en)),()=>speak(en,w)),el('p','zh',fill(zh)));
// 聽聽看：先不給字幕，聽出缺的那個字
const hear=o=>{const f=function(){const id=run,[w,en,zh]=o.line;look(...o.cam);if(o.fx)o.fx();let miss=0,over=0,heard=0;const ui=msg=>{clear();msg?narr(msg):tail(o.intro);const sh=el('p','en'),pt=o.show.split('＿＿＿');sh.append(pt[0],el('span','gap'),pt[1]);sh.querySelector('.gap').setAttribute('aria-label','空格');add(el('p','who',w),sh);const g3=el('div','three');
  ears(()=>{heard=1;speak(en,w);hiss(3,.05)});add(g3);o.opts.forEach((t,i)=>{const b=el('button','opt one');b.type='button';b.append(el('b','',t));b.onclick=()=>{audio();click();if(i===o.ok)return done(o.right);miss++;miss>1?done('你又聽了一次，這次聽清楚了。'):ui(o.wrong)};g3.append(b)});
  add(btn('聽不到聲音，直接看文字',()=>done(o.right),'link mid'))};
  const done=t=>{if(id!==run)return;over=1;hush();clear();tell(o.line);narr(t);cont();auto(en,w)};
  lead(o.intro,(short,ms)=>{document.body.classList.add('tall');place(true);ui(short);if(!S.mute)wait(Math.max(500,ms)).then(()=>{if(id===run&&!over&&!miss&&!heard&&!document.hidden){speak(en,w);hiss(3.2,.05)}})})};f.items=[o.line];return f};

// 選一句回答，對方的反應會不同
const pick=(cam,ask,...list)=>{const f=function(){look(...cam);if(Array.isArray(ask)){tell(ask);auto(ask[1],ask[0])}else narr(ask);
  opts(list.map(l=>[l[0],l[1]]),i=>{S.ans=S.ans||{};S.ans[S.i]=i;save();clear();T('',['你',list[i][0],list[i][1]],...list[i].slice(2))()})};f.items=[...(Array.isArray(ask)?[ask]:[]),...list.flatMap(l=>[['你',l[0],l[1]],...linesOf(l.slice(2))])];return f};
// 一人一句：對方說完，換玩家自己說出口（不錄音、不檢查）
const talk=(cam,intro,...ls)=>{const f=function(){let k=0;look(...cam);const ask=(short,ms)=>{const l=ls[k];clear();if(!k)short?narr(short):tail(intro);tell(l);auto(l[1],l[0],ms);const b=btn('換我說',()=>{hush();click();mine(ls[k+1])});add(b);focus(b)},
 mine=l=>{clear();add(el('p','s','輪到你了，小聲說也可以。'));tell(l);const b=btn('我說完了',()=>{hush();click();k+=2;k<ls.length?ask():next()});add(b);focus(b)};lead(intro,ask)};f.items=ls;return f};
// 找東西：看懂英文，才知道去哪裡找
const find=(cam,intro,clue,...spots)=>{const f=function(){const ui=msg=>{clear();look(...cam);msg?narr(msg):tail(intro);add(el('p','who',clue[0]),withEar(el('p','en',clue[1]),()=>speak(clue[1],clue[0])));const z=btn('看中文',()=>{const p=el('p','zh',clue[2]);z.replaceWith(p)},'link');add(z);const g=el('div','grid');
   spots.forEach(([t,c,text,ok])=>g.append(btn(t,()=>{hush();click();look(...c);clear();narr(text);if(ok)cont();else{const b=btn('再找找看',()=>ui('不是這裡。再看一次那句話。'));add(b);focus(b)}},'go alt')));add(g)};look(...cam);lead(intro,(short,ms)=>{ui(short);auto(clue[1],clue[0],ms)})};f.items=[clue];return f};
// 排節目：照自己喜歡的順序點
const order=(cam,intro,parts,after)=>{const f=function(){look(...cam);const got=[];const ui=()=>{clear();narr(got.length?'節目單：'+got.map((i,k)=>(k+1)+'. '+parts[i][0]).join('　'):intro);
   if(got.length)tell(['你',parts[got[got.length-1]][1],parts[got[got.length-1]][2]]);
   if(got.length===parts.length){S.order=got;save();add(el('p','s',after));return cont('就照這個順序')}
   parts.forEach((p,i)=>{if(!got.includes(i))add(btn(p[0],()=>{got.push(i);ui();auto(p[1],'你')},'go alt'))})};ui()};f.items=parts.map(p=>['你',p[1],p[2]]);return f};
// 輸入名字
function askName(){look('ledger',560,420,1.5);tell(['Nora','What do I write here?','這裡要寫什麼？']);auto('What do I write here?','Nora');const l=el('label','q','你想讓這裡的人怎麼叫你？'),i=el('input');i.id='nm';l.htmlFor='nm';i.type='text';i.maxLength=20;i.placeholder='英文名字或小名';i.value=S.name||'';add(l,i,btn('告訴她',()=>{click();S.name=i.value.trim()||'Host';save();next()}))}
askName.items=[['Nora','What do I write here?','這裡要寫什麼？']];
// ---------- 配音：每個角色一種聲音（電腦上先用 Kokoro 配好，存在 voice/） ----------
const CAST={'貓（你來配音）':'you','你':'you','你（心裡）':'you','你（小聲）':'you','Nora':'nora','旅社的人':'nora','客戶':'client','同事':'mate','紙上寫著':'eli','桌邊的小卡':'eli','小卡的背面':'eli','最後一行':'eli','門後的說明':'sign','Ben':'ben','Ben 的紙條':'ben','天氣紙條':'ben','Sam':'sam','Eli（錄音帶）':'eli','小標籤':'eli','盒蓋上的字':'eli','你（錄音）':'you','Nora 的字條':'nora','天氣卡':'sign','R.A. 的紙條':'ra','Mrs. Alder':'ra','Mr. Okafor':'okafor','June':'june','沒有名字的詩':'june','Vera':'vera','Vera 的紙條':'vera','錄音帶裡的女人':'vera','書邊的小字':'eli','Ms. Reyes':'reyes','Tomas':'tomas','Lena':'lena','書店老闆':'shop','Eli':'elinow','Eli 的信':'eli','Nora 的信':'nora','Nora（收音機）':'nora','膠帶上的字':'nora','標籤上的字':'eli','June 的紙條':'june','聽眾甲':'l1','聽眾乙':'l2','聽眾丙':'l3'};
// ---------- 劇情：字串是敘述，[誰, 英文, 中文] 是對話，{at} 換鏡頭，{b} 改按鈕文字 ----------
const at=(...a)=>({cam:a}),B=b=>({b}),LATE={f:'brightness(.72)'},DIM={f:'brightness(.62)'},LOW={f:'brightness(.5)'};
const nights={
1:[
T('三個星期前，會議室',at('office',600,450,1),
 '星期二晚上，公司和國外客戶開視訊會議。\n有一批貨晚到，客戶很不高興。',
 '你坐在最靠近門的位子。\n這種會議你每次都在，但從來不說話。\n\n英文信你看得懂，也會寫。\n就是開不了口。',
 at('office',600,240,2),['客戶','The order was two weeks late. Does anyone know why this happened?','這批貨晚了兩個星期。有人知道為什麼會這樣嗎？'],
 '你知道。\n排程表填錯了月份。\n\n那份表是你做的，\n最下面還印著你的名字。\n\n答案很短，你在心裡已經排好了。',
 ['你（心裡）','The schedule had the wrong month.','排程表的月份填錯了。'],B('開口回答')),
T('',at('office',600,600,1.7),
 '你張開嘴，整間會議室都看過來。\n\n一秒。兩秒。三秒。\n沒有聲音。',
 ['同事','Maybe it was the weather.','可能是天氣的關係。'],
 '旁邊的同事替你回答了。\n答錯了，可是客戶點了點頭。',
 at('office',600,240,1.7),['客戶',"The weather. Okay, let's move on.",'天氣啊。好，那我們繼續。'],
 at('office',600,450,1),'散會後，沒有人怪你。\n沒有人知道你其實會，\n也沒有人去翻那份表。\n\n只有坐你旁邊的小林，多看了你一眼。'),
T('接下來的兩個星期',at('office',600,450,1,{f:'brightness(.45)'}),
 '那天半夜，你躺在床上，\n把那句話說了二十遍。\n每一遍都很順。',
 '從那之後，手機一跳出會議通知，\n你的胃就先縮起來。\n\n你開始找理由不開會，\n連去茶水間都會繞路。',
 '那份排程表，你打開過三次。\n\n只要改一個字就好。\n可是一改，\n就會有人問，為什麼要改。',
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
 ['你（小聲）',"Hello. I'm here about the job.",'你好，我是來應徵的。'],{try:1},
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
air('你的手指放在播出鍵上，心跳很快。\n這裡不是會議室，\n沒有人在等你的答案。','...Hello?','……哈囉？'),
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
 '她說得很認真。\n\n等她走進屋裡，\n你把那片葉子放進了口袋。'),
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
function(){look('st-empty',600,450,1,{dark:.94,clock:'02:03'});const id=run;wait(2600).then(()=>{if(id!==run)return;ring();look('st-empty',130,800,2.1,{dark:.25});narr('一陣鈴聲把你吵醒。\n\n是塔上的電話。\n時鐘指著凌晨兩點。\n\n三個晚上以來，它第一次響。');const b=btn('看是哪個房間打來的',()=>{click();next()});add(b);focus(b)})},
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
 '他抬頭看了一眼後照鏡。\n\n鏡子裡，是旅社的大門。',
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
 '唸錯，就再唸一次。\n\n你很想把這件事，\n告訴會議室裡\n坐在門邊的那個人。',
 at('lobby-tea',760,450,1.5),['你','Thank you for asking.','謝謝你問我。'],
 at('lobby-tea',860,400,2),['Nora','I need it for the book.','帳本要用。'],B('上塔')),
record,
air('塔上的規矩，先報名字。\n\n第一晚 Nora 就說過了。\n你一直只敢報旅社的。\n\n今晚，你想把它補上。','My name is {name}. This is Echo Inn.','我是 {name}，這裡是回聲旅社。'),
T('大廳，深夜',at('lobby-empty',600,450,1,LATE),'你下樓的時候，大廳沒有人。\n帳本還攤在櫃台上。',
 at('ledger-name',600,420,1.25),'六個 guest，都被改掉了。',
 at('ledger-name',480,400,2.2),'一行一行，都是你的名字。\n\n字寫得很用力，\n每一個字母都沒有錯。','你的外套口袋裡，\n多了一張 Ben 的紙條。',['Ben 的紙條',"Come to the bus stop tomorrow. Don't tell Nora yet.",'明天來公車站。先別告訴 Nora。'],B('第 7 晚結束')),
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
 ND(),['Nora','No.','不行。'],['你',"You haven't heard the reason yet.",'你還沒聽理由。'],
 ['Nora','More letters will come. Then people will wait for you.','信會越來越多。然後，大家會等你。'],
 at('lobby-day',270,300,2.1),'她說的是「等你」。\n可是她看的，是窗外的塔。'),
klass(['lobby-noon',600,450,1],'你沒有馬上回答。\n\n以前在公司，別人說「不行」，\n你就點頭。\n\n這次，你想先想清楚再說。\n你走到一邊，給自己一點時間。','你回到櫃台前。\n\n鍋子還是那個鍋子，\n她還在擦。'),
pick(['lobby-day',860,400,2],['Nora','Well?','怎麼樣？'],
 ["Then I'll answer them. One by one.",'那我就一封一封回。',['Nora',"That's what he said.",'他以前也這麼說。'],'說完，她自己也愣了一下。'],
 ["I'll start with one letter.",'我先從一封開始。',['Nora','He started with one, too.','他也是從一封開始的。'],'說完，她自己也愣了一下。']),
T('',ND(),['你','He? You mean Eli?','他？你是說 Eli？'],
 at('lobby-day-low',860,400,2),'她低下頭，打開抽屜，\n開始找東西。\n翻得很大聲。',
 ['Nora','I am looking for nails.','我在找釘子。'],
 '她沒有說好。\n可是，也沒有再說不行。'),
talk(['bus-eve',550,640,2.4],'傍晚，公車站。\nBen 拿著木板，比來比去。',['Ben','Is this too small?','這樣會太小嗎？'],['你',"It's perfect for six letters.",'裝六封信，剛剛好。'],['Ben','What if they write more?','要是他們寫更多呢？'],['你',"Then we'll make a bigger one.",'那我們就再做一個大的。']),
T('',at('bus-eve',550,640,2.4),['Ben','While we wait... any letters from you?','趁現在……你有信要寄嗎？'],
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
 'Nora 看了那兩個字母一眼，\n先把你的茶倒滿，才開口。',
 ['Nora','She always was bossy.','她一直都這麼愛指揮人。'],
 ['你','So you know her.','所以你認識她。'],
 ['Nora','Everyone knows her. Drink your tea.','大家都認識她。喝你的茶。']),
klass(['note-ra',600,430,1.3],'說慢一點。\n\n聽起來很簡單，\n可是你一緊張就會變快。\n\n上塔之前，你想先去聽聽看，\n別人是怎麼慢慢說的。','你回來了。\n\n原來說慢一點，\n是在等對方\n把上一個字聽完。'),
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
T('',WIDE('notes-five'),'五張紙條，\n和一張畫，畫的是一把雨傘。\n\n你站在路邊，一張一張看。',
 at('notes-five',270,230,2.6),['聽眾甲','I took my umbrella. It was sunny.','我帶了傘。結果出大太陽。'],
 at('notes-five',680,190,2.6),['聽眾乙','Best rain ever.','有史以來最棒的雨。'],
 at('notes-five',1010,330,2.6),['聽眾丙','My sheep say thank you.','我的羊說謝謝。']),
hear({cam:['bus-box',540,600,2.2],intro:'第四張，字太潦草了。\nBen 拿過去，大聲唸給你聽。',line:['Ben','Wrong. But nice voice.','報錯了。不過聲音很好聽。'],show:'Wrong. But nice ＿＿＿.',opts:['boys','voice','noise'],ok:1,wrong:'Ben 笑到咳嗽，\n又唸了一次。',right:'你又看了一次那張紙。\n\n「報錯了」，三個字。\n「不過」後面，還有五個字。'}),
klass(['room',420,470,1.15],'你還是躲回了房間。\n\n那場會議，你一個字都沒說，\n卻難過了好幾個星期。\n昨天你說錯了，\n全山谷都聽見。\n\n你躺了一下，然後坐起來。\n今晚要好好說清楚，\n先去學一句。','你把五張紙條排在床上，\n又看了一遍。\n\n沒有一張說\n「你不要再播了」。'),
T('傍晚，大廳',YP(),['你','I made a mistake. Everyone heard it.','我說錯了，大家都聽到了。'],
 NP(),['Nora','Good.','很好。'],['你','Good?','很好？'],
 ['Nora',"Now you know they're listening.",'現在你知道，他們在聽。'],
 'I made a mistake.\n這句話，你剛才一下子就說了。\n\n在那間會議室裡，\n你缺的，好像就是這一句。',
 '她從櫃台後面拿出一把傘，\n放在你面前。\n\n是乾的。\n可是她今天出門，也帶了。',B('上塔')),
record,
air('全山谷都在等，\n看你今晚敢不敢開機。\n\n你發現自己，\n居然有點期待。',"I'm sorry. No rain today. But nice umbrellas.",'對不起，今天沒下雨。不過，你們的傘很好看。'),
T('',WIDE('valley-car'),'山路上，車燈閃了兩下。\n\n磨坊那邊，有一扇窗\n開了又關，開了又關。',
 WIDE('valley'),'你一直很怕的那件事，\n昨天真的發生了。\n\n大家都聽到你說錯。\n然後，今天有五個人寫信給你。',WIDE('lobby-empty'),'你下樓的時候，\n櫃台上多了一把尺，\n和一張空白的卡片。\n\n旁邊沒有人。',B('第 10 晚結束')),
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
 at('lobby-tea',632,370,2.4,LATE),'她的椅子，\n今天離收音機很近。\n\n地板上，還有兩道\n剛拖過的痕跡。',at('weather',600,470,1.4),'你把天氣卡翻過來。\n背面，還有一行。',['天氣卡','Tomorrow: fog. Stay inside.','明天：有霧。待在屋裡。'],B('第 11 晚結束')),
finish],
12:[
T('第十二天傍晚',WIDE('fog'),'霧是四點多開始來的。\n\n先是看不見對面的山，\n再來是看不見公車站，\n最後連圍欄都不見了。',
 at('lobby-plain',270,300,2),'Nora 站在窗前很久。',
 ['Nora','Did you fix the light on the tower?','塔上那盞燈，你修好了嗎？'],
 ['你','Yes. Yesterday. It was only a wire.','對，昨天修好的。只是一條線鬆了。'],
 ['Nora','Turn it on.','把它打開。'],
 at('lamp-night',774,450,2,{f:'brightness(.9)'}),'塔頂的燈，慢慢亮起來。\n\n霧裡只看得見它，\n像掛在半空中。'),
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
 at('lobby-sam-low',860,400,2),'Nora 綁繃帶的手，停住了。',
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
talk(['lobby-sam-day',500,430,2.2],'Sam 看了看廚房，\n把聲音壓低。',['Sam','How do I say thank you to Nora?','我要怎麼跟 Nora 說謝謝？'],['你','Just eat all the toast.','把吐司全部吃完就好。'],['Sam',"All of it? It's burnt!",'全部？那是焦的耶！'],['你','Yes. She will be happy.','對，她會很高興。']),
T('傍晚，公車站',at('bus-dusk',540,600,2),['Sam','My dad stayed here once. Eight years ago.','我爸住過這裡，八年前。'],
 ['Sam','He has a tape from the radio show. He plays it at Christmas.','他有一捲這個電台的錄音帶。每年聖誕節都放。'],
 ['你','A tape? With Eli on it?','錄音帶？裡面有 Eli 嗎？'],
 ["Sam","I think so. I'll send it to you.",'應該有。我再寄給你。'],
 '公車開走了。\nNora 站在你後面，揮了一下手。',
 ['Nora','Go slowly.','慢慢開。'],
 '聲音小到只有你聽得見。',B('上塔')),
record,
air('今天的節目，\n你一整天都在想要怎麼說。\n\n等公車在想，洗碗也在想。\n想到忘了要緊張。','Today I met a man who followed a light. He is safe now.','今天我遇到一個跟著燈走的人。他現在平安了。'),
T('',at('lamp-night',774,450,1.6),'你關掉機器，\n手放在塔燈的開關上。\n\n想了想，你沒有關。',B('第 13 晚結束')),
finish],
14:[
T('第十四天下午，塔上',at('letter',600,430,1.5),'信箱裡有一張 Ben 的紙條。',
 ['Ben 的紙條','When is the real show? With weather, letters, everything!','什麼時候有正式節目？有天氣、有來信的那種！'],
 at('st-ready-day',600,450,1),'到今天為止，\n你每晚都只說一兩句話。\n\n正式的節目。',
 '你想了一個下午，\n最後拿出一張白紙。'),
klass(['st-ready-day',760,560,1.5],'開場、天氣、來信、晚安。\n\n四個部分，\n你一個一個想要怎麼說。\n先去找一點靈感。','紙上寫滿了，\n又擦掉一半。\n\n剩下的那一半，剛剛好。'),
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
 '你也笑了。\n\n原來他的第一晚，也說錯了。\n\n而且他沒有重錄，\n就這樣，把它留了下來。'),
T('',at('hall',590,540,1.9,{f:'brightness(.8)'}),{fx:()=>purr()},'樓梯上傳來咚咚咚的聲音。\n\n黑貓從樓下衝上來，\n從來沒有跑得這麼快。',
 at('play-1',600,450,1.1),'牠跳上桌子，\n把整個頭貼在喇叭上，\n閉上眼睛。',
 ['Eli（錄音帶）','Well. That was my first show. If you heard it, thank you.','好啦，我的第一次節目。有聽到的話，謝謝你。'],
 '帶子停了。\n\n貓沒有動，\n一直等著下一句。',B('換你上節目')),
record,
air('今晚，你想用他的開場。\n\n他應該不會介意。\n他連自己的名字都說錯了。','Good evening, night people. I have a story.','晚安，夜貓子們。我有一個故事。'),
T('',at('lobby-empty',600,450,1,LATE),'你下樓倒水。\n大廳沒有人。',
 at('lobby-empty',632,370,2.5,LATE),'收音機的燈還亮著，\n這次，連關都忘了關。',
 '旁邊的手帕，\n是濕的。',B('第 15 晚結束')),
finish],
16:[
T('第十六天早上，大廳',at('lobby-day-rain',252,650,2.4),{fx:()=>drip()},'外面下雨。這次是真的下雨。\n\n黑貓坐在椅子上，\n盯著你口袋裡的錄音帶。',
 '昨晚睡前，你又聽了一捲，\n大約十年前錄的。\n標籤上寫著：small cat。\n\n其中有一小段，\n你到現在還在想。'),
hear({cam:['play-static',475,400,1.9],intro:'帶子裡，有很小很小的喵喵叫。\nEli 的聲音壓得很低，\n像怕吵醒誰。',line:['Eli（錄音帶）',"I found a small cat in the rain. I call him Static.",'我在雨裡撿到一隻小貓。我叫牠 Static。'],show:'I found a small cat in the ＿＿＿. I call him Static.',opts:['train','rain','radio'],ok:1,wrong:'你看看窗外，\n再聽一次。',right:'Static，收音機的沙沙聲。\n\n原來牠有名字。'}),
T('',at('lobby-day-rain',252,650,2.4),'你蹲下來，\n小聲試了一次。',['你','Static?','Static？'],{fx:()=>purr()},
 '牠的耳朵立刻豎起來。\n\n下一秒，牠整隻撞進你懷裡，\n呼嚕聲大得像引擎。',
 WIDE('lobby-day-rain'),'匡啷。\n\n櫃台後面，\nNora 手上的盤子差點掉到地上。'),
pick(['lobby-day-rain-worry',860,400,2],['Nora','Where did you hear that name?','你從哪裡聽到這個名字？'],
 ['On a tape. From the tower.','錄音帶上。塔上的。',['Nora','You found the tapes.','你找到帶子了。'],'不是問句。'],
 ['Eli said it. On a tape.','Eli 說的，在錄音帶裡。',['Nora','You heard his voice.','你聽到他的聲音了。'],'她說得很慢，\n像在確認一件很遠的事。']),
T('',at('lobby-day-rain-low',860,400,2),'她把手按在圍裙口袋上。\n\n口袋裡，有很輕的金屬聲。',
 ['你','What do you call him?','那你都叫牠什麼？'],['Nora','The cat.','貓。'],
 '八年來，她一直叫牠「貓」。\n\n可是剛才聽見那兩個音，\n她連盤子都差點拿不住。'),
klass(['lobby-noon-rain',270,300,1.7],'她說要去看看柴房有沒有漏水，\n傘也沒拿就出去了。\n\n雨還很大。\nStatic 在你腿上睡著了，\n你不敢動。\n\n剛好，可以學點東西。','雨變小了。\n\n你的腿麻了，\nStatic 還在睡。'),
record,
air('Static 今晚跟著你上塔，\n趴在你的腳上。\n\n你想介紹牠給大家認識。',"The cat has a name. It's Static.",'貓有名字了，牠叫 Static。'),
T('半夜，201 號房',at('room',420,470,1.15,LATE),'你快睡著的時候，\n聽見樓下有聲音。\n\n很小聲，\n像是第一次練習說一個字。',
 ['Nora','Static.','Static。'],
 '過了一下，\n貓叫了一聲。','然後，是很輕的金屬聲。\n\n有人走上樓梯，\n經過你的門口，\n往走廊盡頭去了。',B('第 16 晚結束')),
finish],
17:[
T('第十七天，公車站',at('bus-box',540,600,2.2),['Ben','Package! From a man with a bad ankle!','包裹！一個腳踝受傷的人寄的！'],
 at('play-928',475,400,1.7),'是 Sam。\n\n裡面是一捲錄音帶，\n上面寫著 9/28。',
 at('tapes',197+134,640,2.6),'你認得這個日期。\n\n抽屜裡，七個空格的其中一個。',B('帶回塔上')),
T('大廳',NP(),'經過櫃台的時候，\nNora 叫住你。',
 ['Nora','The walls are thin.','牆壁很薄。'],['你','Sorry?','不好意思？'],
 ['Nora','At night. The tapes. I can hear them.','晚上。那些帶子。我聽得見。'],
 at('lobby-plain-low',860,400,2),'她的聲音很平。\n可是她沒有在擦東西，\n手只是放在桌上。',
 '你想起前天晚上，\n那條濕掉的手帕。',
 '那是她認識的人的聲音。\n你從來沒有問過她，\n就讓它在她家裡響了兩個晚上。'),
klass(['room',235,280,1.6],'你回到房間。\n\n道歉的話，你會說 sorry。\n可是這一次，\n一個 sorry 不太夠。\n\n去找找看，\n有沒有更好的說法。','你把要說的話寫下來，\n又把紙收進口袋。\n\n這種話，不能用唸的。'),
pick(['lobby-plain',860,400,2],'她還在櫃台。',
 ["I'm sorry. I should have asked you first.",'對不起，我應該先問你的。',['Nora','Yes. You should have.','對，你應該。'],'她沒有說沒關係。\n\n不過，她看著你說的。'],
 ["That was wrong. I didn't think about you.",'那樣不對，我沒有想到你。',['Nora','No. You did not.','對，你沒有。'],'她沒有說沒關係。\n\n不過，她看著你說的。']),
T('',YP(),['你','May I play just one? This one?','我可以只放一捲嗎？就這一捲？'],
 at('lobby-plain-low',860,400,2),'她看著帶子上的日期，\n看了很久很久。\n\n久到爐子裡的柴，\n斷成兩半。',
 ['Nora','One. With the door closed.','一捲。門關上。'],B('上塔，把門關上')),
hear({cam:['play-928',475,400,1.9],intro:'你把門關好，把音量轉到最小。\n\nEli 的聲音，\n跟第一捲不太一樣。',line:['Eli（錄音帶）','You read the weather tonight. You have a better voice.','今晚換你唸天氣。你的聲音比較好。'],show:'You read the weather tonight. You have a ＿＿＿ voice.',opts:['bitter','better','butter'],ok:1,wrong:'他說得很輕，\n還咳了一聲。\n\n再聽一次。',right:'然後是另一個人，\n應該是 Sam 的爸爸，\n結結巴巴地唸完了天氣。\n\nEli 幫他鼓掌。'}),
function(){look('play-928',600,450,1.1);narr('一個那麼愛說話的人，\n為什麼要把話讓給別人說？\n\n你覺得呢？');opts([['He was tired.','他累了。'],['He was being kind.','他在對客人好。'],["I can't tell yet.",'現在還看不出來。']],i=>{S.clue=S.clue||{};S.clue['9/28']=i;save();clear();narr(['你在紙上寫下：He was tired.\n\n咳嗽聲，你記得很清楚。','你在紙上寫下：He was being kind.\n\n那個掌聲，聽起來很真心。',"你在紙上寫下：I can't tell yet.\n\n還有六捲不見的帶子。"][i]+'\n\n你把紙釘在牆上。');cont()})},
record,
air('對不起，下午已經說過了。\n\n可是這幾個晚上，\n你就是坐在這裡，\n放了那些帶子。\n\n在這裡，也該說一次。',"Tonight I want to say sorry. I used something, and I didn't ask first.",'今晚我想道歉。我用了別人的東西，沒有先問。'),
T('',at('play-928',600,450,1.1,LATE),'節目結束後，\n你把那捲帶子又放了一次。\n很小聲。\n\n放到一半，你聽見門外的樓梯\n吱呀響了一下。',
 at('hall',600,500,1.3,{f:'brightness(.6)'}),'有人坐在樓梯上。\n\n沒有敲門，也沒有走開。',
 '你把手放在門把上，\n又收了回來。',
 '你沒有開門。\n只是把音量，\n轉大了一格。',B('第 17 晚結束')),
finish]});
// 每晚的結束畫面：[圖, 給明天的一句話]
const END={1:['lobby-radio','公車明天早上九點開。\n可是你有點想知道，她為什麼說自己不聽收音機。'],2:['lobby-empty','明天，你想問她：\n那本紀錄，為什麼只寫到一半？'],3:['inn-off','203 裡，明明沒有住人。\n\n你已經開口說了三個晚上。'],
4:['corr-203','舊線路不會開燈。\n203 可以打給你，那你也可以打過去。'],5:['corr-dark','說好的四天，明天就到了。'],6:['valley-car','你留下來了，一週一週算。\n而且，山谷裡真的有人在聽。'],7:['ledger-name','帳本上有你的名字了。\n\n你已經開口說了七個晚上。'],8:['map','信箱今天就要釘上去了。\n會有人寫信來嗎？'],9:['note-rain','明天，全山谷的人都會帶傘出門。'],10:['notes-five','說錯了，天沒有塌下來。\n甚至連雨都沒下。'],11:['weather','每天晚上，都會有一張新的天氣卡。\n貓的字，真的很整齊。'],12:['fog','那盞燈，今晚會亮到早上。'],13:['lamp-night','Sam 說會寄一捲錄音帶來。\n裡面有 Eli 的聲音。'],14:['tapes','night 1。\n那也是他第一次，坐在這張椅子上。'],15:['play-1','還有很多捲。\n其中一捲，寫著「small cat」。'],16:['lobby-day','今晚，牠睡在櫃台旁邊。'],17:['play-928','還有六捲，不知道在誰的手上。\n\n第 18 晚還在準備中。你已經開口說了十七個晚上。']};
// ---------- 第 18–31 晚的新玩法 ----------
// 把打散的字排成一句話
const build=(cam,intro,[w,en,zh],after)=>{const f=function(){look(...cam);document.body.classList.add('tall');place(true);const words=en.split(' '),mix=words.map((x,i)=>i).sort((a,b)=>(a*7+3)%words.length-(b*7+3)%words.length||a-b);let got=[];
 const ui=msg=>{clear();narr(msg||intro);add(el('p','en slot',got.map(i=>words[i]).join(' ')||'……'),el('p','zh',zh));const g=el('div','chips');mix.filter(i=>!got.includes(i)).forEach(i=>g.append(btn(words[i],()=>{click();const k=got.length;if(words[i]===words[k]){got.push(got.includes(k)?i:k);if(got.length===words.length)return done();ui()}else ui('好像不是這個字。\n再想想看，前面是「'+(got.map(j=>words[j]).join(' ')||'開頭')+'」。')},'chip')));add(g,btn('直接看完整的句子',done,'link'))};
 const done=()=>{document.body.classList.remove('tall');clear();tell([w,en,zh]);narr(after);cont();auto(en,w)};ui()};f.items=[[w,en,zh]];return f};
// 線索牆：先寫下自己的猜想
const wall=(key,cam,intro,list)=>function(){look(...cam);narr(intro);opts(list.map(x=>x.slice(0,2)),i=>{S.clue=S.clue||{};S.clue[key]=i;save();clear();narr('你在紙上寫下：'+list[i][0]+'\n\n'+list[i][2]);cont()})};
// 選自己的結尾，之後每晚都用這一句
const CLOSE=[["That's all for tonight. Sleep well.",'今晚就到這裡，睡個好覺。'],["I'll be here tomorrow.",'明天我也會在這裡。'],['Good night. Take your time.','晚安，慢慢來。']];
const closing=function(){look('st-ready',600,680,1.6,LATE);narr('不是 Eli 的，\n也不是 Nora 挑的。\n\n選一句，當作你每晚的結尾。');opts(CLOSE,i=>{S.close=i;save();clear();tell(['你','{close}','{closezh}']);narr('你唸了三次。\n\n很普通的一句話。\n可是，它是你的。');cont();auto('{close}','你')})};closing.items=CLOSE.map(c=>['你',...c]);
// 閃三下塔燈
const flash=function(){let k=0;look('lamp-night',774,450,1.6,{f:'brightness(.55)'});const ui=()=>{clear();narr(['你送完毛巾，直接上了塔，\n把手放在塔燈的開關上。\n\n如果那邊有人，\n也許看得見。','一下。','兩下。','三下。\n\n你等了很久。\n對面的山，還是黑的。'][k]);if(k===3)return cont();const b=btn(k?'再閃一下':'閃一下燈',()=>{if(k>2)return;click();k++;dimTo('brightness(1.5)');const id=run;wait(350).then(()=>{if(id===run)dimTo('brightness(.55)')});ui()});add(b)};ui()};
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
T('大廳',at('lobby-alder',860,400,2),'Nora 看見她，\n第一件事，是看牆上的時鐘。',
 ['Nora','Ruth. The bus is leaving.','Ruth，公車要開了。'],
 at('lobby-alder',500,430,2.2),['Mrs. Alder','Oh dear. Is it?','哎呀，是嗎？'],
 '山路那頭，引擎聲越來越遠。\n\n她一點也不急。\n而且，她帶了睡衣。',
 at('lobby-alder',860,400,2),['Nora','Room 204. Soup is at seven.','204 號房。七點喝湯。']),
klass(['lobby-alder',640,790,2.2],'離喝湯還有一段時間。\n\nMrs. Alder 指指你的手機：\n「去用功。說得慢的人，\n要先知道自己在說什麼。」\n\n她說得很有道理，\n你一句都回不了。','你回到大廳。\n\n她看了看時鐘，點點頭，\n像在替你打分數。'),
T('晚餐',at('lobby-alder',640,820,2.2),'她的果醬，是紫色的，很漂亮。\n\n你吃了一口，\n眼睛閉起來就睜不開了。',
 ['Nora','Her jam is famous.','她的果醬很有名。'],['你','For what?','因為什麼有名？'],['Nora','People remember it.','吃過的人都忘不了。'],
 '「我先生每天早上都吃，」\nMrs. Alder 說。\n\n「他走了十二年了。\n到現在，還是只有他說好吃。」'),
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
 at('play-920',475,400,1.7),['Mrs. Alder','He gave me my night. Now I\'m lending it to you.','他把我的那一晚給了我。現在，我借給你。'],
 '標籤上寫著 9/20。\n\n七個空格裡，最早的一個。',B('問過 Nora，再上塔')),
T('',at('lobby-tea',860,400,2),['你','May I play this one? With the door closed?','我可以放這一捲嗎？門會關上。'],['Nora','...One.','……一捲。'],
 '她把臉轉向爐子。\n\n「一捲」，這次說得\n比上次快一點點。'),
hear({cam:['play-920',475,400,1.9],intro:'Eli 的聲音，沙沙的。\n說兩句，就停下來咳。',line:['Eli（錄音帶）',"Sorry. The tea is fighting me tonight.",'抱歉，今晚的茶在跟我吵架。'],show:'Sorry. The tea is ＿＿＿ me tonight.',opts:['finding','fighting','fixing'],ok:1,wrong:'他又咳了一下。\n\n再聽一次。',right:'他笑，你也笑了。\n\n可是整整二十分鐘，\n他咳了十一次。你數的。'}),
wall('9/20',['play-920',600,450,1.1],'他為什麼一直咳？\n\n你拿出紙和筆。',[['It was a cold.','只是感冒。','秋天本來就容易感冒。\n可是，他聽起來很小心。'],['It was something longer.','是更久的事。','9/20 在咳，9/28 也在咳。\n中間隔了八天。'],["I can't tell yet.",'現在還看不出來。','還有五捲不見的帶子。\n先不要急著決定。']]),
T('',at('play-920',475,400,1.7),{fx:()=>hiss(4,.12)},'帶子放完的時候，\n錄音機發出很難聽的聲音。\n\n沙沙沙，嘎。\n它卡住了。',B('先做今晚的節目')),
record,
air('今晚的節目，\n從第一句到最後一句，\n都是你自己的。','This is Echo Inn. And tonight, I have a last line.','這裡是回聲旅社。今晚，我有一句結尾了。'),
T('',at('st-live',600,450,1,DIM),['你','{close}','{closezh}'],
 at('lobby-tea-low',860,400,2,LATE),'你下樓的時候，\n她頭也沒抬。',['Nora',"It'll do.",'可以。'],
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
 ["I won't read it.",'我不會念出來。','那個人只求你這一件事。\n\n可是，你想讓對方知道，\n信有寄到。'],
 ["I'll only say thank you.",'我只說謝謝。','謝謝兩個字，\n不會洩漏任何秘密。\n\n聽得懂的人，就會聽懂。']),
record,
air('你把紙摺回原來的樣子，\n摺得一樣小，\n放進胸前的口袋。',"I have a letter tonight. I won't read it. But thank you.",'今晚有一封信。我不會念，但謝謝你。'),
T('',at('st-live',600,450,1,DIM),['你','{close}','{closezh}'],WIDE('valley'),'你走到窗邊。\n\n很遠的地方，有一扇窗，\n整個小鎮只剩它亮著。',
 at('valley',720,590,2.6,{f:'brightness(.75)'}),'它暗了。',at('valley',720,590,2.6),'然後，又亮了一下。',B('第 20 晚結束')),
finish],
21:[
T('第二十一天早上，大廳',at('postcard-lin',600,440,1.5),'Ben 帶來一張明信片。\n是你的。\n\n你先拿回房間，\n關上門，才翻過來看。',
 '小林的字，還是跟以前一樣歪。\n\n「那天開會，\n你是不是有話想說？」',
 '你很想回他：「沒有啊。」\n\n可是那份排程表的最下面，\n印著你的名字。\n小林一定也看過。',
 '你把明信片塞進行李箱的\n最底下，拉上拉鍊。',B('下樓吃早餐')),
T('',at('lobby-day-rain',860,400,2),'外面下著雨。\nNora 倒茶，倒得很慢。',
 ['Nora','That letter. Will you write back?','那封信，你會回嗎？'],
 '你嚇了一跳。\n她怎麼知道小林的事？',['你','What letter?','哪封信？'],
 ['Nora',"The one you won't read.",'你說不念的那封。']),
pick(['lobby-day-rain-low',860,400,2],'等一下。\n\n那是你昨天晚上，\n在節目裡說的話。',
 ['How do you know about that?','你怎麼知道那件事？',['Nora','...The window was open.','……窗戶開著。']],
 ['So you were listening?','所以你有在聽？',['Nora','...The window was open.','……窗戶開著。']]),
T('',at('lobby-day-rain-low',860,400,2),['你','It was raining.','昨天在下雨。'],['Nora','It was open a little.','開一點點。'],
 '你們誰都沒有再說話。\n\n她轉身去拿牛奶，\n把紅了耳朵的那一邊，\n轉過去。',
 at('lobby-day-rain',632,370,2.5),'桌上已經有牛奶了。'),
klass(['lobby-day-rain',632,370,2],'雨還在下。\n\n你假裝要去上課。\n好吧，你是真的要去上課。\n\n只是上課的時候，\n嘴角一直放不下來。','雨停了。\n\nNora 把每一扇窗都擦了一遍，\n除了「開著」的那一扇。'),
build(['st-ready',600,300,1.35],'今晚的開場，你想換一句。\n\n要說給全山谷的人聽，\n也要說給一個人聽。',['你','Good evening, valley. Good evening, Nora.','晚安，山谷。晚安，Nora。'],'你把它寫在紙上，\n放到麥克風旁邊。'),
record,
air('你按著播出鍵，\n忽然有點緊張。\n\n比第一晚還緊張。','Good evening, valley. Good evening, Nora. I know the window is open.','晚安，山谷。晚安，Nora。我知道窗戶開著。'),
T('',at('st-live',600,450,1,DIM),'樓下很安靜。\n\n安靜到你以為，\n自己說錯話了。',{fx:()=>hiss(3,.05)},
 '然後，樓下傳來收音機的聲音。\n\n是你自己的聲音，\n慢了半秒。',
 '有人把音量，\n轉大了一格。',at('room',420,470,1.15,LATE),'回到房間，你打開行李箱，\n想再看一次那張明信片。\n\n你先看到的，\n是那本講夜鳥的書。',B('第 21 晚結束')),
finish],
22:[
T('第二十二天深夜，201 號房',at('room',975,470,1.8),'睡不著。\n\n你從行李裡拿出那本書，\n《Night Birds》。\n帶著啟事來到你手上的那一本。',
 at('book-41',366,330,1.8),'講貓頭鷹的那一頁，\n空白的地方寫滿了鉛筆字。\n\n你一直以為，\n那是賞鳥的人做的筆記。',
 at('book-41',800,400,1.6),['書邊的小字','Page 41: owl joke. Too long? No. Keep it.','第 41 頁：貓頭鷹笑話。太長？不，留著。'],
 '這不是賞鳥筆記。\n\n這是節目稿。'),
klass(['book-41',600,450,1.1],'整本書，每一頁都有字。\n\n有些你看不懂。\n你把書蓋在胸口，\n決定先去學一點東西，\n再回來慢慢讀。','你重新翻開書。\n\n有幾個字，\n剛才還不認識，\n現在認識了。'),
talk(['book-41',600,450,1.1],'Static 一屁股坐在書上，\n不肯走。\n\n你決定替牠配音。',['你',"That's my book, Static.",'那是我的書，Static。'],['貓（你來配音）',"It's warm. It's my bed now.",'它很暖。現在是我的床了。'],['你',"Please move. I'm reading.",'請讓一讓，我在看書。'],['貓（你來配音）','No. Give me a snack first.','不要。先給我點心。']),
hear({cam:['book-41',800,400,1.6],intro:'有一頁，寫著完整的笑話。\n\n你小聲唸出來，\n唸到最後一個字，卡住了。',line:['書邊的小字','Why do owls work at night? Because the day job was taken.','貓頭鷹為什麼晚上工作？因為白天的工作被搶走了。'],show:'Why do owls work at ＿＿＿? Because the day job was taken.',opts:['noon','night','nine'],ok:1,wrong:'白天的工作被搶走了，\n所以……',right:'不好笑。\n\n你翻到下一頁，\n又翻回來，\n笑到要把臉埋進枕頭裡。'}),
T('',at('book-stamp',366,560,2),'書名頁上，有一個藍色的印章：\nHarbor Books。\n\n下面是一組電話號碼。',at('book-stamp',800,360,1.7),
 ['書邊的小字','To Eli, so you sleep at night.','給 Eli，讓你晚上睡得著。'],'這是 Eli 的書。\n\n你翻到最後一頁。',at('book-last',800,340,1.7),
 ['書邊的小字','Find someone before winter.','冬天以前，找到一個人。'],'這幾個字，寫得很用力。\n\n鉛筆，斷過一次。',B('上塔')),
record,
air('時間很晚了。\n\n你本來不想開節目，\n可是這個笑話，\n一個人笑太可惜了。','I read something funny today. Someone wrote jokes about owls.','我今天讀到好笑的東西。有人寫了貓頭鷹的笑話。'),
T('',at('lobby-empty',632,370,2.4,LATE),'你下樓倒水。\n\n收音機旁邊，\n放著一張剛寫好的天氣卡。',at('lobby-empty',632,370,2.4,LATE),
 ['天氣卡','Tonight: clear. Too many owls.','今晚：晴朗。貓頭鷹太多。'],'你把手摀在嘴巴上，\n才沒有笑出聲音。',B('第 22 晚結束')),
finish],
23:[
T('第二十三天，早餐以後',at('lobby-day-low',860,400,2),'你把那本書，\n放在 Nora 面前。',
 ['你','I think this is yours. You can read it, or not.','我想這是你的。看不看都可以。'],
 '她沒有碰它。\n\n她看著封面，\n像看著一個很久沒回家的人。',
 ['你',"I'll wash the dishes.",'我去洗碗。']),
klass(['lobby-noon',640,800,1.8],'盤子只有四個。\n\n你洗了很久。\n洗完，又把已經乾淨的杯子\n再洗了一遍。\n\n洗到沒有東西可以洗了，\n你決定去上課。\n給她多一點時間。','你回來的時候，\n在門口停了一下。\n\n屋子裡很安靜，\n只有翻書的聲音。'),
T('大廳',at('lobby-tea-low',860,400,2),'她摸著那些鉛筆字，\n一行，一行。\n\n好像用摸的，就聽得見。',
 '她翻到書名頁，停在一行上面。\nTo Eli, so you sleep at night.\n\n很硬，很整齊，像用尺畫的。\n\n這種字，你每天都在\n天氣卡上看到。',
 ['Nora','His jokes were always too long.','他的笑話，一直都太長。'],
 ['你','You knew him well.','你跟他很熟。'],
 '她沒有去燒水，\n沒有去擦桌子，\n也沒有說外面在下雨。'),
hear({cam:['lobby-tea-low',860,400,2],intro:'她說了一句話。\n很小聲。\n\n小聲到你以為自己聽錯了。',line:['Nora',"He's my brother.",'他是我弟弟。'],show:"He's my ＿＿＿.",opts:['brother','bother','border'],ok:0,wrong:'你沒有請她再說一次。\n\n你在心裡，把那句話\n重新聽了一遍。',right:'爐子裡的火，啪地響了一聲。'}),
T('',at('lobby-tea',760,450,1.5),'Old wires.\nAsk Nora.\nThe water is boiling.\n\n這三個星期，她換掉的每一個話題，\n一個一個，回到你的腦袋裡。',
 '每一次，她手邊\n都剛好有東西要擦。\n\n你還在心裡笑過她。'),
pick(['lobby-tea-worry',860,400,2],'你有很多問題。\n他在哪裡？為什麼離開？\n\n可是，你現在只想說一句。',
 ['Thank you for telling me.','謝謝你告訴我。',['Nora','Hm.','嗯。'],'她把書闔上，\n沒有放回桌上，\n而是抱在懷裡。'],
 ['The owl joke is not too long.','貓頭鷹那個笑話，不會太長。',['Nora','It is. He told it for eleven minutes.','很長。他講了十一分鐘。'],at('lobby-tea',860,400,2),'她的嘴角動了一下。\n\n很小，可是你看見了。']),
record,
air('你不會說那是誰的書，\n也不會說她哭了沒有。\n\n你只想報告一個好消息。','I have good news. An old book was lost for years. Today it came home.','我有好消息。有一本舊書，不見了很多年。今天，它回家了。'),
T('',at('st-live',600,450,1,DIM),['你','{close}','{closezh}'],
 at('lobby-empty',600,450,1,LATE),'你下樓的時候，\n大廳的燈還亮著。\n\n桌上的書，不見了。','櫃台後面的小房間裡，\n有翻書的聲音。\n\n翻到最後，停了很久。',B('第 23 晚結束')),
finish],
24:[
T('第二十四天，修窗戶',at('lobby-day',270,300,2.1),'大廳的窗戶漏水。\n\n你扶著木條，嘴裡咬著釘子，\nNora 拿著錘子。\n你們兩個都沒辦法說話，\n氣氛很好。',
 at('lobby-day',860,400,2),'釘到第四根，她忽然開口。',
 ['Nora','Dad had the tower. Eli did the talking.','爸爸有塔，Eli 負責說話。'],
 ['Nora','He talked. I fixed things. It worked for forty years.','他說話，我修東西。四十年都行得通。'],
 '你把嘴裡的釘子拿出來。',['你','And then?','然後呢？'],
 ['Nora','Hand me the hammer.','把錘子給我。'],'錘子在她手上。'),
T('中午',at('lobby-okafor',480,430,2),'公車帶來一位客人。\n\n他走路很慢，戴著一只很亮的懷錶，\n進門第一件事，\n是看牆上的時鐘。',
 ['Mr. Okafor','Your clock is four minutes sad.','你們的鐘，難過了四分鐘。'],['你','You mean slow?','你是說，慢了四分鐘？'],['Mr. Okafor','Slow clocks are sad clocks.','慢的鐘，就是難過的鐘。']),
hear({cam:['lobby-okafor',480,430,2.2],intro:'他從包包裡，\n拿出一個用手帕包好的東西。',line:['Mr. Okafor','I heard you on the bus, so I went home to get this.','我在公車上聽到你，所以回家拿了這個。'],show:'I heard you on the bus, so I went ＿＿＿ to get this.',opts:['phone','hope','home'],ok:2,wrong:'他慢慢地，又說了一次。\n每個字的間隔都一樣長。',right:'他沒有打開手帕，\n只是看著塔。\n\n「不過，」他說，\n「Ben 說你的錄音機卡住了。\n先讓我看看它。」'}),
klass(['lobby-okafor',610,800,2],'他把卡住的錄音機\n拆成了四十幾個零件。\n\n「可能要很久喔。」\n\n你反正也幫不上忙。\n去上課吧，\n他說安靜一點，他修得比較快。','桌上的零件，\n從四十幾個，\n變成三個。\n\n然後，變成零個。'),
T('',at('lobby-okafor',480,430,2.2),['Mr. Okafor',"It isn't broken. It's only tired.",'它沒有壞，只是累了。'],
 '他換了一顆很大的電池，\n拍拍機器的背。',['Mr. Okafor','It has its own battery. No power? It keeps going.','它有自己的電池。停電了，也會繼續轉。'],
 at('lobby-okafor-low',860,400,2),'Nora 正在掃地上的木屑。\n\n同一塊地板，\n她掃了三遍。',B('上塔')),
record,
air('今晚的節目，\n沒有秘密，也沒有錄音帶。\n\n只有一扇窗。','We fixed a window today. I held the nails. I was good at it.','我們今天修了一扇窗。我負責拿釘子，我拿得很好。'),
T('',at('weather-story',600,470,1.4),'下樓的時候，\n今天的天氣卡，\n比平常多了一行。',
 at('weather-story',600,620,2.6),['天氣卡','Good story.','好故事。'],'被劃掉了。\n\n可是，只劃了一條線，\n看得很清楚。',at('lobby-okafor',480,430,2,LATE),'Mr. Okafor 還坐在爐子旁邊。\n\n那個用手帕包好的東西，\n放在他的腿上，\n還沒有打開。',B('第 24 晚結束')),
finish],
25:[
T('第二十五天晚上，大廳',WIDE('lobby-table'),'暖氣壞了。\n\n全旅社只剩大廳的爐子是熱的，\n所以全部的人，\n都擠到了這裡。',
 'Ben 說他只是來送信。\n那是兩個小時前的事。\n\nMrs. Alder 說她只是來拿罐子。\n她帶了三罐新的來。',
 at('lobby-table',282,460,2.4),['Ben','And then the radio said: "RAIN tomorrow! Take an umbrella!"','然後收音機說：「明天會下雨！記得帶傘！」'],
 '他學你的聲音，\n學得一點也不像。\n\n整張桌子的人都笑了。'),
pick(['lobby-table',282,460,2.4],'要是在以前的辦公室，\n有人這樣學你說話，\n你會好幾天不敢去茶水間。\n\n今天呢？',
 ['I was right! It rained... six days later.','我是對的！真的下雨了……六天後。',['Ben','A very slow weather report!','好慢的天氣預報！'],'你自己也笑了，\n笑到湯差點打翻。'],
 ['My sheep say thank you.','我的羊說謝謝。',['Ben','That was MY sheep!','那是「我的」羊！'],'原來那張紙條是他寫的。\n\nMrs. Alder 說，\n全山谷早就都知道了。']),
T('',at('lobby-table',480,450,2.2),['Mrs. Alder','This place was very quiet for a long time.','這裡安靜了好久。'],
 at('lobby-table-low',860,400,2),'沒有人接話。\n\nNora 站起來，\n給每個人都多盛了一碗湯。\n包括已經說吃飽的人。'),
klass(['lobby-table',640,800,1.6],'飯後，大家搶著洗碗。\n\n你被推了出來。\n「你不是每天都要上課嗎？」\nBen 說，「快去！\n等一下我們要考你！」','你回來了。\n\n四個人一起轉過頭，\n等著你說一句新學的。\n\n你說了。\n他們拍手拍得很大聲。'),
talk(['lobby-table',480,450,2.2],'「還沒考完，」\nMrs. Alder 說。',['Mrs. Alder','Tell me one good thing about today.','跟我說一件今天的好事。'],['你','The soup was hot, and you were all here.','湯很熱，而且你們都在。'],['Ben','And my story?','那我的故事呢？'],['你','It was long, but I laughed.','很長，可是我笑了。']),
hear({cam:['play-1012',475,400,1.9],intro:'Mr. Okafor 打開手帕。\n裡面是一捲 10/12 的帶子。\n\nNora 說：「放吧。我去廚房。」\n\n錄音機修好了，\n連很小的聲音都聽得見。',line:['Eli（錄音帶）','A clock walks into a bar. The barman says, you look tense.','有個時鐘走進酒吧。老闆說，你看起來很緊繃。'],show:'A clock walks into a ＿＿＿. The barman says, you look tense.',opts:['bar','bear','bath'],ok:0,wrong:'Mr. Okafor 已經先笑了。\n他顯然聽過很多遍。',right:'Mr. Okafor 笑到擦眼淚。\n\n可是你注意到，\n笑話後面，還有別的聲音。'}),
hear({cam:['play-1012',475,400,2.3],intro:'大家在搶最後一塊麵包。\n你把耳朵貼近喇叭，倒回去。\n\n背景裡，有一個女人，\n說得很小聲。\n以前的機器，聽不到這個。',line:['錄音帶裡的女人','You should tell her.','你應該告訴她。'],show:'You should ＿＿＿ her.',opts:['call','tell','help'],ok:1,wrong:'再倒回去一次。',right:'她。\n\n你看向廚房。\n水聲很大，Nora 沒有聽見。'}),
wall('10/12',['play-1012',600,450,1.1],'那個女人是誰？',[['A guest?','一位客人？','那天晚上有很多客人。\n可是客人，不會用這種語氣說話。'],['A friend who knows him well?','很了解他的朋友？','她說得很輕，也很熟。\n像已經說過很多次了。'],["I can't tell yet.",'現在還看不出來。','你只聽到四個字。\n先把它釘在牆上。']]),
record,
air('大家都跟著你上了塔，\n擠在門口，\n說好不會出聲。\n\nBen 已經在笑了。','Tonight we had dinner together. It was loud. It was great.','今晚我們一起吃飯。很吵。很棒。'),
T('',at('lobby-tea-away',860,400,2,LATE),{fx:()=>hum([261.6,293.7,349.2,392],.4)},'送走大家以後，\nNora 一個人收碗。\n\n她在哼歌。',
 '哼了四個音，\n她忽然發現自己在做什麼，\n停住了。',
 {fx:()=>hum([440],.3)},'你站在樓梯上，沒有動。\n\n過了一會兒，\n她又哼了第五個音。',B('第 25 晚結束')),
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
build(['st-ready',760,560,1.5],'你想在節目上說一句話。\n\n不說她是誰，\n可是她會知道，是說給她的。',['你','The door is always open.','門一直都開著。'],'她看著你把這句寫下來，\n然後回頭看了一眼。\n\n門真的開著。'),
record,
air('她站在門邊聽，\n離麥克風最遠的地方。','Someone visited the tower today. She was very quiet. The door is always open.','今天有人來參觀塔。她很安靜。門一直都開著。'),
T('旅社門口',at('lobby-june',500,430,2.2,LATE),'她爸爸的車在外面按喇叭。\n\n她走到門口，\n又跑回來。',
 ['June',"It's me. The window.",'是我。那扇窗。'],'說完，她就跑了。\n\n你摸摸胸前的口袋。\n那首詩，還在裡面。',at('st-ready',760,560,1.5),'你回塔上關燈。\n\n麥克風被調低了一點，\n剛好是她坐著的高度。',B('第 26 晚結束')),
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
 at('valley',915,400,2.4),'右邊那座山，\n你從塔上的窗戶看過。\n\n山頭上有一個直直的黑影，\n不像樹。'),
flash,
T('晚上，廚房',NP(),['你','There are three circles on the map.','地圖上有三個圓圈。'],
 ['Nora','Dad built three towers. The other two are dead, I think.','爸爸蓋了三座塔。另外兩座，應該早就壞了。'],
 ['你','And we have a guest. Vera Lind. She asked for 203.','還有，我們來了客人，Vera Lind。她說要 203。'],
 at('lobby-plain-low',860,400,2),'切菜的聲音，停了。',['Nora','People ask for all kinds of rooms.','什麼房間都有人要。'],'那根紅蘿蔔，\n她沒有再切下去。',B('上塔')),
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
T('',WIDE('valley'),'你走到窗邊。\n\n一扇窗，亮了。\n再一扇，再一扇。',WIDE('valley-car'),'山路上，車燈閃了四下。\n\n一行，一下。',at('st-live',600,450,1,DIM),'Vera 站在門邊。\n\n大家都在看窗外。\n只有她，看著那個\n放錄音帶的抽屜。',B('第 28 晚結束')),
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
T('',at('lobby-plain-low',860,400,2),'名單傳到 Nora 面前。\n\n她拿起筆，看了很久。',
 ['Nora','This pen is dry.','這枝筆沒水了。'],['Ben',"It's a new pen.",'這是新的筆。'],['Nora',"Then it's a bad pen.",'那就是一枝爛筆。'],
 '如果是平常，Ben 會笑很久。\n\n今天，他把筆留在桌上，\n說他先去看看公車。',
 '你看見她手邊，有一封信。\n信封上是一家電信公司的名字。\n\n她把信翻了過去。'),
klass(['names-19',600,450,1.1],'公車開走了。\n名單留在桌上，十九個名字。\n\n你想不通她為什麼不簽。\n\n想不通的時候，\n就先去做一件你做得到的事。','你回來了。\n\n第二十行，還是空的。'),
hear({cam:['play-1025',475,400,1.9],intro:'紙條上說，要放給 Nora 聽。\n\n你得先知道裡面是什麼。\n你把門關上，\n音量轉到最小。\n\n節目好像已經結束了，\n可是他忘了關錄音。',line:['Eli（錄音帶）','Vera, how long do I have?','Vera，我還有多久？'],show:'Vera, how ＿＿＿ do I have?',opts:['much','long','many'],ok:1,wrong:'你的手有點抖。\n\n你倒回去，再聽一次。',right:'帶子裡，有人放下茶杯。\n\n他在等她回答。\n你也在等。'}),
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
T('節目結束後',at('notice',650,440,1.4,LATE),'她門口的那杯茶，又空了。\n\n你想送她一樣東西。\n\n那張徵人啟事，\n是她弟弟親手寫的。\n你想把它裱起來，掛在大廳。'),
find(['notice-back',600,440,1.15],'你把紙攤平在燈下，翻到背面。\n\n是那張帶你來的地圖。\n你看過它一百遍。\n可是今天，好像有什麼不一樣。',['你','Look at the corner. There is a date.','看角落。那裡有一個日期。'],
 ['左上角的山',['notice-back',380,260,2.4],'只有一座山。\n鉛筆線畫得很輕鬆，\n像在哼歌。'],
 ['中間的路',['notice-back',620,560,2.2],'你走過這條路。\n從公車站，到這扇門。'],
 ['右下角',['notice-back',860,725,3],'很淡很淡的鉛筆字。\n\nNov 10。\n十一月十日。',1],
 ['旅社的名字',['notice-back',620,390,2.6],'Echo Inn。\n這個你認得。']),
T('',at('notice-back',860,725,3),'十一月十日。\n\n節目停掉，是十一月十四日。',
 ['你','He was looking for a new host... before that night.','他在那一晚之前……就在找新的主持人了。'],
 '你一直以為，\n是節目停了以後，\n才需要找新的主持人。\n\n順序反過來了。',
 WIDE('corr-203'),'你拿著紙走下樓。\n\n二樓盡頭，\n燈亮著。',B('第 30 晚結束')),
finish],
31:[
T('第三十一天，下午兩點',at('hall',600,500,1.3),'今天，樓梯上\n沒有天氣卡。',
 at('lobby-tea-low',860,400,2),'Nora 坐在櫃台後面。\n你把那張紙，\n背面朝上，放在她面前。',
 ['你','I found something. On the back.','我發現一件事。在背面。'],
 '背面的地圖，她早就看過了。\n\n可是角落那行鉛筆字太淡，\n她沒有注意到。',at('notice-back',860,725,3),'她把紙拿近。\n再拿近。\n\nNov 10。'),
build(['lobby-tea',860,400,2],'她開口，又停下來。\n\n像是有一句話，\n順序全亂了。',['Nora','He left because of me.','他是因為我才離開的。'],'她說出來以後，\n自己也嚇了一跳。\n\n你沒有接話。\n九秒，你也等得起。'),
T('',at('lobby-tea-worry',860,400,2),['Nora','But this was before. Four days before.','可是這是之前寫的。四天前。'],
 '你的口袋裡，\n還有一捲帶子。\n\n上一次，你沒有問過她，\n就放了帶子。\n\n這一次，你要先問。'),
pick(['lobby-tea-worry',860,400,2],'你把 10/25 放在桌上。',
 ['There is a tape. It is for you. Do you want to hear it?','有一捲帶子，是給你的。你想聽嗎？',['Nora','Is it bad?','是不好的事嗎？'],['你',"I don't know. But you're not alone.",'我不知道。可是，你不是一個人。']],
 ["You don't have to. But I don't want to hide it.",'你不用聽。可是，我不想瞞你。',['Nora','You found it two days ago.','你兩天前就找到了。'],['你','Yes. I was afraid to tell you.','對。我不敢告訴你。']]),
T('',at('play-1025',600,450,1.1),'她點了一下頭。\n\n你按下播放。',['Eli（錄音帶）','Vera, how long do I have?','Vera，我還有多久？'],['Vera','Until the snow, maybe.','也許，到下雪的時候。'],
 at('lobby-tea-worry',860,400,2),'Nora 慢慢地坐下來。\n\n她的手，\n找了兩次，\n才找到椅背。',
 ['Nora','Again.','再放一次。'],
 '你放了四次。'),
klass(['lobby-tea',632,370,1.8],'她說，她想一個人坐一會兒。\n\n你站在旁邊，什麼都幫不上。\n然後你發現，\n有時候能做的，就是不要走太遠。\n\n你坐到樓梯上，\n做今天該做的事。','你回來了。\n\n她還坐在那裡。\n可是桌上，多了兩杯茶。\n\n一杯是你的。'),
hear({cam:['lobby-tea-away',860,400,2.1],intro:'她看著窗外的塔，\n說得很慢。',line:['Nora','Eight years. I thought he was angry with me.','八年了。我以為他在生我的氣。'],show:'Eight years. I thought he was ＿＿＿ with me.',opts:['hungry','angry','happy'],ok:1,wrong:'她沒有看你。\n\n可是，她又說了一次。',right:'八年。\n\n你只吞回去一句話，\n就難過了三個星期。'}),
T('',at('lobby-tea-low',860,400,2),['你','Why would he be angry?','他為什麼要生氣？'],'她的手，放到了圍裙口袋上。\n\n那裡面，有很輕的金屬聲。',
 ['Nora',"It's late.",'很晚了。'],'昨天她說晚安，是下午四點。\n\n今天，才三點。',B('上塔')),
record,
air('你不會說出她的事。\n\n可是，你可以說你自己的。','Today I learned something new. Maybe we don\'t know the whole story.','今天我知道了一件新的事。也許，我們都還不知道完整的故事。'),
T('',at('st-live',600,450,1,DIM),['你','{close}','{closezh}'],WIDE('corr-203'),'深夜，你聽見走廊有聲音。\n\n你把門打開一條縫。',
 '二樓盡頭，Nora 站在 203 前面。\n手上，拿著一把鑰匙。',
 '她站了很久。',WIDE('corr-dark'),'然後，她把鑰匙\n放回口袋，\n走了。',
 at('corr-dark',600,800,2.6),'只有貓還坐在那裡。\n\n今晚，牠沒有打呵欠。',B('第 31 晚結束')),
finish]});
Object.assign(END,{17:['play-928','還有六捲，不知道在誰的手上。'],18:['lobby-alder','「有一天晚上，他沒有說。」\n\n那天晚上，發生了什麼事？'],19:['sign-open','旅社開門了。\n風，還會用螺絲起子。'],20:['valley','最遠的那扇窗，\n你還不知道是誰。'],21:['postcard-lin','Nora 不再假裝了。\n\n行李箱最底下，\n還有一張明信片，沒有回。'],22:['book-last','Find someone before winter.\n\n他找到了嗎？'],23:['book-41','弟弟。\n\n她只說了這一件事。\n你不急。'],24:['weather-story','錄音機修好了。\n明天，可以聽見更小的聲音。'],25:['lobby-table','四個音。\n你還不知道那是什麼歌。'],26:['poem','現在你知道，\n那扇窗是誰了。'],27:['map-three','三座塔。\n一座亮著，兩座沒有回應。'],28:['st-live','你第一次，陪別人\n走過你自己停住的地方。'],29:['names-19','十九個名字。\n還差一個。'],30:['notice-back','十一月十日，和十一月十四日。\n\n中間的四天，發生了什麼事？'],31:['corr-dark','你已經開口說了三十一個晚上。\n\n第 32 晚還在準備中。']});
// ---------- 第 32–60 晚的新玩法 ----------
// 一下一下地按，每按一下就往前一點
const taps=(cam,texts,label,fx,last)=>function(){let k=0;look(...cam);const ui=()=>{clear();narr(texts[k]);if(k===texts.length-1)return cont(last||'繼續');const b=btn(Array.isArray(label)?label[k]:label,()=>{click();k++;if(fx)fx(k);ui()});add(b);focus(b)};ui()};
// 自己決定先看哪一樣，全部看完才往下
const visit=(cam,intro,...spots)=>{const f=function(){const seen=[];const ui=()=>{clear();look(...cam);const left=spots.filter((s,i)=>!seen.includes(i));narr(typeof intro==='string'?intro:left.length?(seen.length?intro[1]:intro[0]):intro[2]);if(!left.length)return cont();const g=el('div','grid');spots.forEach(([t,c,text,ln],i)=>{if(!seen.includes(i))g.append(btn(t,()=>{hush();click();seen.push(i);look(...c);clear();if(ln){tell(ln);auto(ln[1],ln[0])}narr(text);const b=btn('看好了',()=>{hush();click();ui()});add(b);focus(b)},'go alt'))});add(g)};ui()};f.items=spots.filter(s=>s[3]).map(s=>s[3]);return f};
// 放出玩家剛才錄的話（不上節目），沒有錄音就直接往下
const own=(cam,intro,after)=>function(){const id=run;look(...cam);const p=narr(intro);(async()=>{await loadTake();if(id!==run)return;if(take&&!S.norec)await onRadio(take);else await wait(1200);if(id!==run)return;p.textContent=after;cont()})()};
// 最後一晚：把第一晚和今晚的錄音放在一起
const replay=function(){const id=run;look('st-crowd',600,450,1,LATE);narr('節目還剩最後一段。\n\n你從抽屜裡，\n拿出自己的第一捲。\n\n第一晚，你對著空蕩蕩的山谷\n說的那一句。');opts([['Play it for the valley.','放給整個山谷聽。'],['Just for me.','我自己聽就好。']],async i=>{clear();hush();look(i?'st-ready':'st-crowd-live',600,450,1);const p=narr('第一晚。');const a=await getEp('n1');await loadTake();await wait(1200);if(id!==run)return;if(a){await onRadio(a);if(id!==run)return}else{line('Hello?','哈囉？','你');await wait(1500);if(id!==run)return;document.querySelectorAll('#body>:not(.n)').forEach(x=>x.remove())}p.textContent='今晚。';await wait(1000);if(id!==run)return;if(take&&!S.norec)await onRadio(take);else await wait(1200);if(id!==run)return;p.textContent='第一晚，和第六十晚。\n\n'+(i?'你把耳機拿下來。\n是同一個人。\n也不完全是。':'塔裡很安靜。\n然後，Ben 開始拍手。\n很大聲，拍錯了節奏。');cont()})};replay.items=[['你','Hello?','哈囉？']];
const NT=()=>at('lobby-tea',860,400,2),STD=()=>at('st-live',600,450,1,DIM),horn=()=>{beep(330,0,1.3,.2,'sawtooth');beep(262,0,1.3,.2,'sawtooth')};
// ---------- 第 32–46 晚 ----------
Object.assign(nights,{
32:[
T('第三十二天，磨坊旁的小屋',at('alder-home',972,480,2),'你走了四十分鐘的山路，\n來找一個那天晚上在聽的人。\n\nMrs. Alder 不問你為什麼來，\n先給了你一杯茶。\n沒有果醬。你鬆了一口氣。',
 ['你','The last show. Were you listening?','最後那一集，你有在聽嗎？'],['Mrs. Alder','I was sitting right here.','我就坐在這裡。'],
 at('alder-home',720,740,2.2),'她把手放在收音機上。\n\n她記得每一個字。'),
hear({cam:['alder-home',972,480,2.2],intro:'她學 Eli 的語氣，\n慢慢地，把那句話說給你聽。',line:['Mrs. Alder',"Nora, if you're listening, there's something I should have told you.",'Nora，如果你在聽，有件事我早該告訴你。'],show:"Nora, if you're listening, there's something I should have ＿＿＿ you.",opts:['told','sold','called'],ok:0,wrong:'她不介意再說一次。\n\n她在心裡，應該說過很多次了。',right:'然後呢？\n\n「然後，」她說，\n「喀。」'}),
T('',at('alder-home',972,480,2),['你','Click? Not a storm?','喀？不是暴風雨嗎？'],['Mrs. Alder','A storm fades, dear. This was a click.','親愛的，暴風雨是慢慢變小聲的。那是喀的一聲。'],['你','Did you ever ask Nora?','你問過 Nora 嗎？'],['Mrs. Alder','No. I was afraid she would answer.','沒有。我怕她真的回答我。'],
 '她低頭喝茶。\n\n那杯茶，早就涼了。',
 WIDE('bus-day'),'回程，你搭了 Ben 的車。',['你','Was the power out that night?','那天晚上停電了嗎？'],['Ben','In the valley? No. My lights were on.','山谷嗎？沒有啊，我家的燈都亮著。'],
 at('play-1113',475,400,1.7),'他從駕駛座底下，\n拿出一個舊鞋盒。\n\n那天在餐桌上聽過\nMr. Okafor 的帶子以後，\n他就一直在找自己的這一捲。','標籤：11/13。\n最後一晚的前一天。'),
klass(['bus-day',650,600,1.8],'Ben 說帶子有灰塵，\n要先用棉花棒清一清。\n他一邊開車一邊教你，\n你一邊聽，一邊叫他看路。\n\n回到旅社，帶子還要晾一下。\n剛好上課。','帶子很乾淨，可以放了。\n\n你先拿去問 Nora。\n她看了一眼日期，11/13。\n\n「那一天，我記得，」她說。\n「門關上。」'),
hear({cam:['play-1113',475,400,1.9],intro:'那天的來賓是 Ben。\n年輕八歲，聲音一樣大。\n\n節目最後，他先走了。\n只剩 Eli 一個人。\n\n他的聲音很緊。',line:['Eli（錄音帶）',"Tomorrow I'll say it on the air. Everything.",'明天，我會在節目裡說。全部。'],show:"Tomorrow I'll ＿＿＿ it on the air. Everything.",opts:['save','say','stay'],ok:1,wrong:'你把耳朵貼近喇叭。',right:'第二天晚上，\n他真的開口了。\n\n可是只說了一半。'}),
wall('11/13',['play-1113',600,450,1.1],'「全部。」\n\n他本來要說什麼？',[['He will tell her secret.','說出她的秘密。','Ben 說，那天晚上，\n他們姊弟倆沒有一起吃飯。'],['He will say goodbye.','跟大家道別。','到下雪的時候。\n他知道自己時間不多。'],['He will ask for help.','請大家幫忙。','十一月十日，\n他已經在找新的主持人了。']]),
record,
air('有人說話，\n說到一半被切斷。\n\n今晚，你一直在想這件事。','I like stories with an ending. Some stories stop too soon.','我喜歡有結局的故事。有些故事，停得太早了。'),
T('',STD(),['你','{close}','{closezh}'],at('hall',600,500,1.3,{f:'brightness(.6)'}),'你關掉機器，走下樓梯。\n\n喀的一聲。\n是你自己關燈的聲音。',
 '你停在樓梯上。\n\n你來的第二天，\nNora 跟你說過一句話。\nDon\'t touch the red switch.',B('第 32 晚結束')),
finish],
33:[
T('第三十三天，下午',at('lobby-plain-low',860,400,2),'Nora 在揉麵團。',['你','Where is the red switch?','紅色開關在哪裡？'],['Nora','Why?','問這個做什麼？'],['你',"So I don't touch it.",'這樣我才不會碰到。'],['Nora',"If you can't find it, you can't touch it.",'找不到，就碰不到。'],
 '很有道理。\n\n可是她揉麵團的手，\n忽然很用力。'),
find(['hall',600,500,1.2,{f:'brightness(.7)'}],'你在這座塔上上下下，\n走了三十二個晚上。\n\n從來沒有看到過紅色的開關。',['你（心裡）','Not up in the tower. Down. Under the stairs.','不在塔上面，在下面。樓梯底下。'],
 ['塔頂的桌子',['st-ready',600,680,1.7],'推桿、按鍵、一杯冷掉的咖啡。\n每一顆按鈕你都認得。\n\n沒有紅色的。'],
 ['大廳的牆',['lobby-empty',640,190,2.6],'只有一排鑰匙。\n\n和一個空的鉤子。'],
 ['樓梯底下',['hall',600,650,2.2,{f:'brightness(.5)'}],'你蹲下來，\n拿手電筒往裡面照。\n\n貓比你先鑽了進去。',1]),
T('',at('switch',590,380,1.5),'紅色的。\n\n它管整座塔的電。\n燈、機器、麥克風，全部。',
 at('switch',590,690,2.4),'下面有一條膠帶。\n字很整齊，你每天都會看到這個字，\n在帳本上。',['膠帶上的字','NEVER AGAIN.','絕不再碰。'],
 '八年前那個晚上，\n這棟房子裡，只有兩個人。\n\n一個在塔上說話。',B('站起來')),
klass(['switch',590,450,1.2],'你有一個猜測。\n你不喜歡它。\n\nStatic 坐在開關旁邊，\n看著你，尾巴一下一下地拍。\n\n你決定先去上課。\n讓腦袋想點別的。','你回來了。\n\n膠帶還在，猜測也還在。'),
pick(['lobby-plain',860,400,2],'晚餐的時候，她問你：\n「怎麼不說話？」',
 ["I'm just tired.",'只是有點累。',['Nora','Then eat more.','那就多吃一點。'],'她給你多盛了一匙，\n還挑了比較大的馬鈴薯。\n\n你看著它，吃不下去。'],
 ["I'm thinking.",'我在想事情。',['Nora',"Don't think with your mouth full.",'嘴裡有東西的時候不要想。'],'你差一點就笑了。\n\n差一點，就問了。']),
record,
air('你可以什麼都不說。\n\n可是你不想假裝\n今天很平常。',"I found something today. I don't know what to do with it.",'我今天發現一樣東西，不知道該怎麼辦。'),
T('',STD(),['你','{close}','{closezh}'],at('switch',590,380,1.7,LATE),'下樓以後，\n你在開關前面站了很久。\n\n你沒有碰它。',
 '樓上傳來 Nora 的腳步聲。\n\n她把塔的門檢查了一遍，\n確定有關好。\n像每天晚上一樣。',B('第 33 晚結束')),
finish],
34:[
T('第三十四天早上，大廳',at('lobby-day-low',860,400,2),'你決定給她一個機會。\n\n你只問一句，\n看她要不要自己走出來。',
 '你把這句話練了一個早上。',['你','What happened to the power that night?','那天晚上，電怎麼了？'],'她正在數蛋。\n\n七，八，\n然後又從一開始數。'),
hear({cam:['lobby-day-low',860,400,2.1],intro:'她沒有抬頭。',line:['Nora','A fuse. It\'s an old house.','保險絲燒了。這房子很舊。'],show:"A ＿＿＿. It's an old house.",opts:['fuse','few','fool'],ok:0,wrong:'她清了清喉嚨，\n又說了一次，更快。',right:'她說得很順。\n\n像一句背了八年的台詞。'}),
pick(['lobby-day-low',760,450,1.5],'你知道那不是真的。\n\n你看過那條膠帶。',
 ['Okay.','好。',['Nora','Okay.','好。'],'兩個 okay。\n\n你們兩個，誰都不 okay。'],
 ['...I see.','……我知道了。',['Nora','Good.','那就好。'],'她開始數第三遍。\n\n籃子裡，從頭到尾\n只有八顆蛋。']),
T('',at('office',600,600,1.7,LATE),'你又回到了那間會議室。\n\n知道答案，聽著別人說錯，\n然後什麼都沒說。',
 '上次，你可以怪自己\n英文不好。\n\n剛才那一句，\n你明明會說。'),
klass(['room',420,470,1.2],'你把門關上，躺在床上。\n\n有些話，你還不會說。\n用中文也不會。\n\n那就先學會說的那些吧。','天黑了。\n\n樓下飄來蛋的味道。\n八顆，全煎了。'),
build(['st-ready',760,560,1.5],'麥克風前面，\n你把今天沒說的那句話，\n寫在紙上。',['你（心裡）','I should have said what I saw.','我應該說出我看到的。'],'你看著這行字，\n把紙對摺，再對摺，\n放進口袋。\n\n口袋越來越重了。'),
record,
air('你沒有說出她的名字。\n\n可是你知道，\n她在樓下聽。','I asked a question today. I already knew the answer.','我今天問了一個問題。其實，我早就知道答案了。'),
T('',STD(),['你','{close}','{closezh}'],at('lobby-empty',632,370,2.4,LATE),'樓下的收音機，\n今天比平常早關了一分鐘。\n\n你不知道，\n她是在哪一句關掉的。',B('第 34 晚結束')),
finish],
35:[
T('第三十五天早上，旅社門口',at('inn-day',600,450,1),'一輛沒見過的車停在門口。\n\n一位穿外套的女士，\n拿著很長的捲尺，\n正在量塔的影子。',
 at('lobby-reyes',480,430,2.2),['Ms. Reyes','Good morning. I\'m here to measure the tower.','早安，我來測量這座塔。'],['你','For the phone line?','是為了電話線嗎？'],'她翻了翻手上的文件，\n有點困惑。'),
hear({cam:['lobby-reyes',480,430,2.3],intro:'她很有禮貌。\n\n她以為你早就知道了。',line:['Ms. Reyes','For the company. We\'re taking it down in January.','是公司派我來的。我們一月要把它拆掉。'],show:'For the company. We\'re taking it ＿＿＿ in January.',opts:['town','down','done'],ok:1,wrong:'你請她再說一次。\n\n你希望是自己聽錯了。',right:'Take it down.\n\n你只學過 take a bus，take a break。\n這一個，你不想學。'}),
T('',at('lobby-reyes',480,430,2.2),['你','Who said yes?','是誰答應的？'],['Ms. Reyes','Ms. Hale. In September. She signs on December 15.','Hale 女士，九月的時候。她十二月十五日簽約。'],
 '九月。\n\n你是十月才來的。',['Ms. Reyes',"I'm sorry. I thought you knew.",'對不起，我以為你知道。'],
 at('lobby-reyes-n-worry',860,400,2),'門開了。\n\nNora 提著一籃柴火站在那裡。\n看看捲尺，\n再看看你。',['Nora','You\'re early.','你來早了。'],'這句話，不是對你說的。'),
klass(['inn-day',763,420,2],'你走出門，\n一直走到看不見旅社的地方。\n\n一本紀錄、二十個名字、\n一封一封回信。\n她每天晚上都在聽。\n她從九月就知道。\n\n你在路邊坐下來。\n今天的課，就在這裡上。','你把手機收起來。\n\n天快黑了，\n十點還有節目。\n你答應過大家的。'),
T('塔上',at('st-ready',600,300,1.35),'你坐在麥克風前面。\n\n今晚沒有笑話，沒有信。\n你翻了翻桌上那疊紙，\n只拿起一張：天氣。'),
record,
air('你按下按鍵。\n\n照著念就好。',"It's cold tonight. There is snow on the mountain. That's all.",'今晚的天氣很冷，山上有雪。就這樣。'),
T('',STD(),'你停在那裡。\n\n還有一句結尾，\n是你自己選的，你每晚都說。',B('把推桿拉下來')),
T('',at('st-empty',600,450,1,LATE),'你沒有說。',at('lobby-empty',632,370,2.4,LATE),'樓下的收音機還開著。\n\n沒有關掉，\n也沒有轉大聲。\n\n只有沙沙聲。',B('第 35 晚結束')),
finish],
36:[
T('第三十六天，晚上九點，大廳',at('lobby-plain-low',860,400,2),'今天一整天，\n你們沒有說過一句話。\n\n早餐在桌上。\n她先吃，你等她走了才吃。','她在擦一個很乾淨的杯子。\n\n你站在樓梯口。\n今天晚上，你沒有要上塔。'),
T('',at('lobby-plain-low',760,450,1.5),['你','You let me talk every night. From a tower you\'re going to sell.','你讓我每天晚上，在一座你要賣掉的塔上說話。'],at('lobby-plain-low',860,400,2),['Nora',"I didn't ask you to come here.",'我沒有請你來。'],
 at('lobby-plain-low',760,450,1.5),['你','And the fuse? I saw the red switch.','那保險絲呢？我看到紅色開關了。'],at('lobby-plain-low',860,400,2),'杯子放在桌上，\n沒有聲音。',B('等她')),
T('',at('lobby-plain-low',860,400,2.4,LATE),'一秒。兩秒。三秒。',B('再等'),'爐子裡的火，\n燒斷了一根柴。',B('再等'),
 ['Nora','I turned it off.','是我關的。'],['Nora','He was talking, and I turned it off.','他正在說話，我把它關了。']),
pick(['lobby-plain-low',760,450,1.5],'你聽見自己的聲音，\n比平常大，也比平常清楚。',
 ["Why didn't you tell me?",'你為什麼不告訴我？',['Nora',"You're a guest.",'你是客人。']],
 ['You lied to me.','你騙了我。',['Nora',"You're a guest. I don't explain things to guests.",'你是客人。我不用跟客人解釋。']]),
T('',at('lobby-plain-low',860,400,2),'客人。\n\n你在這裡三十六天了。',['Nora','Guests leave. The bus is at nine.','客人都會走。公車九點開。'],'她轉過身去。\n\n你看見她的手，\n抓著桌子的邊緣，\n抓得很緊。'),
klass(['room',235,280,1.6,LATE],'你回到房間，關上門。\n這次關得很大聲。\n\n你的心跳得很快。\n剛剛那些話，全是英文。\n你一句都沒有先在心裡排過。\n\n先讓自己慢下來。\n今天的課，可以上久一點。','你的心跳慢下來了。\n\n還是很生氣。\n可是，現在你說得出來\n是為什麼。'),
T('',at('room',420,470,1.2,LATE),'今晚塔沒有亮。\n\n你把錄音機放在床上。\n不播出去。\n這一段，只給你自己。'),
record,
own(['room',420,470,1.4,LATE],'你按下播放，\n聽自己說的話。','原來你生氣的時候，\n聲音是這樣。\n\n不難聽。'),
T('半夜',at('ledger-36',600,450,1.1,LATE),'你下樓倒水。\n帳本攤在櫃台上。\n\n一頁一頁往前翻，\n每一格都是你的名字。',at('ledger-36',470,590,2.2,LATE),'今天那一格，寫著：\nguest。',
 '那個字，墨水暈開了一塊。',B('第 36 晚結束')),
finish],
37:[
T('第三十七天，傍晚',at('note-june',600,430,1.6),'早上九點的公車，你沒有搭。\n你告訴自己，是睡過頭了。\n\nBen 從門縫塞進來一張紙條。',['June 的紙條',"Did you stop? We'll wait.",'你停下來了嗎？我們會等。'],
 '你認得這句話。\n\n是你教她的。'),
T('',at('room',235,280,1.6),'你不知道要怎麼回。\n\n「塔要拆了。」\n「我騙不了你們。」\n「我不知道。」','每一句都寫了，\n每一句都丟了。',B('打開行李箱')),
visit(['room',420,470,1.15],['一個月前，這個箱子很輕。\n\n現在，怎麼樣都關不起來。','還有東西沒收。','都收好了。\n\n箱子最底下，\n還壓著小林的那張明信片。\n\n你還是沒有回。\n也從來沒有跟 Nora 提過。'],
 ['一把畫在紙上的傘',['notes-five',600,450,1.1],'你報錯天氣的那一次，\n大家寄給你的。\n\n那天，你想把自己埋進信箱。\n\n現在，你找了一本硬的書\n把它夾好，怕摺到。'],
 ['一首摺得很小的詩',['poem',600,430,1.5],'一直放在胸前的口袋。\n\n你放進箱子，\n又拿出來，\n放回口袋。'],
 ['一片乾掉的葉子',['inn-day',720,520,2.6],'你漏掉的那一片。\n\n她說，都是從一片開始的。',['Nora','You missed one.','你漏了一片。']]),
klass(['room',420,470,1.2],'箱子收好了。\n離明天的公車，還有很久。\n\n你坐在床邊，\n不知道要做什麼。\n\n於是你做了每天都做的事。','你忽然想到，\n有一件事還沒有做完。\n\n「我應該說出我看到的。」'),
T('',at('play-me',600,450,1.1,LATE),'你把錄音機放在膝蓋上。\n\n昨天那一段，\n是說給自己聽的。\n\n今天這一段，要給她聽。'),
record,
T('深夜，大廳',at('lobby-empty',600,450,1,LATE),'你把錄音機放在櫃台上，\n壓著那本帳本。\n\n一張小紙條：For Nora。\n然後你就上樓了。'),
own(['corr-dark',600,450,1.2,{f:'brightness(.6)'}],'你躺在床上。\n\n很久以後，\n樓下傳來喀的一聲。\n是播放鍵。\n\n然後，是你的聲音。','它放了一遍。\n\n安靜了一下，\n又從頭放了一遍。'),
T('',at('corr-dark',600,800,2.4,{f:'brightness(.6)'}),'她沒有上來敲門。\n\n你也沒有下去。',B('第 37 晚結束')),
finish],
38:[
T('第三十八天，傍晚五點，公車站',at('bus-eve',600,450,1),'十一月二十二日，星期六。\n\n開始下雪了。\n氣象說，要明天才會下。',
 '今天早上，\n錄音機放回了你的門口。\n電池換過新的，沒有字條。\n\n你等了一整天，等她開口。\n她修了一整天的東西。',
 '四點半，你提著行李下樓。\n「我走了，」你說。','她沒有抬頭，\n只看了你的腳一眼。\n\n「鞋帶，」她說。\n你低頭，鞋帶真的鬆了。',
 at('bus-eve',650,600,2),'車上只有你和 Ben。\n\n他今天沒有大聲說話。',['Ben','You want the radio on?','要開收音機嗎？'],'你點點頭。\n\n97。\n只有沙沙聲。',['Ben',"I drove Eli down, too. I didn't ask why.",'Eli 也是我載下山的。我沒有問他為什麼。'],['Ben',"So I'm asking you. Take your time.",'所以，我想問你。你慢慢想。'],'你想了三個彎道。\n\n還沒有想好，\nBen 就把雨刷開到最快。'),
T('',at('bus-snow',600,450,1.05),'雪越來越大。\n雨刷來不及刷。\n\n你回頭看，\n已經看不到旅社了。',
 {fx:()=>hiss(2,.3)},'轉彎的地方，\n一棵樹倒在路中間。\n\nBen 轉方向盤。\n輪子抓不住。\n整台車慢慢地、慢慢地，\n滑進了路邊的溝裡。',B('……')),
T('',at('bus-snow',640,650,2),['Ben','You okay?','你還好嗎？'],['你','I\'m okay. Are you?','我沒事。你呢？'],['Ben','Yes. But she\'s not going anywhere.','沒事。可是她哪裡都去不了了。'],'他說的是公車。'),
hear({cam:['bus-snow',640,650,2.2],intro:'他拿起無線電，叫了五次。\n沒有人回答。\n\n他把帽子拿下來，\n第一次，聲音很小。',line:['Ben',"Nobody knows we're here.",'沒有人知道我們在這裡。'],show:"＿＿＿ knows we're here.",opts:['Somebody','Nobody','Everybody'],ok:1,wrong:'你希望是另外一個字。',right:'油表剩下一點點。\n暖氣，大概還能再開三個小時。'}),
klass(['bus-snow',600,450,1.2],'你們說好，\n每十分鐘按一次喇叭。\n中間，不要睡著。\n\n「你跟我說點什麼，」Ben 說，\n「什麼都好。」\n\n你想起今天的課還沒上。\n雪還在下，\n時間多得很。','你把學到的東西\n教給 Ben。\n\n他唸錯了，你也唸錯了。\n誰都沒有睡著。'),
T('',at('bus-snow',640,650,2.4,{f:'brightness(.75)'}),'收音機還開著。\n\n沙沙沙。\n它只能聽，不能回話。\n這個你知道。',
 '可是你還是靠了過去。'),
record,
own(['bus-snow',640,650,2.6,{f:'brightness(.7)'}],'你對著沙沙聲，\n小聲地說。','第一個晚上，\n你也是這樣，\n對著一片安靜開口。\n\n那時候，你希望沒有人聽見。'),
T('',WIDE('bus-snow'),'這一次，\n你真的需要有人回答。',B('第 38 晚結束')),
finish],
39:[
T('同一晚，稍後',WIDE('bus-snow'),'暖氣停了。\n\nBen 把外套分你一半。\n玻璃上都是霧，\n誰都不想說現在幾點。',
 {fx:()=>hiss(5,.12)},'沙沙，沙沙，沙——'),
T('',at('bus-snow',640,650,2.4),{fx:()=>{beep(90,0,.3,.3,'square');hiss(1,.2)}},'碰！\n\n是椅子倒下來的聲音。\n\n從收音機裡。',B('轉大聲')),
T('',at('bus-snow',640,650,2.8),['Nora（收音機）',"Hello. ...Hello. This is... I don't know how this works.",'喂。……喂。這裡是……我不知道這要怎麼弄。'],'你和 Ben 同時坐直了。',
 ['Nora（收音機）','This is Nora Hale, at Echo Inn. The bus is late. The bus is never late.','這裡是回聲旅社的 Nora Hale。公車遲到了，它從來不遲到。']),
hear({cam:['bus-snow',640,650,2.8],intro:'她說得很快，\n每一個字都在發抖。\n\n可是她沒有停。',line:['Nora（收音機）','If you live by the mill road, please look outside. Look for lights.','住在磨坊路的人，請看看窗外，找找燈光。'],show:'If you live by the mill road, please look outside. Look for ＿＿＿.',opts:['lines','likes','lights'],ok:2,wrong:'雜訊蓋過去了。\n\n她又說了一次。\n她說了很多次。',right:'燈光。\n\nBen 已經撲向方向盤了。'}),
T('',at('bus-snow',640,650,2.8),['Nora（收音機）',"Ben, stay with the bus. Don't walk.",'Ben，留在車上，不要走路。'],'然後，她停住了。\n\n你聽得見她的呼吸。\n很輕，很近。\n\n你在哪裡聽過。',
 ['Nora（收音機）',"{name}. If you're listening. I'm not good at this. Stay warm. Please.",'{name}，如果你在聽。我不擅長這個。別凍著了。拜託。'],'她叫了你的名字。\n\n對著整個山谷。'),
taps(['bus-snow',640,650,1.8],['車燈打開了。\n\n「三長聲，」Ben 說，\n「山裡的人都懂。」','叭——','叭——','叭——\n\n你們停下來，\n把臉貼在窗戶上。'],'按喇叭',()=>horn()),
T('',at('bus-lights',600,450,1),'山下，一扇窗亮了。',B('繼續看'),'第二扇。\n第五扇。\n\n一盞一盞，\n往山上移動。',
 'June 的爸爸開著拖拉機，\n從沒有被堵住的農路上來。\n\nJune 坐在後面，\n手上舉著一盞燈，舉得很高。',['June','We were listening!','我們都在聽！']),
klass(['bus-lights',600,450,1.1],'拖拉機要先把樹拉開。\n大概要半個小時。\n\nJune 塞給你一壺熱茶，\n叫你坐著不要動。\n\n你的手抱著茶壺，還在抖。\n\n先去學一句，\n讓手有時間停下來。','樹拉開了。\n\nBen 今晚住在山下的人家。\n他握著你的手，握了很久。'),
record,
own(['bus-lights',640,650,1.8],'他在車上問你的那件事，\n你現在可以回答了。\n\n這些話，沒有先想過。','Ben 聽完，\n把他的帽子戴在你頭上。'),
T('',at('bus-lights',600,450,1),'路口。\n\n往下，是小鎮和火車站。\n往上，是一座亮著燈的塔。','「去哪裡？」\nJune 的爸爸問。',['你','Up.','上面。'],B('第 39 晚結束')),
finish],
40:[
T('同一晚，接近午夜',WIDE('inn-snow'),'拖拉機開到門口的時候，\n塔燈還亮著。\n\n整棟旅社，\n只有那裡有光。',at('inn-snow',690,530,1.8),'Nora 站在門口。\n\n沒有穿外套。\n鞋子，左右穿反了。'),
T('',at('lobby-plain-worry',860,400,2,LATE),['Nora','I see the bus lights every evening. Tonight I didn\'t.','我每天傍晚，都會看到公車的燈。今天沒有。'],'她只說了這一句。\n\n然後她轉身去盛湯。\n湯匙敲在碗上，\n叮叮叮叮，停不下來。',
 at('lobby',800,470,1.6),['Nora','Soup is included.','湯算在房錢裡。'],'你笑了一聲。\n她的嘴角也動了一下。\n\n然後，你們都想起來了。\n笑容停在一半。'),
pick(['lobby-plain-worry',860,400,2,LATE],'湯很燙。',
 ["I'm still angry.",'我還在生氣。',['Nora','I know. Eat first.','我知道。先吃。']],
 ['We need to talk.','我們需要談一談。',['Nora','Yes. Eat first.','對。先吃。']]),
klass(['lobby',800,470,1.5],'「湯喝完，去用功，」她說，\n「你今天的還沒做吧。」\n\n現在是晚上十一點半。\n外面下著大雪。\n她還記得這件事。\n\n你一邊生氣，\n一邊去上課。','碗已經收走了。\n\n桌上放著一雙乾的襪子。'),
T('塔上',at('st-empty',600,450,1),'塔上一團亂。\n\n椅子倒在地上，\n耳機掛在檯燈上，\n每一支推桿都推到了最高。',at('st-empty',795,570,2.3),'麥克風上，有一個手印。\n\n每天都有人把它\n擦得很乾淨。\n\n現在，你知道是誰了。'),
record,
air('全山谷都還醒著。\n\n他們在等一句話。','This is Echo Inn. My name is {name}. We are safe. Thank you for your lights.','這裡是回聲旅社，我是 {name}。我們平安。謝謝你們的燈。'),
T('',WIDE('valley-snow'),['你','{close}','{closezh}'],'山谷裡的燈，\n一盞一盞地暗下來。\n\n大家終於可以睡了。',
 at('ledger-40',600,450,1.1,LATE),'你下樓的時候，\n帳本攤在櫃台上。\n\n今天那一格，\n寫著你的名字。',at('ledger-40',470,590,2.2,LATE),
 '寫得很用力。\n墨水透過去，\n下一頁，也看得見。',B('第 40 晚結束')),
finish],
41:[
T('早上',WIDE('inn-snowday'),'雪沒有停。\n\n路封了，山下的電話也斷了。\n收音機變成整個山谷\n唯一說得出話的東西。',
 at('lobby-day',860,400,2),'Nora 把地圖攤在桌上，\n拿出三種顏色的筆。\n\n你們昨天的話，還沒有談完。',['Nora','Later. First, this.','晚一點。先做這個。'],['你','First, this.','先做這個。']),
T('塔上',at('map-roads',600,450,1.05),'她畫地圖，你說話。\n\n紅色是封住的路，\n綠色是能走的路。\n她畫得又快又準。',['Nora','You talk. I\'ll fix things.','你說話，我來修。'],'說完，她低下頭，\n把同一條紅線描了兩次。\n\n修窗戶那天，她說過：\n「他說話，我修東西。」'),
find(['map-roads',600,450,1.05],'Ben 用對講機傳來消息，\n雜音很大。\n\n有一家人要出門避難，\n問你該去哪裡。',['Ben','Mill Road is closed. Go to the school. It\'s open and warm.','磨坊路封了。去學校，學校開著，很暖和。'],
 ['磨坊',['map-roads',330,640,2.4],'那裡畫著紅色的叉。\n\n不能叫他們走這裡。'],
 ['公車站',['map-roads',620,800,2.4],'公車還在溝裡。\n\nBen 說，她睡得很好。'],
 ['學校',['map-roads',855,620,2.4],'綠色的路，一直畫到門口。\n旁邊寫著：OPEN。\n\n就是這裡。',1]),
klass(['st-two-day',600,450,1.1],'下午，雪小了一點。\n\nNora 說她來守麥克風。\n「我只負責念路名，」她說，\n「你有兩個小時。去上課。」\n\n她真的只念路名。\n一個字都不多。','「Mill Road。關。\nSchool Road。開。」\n\n你聽了一下，\n覺得她念得很好。\n\n你沒有告訴她。'),
talk(['map-roads',600,450,1.05],'對講機響了。\n雜音裡，是 Ben。',['Ben','Can you hear me?','聽得到我嗎？'],['你','Yes. Loud and clear.','聽得到，很清楚。'],['Ben',"The bus is cold, but she's fine.",'公車很冷，不過她沒事。'],['你',"I'll tell Nora. Stay inside.",'我會跟 Nora 說。你待在屋裡。']),
record,
air('你們會在這裡一整晚。\n\n你不用一直說話。\n只要讓大家知道，\n這裡有人。','Mill Road is closed. The school is open and warm. We will be here all night.','磨坊路封閉。學校開著，很暖和。我們整晚都會在這裡。'),
taps(['valley-snow',600,450,1],['凌晨一點，雪小了。\n看得見山谷了。\n\n「如果你們平安，」你對麥克風說，\n「請把窗燈閃兩下。」','一戶。兩戶。六戶。\n\nNora 拿著鉛筆，\n在名單上打勾。','十一戶。十五戶。\n\n有一家閃了五下。\nNora 說，那是 Ben 的表哥，\n從來不會數數。','十九戶。\n\n還有一扇窗，沒有亮。\n很遠，在山谷的最邊邊。','June 的爸爸去敲門了。\n\n你們兩個站在窗邊，\n誰都沒有坐下。'],['開始數','繼續數','繼續數','等'],()=>beep(660,0,.2,.06)),
T('清晨',at('valley-snow',930,580,2.4),'最後一扇窗，\n閃了兩下。',at('st-two-day',870,560,1.8),'Nora 把鉛筆放下，\n在椅子上坐了很久。\n\n二十戶，全部打勾。',['Ben','The town should pay for this tower.','這座塔，應該由鎮上出錢。'],'對講機那頭，Ben 說。\n\n你們累得只能點頭。\n他又看不到。',at('st-two-day',870,560,1.8),'Nora 站起來，\n替你把麥克風關掉。',['Nora','Sleep first. Then we talk.','先睡覺。然後，我們談。'],B('第 41 晚結束')),
finish],
42:[
T('傍晚，塔上',at('st-empty',600,450,1),'雪停了。\n\n你上塔的時候，\nNora 已經在了。',at('st-two',870,560,1.7),'她坐在來賓的椅子上。\n\n把主持人的椅子，留給你。',['Nora','You wanted to talk.','你說，想談一談。']),
klass(['st-two',600,450,1.1],'她說，等她想一下，\n要從哪裡開始。\n\n「你先去上課，」她說，\n「不要在旁邊看我想。」\n\n你懂。\n有人看著的時候，\n話最難找。','她還坐在那裡，\n手上轉著一個空杯子。\n\n「好了，」她說。'),
T('',at('st-two',870,560,2),['Nora','I wanted to sell the tower. I didn\'t tell him. He found the letter.','我想賣塔。我沒告訴他，他發現了那封信。'],['Nora','We shouted. I said, you only talk. I do everything.','我們大吵。我說，你只會說話，什麼事都是我在做。'],
 '她看著桌上的推桿，\n不看你。',['Nora','The next night, he said my name on the air.','隔天晚上，他在節目裡叫我的名字。'],['Nora','I thought he would tell everyone what I did.','我以為，他要把我做的事告訴所有人。']),
hear({cam:['st-two',870,560,2.1],intro:'她吸了一口氣。',line:['Nora','So I turned him off. In the middle of a sentence.','所以我把他關掉了。他一句話才說到一半。'],show:'So I turned him ＿＿＿. In the middle of a sentence.',opts:['on','off','over'],ok:1,wrong:'這句話，她說第二次的時候，\n更小聲了。',right:'她每天傍晚上來，\n把麥克風擦乾淨。\n\n擦了八年。'}),
T('',at('st-two',870,560,2),['Nora','I think something was wrong with him. I never asked.','我覺得他那時候不太對勁。我沒有問。'],['Nora','His last letter came five years ago.','他最後一封信，是五年前寄來的。'],
 '她把那個空杯子，\n放得很正。',['你','And this time? The company?','那這一次呢？那家公司？'],['Nora','I said yes in September. It was still quiet up here.','我九月就答應了。那時候，這上面還沒有聲音。'],
 '她沒有說她改變主意了。\n\n你也沒有問。\n至少，這次是她親口說的。'),
pick(['st-two',600,450,1.1],'你想說「沒關係」。\n\n可是，那不是你能說的話。',
 ['Here. Coffee.','來，咖啡。',['Nora','Too weak.','太淡了。'],'可是她兩隻手捧著，\n一口一口，全部喝完了。'],
 ['Is there more?','還有嗎？',['Nora','Yes. Not tonight.','有。今晚不行。'],'要是以前，\n她會說水開了。']),
record,
air('你沒有說是誰，\n也沒有說是什麼事。',"I heard something hard today. I didn't try to fix it. I just listened.",'我今天聽到一件很沉重的事。我沒有想要解決它，我只是聽。'),
T('',WIDE('st-two-live'),['你','{close}','{closezh}'],'節目結束了。\n\n她沒有站起來，\n你也沒有。',WIDE('st-two'),'天空從黑色變成藍色，\n又變成灰色。\n\n你們誰也沒有先走。',B('第 42 晚結束')),
finish],
43:[
T('下午，廚房',NT(),'你們兩個都睡到中午。\n\nNora 煎了蛋，推到你面前。',['Nora','Your turn.','換你了。'],['你','My turn?','換我？'],['Nora','You came here to carry bags. Nobody comes this far to carry bags.','你說你是來搬行李的。沒有人會為了搬行李，跑這麼遠。']),
T('',at('office',600,600,1.6,LATE),'你把那場會議，\n從頭說了一遍。\n\n用英文。\n說得很慢，有些字想不起來，\n就換一個說。',['你',"I knew the answer. I didn't say it. Someone else said the wrong thing.",'我知道答案，可是我沒說。別人說了錯的。'],at('lobby-tea',860,400,2),['Nora',"Why didn't you say it?",'你為什麼不說？']),
build(['lobby-tea',760,450,1.5],'從來沒有人問過你這個問題。\n\n連你自己都沒有。',['你','I was afraid of the silence after.','我怕說完以後的那片安靜。'],'說出來以後，\n廚房裡真的安靜了。\n\n一秒。兩秒。三秒。\n\n……也還好。'),
T('',at('lobby-tea-low',860,400,2),['Nora','...Yes.','……對。'],'她完全懂。\n\n你們兩個，\n都很會按掉一句話。','而且，有一件事你跳過去了。\n\n那份排程表，是誰做的。'),
klass(['lobby-tea',632,370,1.8],'她去洗盤子，\n你去上課。\n\n上了一半你才發現，\n從剛剛到現在，\n你說了快二十分鐘的英文，\n沒有一次先在心裡翻譯。','她坐回你對面，\n擦乾手。\n\n「我們，」她說，\n「來訂一個規矩。」'),
hear({cam:['lobby-tea',860,400,2],intro:'她伸出一根手指，\n像在數蛋。',line:['Nora',"No more fuses. If I can't say it, I'll say, I can't say it yet.",'不再有保險絲了。說不出口的事，我會說「我還沒辦法說」。'],show:"No more fuses. If I can't say it, I'll say, I can't say it ＿＿＿.",opts:['yes','yet','yesterday'],ok:1,wrong:'她很有耐心。\n今天的她，特別有耐心。',right:'可以晚一點說。\n不可以說謊。\n\n你們握了手。\n她的手上都是肥皂。'}),
T('',at('postcard-lin',600,440,1.5),'你也把那張明信片拿給她看。\n從行李箱的最底下。',['Nora','What does it say?','上面寫什麼？'],['你',"He asks if I had something to say. I can't answer it yet.",'他問我是不是有話想說。我還沒辦法回。'],'她看得出來，還有別的。\n她點點頭，沒有問。\n\n第一次用到規矩的人，\n是你。'),
record,
air('這句話，\n你藏了兩個月。','I knew the answer once, but I didn\'t say it. Next time, I want to try.','有一次我知道答案，可是我沒說。下一次，我想試試看。'),
T('',STD(),['你','{close}','{closezh}'],WIDE('lobby-empty'),'你下樓的時候，\n收音機還開著，沙沙沙。\n\n旁邊沒有人。\n椅子還是溫的。\n\n這次，她沒有把它關掉。','她的圍裙掛在椅背上。\n\n口袋沉沉的，往下墜。',B('第 43 晚結束')),
finish],
44:[
T('晚餐後',at('lobby-plain-low',860,400,2),'碗洗完了。\n\nNora 沒有去擦桌子。\n她把手伸進圍裙口袋，\n摸了很久。',at('key',600,450,1.2),'喀。\n\n一把鑰匙，\n放在你們中間。\n\n203。'),
hear({cam:['key',600,450,1.4],intro:'牆上那個空的鉤子，\n你看了四十二天。',line:['Nora','He left something for me. I never opened it.','他留了東西給我，我一直沒有打開。'],show:'He ＿＿＿ something for me. I never opened it.',opts:['left','lost','lent'],ok:0,wrong:'她用手指\n把鑰匙轉了一圈，又說了一次。',right:'八年。\n\n她每天都把這把鑰匙\n帶在身上。'}),
T('',at('lobby-plain-low',860,400,2),['你','Do you want me to come with you?','你要我陪你去嗎？'],['Nora',"I can't say it yet.",'我還沒辦法說。'],'你記得規矩。\n\n你點點頭，沒有追問。'),
klass(['key',600,450,1.1],'鑰匙還放在桌上。\n\n她沒有收回去，\n也沒有拿起來。\n\n你把杯子洗好，\n對貓說了一聲，\n就去上課了。\n有些事，不要在旁邊看著等。','鑰匙還在原來的地方。\n\n只是，轉了一個方向。\n有人拿起來過。'),
pick(['lobby-plain-worry',860,400,2],'上塔以前，\n你在樓梯口停了一下。',
 ["I'm in 201.",'我在 201。',['Nora','I know where you are.','我知道你在哪裡。']],
 ['There is no hurry.','不急。',['Nora','It has been eight years. I know.','都八年了，我知道。']]),
record,
air('不能說是哪一扇門。\n\n可是每個人的家裡，\n應該都有一扇。','Some doors need two people. Take your time. We can wait.','有些門，需要兩個人一起開。慢慢來，我們可以等。'),
T('',STD(),['你','{close}','{closezh}'],at('corr-203',600,450,1.2,LATE),'半夜，走廊上有腳步聲。\n\n它經過 202，\n在 203 前面停下來。\n\n很久。'),
T('',at('room',980,450,1.6,LATE),{fx:()=>{beep(180,0,.12,.25,'triangle');beep(180,.35,.12,.25,'triangle')}},'叩，叩。\n\n是你的門。',B('開門'),at('corr-dark',600,450,1.2),['Nora','Tomorrow. Come with me.','明天。陪我去。'],['你','Okay.','好。'],B('第 44 晚結束')),
finish],
45:[
T('早上，二樓走廊',at('corr-203',600,450,1.1),'她換了一條乾淨的圍裙。\n\n鑰匙插進去，\n轉了一次，沒有開。\n\n「手滑，」她說。',B('等她'),{fx:()=>beep(420,0,.08,.2,'square')},'喀。',WIDE('corr-open')),
pick(['corr-open',600,450,1.1],'門開了。\n\n你們兩個都沒有動。\n只有貓直接走了進去。',
 ["I'll go first.",'我先進去。',['Nora','Wipe your shoes.','鞋底擦乾淨。'],'你擦了。\n擦得很認真。'],
 ['After you.','你先請。',['Nora','...Wait. Now.','……等一下。好了。'],'她閉著眼睛，\n跨了進去。']),
visit(['room-203',600,450,1],['一塵不染。\n\n床單是新的，窗戶很亮。\n這個房間，\n有人一直在照顧。','房間不大。\n你慢慢地看。','你明白了。\n\n第三天晚上，那通從 203 打來的電話。\n收音機、電話、椅子，\n全在這裡。'],
 ['收音機',['room-203',1010,520,2.6],'停在 97。\n\n音量轉得很小，\n剛好只有坐在旁邊的人\n聽得見。'],
 ['電話',['room-203',790,520,2.6],'話筒擦得發亮。\n\n旁邊的紙上，\n有人練習寫過一個字：\nHello。\n寫了很多次。'],
 ['椅子',['room-203',700,650,2.4],'坐墊凹下去一塊。\n\n要坐很多個晚上，\n才會變成這樣。']),
T('',at('room-203',760,560,1.5),['你','It was you. At two in the morning.','是你。凌晨兩點的電話。'],'她在那張椅子上坐下來。\n剛剛好。',
 ['Nora',"You said, it's a quiet night. He always started like that.",'你說「今晚很安靜」。他以前，都是這樣開場的。'],['Nora',"I wanted to say stop. I wanted to say don't stop.",'我想叫你別說了。我又想叫你別停。']),
T('',at('letters3',600,430,1.2),'桌上，有三封信。\n沒有拆過。\n\n旁邊，還有一捲錄音帶。',at('play-nora',475,400,1.8),'第七捲。\n\n抽屜裡最後那個空格，\n十一月十四日。'),
klass(['room-203',760,560,1.3],'「今天就到這裡，」她說。\n\n門開了，椅子坐了，\n電話的事也說了。\n一天一件，已經超過了。\n\n她去擦窗戶，\n你去上課。\n房門，就這樣開著。','窗戶擦得太乾淨，\n有一隻鳥差點撞上來。\n\nNora 對牠說了聲抱歉。'),
record,
air('原來那天晚上，\n電話兩頭的人，\n都不知道該說什麼。','Did you ever call someone and say nothing? I know that feeling.','你有沒有打過電話給誰，卻什麼都沒說？我懂那種感覺。'),
T('',STD(),['你','{close}','{closezh}'],WIDE('corr-open'),'她沒有鎖門。\n\n她自己回到櫃台後面的小房間，\n把燈關了。',at('room-203-cat',130,600,2.4),'Static 睡在 Eli 的枕頭上。\n\n呼嚕聲，\n整條走廊都聽得到。',B('第 45 晚結束')),
finish],
46:[
T('203 號房',at('play-nora',475,400,1.8),'Nora 把那捲帶子放在你手上。',['Nora',"Read it to me. I don't have my glasses.",'你念給我聽，我沒戴眼鏡。'],'眼鏡就在她的頭上。\n\n你把帶子拿近，念給她聽。',['標籤上的字','For Nora. Please listen.','給 Nora。請聽。']),
T('',at('room-203',760,560,1.5),['Nora','"Please." He never said please.','「請」。他從來不說「請」的。'],['Nora','He always said, "Nora, where are my socks?"','他只會說「Nora，我的襪子呢」。'],'她笑了一下。\n\n笑到最後，變成別的東西。'),
pick(['room-203',760,560,1.7],'她把標籤摸了一遍，又一遍。',
 ['Are you afraid?','你害怕嗎？',['Nora',"I can't say it yet.",'我還沒辦法說。'],'Static 翻了一個身，\n又翻回來。',['Nora','...Yes.','……對。']],
 ["I'm afraid of a postcard.",'我怕一張明信片。',['Nora','Still?','還在怕？'],['你',"It's only one question. I know.",'只有一個問題。我知道。'],['Nora','...Then I can be afraid of a tape.','……那我也可以怕一捲錄音帶。']]),
klass(['room-203',300,640,1.6],'你們坐在地板上，\n一個怕錄音帶，\n一個怕明信片。\n\nStatic 什麼都不怕。\n牠把兩樣都坐在屁股底下。\n\n今天的課，\n就在這裡上吧。','貓還坐在上面。\n\n沒有人趕牠。\n這樣，誰都不用現在決定。'),
T('大廳',at('lobby-plain-worry',860,400,2),['你',"May I ask the valley? I won't say it's you.",'我可以問問山谷的人嗎？我不會說是你。'],['Nora','Ask what?','問什麼？'],['你','How to open something you are afraid of.','怎麼打開一個你害怕的東西。'],'她想了想。',['Nora','You can. I want to know, too.','可以。我也想知道。']),
build(['st-ready',760,560,1.5],'問題要短，\n大家才會想回答。',['你','What helps you start?','是什麼幫你跨出第一步？'],'四個字。\n\n你忽然想到，\n如果有人這樣問你，\n你的答案是什麼。'),
record,
air('這個問題，\n有兩個人在等答案。','I have a question tonight. Some messages are hard to open. What helps you start?','今晚我有一個問題。有些訊息，很難打開。是什麼幫你跨出第一步？'),
T('',STD(),['你','{close}','{closezh}'],at('lobby-plain-low',860,400,2),'你下樓，\n她把錄音帶交給你。',['Nora','Keep it for me. Not tomorrow. The day after.','幫我保管。明天不行。後天。'],'她給了自己一個日期。\n\n你把帶子放進口袋。\n就在那首詩的旁邊。',B('第 46 晚結束')),
finish]});
// ---------- 第 47–60 晚 ----------
Object.assign(nights,{
47:[
T('傍晚，公車站',at('bus-dusk',540,600,2),'公車修好了。\n車門上多了一道刮痕，\nBen 逢人就介紹。\n\n他遞給你三張紙條。',at('lobby-plain-low',860,400,2),'你先拿給 Nora。',['你','They answered. Do you want to see?','他們回信了，你想看嗎？'],['Nora','Read them.','念吧。']),
visit(['note-names',600,450,1.05],['What helps you start?\n\n山谷的回答。','還有別張。','三張都念完了。\n\nNora 擦了擦眼睛。\n是笑出來的。'],
 ['左邊那張',['note-names',300,260,2.4],'後面畫了一台公車，\n掉在溝裡。',['Ben 的紙條','Late is better than never. I drive a bus.','遲到總比沒到好。我是開公車的。']],
 ['右邊那張',['note-names',860,300,2.4],'Nora 笑出了聲音。\n\n你來這裡四十五天，\n第一次聽到。',['R.A. 的紙條','Hot water and a towel. Is this about jars?','熱水加毛巾。你是在問打不開的罐子嗎？']],
 ['下面那張',['note-names',580,640,2.4],'這張沒有開玩笑。\n\nNora 看了你一眼。',['June 的紙條','Open it with someone you trust.','跟一個你信任的人一起打開。']]),
T('大廳',at('lobby-wed',420,430,2),'今天有客人。\n一對夫妻，提著一個很小的蛋糕。\n\nMr. Okafor 告訴他們，\n這裡又開門了。',['Tomas','We got married here. In this room. Eight years ago.','我們是在這裡結婚的，就在這個大廳，八年前。'],at('lobby-wed',640,430,2),['Lena','Our anniversary was November 2. We are a little late.','結婚紀念日是十一月二日，我們晚了一點。'],at('lobby-wed',860,400,2),['Nora','I remember. You danced on my table.','我記得。你們在我的桌子上跳舞。']),
hear({cam:['lobby-wed',640,430,2.1],intro:'Lena 說，婚禮那天早上，\n她本來想逃走。',line:['Lena',"We were afraid, too. But Eli said, don't wait for a better day.",'我們也很害怕。可是 Eli 說，不要等一個更好的日子。'],show:"We were afraid, too. But Eli said, don't ＿＿＿ for a better day.",opts:['wait','eight','late'],ok:0,wrong:'她笑著又說了一次。\n\n顯然常常被問到。',right:'她從蛋糕盒底下，\n拿出一捲錄音帶。\n\n11/2。'}),
klass(['lobby-wed',600,450,1.2],'他們說，要先去吃飯，\n吃完飯再放帶子。\n\nTomas 正在找\n當年那張被跳過舞的桌子。\nNora 說，修過三次了。\n\n趁現在，去上課吧。','桌子找到了。\n\n他們沒有跳上去。\n「膝蓋不行了，」Tomas 說。'),
T('',at('play-112',475,400,1.7),{fx:()=>hum([261.6,293.7,349.2,392,440],.5)},'帶子裡，全是笑聲和杯子的聲音。\n\n有人在彈琴。四個音，再一個音。\n是那天晚上，Nora 收碗時哼的歌。',
 '然後，Eli 敲了敲麥克風。',['Eli（錄音帶）','If you have something to say, say it today.','有話想說，今天就說。'],['Eli（錄音帶）',"I have something for my sister. I'm still practicing.",'我也有話要跟我姊姊說。我還在練習。'],
 '他的聲音，在笑。\n\nLena 站起來，拿了外套。\n「我們去看雪，」她說。\n她把大廳，留給你們。'),
pick(['lobby-tea',860,400,2],'Nora 看著錄音機。',
 ['Do you want to hear it again?','你想再聽一次嗎？',['Nora','Yes. Stay.','想。你留下來。'],'你們又聽了一次。\n\n這次，你聽見他說 sister 的時候，\n停了半秒。'],
 ["I'll be outside.",'我在外面。',['Nora','...Leave the door open.','……門不要關。'],'你坐在樓梯上。\n\n同一句話，\n從門縫裡傳出來三次。']),
record,
air('你把那句話\n寫在今晚節目單的最上面。',"Two guests came back today. They were afraid, and they did it anyway. Is there something you want to say? Say it today.",'今天有兩位客人回來了。他們很害怕，可是還是做了。你有想說的話嗎？今天就說。'),
T('',STD(),['你','{close}','{closezh}'],at('lobby-tea-worry',860,400,2,LATE),'他在笑。\n\n一個要說壞話的人，\n不會那樣笑。',['Nora','Tomorrow. Ten o\'clock.','明天。十點。'],'她想了一下。',['Nora','No. After the show.','不對。節目結束以後。'],B('第 47 晚結束')),
finish],
48:[
T('早上',at('lobby-wed-day',420,430,2),'Tomas 和 Lena 退房了。\n\nLena 抱了 Nora 一下。\nNora 不知道手要放哪裡，\n最後拍了拍她的背，像在拍麵團。',at('lobby-day-worry',860,400,2),'然後，旅社裡只剩你們兩個。\n\n今天，Nora 修了一扇門、\n一張椅子、一個沒有壞的水龍頭。'),
klass(['lobby-day',632,370,1.9],'下午三點。\n「還有七個小時，」你說。\n「我知道，」她說。\n\n「還有六個小時五十九分。」\n「我知道。」\n\n她把你趕去上課。\n「你在這裡數，」她說，\n「時間會變慢。」','還有三個小時。\n\n你沒有說出來。'),
record,
air('今晚的節目很短。\n\n你知道有一個人，\n在等它結束。',"Say thank you to someone tonight. Don't wait for a better day. I'll go first. Thank you, Nora, for the soup.",'今晚，跟一個人說謝謝。不要等更好的日子。我先說。謝謝你，Nora，謝謝你的湯。'),
T('',STD(),['你','{close}','{closezh}'],'你把推桿一支一支拉下來。\n\nLIVE 的燈，暗了。',at('st-two',600,450,1.1),'門開了。\n\nNora 走進來，抱著貓。\n她坐在來賓的椅子上。',at('play-nora',475,400,1.8),'你把帶子放進去。',['你','Ready?','準備好了嗎？'],['Nora','No. Press it.','還沒。按吧。'],B('按下播放')),
T('',at('play-nora',475,400,1.9),{fx:()=>hiss(4,.08)},['Eli（錄音帶）',"...That's the weather, night people. One more thing.",'……天氣就是這樣，夜貓子們。還有一件事。'],['Eli（錄音帶）',"Nora, if you're listening, there's something I should have told you.",'Nora，如果你在聽，有件事我早該告訴你。'],{fx:()=>beep(420,0,.08,.3,'square')},'喀。',at('st-two',870,560,2),'她閉上了眼睛。'),
pick(['st-two',870,560,2],'可是，帶子還在轉。\n\n錄音機裝的是電池。\n停電了，它也不會停。',
 ['Wait a moment.','等一下。',['Nora','No. Let it play.','不用。讓它放。']],
 ['Do you want to stop?','要停下來嗎？',['Nora','No. Let it play.','不要。讓它放。']]),
T('',at('play-nora',475,400,2.1),{fx:()=>hiss(4,.05)},'椅子的聲音。\n\n黑暗裡，一個人嘆了一口氣，\n又笑了一下。',['Eli（錄音帶）',"...Okay. You're angry. That's fair. I'll say it to the tape.",'……好吧，你在生氣。應該的。那我對著錄音帶說。']),
T('',at('play-nora',475,400,2.1),['Eli（錄音帶）',"There's something wrong with my throat. I need surgery. I may lose my voice.",'我的喉嚨有問題，要動手術。我可能會失去聲音。'],['Eli（錄音帶）',"I was scared, so I didn't tell you.",'我很怕，所以沒有告訴你。'],B('……')),
T('',at('play-nora',475,400,2.1),['Eli（錄音帶）',"I'm looking for a new host. I don't want you to be alone with a quiet tower.",'我在找新的主持人。我不想讓你獨自守著塔。'],['Eli（錄音帶）',"You said I only talk, and you do everything. You're right.",'你說我只會說話，事情都是你在做。你說得對。']),
T('',at('play-nora',475,400,2.3),['Eli（錄音帶）','So while I can still talk, I want to say thank you. For everything you fixed.','趁我還能說話，謝謝你修好的每一樣東西。'],B('……'),['Eli（錄音帶）','Leave a light on, Nora.','留一盞燈，Nora。'],{fx:()=>hiss(3,.05)},'沙沙，沙沙。\n\n帶子轉到底，\n自己停了。',B('等她')),
T('',at('st-two',870,560,2),'她很久沒有動。',B('再等'),['Nora',"He wasn't angry.",'他沒有生氣。'],B('再等'),['Nora','He was saying thank you. And I turned him off.','他在跟我說謝謝。我卻把他關掉了。']),
T('',WIDE('st-two'),'你沒有說話。\n\n貓把頭放在她的手上。',at('tapes-full',600,560,1.4),'抽屜裡，七個空格，\n全部滿了。',at('lamp-night',774,450,1.6),'下樓以前，\nNora 伸手去關塔燈。\n\n她的手指碰到開關，\n又收了回來。\n\n那盞燈，亮了一整夜。',B('第 48 晚結束')),
finish],
49:[
T('一整天',at('inn-fix',715,565,2.7),'你是被錘子的聲音叫醒的。\n\n昨天晚上，\n203 的燈，一直亮到早上。','Nora 修好了大門、\n三盞燈、一扇窗，\n還有你來的第一天\n就在漏水的那條水溝。',['你','I cleaned that gutter.','那條水溝我清過了。'],['Nora','You missed one.','你漏了一片。'],'她手上，\n真的有一片葉子。\n\n她在笑。'),
talk(['inn-fix',715,560,2.3],'Nora 站在梯子上，\n往下伸出一隻手。',['Nora','Hand me the hammer.','把錘子給我。'],['你',"It's in your hand.",'在你手上。'],['Nora','...So it is. Is the board straight?','……還真的。這塊木板是直的嗎？'],['你','Almost. A little to the left.','差一點。往左一點點。']),
klass(['inn-fix',715,560,2.3],'你幫她扶梯子。\n\n她不說昨晚的事，\n你也不問。\n可是她敲釘子的聲音，\n聽起來輕了很多。\n\n「梯子我自己扶，」她說，\n「你去上課。今天的還沒上。」','她從梯子上下來，\n看了看屋頂。\n\n「撐得到春天，」她說，\n「大概。」'),
T('傍晚，大廳',at('lobby-tea-smile',860,400,2),'她把一張紙，\n放在你面前。',at('notice',650,440,1.4),'是那張徵人啟事。\n\n上次給她以後，\n她一直收在圍裙口袋裡。'),
hear({cam:['lobby-tea',860,400,2.1],intro:'她指著最上面那兩個字：\nHost Wanted。',line:['Nora','He was looking for someone. It took eight years. The mail is slow here.','他在找一個人，找了八年。這裡的信，送得很慢。'],show:'He was looking for ＿＿＿. It took eight years. The mail is slow here.',opts:['something','someone','some rain'],ok:1,wrong:'她說這句話的時候，\n沒有看紙。\n\n她在看你。',right:'你想說，那個人不是你。\n他根本不認識你。\n\n可是，你沒有說。'}),
T('',at('lobby-tea',760,450,1.5),['你','I only said hello.','我只是說了 hello。'],at('lobby-tea-smile',860,400,2),['Nora','That was the job.','工作內容就是這個。']),
pick(['notice',650,560,1.7],'紙的最下面，有一行小字。\n\nNo experience needed.\nJust say hello.',
 ['Then I should finish the job.','那我應該把工作做完。',['Nora','You start at ten.','十點上班。']],
 ['Do I get paid now?','那我現在有薪水嗎？',['Nora','Soup.','湯。'],['你','Soup is included.','湯算在房錢裡。'],['Nora','Now the room is, too.','現在，房間也算。']]),
T('塔上',at('notice-wall',650,440,1.3),'你找到一個舊相框，\n把那張紙掛在塔上。\n\nNora 站在旁邊看了看。',['Nora',"It's not straight.",'歪了。'],'她把它扶正。\n\n其實本來就是正的。'),
record,
air('今晚，你抬頭\n就看得到那張紙。','I came here to carry bags. Now I talk to all of you. I\'m glad I stayed.','我本來是來搬行李的。現在，我每天跟你們說話。我很高興我留下來了。'),
T('',STD(),['你','{close}','{closezh}'],at('ledger-49',600,450,1.15,LATE),'下樓的時候，\n帳本又攤在櫃台上。','今天那一格，有你的名字。\n後面本來寫著「工作」的地方，\n第一次寫了別的字：\n\nhost。','你抬頭看了一眼樓梯。\n\n203 的燈，今晚也亮著。',B('第 49 晚結束')),
finish],
50:[
T('傍晚，203 號房',at('letters3',600,430,1.2),'三封信，排成一排。\n\nNora 今天自己戴了眼鏡。',['Nora','I read. You listen.','我念，你聽。']),
visit(['letters3',600,430,1.2],['照著郵戳的日期，\n一封一封來。','還有沒拆的。','三封都念完了。\n\n最後這封是五年前的。\n之後，就沒有了。'],
 ['七年前的信',['letter-1',600,430,1.5],'一點點聲音，\n也是聲音。\n\nNora 念完，把信貼在胸口。',['Eli 的信','The surgery went well. I have a very small voice now. I am a good listener now.','手術很順利。我現在只剩一點點聲音，我是很好的聽眾了。']],
 ['六年前的信',['letters3',740,440,1.9],'他搬到了海邊。\n信上有地址，\n還畫了一張天氣表：晴，海鷗太多。',['Eli 的信',"You don't have to forgive me. Just send me a weather card.",'你不用原諒我。寄一張天氣卡給我就好。']],
 ['五年前的信',['letters3',500,650,1.9],'最後一封，很短。',['Eli 的信',"I won't write again. I don't want to make it hard for you. I'm fine.",'我不會再寫了，不想讓你為難。我很好。']]),
T('',at('letter-3',600,430,1.4),'最後一段，\nNora 念到一半，停住了。\n\n她把信遞給你。',['你','The radio is still on 97. It only gets static here. I keep it on anyway.','收音機還停在 97。這裡只收得到雜訊，我還是開著。']),
hear({cam:['lobby-tea',860,400,2.1],intro:'她把眼鏡拿下來。',line:['Nora','Static. He listens to static.','雜訊。他在聽雜訊。'],show:'Static. He ＿＿＿ to static.',opts:['listens','lessons','lists'],ok:0,wrong:'她自己又說了一次，\n像是不敢相信。',right:'Static 抬起頭。\n\n牠以為有人在叫牠。'}),
klass(['room-203-cat',300,620,1.6],'她把三封信，\n照日期疊好，\n又拿起第一封，從頭開始念。\n\n這一次，她沒有念出聲。\n\n你輕輕走出去，\n上你今天的課。','她還在 203。\n\n收音機打開了，\n97，沙沙沙。\n\n她在聽他聽的東西。'),
record,
air('海邊收不到這裡的節目。\n\n你知道。\n可是，你還是想說。',"There is a lot of static tonight. Some people keep the radio on anyway. If that's you, hello.",'今晚雜訊很多。有些人，還是把收音機開著。如果是你，哈囉。'),
T('',STD(),['你','{close}','{closezh}'],at('lobby-plain-low',860,400,2),'她坐在櫃台後面，\n面前放著一張白紙。\n\n筆蓋打開了。\n紙上，什麼都沒有。',['Nora','How do you start a letter after eight years?','隔了八年，信要怎麼開頭？'],B('第 50 晚結束')),
finish],
51:[
T('大廳',at('paper-balls',600,450,1.05),'桌子上、椅子上、地上，\n全是揉成一團的紙。\n\n貓在中間打獵。',ND(),['Nora','Ten letters. All bad.','十封信，每一封都很爛。']),
visit(['paper-balls',600,450,1.05],['你撿起地上的紙團，\n一個一個打開。','地上還有很多。','都不對。\n\n太長，太多理由，\n或是，太像帳單。'],
 ['第一個紙團',['paper-balls',330,520,2.6],'三頁。\n前兩頁都在講屋頂。',['Nora 的信','Dear Eli, first, about the roof.','親愛的 Eli，首先，關於屋頂。']],
 ['第二個紙團',['paper-balls',890,260,2.6],'下面列了五個原因。\n還有編號。',['Nora 的信','There are five reasons why I did it.','我那樣做，有五個原因。']],
 ['第三個紙團',['paper-balls',800,740,2.6],'這封只有一行。',['Nora 的信','You owe me one box of socks.','你還欠我一箱襪子。']]),
T('',at('notice',650,580,2),'你想起一張紙。\n\n你走上塔，把相框拿下來，\n放在她面前。',['你','Just say hello.','只要說 hello 就好。'],at('lobby-day-low',860,400,2),'她看著那一行字。\n她弟弟寫的。\n\n她拿起筆。'),
build(['lobby-day-low',860,400,2],'她寫一個字，\n看你一眼。',['Nora 的信','I am sorry I turned you off.','對不起，我把你關掉了。'],'沒有原因。\n沒有編號。\n\n就這樣。'),
T('',at('letter-eli',600,430,1.4),['Nora 的信','Hello, Eli. I listened to the tape. The light is on.','你好，Eli。我聽了錄音帶。燈開著。'],'背面，她畫了一張天氣卡：\n\n今晚，晴朗。貓頭鷹太多。'),
klass(['postcard-lin',600,440,1.4],'她把另一枝筆，\n推到你面前。\n\n「你的呢？」她說。\n\n那張明信片，已經等了一個月。\n\n先去上課吧。\n回來的時候，你就會寫了。','桌上放著一張白紙。\n\nNora 坐在對面，\n假裝在看報紙。\n報紙是去年的。'),
T('',at('letter-lin',600,440,1.4),'「對，我有話想說。\n那份排程表是我做的。\n月份，是我填錯的。」','中文的，三行。\n沒有理由，也沒有編號。\n你寫了半個小時。',
 '信紙上，印著旅社的電話。\n你在下面加了一句：\n\n「鎮上快來修電話了。\n客戶要是再問，\n先打給我。」',at('postcard-lin',600,440,1.6),'你把信封黏起來，\n黏得很緊。\n\n怕自己後悔。'),
record,
air('兩封信，\n並排放在你的麥克風旁邊。','I wrote a short letter today. It took me weeks to start. It says hello, and it tells the truth.','我今天寫了一封很短的信，我花了好幾個星期才動筆。信裡說了 hello，也說了實話。'),
T('隔天早上，公車站',at('bus-thaw',650,600,2),'你們一起走到公車旁邊。\n\nNora 說她只是順路。\n這裡沒有路可以順。',['Nora','Drive slowly.','開慢一點。'],'Ben 用兩隻手，\n接過那兩封信。','你的那封要坐飛機，\n貼了最貴的快信郵票。\n\n他沒有開玩笑。\n他把信放在駕駛座旁邊，\n幫它們繫上了安全帶。',B('第 51 晚結束')),
finish],
52:[
T('第五十天',at('lobby-day-worry',860,400,2),['Nora','Did Ben come?','Ben 來了嗎？'],['你','He came this morning. With the bread.','早上來過了，送麵包。'],['Nora','I know. Did he come again?','我知道。他有沒有又來？'],'一封信到海邊，\n要三天。\n\n今天是第一天。'),
T('',at('fuse',600,450,1.1),'「幫我一下，」她說，\n「地下室的燈壞了。」\n\n她把兩個小玻璃管放在你手上。\n一個是好的，一個燒斷了。',['Nora','So this is what a fuse looks like.','原來，保險絲長這樣。'],'你愣了一下。\n\n她在開自己的玩笑。'),
find(['fuse',600,450,1.05],'你得把燒斷的那個換掉。',['Nora','Look inside. If the wire is broken, it is dead.','看裡面。線斷了，就是壞了。'],
 ['上面那個',['fuse',460,340,2.6],'線彎彎的，完完整整。\n\n這個是好的。'],
 ['下面那個',['fuse',740,560,2.6],'線斷了，\n中間有一塊黑黑的。\n\n就是它。',1]),
T('第五十一天',at('inn-snowday',600,450,1),'山路上，來了三台工程車。\n\n大雪那晚以後，\n鎮公所把修電話線\n排到了最前面。',at('lobby-day',860,400,2),['Nora','Did Ben come?','Ben 來了嗎？'],['你','No. But I have an idea. You can host with me tonight.','還沒。不過我有個主意，你今晚跟我一起主持。'],['Nora','I don\'t talk.','我不說話的。'],['你','You talked to the whole valley. In a storm.','你跟整個山谷說過話，在大風雪裡。'],'她張開嘴，\n又閉上了。'),
klass(['st-two-day',600,450,1.1],'「我要先練習，」她說，\n「你不要看。」\n\n你說好。\n你走出去的時候，\n聽見她對著沒有打開的麥克風說：\n「Hello。……不對。Hello。」\n\n你去上課，\n讓她慢慢練。','「今晚不行，」她說。\n\n她又練了一整天。\n\n「好了，」她終於說，\n「一句。我只說一句。」'),
pick(['st-two',600,450,1.1],'第五十二天，晚上。\n\n你把節目單推給她：\n今晚，她要說哪一段？',
 ['The weather.','天氣。',['Nora','Snow. Then no snow. Good night.','下雪，然後不下雪。晚安。'],'全長四秒。\n\n你覺得是你聽過\n最準的天氣預報。'],
 ['The letters.','來信。',['Nora','Thank you for the umbrella. We have enough umbrellas.','謝謝你的雨傘。我們的雨傘夠多了。'],'你忍笑忍到\n要把頭轉過去。'],
 ['Only good night.','只說晚安。',['Nora','Good night. ...Wipe your shoes.','晚安。……鞋底擦乾淨。'],'山谷裡，\n有人閃了一下燈。\n大概是在擦鞋。']),
record,
air('今晚的節目單上，\n第一次寫了兩個名字。',"Waiting is hard. So I fixed a light, and I learned about fuses. The cat did not help.",'等待很難。所以我修了一盞燈，還學會了保險絲。貓沒有幫忙。'),
T('',WIDE('st-two-live'),['你','{close}','{closezh}'],['Nora','Good night. ...Again.','晚安。……再說一次。'],at('line-off',910,510,1.6),'關機器的時候，\n電話旁邊那盞小燈，\n很輕很輕地，\n閃了一下。\n\n「外線。」\n八年沒有亮過。',B('第 52 晚結束')),
finish],
53:[
T('第五十三天，早上',at('line-off',600,500,1.1),'工程車開走了。\n\n「試試看，」工人說。\n\nNora 拿起話筒，\n放在耳朵旁邊。\n她聽了很久。',['Nora','It hums.','有嗡嗡的聲音。'],'那是接通的聲音。\n\n她把話筒放回去，\n又拿起來，再聽了一次。'),
klass(['line-off',600,450,1.1],'今晚，任何人都可以打進來。\n你不會知道他們要說什麼。\n沒有稿子，沒有重來。\n\n你的胃有一點縮起來。\n\n「先去上課，」Nora 說，\n「緊張的時候，\n先學一件小事。」','那張小卡是 Eli 寫的。\n\n她記得每一個字。'),
build(['st-ready',600,680,1.6],'規矩先寫好：\n接起來，先私下談。\n對方答應了，才上節目。\n\n要怎麼問？',['你','Can I put you on the air?','可以讓你上節目嗎？'],'你把這句貼在電話上。\n\n以後每一通，都先問這一句。'),
record,
air('你看著那盞燈。\n\n它沒有亮。還沒有。','The line is open! You can call us now. Tell me your name, or just listen.','電話通了！現在可以打給我們。告訴我你的名字，或只是聽著也可以。'),
T('',at('line-off',910,510,1.4),'一分鐘。兩分鐘。',B('再等'),'五分鐘。\n\nNora 站在門邊，\n手上的抹布，\n已經擰成一條繩子。',{fx:()=>ring()},at('line-on',910,510,1.4),'亮了。',B('接起來')),
T('',at('line-on',430,560,1.6),['你','Can I put you on the air?','可以讓你上節目嗎？'],['June','Yes. Um. Yes!','可以。嗯，可以！'],at('st-live',600,250,1.7,{live:1}),['June','Hi. My name is June Park. I\'m the only window. Well, I was.','嗨，我叫 June Park。我是那扇唯一的窗。嗯，以前是。'],'她說了自己的名字。\n\n對著整個山谷。'),
visit(['line-on',600,450,1.05],['她一掛斷，\n燈又亮了。\n\n掛斷，又亮。','還有人在線上。','電話響了一整晚。\n\n有人點歌，有人道歉，\n有人只是想聽聽看\n自己的聲音在收音機裡是什麼樣子。'],
 ['第一通',['line-on',910,510,1.8],'背景裡，\n有一隻羊很大聲地同意。',['聽眾甲','Is it going to rain tomorrow? Really this time?','明天會下雨嗎？這次是真的嗎？']],
 ['第二通',['line-on',910,510,1.8],'你說，會，牠在這裡。\n\nStatic 對著話筒，打了一個呵欠。',['聽眾乙','Can the cat hear me?','貓聽得見我嗎？']],
 ['第三通',['line-on',910,510,1.8],'「不用說什麼，」你說，\n「聽著就好。」\n\n那個人聽了十分鐘，\n說了聲謝謝，掛斷了。',['聽眾丙',"I don't know what to say. I just wanted to call.",'我不知道要說什麼。我只是想打電話。']]),
talk(['line-on',430,560,1.6],'快要結束的時候，\n燈又亮了一次。\n\n是一個很小的聲音。',['聽眾乙','Are you a real radio host?','你是真的電台主持人嗎？'],['你',"I think so. I'm still learning.",'應該是吧。我還在學。'],['聽眾乙','Can I call again tomorrow?','我明天可以再打來嗎？'],['你','Of course. We start at ten.','當然可以。我們十點開始。']),
T('',at('st-live',600,450,1,DIM),['你','{close}','{closezh}'],at('line-off',910,510,1.6),'十一點半，\n燈暗了。\n\nNora 還站在門邊。','每一次燈亮，她都抬頭。\n沒有一通，\n是從海邊打來的。',B('第 53 晚結束')),
finish],
54:[
T('第五十四天，大廳',at('lobby-reyes',480,430,2.2),'Ms. Reyes 又來了。\n這次沒有帶捲尺。',at('contract',600,440,1.2),'她把一份文件，\n放在桌上。',at('lobby-reyes-n',480,430,2.2),['Ms. Reyes',"The company heard about that night in the snow. They were impressed. But the date is the same.",'公司聽說了大雪那晚的事，他們很佩服。可是，日期不變。'],'十二月十五日。\n\n下星期一。'),
hear({cam:['lobby-reyes-n',480,430,2.3],intro:'她沒有在推銷。\n\n她看著天花板上\n接雨水的那個桶子。',line:['Ms. Reyes',"If you don't sign, how will you pay for the roof?",'如果你不簽，屋頂的錢要怎麼辦？'],show:"If you don't sign, how will you ＿＿＿ for the roof?",opts:['pay','play','say'],ok:0,wrong:'滴答。\n\n桶子替她又問了一次。',right:'滴答。\n\n沒有人回答得出來。'}),
T('',at('lobby-reyes-n-worry',860,400,2),['Nora',"That's a fair question.",'這問題很公道。'],'她沒有生氣，也沒有躲。\n\n欠銀行的錢是真的，\n屋頂的洞也是真的。',['Nora','I can\'t say it yet. Is there more soup?','我還沒辦法說。還有湯嗎？'],'最後一班公車，\n剛好開走了。',['Nora','Room 204. You pay like everyone else.','204 號房。房錢照算。']),
klass(['lobby-reyes-n',600,450,1.2],'三個人喝完湯。\n沒有人提合約。\n\nMs. Reyes 說，\n她每次出差，\n都住在沒有窗戶的旅館。\n\n她上樓去看窗戶了。\n你去上課。','樓上傳來一聲：「哇。」\n\n204 的窗，\n看得見三座山。'),
pick(['lobby-tea-worry',860,400,2],'Nora 一個人看著那份合約。\n\n以前，她會把它翻過去。\n今天，她讓你看。',
 ['May I tell the valley?','我可以告訴山谷的人嗎？',['Nora','Tell them what?','告訴他們什麼？'],['你','That we have a problem.','說我們遇到麻煩了。'],['Nora','...Yes. Tell them.','……好。告訴他們。']],
 ["You don't have to fix this alone.",'你不用一個人修這個。',['Nora','I always fix things alone.','我一直都是一個人修東西的。'],['你','I know. I hold the nails now.','我知道。現在有我拿釘子。'],['Nora','...Tell them, then.','……那你跟他們說吧。']]),
record,
air('你不請大家捐錢，\n也不請大家想辦法。\n\n你只是把實話說出來。',"We have a real problem. The roof is old, and we need money. Someone wants to buy the tower. We don't have an answer yet.",'我們遇到真正的麻煩了。屋頂很舊，我們需要錢。有人想買這座塔。我們還沒有答案。'),
T('',STD(),['你','{close}','{closezh}'],at('line-on',910,510,1.5),'燈亮了一下，又暗了。\n\n再亮，再暗。\n打來的人，都不知道該說什麼。\n可是他們都打來了。'),
T('',NP(),'節目結束以後，\n你看著抽屜裡那七捲帶子。\n\n每一捲，都有一個人\n替他收了八年。',['你','One more show. On Sunday. A big one.','再做一集。星期天，一集大的。'],['Nora','The night before I sign.','我簽約的前一晚。'],['你','Everyone who brought a tape.','帶錄音帶來過的人，全部都來。'],at('line-on',430,560,1.5),'她翻開登記簿，\n拿起話筒。\n\n每一通，她只說三句。',['Nora','This is Nora. Come on Sunday. Bring socks.','我是 Nora。星期天來。帶襪子。'],B('第 54 晚結束')),
finish],
55:[
T('第五十五天，早上',at('lobby-reyes',480,430,2.2),'Ms. Reyes 退房了。\n\n她付了錢，\n洗了盤子，\n還把 204 的床鋪得很整齊。',['Ms. Reyes','I slept well. I never sleep well.','我睡得很好。我從來都睡不好。'],'她走到門口，\n又回頭看了一眼塔。\n\n什麼都沒說。'),
T('',at('line-on',910,510,1.5),{fx:()=>ring()},'電話響了。\n\n外線。\n你接起來，準備說英文。',at('line-on',430,560,1.6),'「喂？是我啦。」\n\n是小林。'),
T('',at('office',600,450,1,{f:'brightness(.6)'}),'「我收到你的信了。」','「你走了以後，\n沒有人去改那份排程表。\n上個月那批，又晚了。」\n\n「客戶後天要開年度檢討會。」',
 '「你還在休假，不用管沒關係。」\n\n他停了一下。',
 '「你信上寫的那件事，\n還沒有人知道。」\n\n「他們一定會問為什麼。\n……要我幫你說嗎？\n說是系統出錯就好。」'),
pick(['line-on',430,560,1.8],'系統出錯。\n\n跟「天氣」一樣，\n大家會點點頭，然後繼續。',
 ["No. I'll say it myself.",'不用。這次我自己說。','「好，」小林說。\n你聽得出來，他在笑。\n「我會坐在你旁邊。\n呃，電話旁邊。」'],
 ["I'm scared. But I want to do it.",'我會怕。可是我想做。','「我知道，」小林說。\n「那天，我也很怕。\n所以我才沒有問你。」']),
klass(['room',235,280,1.6],'星期四，早上十點。\n台灣的星期四，晚上。\n\n還有兩天。\n\n你坐在床邊，\n把那句話在心裡說了一遍。\nThe schedule had the wrong month.\n\n一樣順，一樣沒有聲音。\n\n先去上課吧。\n讓它有聲音。','你在房間門口，\n踢到一樣東西。'),
T('201 號房門口',at('hall',960,560,1.9),'地上有一張小卡。\n\n塔上的那一張。',['桌邊的小卡','Nervous? Learn one small thing first. Then say hello.','緊張嗎？先學一件小事，再說 hello。'],'走廊盡頭，\n有人很快地走下樓梯。\n\n樓梯吱呀了一聲。'),
record,
air('你把自己的事，\n放進了節目裡。\n\n不用說公司的名字，\n說你自己就好。',"In two days, I have a meeting. They will ask me a hard question. Last time, I said nothing. So tonight, I want to practice.",'兩天後我有一場會議，他們會問我一個很難的問題。上次，我什麼都沒說。所以今晚，我想練習。'),
T('',at('line-on',910,510,1.5),{fx:()=>ring()},'燈亮了。',['Mrs. Alder','Bring me your answer tomorrow. I will not understand it. That will help.','明天把你的答案帶來給我。我會聽不懂，這樣才有用。'],STD(),['你','{close}','{closezh}'],B('第 55 晚結束')),
finish],
56:[
T('第五十六天，大廳',at('lobby-crowd',600,450,1),'大廳裡都是人。\n\nMr. Okafor 和 Vera\n是為了星期天來的，\n早到了四天。','Nora 端著茶壺，\n在 Vera 面前站住。',['Nora','You knew.','你早就知道。'],['Vera','Yes. But it was his to tell.','對。可是，那該由他來說。'],'Nora 想了一會兒。\n\n然後她去櫃子裡，\n拿了最好的那個杯子。','今天，換他們幫你。','Ben、June、Mrs. Alder，\n大家把椅子排成一排，\n假裝自己是客戶。\n\nBen 還打了領帶。\n打在襯衫外面，歪的。'),
hear({cam:['lobby-crowd',290,430,2.2],intro:'Ben 站起來，\n拍了一下桌子。\n\n他演得太投入了。',line:['Ben','Where are my shoes? I ordered nine thousand shoes!','我的鞋子呢？我訂了九千雙鞋子！'],show:'Where are my ＿＿＿? I ordered nine thousand!',opts:['shows','shoes','shorts'],ok:1,wrong:'他又拍了一次桌子。\n湯灑出來了。',right:'你們公司不賣鞋子。\n\n可是你回答了。\n你說對不起，鞋子在溝裡。'}),
klass(['lobby-crowd',600,450,1.1],'「休息！」Nora 說。\n\n大家去喝茶。\n你有一段時間，\n把真正的答案想清楚。\n\n先去上課，\n再把它拆成三句：\n發生什麼、為什麼、接下來怎麼做。','他們回到座位上。\n\nBen 把領帶拿下來了。\nMr. Okafor 說，\n這樣比較像客戶。'),
build(['lobby-crowd',600,450,1.1],'第一句：發生什麼。',['你','The schedule had the wrong month.','排程表的月份錯了。'],'出來了。\n\n在心裡說了幾百遍的那一句，\n第一次，有別人聽見。'),
T('',at('lobby-crowd',480,430,2.1),['Mrs. Alder',"I don't understand. Say it again, more slowly.",'我聽不懂。慢慢再說一次。'],'你說了四次。\n\n第一次，太快。\n第二次，太小聲。\n第三次，Mr. Okafor 舉手。',['Mr. Okafor','Who made the schedule?','那份排程表，是誰做的？'],'修鐘的人，\n都會先問這個。',['你','I did.','是我。'],'沒有人倒抽一口氣。\n\nNora 走過來，\n幫你把杯子加滿熱水。\n\n「再一次，」她說。',at('lobby-crowd',600,450,1),'第四次，\n沒有人再問問題了。',at('lobby-crowd',760,430,2),['June','That was good. You stopped in the right places.','很好。你停的地方都對。']),
pick(['lobby-crowd',1070,400,2],['Nora','And if it goes quiet?','如果大家都安靜下來呢？'],
 ['Then we wait.','那我們就等。',['Nora','Good.','很好。']],
 ['Then I breathe.','那我就呼吸。',['Vera','Low and slow.','吸深一點，慢慢來。']]),
T('',at('line-on',430,560,1.6),'你打給小林，\n把接下來的做法\n一條一條對過。\n\n「團隊都同意，」他說。\n「大家都在等你。」',at('lobby-crowd',290,430,2.2),'掛斷電話，\nBen 從外套裡拿出一疊紙。',['Ben','One hundred and four names. The town will vote on Saturday.','一百零四個名字。鎮上星期六要投票。'],'因為你前天晚上說了實話，\n他一家一家地敲門。\n\n「租下這座塔，」他說，\n「當緊急電台。」','你翻到最後一頁。\n\n第一百零四個名字：\nNora Hale。\n\n這次，筆有水。'),
record,
air('今晚的節目，\n就是你的答案。\n\n全山谷都是客戶。','The orders were late. I put the wrong month in the schedule. Here is our plan.','貨晚到了。是我把排程表的月份填錯了。這是我們接下來的做法。'),
T('',at('st-live',600,250,1.7,{live:1}),'你放開按鍵。\n\n沒有急著再補一句。',WIDE('valley'),'山谷很安靜。\n\n沒有人閃燈，\n也沒有人打電話來。\n\n他們在等明天。',STD(),['你','{close}','{closezh}'],B('第 56 晚結束')),
finish],
57:[
T('第五十七天，早上九點半，塔上',at('st-two-day',600,450,1.1),'你換上帶來的襯衫。\n\n沒有人看得見。\n可是 Nora 幫你燙過了。',at('line-off',600,500,1.1),'會議用電話開。\nLIVE 的燈是暗的，\n麥克風也關了。\n\n沒有人會聽見，\n除了那些需要聽見的人。'),
klass(['st-two-day',600,450,1.2],'還有半個小時。\n\n你的手是冰的。\n\nNora 把你的咖啡換成熱水，\n在旁邊坐下來。\n「緊張的時候，\n先學一件小事，」她說。\n\n就上一小段也好。','九點五十八分。\n\nNora 看了看時鐘，\nMr. Okafor 修過的那一個。\n\n一分都不差。'),
T('',at('line-on',910,510,1.6),{fx:()=>ring()},'亮了。',at('office',600,450,1),'你閉上眼睛，\n就看得到那間會議室。\n最靠近門的那個位子，\n今天是空的。',at('office',600,240,1.7),['客戶','The order was late. Again. Does anyone know why this happened?','貨又晚了。有人知道為什麼會這樣嗎？']),
T('',at('office',600,600,1.7),'安靜。\n\n一秒。',B('……'),'兩秒。',B('……'),at('st-two-day',600,450,1.2),'Nora 坐在旁邊，\n手離那個紅色開關\n很遠很遠。\n\n她在等。',B('開口')),
build(['st-two-day',600,300,1.6],'這一次，\n有聲音。',['你','Yes. I know why.','有。我知道為什麼。'],'說出來了。\n\n天沒有塌下來。'),
record,
own(['st-two-day',600,450,1.1],'發生什麼、為什麼、\n接下來怎麼做。\n\n你把話說給\n電話那頭的人聽。','你說完了。'),
T('',at('office',600,240,1.7),['你','The schedule had the wrong month. I made that schedule.','排程表的月份錯了。那份表是我做的。'],['你','I should have told you last time.','上一次，我就該告訴你們。'],['你','Now two people will check every date. We will send you the new plan today.','現在，每個日期都會有兩個人檢查。我們今天會把新的計畫寄給你。']),
T('',at('office',600,450,1),'電話那頭，安靜了。\n\n一秒。',B('等'),'兩秒。',B('等'),'三秒。\n\n你沒有急著填滿它。',at('office',600,240,1.7),['客戶','Thank you for telling us. Send me the plan.','謝謝你告訴我們。把計畫寄給我。']),
T('',at('line-off',910,510,1.6),'燈暗了。\n\n你還握著話筒。\n手已經不冰了。',at('st-two-day',870,560,2),['Nora','You stopped in the right places.','你停的地方都對。'],'你趴在桌子上，\n笑了很久。\n\n然後，好像也哭了一下。\n\nNora 去煮湯。\n上午十點半。'),
T('晚上十點',STD(),['你',"Hello, valley. I said it. That's all.",'哈囉，山谷。我說出來了。就這樣。'],WIDE('valley-car'),'整座山谷的燈，\n閃了好久好久。',['你','{close}','{closezh}'],at('lobby-plain-away',860,400,2,LATE),'你下樓的時候，\nNora 在看門口的信箱。',['Nora','Still no letter.','還是沒有信。'],'信寄出去，\n已經一個星期了。',B('第 57 晚結束')),
finish],
58:[
T('第五十八天，早上',at('bus-thaw',650,600,2),'Ben 把車停好，\n沒有馬上開門。\n\n他手上有一封信。',at('letter-back',600,440,1.3),'Return to sender。\n退回寄件人。\n\n地址還在，\n人已經搬走了。',at('lobby-day-low',860,400,2),'Nora 把信放在桌上，\n看了一會兒。\n\n然後她上塔去，\n擦麥克風。'),
klass(['letter-back',600,440,1.15],'你在桌前坐了很久。\n\n五年前的地址。\n一個叫 Eli 的人。\n一片很大的海。\n\n越急，越想不起來。\n\n你把信封放下，先去上課。','你回來了，\n又看了一眼信封。\n\n這個小鎮的名字，\n你在哪裡看過？'),
find(['letter-back',600,440,1.2],'那個鎮名，就印在信封上。\n\n你看過它。藍色的，圓圓的。',['你（心裡）','A blue stamp. Inside a book.','一個藍色的印章，在一本書裡面。'],
 ['節目紀錄本',['log',560,440,1.6],'都是 Eli 的字，\n可是沒有印章。'],
 ['客人名單',['names-20',600,450,1.2],'二十個名字，\n三種顏色的筆。\n沒有藍色的印章。'],
 ['《Night Birds》',['book-stamp',366,560,2.2],'Harbor Books。\n\n同一個鎮。\n下面，還有電話號碼。',1]),
T('',at('line-on',430,560,1.6),'以前，你會請別人打這通電話。\n\n你拿起話筒，撥了號碼。',['書店老闆','Harbor Books, good morning.','Harbor Books，早安。'],['你',"Hello. I have a book from your shop. Night Birds. There are owl jokes in it. In pencil.",'你好。我有一本你們店裡的書，《Night Birds》。裡面有貓頭鷹的笑話，用鉛筆寫的。']),
hear({cam:['line-on',430,560,1.8],intro:'電話那頭，\n老闆大笑了起來。',line:['書店老闆',"That's Eli! He sold us those books. He still comes every Saturday.",'那是 Eli！那些書是他賣給我們的。他現在每個星期六都還會來。'],show:"That's Eli! He sold us those books. He ＿＿＿ comes every Saturday.",opts:['still','never','almost'],ok:0,wrong:'你把話筒壓緊，\n請他再說一次。',right:'Still。\n還。\n\n你從來沒有這麼喜歡過一個字。'}),
T('',at('hall',600,500,1.3),['你','Nora!','Nora！'],'你對著樓梯大喊。\n\n有東西掉到地上。\n然後是跑步聲。\n你從來沒有聽過她跑步。',at('line-on',430,560,1.6),['書店老闆',"I can't tell you where he lives. But I can give him a message.",'我不能告訴你他住哪裡。不過，我可以幫你們傳話。']),
T('',at('lobby-day-worry',860,400,2),'Nora 先把圍裙拉平，\n才接過話筒。\n\n她用兩隻手握著它。',['Nora','Tell him... tell him the tower is on. Sunday, ten o\'clock.','跟他說……跟他說，塔亮著。星期天，十點。'],'她把旅社的電話，\n念了兩遍。\n\n每一個數字，都念得很慢。',
 '掛了電話，她站了一會兒。\n\n「他把我送的書賣掉了，」\n她說。\n\n然後她坐下來，\n拿圍裙蓋住臉，蓋了很久。'),
record,
air('你不會說他的名字。\n\n可是山谷裡有些人，\n聽得出來。','Sunday is a special show. Eight years ago, something stopped here. We want to finish it. Someone may call, or maybe not. Please listen with us.','星期天是一集特別的節目。八年前，有一件事在這裡停住了，我們想把它說完。也許有人會打來，也許不會。請跟我們一起聽。'),
T('',STD(),['你','{close}','{closezh}'],at('lobby-empty',632,370,2.2,LATE),'今天是星期五。\n\n明天早上，鎮上要投票。\n明天，他會去書店。\n\n也可能不會。',B('第 58 晚結束')),
finish],
59:[
T('第五十九天，星期六早上',at('inn-winter',600,450,1),'早上九點，鎮上投票。\n\nNora 沒有去。\n她說她要洗窗簾。\n窗簾昨天才洗過。',at('line-on',910,510,1.5),{fx:()=>ring()},['Ben','Ninety-one yes! Six no! Seven people went to the wrong room!','九十一票贊成！六票反對！有七個人走錯教室！'],'鎮上會先租三年，\n把塔當成緊急電台。\nBen 已經先去問過銀行，\n有租約，就能分更久還。\n\n錢還是很緊。\n可是，撐得過去。'),
T('',at('contract',600,440,1.2),'她拿起電話，\n撥了合約上的號碼。\n\n你想走開，\n她搖搖頭，要你留下來。',at('lobby-day-smile',860,400,2),['Nora',"This is Nora Hale. I won't sign on Monday.",'我是 Nora Hale。星期一，我不簽了。'],['Ms. Reyes','I thought so. Can I still book a room?','我猜到了。那我還可以訂房嗎？'],['Nora','You pay like everyone else.','房錢照算。']),
hear({cam:['roof',620,540,1.35],intro:'中午，山路上全是車。\n\n梯子、木板、釘子，\n還有一鍋一鍋的菜。\n整個山谷，都來修屋頂。',line:['Ben','Hold the ladder! No, the other ladder! Ow! My thumb!','扶好梯子！不是，另外那把！噢！我的拇指！'],show:'Hold the ＿＿＿! No, the other one! Ow! My thumb!',opts:['letter','ladder','later'],ok:1,wrong:'他喊得太大聲，\n鳥都飛走了。',right:'十二塊新木板，\n一根腫起來的拇指。'}),
klass(['roof',620,540,1.3],'屋頂上站了十四個人。\n沒有你的位子了。\n\n「你昨天忙了一天，」June 說，\n「去上課！\n等一下，我要考你。」\n\n你發現，\n整個山谷都在盯著你上課。','June 考了你三題。\n\n你答對兩題半。\n她說，半題也算。'),
T('傍晚，屋頂上',at('roof-dusk',670,420,2),'大家都下去吃飯了。\n\nNora 還坐在屋頂上，\n看著那座塔。',['Nora','I wanted to sell it so I wouldn\'t have to look at it.','我想賣掉它，是因為我不想再看見它。'],['你','And now?','那現在呢？'],['Nora','Now I have to buy light bulbs.','現在，我得去買燈泡。'],
 '她看著山路，沒有看你。',['Nora','Your two months end on Monday.','你的兩個月，也是到星期一。'],['你',"I can't say it yet.",'我還沒辦法說。'],
 '她點點頭。\n\n腳邊有一根釘得好好的釘子，\n她又敲了一下。'),
T('大廳',at('lobby-crowd',600,450,1),'客人比房間多。\n\nMr. Okafor 住 202，\nVera 住 204，\n其他人都擠到 Mrs. Alder 家。\n「我有很多果醬，」她說。\n大家忽然都不餓了。',at('corr-open',600,450,1.1),'只有 203 是空的。\n\nNora 換了新床單，\n留了一盞燈。',['Nora',"I'm saving that one.",'那間，我要留著。']),
record,
air('從塔上往下看，\n新的木板，\n顏色淺了一塊。',"Thank you for the roof. This morning it had a hole. Now it has twelve new boards. Someone hit his thumb. Sorry, Ben.",'謝謝你們的屋頂。今天早上，它還有一個洞。現在，它有十二塊新木板。有人敲到拇指了。對不起，Ben。'),
T('',STD(),['你','{close}','{closezh}'],at('inn-lit',640,450,1),'整棟旅社的窗，\n第一次，全部亮了。',at('line-off',910,510,1.6),'書店今天沒有打來。\n\n你們不知道，\n他有沒有去。\n也不知道，他有沒有聽到那句話。',B('第 59 晚結束')),
finish],
60:[
T('第六十天，星期天',at('inn-lit',600,450,1),'帶過錄音帶來的人，\n全都來了。',WIDE('st-crowd'),'塔上坐滿了人。\n\nMr. Okafor 帶了時鐘，\nMrs. Alder 帶了果醬，\nSam 帶了他的拐杖，\n他說已經用不到了，\n只是想讓你看看。',['Nora','Shoes, everyone.','各位，鞋子。'],'十幾個人，\n同時低頭看自己的鞋底。'),
klass(['st-crowd',600,450,1.05],'離十點，還有一段時間。\n\n第一天，你來到這裡，\n連 thank you 都說不出口。\n\n今天是第六十天。\n\n你跟大家說：\n「我去上個課，馬上回來。」\n沒有人覺得奇怪。\nBen 還幫你開了門。','你回來了。\n\n大家讓出一條路，\n一直通到那張椅子。'),
T('九點五十九分',at('st-crowd',600,450,1.2),'桌上，有一張小卡，\n一張畫著雨傘的紙，\n一片乾掉的葉子。','你沒有寫稿子。\n\nVera 對你點點頭。\n吸深一點，慢慢來。'),
record,
air('十點整。\n\n所有的人都安靜了。\n你認得這種安靜。\n\n你讓它多待了一會兒，\n才靠近麥克風。','Hello, night people. My name is {name}. I came here because I was afraid to speak. On my first night, I only said hello. Then you wrote to me. Tonight, one line is still open.','哈囉，夜貓子們。我是 {name}。我來這裡，是因為我不敢說話。第一個晚上，我只說了 hello。然後，你們寫信給我。今晚，有一條線還開著。'),
T('',at('line-off',910,510,1.4),'你放了一段音樂。\n\n大家都沒有說話，\n看著同一盞燈。',B('等'),'十點零九分。',B('等'),'十點十四分。\n\nNora 站起來，\n把水壺裝滿，又坐下來。',B('再等'),{fx:()=>ring()},at('line-on',910,510,1.7),'亮了。',B('接起來')),
T('',at('line-on',430,560,1.7),'沒有人說話。\n\n只有海浪的聲音，\n和很輕的呼吸。',{fx:()=>{hiss(5,.16)}},'大家都看著你。\n\n以前的你，\n會急著把這片安靜填滿。',['你','Hello. This is Echo Inn. Take your time. We\'ll wait.','哈囉，這裡是回聲旅社。慢慢來，我們會等。'],B('等')),
T('',at('line-on',430,560,1.8),{fx:()=>hiss(5,.12)},'一秒。\n兩秒。\n三秒。',B('再等'),'Static 站了起來。\n\n牠走過桌子，\n把頭貼在話筒上。',B('再等'),['Eli','...Hello.','……哈囉。'],'很沙啞，很小。\n\n可是，是他。',B('把話筒推給 Nora')),
T('',at('st-two',870,560,1.9),['Nora','The whole valley is here. Can they hear you?','整個山谷都在這裡。可以讓他們聽見你嗎？'],{fx:()=>hiss(3,.1)},['Eli','...Yes.','……好。'],'你站起來，\n把椅子讓給她。\n\n八年前，她關掉了他的聲音。\n\n今晚，她把手放在推桿上，\n自己推了上去。',B('LIVE')),
T('',at('st-two-live',870,560,1.9,{live:1}),['Nora','Eight years ago, you said my name. I turned you off. I want to answer now.','八年前你叫我，我把你關掉了。現在我想回答你。'],B('……'),['Nora',"You're welcome, Eli. And thank you. I fixed things because you were there to talk.",'不客氣，Eli。也謝謝你。因為有你在說話，我才一直修得下去。']),
T('',at('line-on',430,560,1.9),{fx:()=>hiss(6,.12)},'海浪。\n\n很久，很久。',B('等'),['Eli','...Is the light on?','……燈亮著嗎？'],at('st-two-live',870,560,1.9,{live:1}),['Nora',"It's on.",'亮著。']),
T('',at('st-two-live',600,250,1.6,{live:1}),'沒有人說話。\n\n她的手，\n一直放在推桿上。','讓這段安靜，\n好好地播完。',B('播完')),
T('',WIDE('hall'),'你放了 Nora 常哼的那首歌，\n把電話轉成私下的。\n\n然後帶著大家走出去，\n把門關上。','十幾個人在樓梯上坐成一排，\n沒有人問他們在說什麼。\n\nBen 把帽子蓋在臉上。\n過了一會兒，帽子在抖。','放到第四首，門開了。\n\n「書的事，他道歉了，」\nNora 說。\n「襪子的事，他不承認。」\n\n她的眼睛是紅的。',B('回塔上')),
replay,
T('深夜，大廳',at('lobby-plain-low',860,400,2,LATE),'大家都睡了。\n203 的燈，還亮著。\n\nNora 在櫃台對帳。\n和第一天晚上一樣，沒有抬頭。',['Nora','The first night. I heard you on the radio.','第一天晚上，我在收音機裡聽到你。'],'你等了六十天，\n終於等到這一句。',at('lobby-plain-smile',860,400,2,{f:'brightness(.72)'}),['Nora','You said hello like you meant it.','你那聲 hello，說得很真心。']),
pick(['lobby-plain-worry',860,400,2,LATE],['Nora','The bus leaves at nine. Will you be on it?','公車九點開。你會搭嗎？'],
 ["Yes. But I'm coming back.",'會。可是，我會再回來。',['Nora','The line is open now. We start at ten.','外線通了。我們十點開始。'],'她低頭寫了兩行，又說：',at('lobby-plain-smile',860,400,2,{f:'brightness(.72)'}),['Nora','And the fence needs paint.','還有，圍欄又該漆了。']],
 ['Not the nine o\'clock. The five.','不搭九點的，搭五點的。',at('lobby-plain-smile',860,400,2,{f:'brightness(.72)'}),['Nora','Good. The gutter is full again.','很好。水溝又滿了。']]),
T('',at('lamp-night',774,450,1.4),'睡前，你又上了一次塔，\n把機器關好。\n\n塔燈，照你的習慣，\n讓它亮著。',at('st-empty',600,450,1,LATE),['你','{close}','{closezh}'],'麥克風是關的。\n你還是說了。',WIDE('valley'),'你走到窗邊。\n\n整個山谷都睡了。\n連最遠的那扇窗，也暗了。',B('再看一眼')),
taps(['valley',915,400,2.2],['對面的山上，\n那個直直的黑影。','閃了一下。','兩下。','三下。\n\n你記得這個次數。\n是你先打過去的。\n\nNora 說過，另外兩座塔，\n應該早就壞了。'],['咦？','……','……'],k=>{look('valley-flash',915,400,2.2,{f:'brightness(.45)'});dimTo('brightness(1.3)');const id=run;wait(450).then(()=>{if(id===run)dimTo('brightness(.5)')});beep(520,0,.4,.05)},'第一章，完'),
finish]});
Object.assign(END,{31:['corr-dark','她站到門口了。\n\n明天，你想去問一個\n那天晚上在聽的人。'],32:['play-1113','暴風雨不會喀一聲。\n\n那是什麼？'],33:['switch','NEVER AGAIN。\n\n你認得這個字。'],34:['st-empty','你給了她一個機會。\n\n她把門關上了，\n你也是。'],35:['contract','十二月十五日。\n\n她從九月就知道了。'],36:['ledger-36','今天你說了很多英文。\n一句都沒有先排過。'],37:['corr-dark','她聽了兩遍。\n\n明天傍晚五點，有一班車。'],38:['bus-snow','「有人在嗎？」\n\n先別走，\n故事停在這裡會冷。'],39:['bus-lights','她站上了麥克風。\n\n你選了往上的那條路。'],40:['inn-snow','你們都還在生氣。\n可是，湯是熱的。'],41:['valley-snow','二十戶，全部平安。'],42:['st-two','她說了她的。\n\n你也有一件，還沒有說。'],43:['lobby-tea','可以晚一點說。\n不可以說謊。'],44:['key','明天，兩個人一起去。'],45:['room-203-cat','那扇門，不用再鎖了。'],46:['play-nora','後天。\n她自己選的日子。'],47:['play-112','他在笑。\n\n明天，節目結束以後。'],48:['lamp-night','Leave a light on.'],49:['notice-wall','誠徵 host。\n\n找到了。'],50:['letter-3','沙沙沙。\n\n有人在聽雜訊。'],51:['letter-eli','兩封信，在路上了。'],52:['line-off','「外線」的燈，\n閃了一下。'],53:['line-on','電話通了。\n\n任何地方，都打得進來。'],54:['contract','還有七天。'],55:['line-on','後天，早上十點。'],56:['lobby-crowd','明天，早上十點。\n\n你停的地方都對。'],57:['st-two','那份排程表的最下面，\n以後會有兩個名字。'],58:['book-stamp','Still。\n\n星期天，十點。'],59:['roof','屋頂修好了，窗都亮了。\n\n明天，十點。'],60:['inn-lit','第一章，完。\n\n六十個晚上，你每一晚都開口了。\n燈會一直亮著。']});
const LASTN=60;
for(const[n,t]of Object.entries({"7": "帳本上有你的名字了。\n\nBen 到底想做什麼，\n連 Nora 都還不能知道？", "10": "說錯了，天沒有塌下來。\n\n可是明天的天氣，\n誰來告訴你？", "11": "貓的字，真的很整齊。\n\n明天有霧。\n剛修好的塔燈，會用到嗎？", "16": "貓有名字了。\n\n走廊盡頭，只有 203。\n這麼晚了，她去那裡做什麼？", "17": "還有六捲，\n不知道在誰的手上。", "19": "旅社開門了。\n風，還會用螺絲起子。\n\n二十分鐘，咳了十一次。\nEli 有告訴過誰嗎？", "21": "Nora 不再假裝了。\n\n可是你來的第二天，她問過那本書。\n你要拿給她看，她又說不用。\n為什麼？", "23": "弟弟。\n\n書裡寫著，\nFind someone before winter.\n她看到了嗎？", "24": "錄音機修好了，\n連很小的聲音都聽得見。\n\n手帕裡，包著什麼？", "26": "那扇窗，有名字了。\n\n下一次，\n她會不會想自己說？", "28": "你第一次，陪別人走過那三秒。\n\nVera 的聲音，\n你到底在哪裡聽過？", "41": "二十戶，全部平安。\n\n睡醒以後，\n她要說那天晚上的事了。", "43": "可以晚一點說，不可以說謊。\n\n口袋裡的那把鑰匙，\n你們誰都還沒有提。", "49": "誠徵 host。找到了。\n\n203 的桌上，還有三封信，\n沒有人拆開。", "57": "你的那句話，送到了。\n\nNora 的那封信呢？"}))END[n][1]=t;
// 隔天打開首頁時，收音機收到的「昨晚」
const HOOK=[null, "她說收音機只是擺著好看。\n可是它的燈，亮著。", "紀錄本的最後一行，只寫到一半：\nAt the end, I", "凌晨兩點，203 打來電話。\n那個房間，明明沒有住人。", "Nora 說是舊線路。\n可是舊線路，不會開燈。", "說好的四天到了。\n公車九點開，你會上車嗎？", "你留下來了。\n原來山谷裡，真的有人在聽。", "Ben 約你去公車站，\n還叫你先別告訴 Nora。", "信箱要釘上去了。\n會有人寫信來嗎？", "你說會下雨。\n全山谷的人，都準備帶傘出門。", "櫃台上多了一把尺，\n和一張空白的卡片。", "天氣卡的背面寫著：明天有霧。\n貓的字，真的很整齊。", "有人跟著塔燈，走出了大霧。\nNora 說，今晚讓燈亮著。", "Sam 會寄一捲錄音帶來。\n裡面，有 Eli 的聲音。", "你找到一盒舊錄音帶。\n其中一捲寫著：night 1。", "你聽了 Eli 的第一晚。\n還有一捲，寫著 small cat。", "半夜，有人走向走廊盡頭。\n那裡，只有 203。", "還有六捲錄音帶，\n不知道在誰的手上。", "Eli 每晚都請大家留一盞燈。\n有一晚，他沒有說。", "二十分鐘，Eli 咳了十一次。\n他有告訴過誰嗎？", "有人寄來一首詩：\nI am the only window.", "Nora 問過那本講夜鳥的書。\n你要給她看，她又說不用。", "書裡有一行鉛筆字：\nFind someone before winter.", "Eli 是 Nora 的弟弟。\n那本書，她翻到最後了嗎？", "Mr. Okafor 帶來一樣東西，\n包在手帕裡，還沒有打開。", "錄音帶裡，有個女人小聲說：\nYou should tell her.", "那扇窗，叫 June。\n她把麥克風調低了一點。", "新來的客人，指名要住 203。\n她以前在那裡喝過茶。", "June 念完了她的四行詩。\nVera 的聲音，你在哪裡聽過？", "帶子裡，Eli 問自己還有多久。\n有人說，也許到下雪。", "停播的四天前，\nEli 就在找新的主持人了。", "你把那個日期拿給 Nora 看。\n夜裡，她站在 203 的門口。", "最後一集，斷在「喀」的一聲。\n那不是暴風雨。", "你找到紅色開關了。\n膠帶上的字，你認得。", "Nora 說，那晚是保險絲斷了。\n你知道不是，可是沒有說。", "有人來量塔，一月就要拆。\nNora 九月就答應了。", "「是我關的，」Nora 說。\n帳本上，你又變回 guest。", "Nora 把你的錄音聽了兩遍。\n傍晚五點，有一班車。", "公車滑進了溝裡。\n沒有人知道你們在這裡。", "Nora 站上了麥克風。\n你選了往上的那條路。", "你回到旅社了。\n湯是熱的，話還沒有談完。", "二十戶，全部平安。\n睡醒以後，Nora 要談了。", "Nora 說了她做過的事。\n你也有一件，還沒有說。", "可以晚一點說，不可以說謊。\n口袋裡的鑰匙，還沒有人提。", "203 的門，Nora 要去打開了。\n這次，是兩個人一起去。", "203 的桌上，有三封沒拆的信，\n和最後一捲錄音帶。", "那捲寫著「For Nora」的帶子，\n她決定，後天聽。", "「我有話要跟我姊姊說。」\n那捲帶子，今晚就要放了。", "Nora 聽完了那捲帶子。\n塔燈，亮了一整夜。", "徵人啟事上的 host，找到了。\n203 還有三封信，沒有拆。", "Eli 一直開著收音機，聽雜訊。\n隔了八年，信要怎麼開頭？", "兩封信，在路上了。\n一封去海邊，一封去台灣。", "「外線」的燈，閃了一下。\n電話，要通了。", "電話響了一整晚。\n沒有一通，是從海邊打來的。", "離簽約，還有七天。\n星期天，要做一集大的。", "後天早上十點，要開會。\n這次，你要自己說。", "早上十點，就要開會了。\n如果大家都安靜下來呢？", "你把那句話說出來了。\n可是 Nora 的信，還沒有回音。", "書店老闆會替你們傳話。\n星期天十點，他會打來嗎？", "屋頂修好了。\n今晚十點，外線會亮嗎？"];
let steps=nights[1];
function begin(n){S={v:7,quiet:S.quiet,n,i:0,seen:[],done:S.done,eps:S.eps,last:S.last,url:S.url,mute:S.mute,nomusic:S.nomusic,name:S.name,words:S.words,clue:S.clue,close:S.close,marks:S.marks||{}};take=null;save();preload(n);show()}
// 玩到一半回首頁：記住這一晚停在哪裡
const KEEP=['i','seen','learn','went','rec','norec','pick','ans','order','signed','stay'];
function leave(){if(S.n&&steps[S.i]!==finish&&S.i>0){const m={};KEEP.forEach(k=>{if(S[k]!==undefined)m[k]=S[k]});(S.marks=S.marks||{})[S.n]=m}if(recStop)recStop();click();home()}
function resume(n){const m=S.marks&&S.marks[n];begin(n);if(m){Object.assign(S,m);take=null;save();show()}}
function home(){document.body.classList.remove('tall');document.body.classList.add('home');run++;const id=run;hush();clear();S.n=0;take=null;save();document.title='回聲旅社 Echo Inn';$('day').textContent='';
 const d=S.done,nx=d+1,scene=()=>look(d?'inn-lit':'arrive',d?640:610,470,1);place(true);scene();$('view').classList.toggle('lit',!!d);
 // 標題：收音機的刻度，指針滑到 97
 const hd=el('div','title'),dial=el('div','dial');dial.setAttribute('aria-hidden','true');for(let f=88;f<=106;f++){const t=el('i',f%3===1?'big':'');if(f%3===1)t.append(el('b','',f));dial.append(t)}dial.append(el('u'));
 hd.append(el('h1','','回聲旅社'),el('p','sub','ECHO INN'),dial);
 const box=el('div','cta'),two=el('div','links');let going=0;
 // 按下去：標題淡出，鏡頭推向大門，再進入那一晚
 const half=!!(S.marks&&S.marks[nx]),enter=n=>()=>{if(going)return;going=1;click();preload(n);document.body.classList.add('enter');cam=d?[640,610,4.2]:[610,520,3];place();$('shade').style.opacity=1;wait(matchMedia('(prefers-reduced-motion:reduce)').matches?0:1500).then(()=>{if(id===run)resume(n)})};
 if(!d)box.append(btn(half?'繼續第 1 晚':'走向旅社',enter(1)),el('p','s fine','夜裡的山路盡頭，有一家亮著燈的旅社。\n一晚大約 10 分鐘，建議戴耳機。'));
 else if(nx<=LASTN){const early=S.last===today(),gap=S.last?Math.round((new Date(today())-new Date(S.last))/864e5):1;box.append(radio(d,gap),el('p','s',half?'第 '+nx+' 晚還沒結束，位子幫你留著。':early?'今晚已經開口了，明天晚上再上塔吧。':S.quiet===today()?'今晚報過平安了，可以安心去睡。':''),btn(half?'繼續第 '+nx+' 晚':early?'想先看第 '+nx+' 晚':'推開門，第 '+nx+' 晚',enter(nx),early&&!half?'go alt':'go'));if(nx>3&&!early&&S.quiet!==today()&&!(nx>35&&nx<42)&&nx<60)two.append(btn('今晚很累，報個平安',quick,'link'))}
 else box.append(el('p','s','第一章播完了，燈還亮著。\n想再聽哪一晚，翻開節目冊就可以。'));
 two.append(btn(d?'翻開節目冊':'偷看後面的晚上',book,'link'));box.append(two);add(hd,box);place(true);new ResizeObserver(()=>{if(box.isConnected&&!going)place(true)}).observe(box)}
// 收音機收到昨晚的最後一點聲音；好幾天沒來，就由紀錄本記著
function radio(d,gap){const r=el('div','hook');if(!d)return r;const far=gap>3&&d>1;if(far)r.classList.add('far');r.append(el('p','hl',far?'紀錄本替你記著':gap<1?'97.0　今晚的最後':gap===1?'97.0　昨晚':'97.0　上一次'));
 const now=el('p','',HOOK[d]);r.append(now);if(far){const b=btn('再往前想一點',()=>{click();b.remove();for(let n=Math.max(1,d-2);n<d;n++)r.insertBefore(el('p','old',HOOK[n].replace('\n','')),now)},'link more');r.append(b)}return r}
// 很累的那天：上塔說一句就好，劇情不前進
const QUICK=[["Hello, valley. I'm tired tonight. Good night.",'哈囉，山谷。我今晚很累，晚安。','磨坊那邊，有一扇窗亮了一下。\n\n像是有人說：知道了。'],["Just one line tonight. I'm here.",'今晚只有一句：我在。','遠遠的，有一隻羊叫了一聲。\n\n時間抓得剛剛好。'],['It was a long day. See you tomorrow.','今天好長。明天見。','山路上，一輛車慢慢開過。\n\n經過塔下的時候，\n車燈閃了兩下。'],['No show tonight. Only good night.','今晚沒有節目，只有晚安。','一隻貓頭鷹停在塔頂。\n\n牠聽完了，才飛走。'],["I'm still here. Sleep well, everyone.",'我還在。大家好好睡。','很遠的一扇窗，\n比平常晚了一點才關燈。'],['My day was heavy. Now I can rest.','今天很沉重。現在可以休息了。','風從窗縫吹進來。\n\n黑貓換了一邊，繼續睡。'],['One line is enough. Good night.','一句就夠了。晚安。','你關掉機器，\n才發現桌上有一杯熱茶。\n\n不知道是誰放的。']];
function quick(){click();run++;const q=QUICK[new Date().getDate()%QUICK.length];document.body.classList.remove('home');hush();clear();$('day').textContent='只報個平安';look('st-ready',600,300,1.35);narr('你沒有開大燈。\n\n今晚不用準備什麼。\n說一句，就可以回去睡了。');
 const b=btn('按下播出鍵',()=>{clear();click();look('st-live',600,333,1.35,{live:1});add(el('p','s','這一句，自己說。小聲也可以。'));tell(['你',q[0],q[1]]);const c=btn('我說完了',()=>{hush();clear();click();S.quiet=today();save();look('valley',600,450,1);narr(q[2]);const e=btn('關燈，晚安',()=>{click();home()});add(el('p','s','故事停在原來的地方，等你有力氣再來。'),e);focus(e)});add(c);focus(c)});add(b);focus(b)}
// 節目冊：聽以前的錄音，或再玩一次
async function book(){click();const id=++run;clear();document.body.classList.add('book');add(el('h2','','你的節目冊'));const box=el('div','eps');add(box,btn('闔上節目冊',()=>{click();document.body.classList.remove('book');home()},'go alt'));
 const list=[];for(let n=1;n<=Math.min(S.done,LASTN);n++)list.push([n,'第 '+n+' 晚',await getEp('n'+n)]);const old=await getEp('day1-v2');if(old)list.push([0,'舊版試玩的錄音',old]);if(id!==run)return;
 list.forEach(([n,t,b])=>{const r=el('div','ep'),sp=el('span','',t),wd=n&&S.words&&S.words[n];if(wd)sp.append(el('small','s wd',wd));r.append(sp);if(b)r.append(btn('聽',async x=>{if(x.textContent==='播放中')return;x.textContent='播放中';try{await onRadio(b)}finally{x.textContent='聽'}},'link'));else r.append(el('small','s','沒有錄音'));if(n)r.append(btn('再玩一次',()=>{click();begin(n)},'link'));box.append(r)});
 const nx=S.done+1;if(nx>LASTN)return;box.append(el('h3','','還沒播的晚上'));for(let n=nx;n<=Math.min(nx+3,LASTN);n++){const r=el('div','ep'),half=S.marks&&S.marks[n];r.append(el('span','','第 '+n+' 晚'+(n===nx?'（現在這一晚）':'')));if(half)r.append(btn('從頭開始',()=>{click();delete S.marks[n];begin(n)},'link'));r.append(btn(half?'繼續':n===nx?'開始':'偷看',()=>{click();resume(n)},'link'));box.append(r)}box.append(el('p','s sp','偷看不會影響進度，首頁還是會等你播完第 '+nx+' 晚。'))}
function show(){if(!nights[S.n])return home();document.body.classList.remove('tall','home','enter','book');document.body.classList.toggle('pack',S.n<3);steps=nights[S.n];if(!(S.i>=0&&S.i<steps.length))S.i=0;run++;hush();clear();$('day').textContent='第 '+S.n+' 晚';document.title='回聲旅社｜第 '+S.n+' 晚';steps[S.i]();ahead()}
// ---------- 設定：課程連結、名字、音樂、聲音 ----------
const fixUrl=t=>{t=t.trim();if(!t)return '';if(!/^[a-z][a-z0-9+.-]*:/i.test(t))t='https://'+t;try{const u=new URL(t);return /^https?:$/.test(u.protocol)&&/\./.test(u.hostname)?u.href:null}catch(e){return null}};
const wipe=async(keys)=>{try{await dbDo('readwrite',s=>keys?keys.map(k=>s.delete(k)).pop():s.clear());return true}catch(e){return!Object.keys(S.eps||{}).length}};
async function redoLast(){const n=S.done;if(!n||!await wipe(['n'+n]))return false;S.done=n-1;for(const k of['eps','words','marks'])if(S[k])delete S[k][n];S.last='';S.quiet='';return true}
async function resetAll(){if(!await wipe())return false;S={v:7,n:0,i:0,seen:[],done:0,eps:{},url:S.url,mute:S.mute,nomusic:S.nomusic};return true}
function askClear(title,text,yes,act){const d=$('dlg');d.replaceChildren();const h=el('h2','',title),m=el('p','err'),shut=()=>{d.close();settings()};h.id='dlgt';m.setAttribute('aria-live','polite');const no=btn('先不要，留著',shut),ok=btn(yes,async()=>{if(ok.disabled)return;ok.disabled=no.disabled=true;if(recStop)recStop();if(await act()){save();d.close();document.body.classList.remove('book');home()}else{ok.disabled=no.disabled=false;m.textContent='沒有清成功，記錄都還在。請再試一次。'}},'go alt warn');d.append(h,el('p','ask',text),m,ok,no);no.focus({preventScroll:true});d.scrollTop=0}
function settings(){const d=$('dlg');if(d.open)return;d.replaceChildren();const h=el('h2','','設定');h.id='dlgt';
 const l=el('label','','英文課的連結'),i=el('input'),m=el('p','err');i.id='curl';l.htmlFor='curl';i.type='url';i.inputMode='url';i.autocapitalize='off';i.placeholder='貼上課程網址';i.value=S.url||COURSE;m.setAttribute('aria-live','polite');
 const put=()=>{const c=$('course');if(c)c.href=S.url||COURSE};
 const keep=()=>{const u=fixUrl(i.value);if(u===null){m.textContent='這個網址好像不完整，再檢查一下。';return false}S.url=u===COURSE?'':u;save();put();m.textContent='';return true};
 const def=btn('改回原本的課程',()=>{i.value=COURSE;keep()},'link');i.oninput=()=>{m.textContent=''};
 const nl=el('label','','你的名字'),n=el('input');n.id='cname';nl.htmlFor='cname';n.type='text';n.maxLength=20;n.value=S.name||'';n.placeholder='第 7 晚會問你，也可以先不填';
 const row=(t,k,after)=>{const r=el('div','row'),b=btn('',()=>{S[k]=!S[k];save();up();after()},'tg'),up=()=>{b.textContent=S[k]?'關':'開';b.setAttribute('aria-pressed',!S[k]);b.setAttribute('aria-label',t+(S[k]?'：關':'：開'))};up();r.append(el('span','',t),b);return r};
 const again=()=>{const b=el('div','again'),n=S.done;b.append(el('p','lb','重新來過'));const any=n||Object.keys(S.eps||{}).length||Object.keys(S.marks||{}).length||S.n;if(!any){b.append(el('p','s hint','還沒有記錄可以清。'));return b}
  if(n)b.append(btn('重上第 '+n+' 晚',()=>askClear('重上第 '+n+' 晚？','會清掉第 '+n+' 晚的錄音，還有你那晚帶回來的句子，首頁回到第 '+n+' 晚。\n\n其他晚上都會留著。\n清掉以後，找不回來。','清掉，重上第 '+n+' 晚',redoLast),'go alt'));
  b.append(btn('全部清空，從頭開始',()=>askClear('全部清空？',(n?'會清掉 '+n+' 晚的進度、':'會清掉目前的進度、')+'所有錄音、你帶回來的句子和你的名字，回到第 1 晚。\n\n課程連結和聲音設定會留著。\n清掉以後，找不回來。','清空，從第 1 晚開始',resetAll),'go alt'));return b};
 const close=btn('存好，回到旅社',()=>{if(!keep()){i.focus();return}const v=n.value.trim();if(v||S.name)S.name=v;save();d.close()});
 d.append(h,l,i,m,el('p','s hint','貼上你正在看的那一段，每一晚就會直接打開它，不用從頭找。'),def,nl,n,row('背景音樂','nomusic',()=>{audio();if(bg)bg.gain.value=S.nomusic?0:1;music()}),row('說話和音效','mute',()=>{if(S.mute&&window.speechSynthesis)speechSynthesis.cancel();audio();if(master)master.gain.value=S.mute?0:1}),again(),el('p','s hint','你的錄音和進度只存在這支手機的瀏覽器裡，不會上傳。清除瀏覽器資料，它們也會不見。'),close);d.showModal();close.focus({preventScroll:true})}
$('back').onclick=leave;$('set').onclick=()=>{audio();settings()};
// 從課程頁按上一頁回來時，馬上接著往下走
addEventListener('pageshow',e=>{if(e.persisted&&S.n&&S.went&&steps[S.i].klass)show()});
if(window.speechSynthesis)speechSynthesis.getVoices();if(S.n)preload(S.n);show();
new MutationObserver(()=>{const b=document.body,p=$('panel');b.classList.remove('dense');if(!b.classList.contains('home')&&!b.classList.contains('book')&&!document.querySelector('.log')&&p.scrollHeight>p.clientHeight+2)b.classList.add('dense')}).observe($('body'),{childList:true});
