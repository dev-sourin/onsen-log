// 湯めぐりログ（Web版）
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import * as CFG from "./config.js";
const { SUPABASE_URL, SUPABASE_ANON_KEY } = CFG;
const GOOGLE_CLIENT_ID = (CFG.GOOGLE_CLIENT_ID || "").trim();
// 新しい版が出ていたら、ブラウザが覚えている古いファイルを捨てて読み込み直す
const APP_V="202612300057";
async function checkVersion(force){try{
  const v=(await (await fetch("version.txt",{cache:"no-store"})).text()).trim();
  if(!v||v===APP_V||(!force&&sessionStorage.getItem("v-tried")===v))return false;
  sessionStorage.setItem("v-tried",v);
  await fetch(location.pathname,{cache:"reload"});location.reload();return true;
}catch(e){return false}}
checkVersion();

const PREFS="北海道 青森 岩手 宮城 秋田 山形 福島 茨城 栃木 群馬 埼玉 千葉 東京 神奈川 新潟 富山 石川 福井 山梨 長野 岐阜 静岡 愛知 三重 滋賀 京都 大阪 兵庫 奈良 和歌山 鳥取 島根 岡山 広島 山口 徳島 香川 愛媛 高知 福岡 佐賀 長崎 熊本 大分 宮崎 鹿児島 沖縄".split(" ");
const SP=[["単純温泉","#7fc4e6"],["塩化物泉","#4f93d6"],["炭酸水素塩泉","#8fd3a6"],["硫酸塩泉","#bd9be3"],["二酸化炭素泉","#a9e3f0"],["含鉄泉","#d98a5b"],["酸性泉","#f07a66"],["含よう素泉","#c9a96b"],["硫黄泉","#f0d354"],["放射能泉","#9aa6f0"]];
const SC=Object.fromEntries(SP);
// 主な温泉地の基本情報（温泉地内で源泉ごとに異なるため目安）
const D=[
["草津温泉","くさつ","群馬","KSZ",["酸性泉","硫黄泉"],"約50〜95","約2"],
["万座温泉","まんざ","群馬","MNZ",["酸性泉","硫黄泉"],"約75〜90","約2.5"],
["伊香保温泉","いかほ","群馬","IKH",["硫酸塩泉","含鉄泉","単純温泉"],"約44","6.4"],
["四万温泉","しま","群馬","SMA",["塩化物泉","硫酸塩泉"],"約54〜82","約6.6〜7.8"],
["法師温泉","ほうし","群馬","HSI",["硫酸塩泉"],"約41〜43","約7.1〜8.2"],
["宝川温泉","たからがわ","群馬","TKG",["単純温泉"],"約37〜70","約8"],
["箱根温泉","はこね","神奈川","HKN",["単純温泉","塩化物泉","硫酸塩泉","酸性泉","硫黄泉"],"",""],
["湯河原温泉","ゆがわら","神奈川","YGW",["塩化物泉","硫酸塩泉"],"",""],
["熱海温泉","あたみ","静岡","ATM",["塩化物泉","硫酸塩泉"],"",""],
["修善寺温泉","しゅぜんじ","静岡","SZJ",["単純温泉"],"",""],
["鬼怒川温泉","きぬがわ","栃木","KNG",["単純温泉"],"",""],
["那須湯本温泉","なすゆもと","栃木","NSU",["酸性泉","硫黄泉"],"約68","約2.5"],
["日光湯元温泉","にっこうゆもと","栃木","YMT",["硫黄泉"],"",""],
["石和温泉","いさわ","山梨","ISW",["単純温泉"],"",""],
["増富ラジウム温泉","ますとみ","山梨","MTM",["放射能泉"],"",""],
["野沢温泉","のざわ","長野","NZW",["硫黄泉"],"",""],
["渋温泉","しぶ","長野","SBU",["単純温泉","塩化物泉","硫酸塩泉"],"",""],
["下呂温泉","げろ","岐阜","GER",["単純温泉"],"約84（最高）","約9"],
["和倉温泉","わくら","石川","WKR",["塩化物泉"],"約90",""],
["山中温泉","やまなか","石川","YMN",["硫酸塩泉"],"",""],
["登別温泉","のぼりべつ","北海道","NBT",["硫黄泉","酸性泉","塩化物泉","含鉄泉"],"",""],
["定山渓温泉","じょうざんけい","北海道","JZK",["塩化物泉"],"",""],
["酸ヶ湯温泉","すかゆ","青森","SKY",["酸性泉","硫黄泉"],"",""],
["乳頭温泉郷","にゅうとう","秋田","NYT",["硫黄泉","単純温泉","炭酸水素塩泉"],"",""],
["玉川温泉","たまがわ","秋田","TMG",["酸性泉"],"約98","約1.2"],
["秋保温泉","あきう","宮城","AKU",["塩化物泉"],"",""],
["鳴子温泉","なるこ","宮城","NRK",["硫黄泉","炭酸水素塩泉","塩化物泉","硫酸塩泉","単純温泉","酸性泉"],"",""],
["銀山温泉","ぎんざん","山形","GZN",["塩化物泉","硫酸塩泉"],"",""],
["蔵王温泉","ざおう","山形","ZAO",["酸性泉","硫黄泉"],"","約1.4〜1.9"],
["有馬温泉","ありま","兵庫","ARM",["塩化物泉","含鉄泉","二酸化炭素泉","放射能泉"],"約90〜100（金泉）",""],
["城崎温泉","きのさき","兵庫","KNS",["塩化物泉"],"約59","7.3"],
["白浜温泉","しらはま","和歌山","SRH",["塩化物泉","炭酸水素塩泉"],"約70〜78","約7.3〜7.9"],
["湯の峰温泉","ゆのみね","和歌山","YNM",["炭酸水素塩泉","硫黄泉"],"",""],
["三朝温泉","みささ","鳥取","MSA",["放射能泉"],"",""],
["道後温泉","どうご","愛媛","DGO",["単純温泉"],"約44〜48","9.1"],
["別府温泉","べっぷ","大分","BPU",["単純温泉","塩化物泉","炭酸水素塩泉","硫酸塩泉","二酸化炭素泉","含鉄泉","酸性泉","硫黄泉"],"",""],
["由布院温泉","ゆふいん","大分","YFN",["単純温泉"],"",""],
["長湯温泉","ながゆ","大分","NGY",["二酸化炭素泉","炭酸水素塩泉"],"",""],
["嬉野温泉","うれしの","佐賀","URS",["炭酸水素塩泉"],"約85〜95",""],
["雲仙温泉","うんぜん","長崎","UNZ",["酸性泉","硫黄泉"],"",""],
["黒川温泉","くろかわ","熊本","KRK",["硫黄泉","塩化物泉","単純温泉","炭酸水素塩泉"],"",""],
["指宿温泉","いぶすき","鹿児島","IBS",["塩化物泉"],"",""],
["霧島温泉","きりしま","鹿児島","KRS",["硫黄泉"],"",""]
].map(([n,k,p,c,s,t,ph])=>({n,k,p,c,s,t,ph}));
// 温泉街のおおよその位置
const LL={KSZ:[36.623,138.596],MNZ:[36.637,138.507],IKH:[36.497,138.918],SMA:[36.687,138.791],HSI:[36.749,138.843],TKG:[36.857,139.005],HKN:[35.233,139.105],YGW:[35.145,139.073],ATM:[35.097,139.077],SZJ:[34.970,138.927],KNG:[36.825,139.712],NSU:[37.090,139.966],YMT:[36.800,139.423],ISW:[35.652,138.630],MTM:[35.866,138.542],NZW:[36.922,138.447],SBU:[36.732,138.432],GER:[35.808,137.243],WKR:[37.090,136.918],YMN:[36.248,136.374],NBT:[42.497,141.144],JZK:[42.965,141.164],SKY:[40.647,140.851],NYT:[39.803,140.807],TMG:[39.961,140.725],AKU:[38.227,140.718],NRK:[38.744,140.719],GZN:[38.570,140.528],ZAO:[38.167,140.397],ARM:[34.798,135.248],KNS:[35.627,134.810],SRH:[33.680,135.348],YNM:[33.823,135.749],MSA:[35.410,133.862],DGO:[33.852,132.786],BPU:[33.285,131.491],YFN:[33.263,131.357],NGY:[33.067,131.379],URS:[33.100,129.990],UNZ:[32.745,130.262],KRK:[33.078,131.142],IBS:[31.236,130.645],KRS:[31.882,130.812]};
D.forEach(o=>{const g=LL[o.c];if(g){o.la=g[0];o.lo=g[1]}});


const $=i=>document.getElementById(i);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const fmtMD=d=>{const p=String(d).split("-");return `${+p[1]}/${+p[2]}`};
const num=s=>{const m=String(s??"").match(/-?\d+(\.\d+)?/);return m?parseFloat(m[0]):null};
const str=v=>v==null?"":String(v).trim();


let sb=null,me=null,profile=null;
let who=null,fv=[],fAll=null,pt="ana",board=[];
let visits=[],isDemo=false,year="all",tab="log",editId=null,selSp=new Set(),rate=0,geo=null,shared=[];
function toast(t){const e=document.createElement("div");e.className="toast";e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2600)}

// ---- data
const fromRow=r=>({id:r.id,date:r.date,name:r.name,pref:r.pref||"",code:r.code||"",fac:r.fac||"",sp:r.sp||[],temp:r.temp||"",ph:r.ph||"",min:r.min??"",rate:r.rate||0,memo:r.memo||"",spName:r.sp_name||"",src:r.src||"",addr:r.addr||"",lat:r.lat,lng:r.lng,ana:r.analysis||{},others:Array.isArray(r.others)?r.others:[]});
const toRow=x=>({date:x.date,name:x.name,pref:x.pref||null,code:x.code||null,fac:x.fac||null,sp:x.sp,temp:x.temp||null,ph:x.ph||null,min:x.min===""?null:parseInt(x.min)||null,rate:x.rate||null,memo:x.memo||null,sp_name:x.spName||null,src:x.src||null,addr:x.addr||null,lat:x.lat??null,lng:x.lng??null,analysis:x.ana||{},others:x.others||[],updated_at:new Date().toISOString()});
// ---- ログインしていない人（お試し）：記録はこのブラウザ（localStorage）にだけ保存する
const GKEY="guest-visits";
const guest=()=>!me;
function gLoad(){try{return JSON.parse(localStorage.getItem(GKEY)||"[]")}catch(e){return[]}}
function gStore(){try{localStorage.setItem(GKEY,JSON.stringify(visits))}catch(e){toast("ブラウザに保存できませんでした")}}
const gid=()=>"local-"+(crypto.randomUUID?crypto.randomUUID():Date.now()+"-"+Math.random().toString(16).slice(2));
function enterGuest(){
  $("login").hidden=true;$("app").hidden=false;
  visits=gLoad();loading=false;render();hideSplash();guestUI();loadCodes(visits.map(x=>x.name));
  setupGoogleButton().catch(()=>{});
}
function guestUI(){$("gBar").hidden=!(guest()&&visits.length)}
// ログイン画面を、アプリの上に重ねて出す（「あとで」で閉じられる）
function askLogin(msg){
  $("lMsg").textContent=msg;$("lErr").textContent="";
  $("login").classList.add("over");$("lLater").hidden=false;$("login").hidden=false;
  $("shForm").classList.remove("open");closeDet();
}
$("lLater").onclick=()=>{$("login").hidden=true;localStorage.setItem("login-later",Date.now())};
const SAVE_MSG="記録をなくさないように、Googleでログインしましょう。このブラウザに保存した記録は、そのままアカウントに移ります。";
$("gBarBtn").onclick=()=>askLogin(SAVE_MSG);
$("sLogin").onclick=()=>askLogin(SAVE_MSG);
// ログインしたら、ブラウザに保存していた記録をアカウントに移す
async function migrateGuest(){
  const list=gLoad();if(!list.length)return;
  const {error}=await sb.from("visits").insert(list.map(toRow));
  if(error){toast("ブラウザの記録を移せませんでした。もう一度ログインし直してください");return}
  localStorage.removeItem(GKEY);toast(`ブラウザの記録${list.length}件をアカウントに保存しました`);
}
// ---- 起動時のパスポート（スタンプが押されていく。データが届くまで出し、最低1.9秒は見せる）
const T0=performance.now();let splashOut;const splashDone=new Promise(r=>splashOut=r);
function hideSplash(){
  const sp=$("splash");if(!sp){splashOut();return}
  if(sp.dataset.h)return;sp.dataset.h="1";
  setTimeout(()=>{sp.classList.add("out");splashOut();setTimeout(()=>sp.remove(),500)},Math.max(0,2500-(performance.now()-T0)));
}
// ---- 読み込み中（自分の記録・フレンドの記録を取りに行っている間は、0ではなく読み込み中の形を出す）
let loading=false;
const RM=matchMedia("(prefers-reduced-motion: reduce)");
let heroPrev=null,heroAnim=0;
const fmtN=(n,d)=>d?n.toFixed(d):String(Math.round(n));
function countHero(vals){
  const els=[$("bigN"),...$("kp").querySelectorAll(".cu")];
  const from=heroPrev||vals.map(()=>0),id=++heroAnim;heroPrev=vals.map(v=>v[0]);
  const set=k=>els.forEach((e,i)=>{const[to,d]=vals[i],f=from[i];e.textContent=fmtN(f+(to-f)*k,d)});
  if(RM.matches||vals.every((v,i)=>v[0]===from[i])){set(1);return}
  set(0);
  splashDone.then(()=>{const t0=performance.now(),D=800;
    const step=t=>{if(id!==heroAnim)return;const k=Math.min(1,(t-t0)/D);set(1-Math.pow(1-k,3));if(k<1)requestAnimationFrame(step)};
    requestAnimationFrame(step)});
}
const SK=(w,h=1)=>`<i class="sk" style="width:${w};height:${h}em"></i>`;
function drawLoading(){
  heroPrev=null;heroAnim++;
  $("hero").classList.add("ld");$("yrs").innerHTML="";$("lbar").hidden=true;$("lFil").hidden=true;$("lCount").hidden=true;
  $("bigN").innerHTML=SK("1.1em",.85);
  $("kp").innerHTML=["温泉地","都道府県","泉質","入浴時間"].map(l=>`<div><b>${SK("2em",.9)}</b><small>${l}</small></div>`).join("");
  $("list").innerHTML=`<p class="mh">${SK("6em")}</p>`+[0,1,2].map(()=>`<div class="sk-card"><i class="sk sq"></i><div>${SK("60%")}${SK("40%",.8)}${SK("75%",.8)}</div></div>`).join("");
  $("pass").innerHTML=`<div class="pan">${SK("8em",1.2)}<div class="sk-grid">${"<i class='sk'></i>".repeat(6)}</div></div><div class="pan">${SK("10em",1.2)}${SK("100%",4)}</div>`;
}
async function loadVisits(quiet){
  if(!quiet){loading=true;render()}
  const {data,error}=await sb.from("visits").select("*").order("date",{ascending:false});
  loading=false;
  if(error){toast("記録を読み込めませんでした");render();hideSplash();return}
  visits=data.map(fromRow);render();hideSplash();loadCodes(visits.map(x=>x.name));
  loadLikes(visits.slice(0,500).map(x=>x.id)).then(()=>{if(!who)render()});loadNotifs();
}

function shown(){isDemo=!!who;return (who?fv:visits).slice().sort((a,b)=>b.date.localeCompare(a.date))}
function inYear(v){return year==="all"?v:v.filter(x=>x.date.startsWith(year))}
// いちばん高い（dir=1）・低い（dir=-1）値と、それがどの記録・どの源泉かを返す
function ext(v,k,dir){let r=null;
  for(const x of v)for(const o of[null,...(x.others||[])]){const n=num(o?o[k]:x[k]);if(n==null)continue;if(!r||(dir>0?n>r.val:n<r.val))r={x,o,val:n}}
  return r}
// 1本目とほかの源泉をまとめた値（源泉温度・pHの集計用）
const allOf=(v,k)=>v.flatMap(x=>[x[k],...(x.others||[]).map(o=>o[k])]).map(num).filter(x=>x!=null);
function stats(v){
  const pr=new Set(v.map(x=>x.pref).filter(Boolean)),sp=new Set(v.flatMap(x=>x.sp||[])),on=new Set(v.map(x=>x.name));
  const mins=v.reduce((a,x)=>a+(+x.min||0),0);
  const temps=allOf(v,"temp"),phs=allOf(v,"ph");
  return{n:v.length,on:on.size,pr,sp,mins,tmax:temps.length?Math.max(...temps):null,phmin:phs.length?Math.min(...phs):null,phmax:phs.length?Math.max(...phs):null};
}

function render(){
  $("bigL").textContent=who?`回の入湯（${who.name}さん）`:"回の入湯";$("tAdd").hidden=!!who;
  if(loading){drawLoading();drawWho();return}
  $("hero").classList.remove("ld");
  if(tab==="pass"&&pt==="stp")drawStamps();
  const all=shown(),v=inYear(all),s=stats(v);
  const yrs=[...new Set(all.map(x=>x.date.slice(0,4)))].sort().reverse();
  if(year!=="all"&&!yrs.includes(year))year="all";
  $("yrs").innerHTML=[["all","全期間"],...yrs.map(y=>[y,y])].map(([k,l])=>`<button data-y="${k}" aria-pressed="${k===year}" class="n">${l}</button>`).join("");
  const hrs=Math.round(s.mins/6)/10;
  $("kp").innerHTML=[[`<span class="cu"></span>`,"温泉地"],[`<span class="cu"></span><small>/47</small>`,"都道府県"],[`<span class="cu"></span><small>/10</small>`,"泉質"],[`<span class="cu"></span><small>h</small>`,"入浴時間"]].map(([a,b])=>`<div><b class="n">${a}</b><small>${b}</small></div>`).join("");
  countHero([[s.n,0],[s.on,0],[s.pr.size,0],[s.sp.size,0],[hrs,hrs%1?1:0]]);
  $("demo").hidden=true;$("tAdd").hidden=!!who;$("bigL").textContent=who?`回の入湯（${who.name}さん）`:"回の入湯";drawWho();if(tab==="map")drawMap();
  if(who&&!v.length&&!all.length){$("list").innerHTML=`<p class="empty">${esc(who.name)}さんの記録はまだないか、公開されていません</p>`}
  else if(!v.length){$("list").innerHTML=all.length?`<p class="empty">この期間の記録はまだありません</p>`:`<div class="empty first"><p><b>最初の入湯を記録しよう</b></p><p>温泉名を入れると泉質が入ります。施設の分析書を撮ると、pHや源泉温度も自動で入ります。</p><button class="save" id="firstAdd" type="button">記録する</button></div>`}
  else drawList(v);
  $("lbar").hidden=!v.length&&!LF.on();
  drawPass(v,s,all);
}
// ---- パスポート（分析）
// ---- ログの並び替え・絞り込み
const LS_SORT="log-sort";
let lSort=localStorage.getItem(LS_SORT)||"new";
const LF={reg:"",spq:"",sea:"",tc:"",phc:"",q:"",on(){return!!(this.reg||this.spq||this.sea||this.tc||this.phc||this.q)}};
const kana=t=>String(t||"").normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
const regOf=x=>{const i=PREFS.indexOf(x.pref);return i<0?null:REG.findIndex(r=>i>=r[1]&&i<r[2])};
const tempOf=(x,hi)=>{const a=[x.temp,...(x.others||[]).map(o=>o.temp)].map(num).filter(n=>n!=null);return a.length?(hi?Math.max(...a):Math.min(...a)):null};
const phOf=(x,hi)=>{const a=[x.ph,...(x.others||[]).map(o=>o.ph)].map(num).filter(n=>n!=null);return a.length?(hi?Math.max(...a):Math.min(...a)):null};
const SEA={spring:[3,4,5],summer:[6,7,8],autumn:[9,10,11],winter:[12,1,2]};
function lfilter(v){
  const qs=kana(LF.q).split(/\s+/).filter(Boolean);
  return v.filter(x=>{
    if(qs.length){const t=kana([x.name,x.fac,x.pref,x.code,codes[nkey(x.name)],x.memo,x.src,x.spName,...(x.sp||[]),...(x.others||[]).flatMap(o=>[o.source,o.spring_name,...(o.springs||[])])].filter(Boolean).join(" "));if(!qs.every(q=>t.includes(q)))return false}
    if(LF.reg!==""&&regOf(x)!==+LF.reg)return false;
    if(LF.spq&&!(x.sp||[]).concat(...(x.others||[]).map(o=>o.springs||[])).includes(LF.spq))return false;
    if(LF.sea&&!SEA[LF.sea].includes(+x.date.slice(5,7)))return false;
    if(LF.tc){const t=tempOf(x,true);if(LF.tc==="none"?t!=null:(t==null||!TC[+LF.tc][2](t)))return false}
    if(LF.phc){const p=phOf(x,false);if(LF.phc==="none"?p!=null:(p==null||!PHC[+LF.phc][2](p)))return false}
    return true});
}
function drawList(v0){
  const v=lfilter(v0);let h="";
  $("lCount").hidden=!LF.on();$("lCount").textContent=`${v0.length}件のうち ${v.length}件`;
  const n=[LF.reg,LF.spq,LF.sea,LF.tc,LF.phc].filter(Boolean).length;$("lFn").hidden=!n;$("lFn").textContent=n;
  if(!v.length){$("list").innerHTML='<p class="empty">条件に合う記録はありません</p>';return}
  const groups=(keyOf,label,order)=>{const m=new Map();for(const x of v){for(const k of [].concat(keyOf(x))){if(!m.has(k))m.set(k,[]);m.get(k).push(x)}}
    return [...m.entries()].sort((a,b)=>order(a[0],b[0])).map(([k,xs])=>`<p class="mh">${label(k)}<small class="n">${xs.length}</small></p>`+xs.map(card).join("")).join("")};
  const byDate=(a,b)=>b.date.localeCompare(a.date);
  if(lSort==="new"||lSort==="old"){const xs=v.slice().sort((a,b)=>lSort==="new"?byDate(a,b):-byDate(a,b));let last="";
    for(const x of xs){const m=x.date.slice(0,7);if(m!==last){h+=`<p class="mh n">${+m.slice(0,4)}年${+m.slice(5)}月</p>`;last=m}h+=card(x)}}
  else if(lSort==="region"){
    const xs=v.slice().sort((a,b)=>{const ia=PREFS.indexOf(a.pref),ib=PREFS.indexOf(b.pref);return (ia<0?99:ia)-(ib<0?99:ib)||byDate(a,b)});
    // 地方ごと、地方の中は都道府県順（北から）
    const m=new Map();for(const x of xs){const k=regOf(x)??-1;if(!m.has(k))m.set(k,[]);m.get(k).push(x)}
    for(const [k,ys] of [...m.entries()].sort((a,b)=>(a[0]<0?99:a[0])-(b[0]<0?99:b[0]))){h+=`<p class="mh">${k<0?"都道府県が未入力":REG[k][0]}<small class="n">${ys.length}</small></p>`;let lp="";for(const y of ys){if(k>=0&&y.pref!==lp&&REG[k][2]-REG[k][1]>1){h+=`<p class="sh">${esc(y.pref)}</p>`;lp=y.pref}h+=card(y)}}}
  else if(lSort==="spring"){const ORD=SP.map(x=>x[0]);
    h=groups(x=>{const a=[...new Set((x.sp||[]).concat(...(x.others||[]).map(o=>o.springs||[])))];return a.length?a:["未入力"]},
      k=>k==="未入力"?"泉質が未入力":`<i class="mdot" style="background:${SC[k]||"#999"}"></i>${esc(k)}`,(a,b)=>(ORD.indexOf(a)<0?99:ORD.indexOf(a))-(ORD.indexOf(b)<0?99:ORD.indexOf(b)));
    h='<p class="note">泉質が2つ以上ある記録は、それぞれの泉質に出ます。</p>'+h}
  else if(lSort==="tempHi"||lSort==="tempLo"){const hi=lSort==="tempHi";
    const xs=v.slice().sort((a,b)=>{const ta=tempOf(a,hi),tb=tempOf(b,hi);if(ta==null||tb==null)return (ta==null)-(tb==null);return hi?tb-ta:ta-tb});
    let last=null;for(const x of xs){const t=tempOf(x,hi),c=t==null?-1:TC.findIndex(r=>r[2](t));if(c!==last){h+=`<p class="mh">${c<0?"源泉温度が未入力":`${TC[c][0]}<small>${TC[c][1]}</small>`}</p>`;last=c}h+=card(x)}}
  else if(lSort==="phLo"||lSort==="phHi"){const hi=lSort==="phHi";
    const xs=v.slice().sort((a,b)=>{const pa=phOf(a,hi),pb=phOf(b,hi);if(pa==null||pb==null)return (pa==null)-(pb==null);return hi?pb-pa:pa-pb});
    let last=null;for(const x of xs){const p=phOf(x,hi),c=p==null?-1:PHC.findIndex(r=>r[2](p));if(c!==last){h+=`<p class="mh">${c<0?"pHが未入力":`<i class="mdot" style="background:${PHC[c][3]}"></i>${PHC[c][0]}<small>${PHC[c][1]}</small>`}</p>`;last=c}h+=card(x)}}
  else if(lSort==="rate"){const xs=v.slice().sort((a,b)=>(+b.rate||0)-(+a.rate||0)||byDate(a,b));
    let last=null;for(const x of xs){const r=+x.rate||0;if(r!==last){h+=`<p class="mh">${r?"★".repeat(r):"評価なし"}</p>`;last=r}h+=card(x)}}
  $("list").innerHTML=h;
}
function fillLF(){
  $("lSort").value=lSort;
  $("fReg").innerHTML='<option value="">すべて</option>'+REG.map((r,i)=>`<option value="${i}">${r[0]}</option>`).join("");
  $("fSpq").innerHTML='<option value="">すべて</option>'+SP.map(([k])=>`<option>${k}</option>`).join("");
  $("fTc").innerHTML='<option value="">すべて</option>'+TC.map((r,i)=>`<option value="${i}">${r[0]}（${r[1]}）</option>`).join("")+'<option value="none">未入力</option>';
  $("fPhc").innerHTML='<option value="">すべて</option>'+PHC.map((r,i)=>`<option value="${i}">${r[0]}（${r[1]}）</option>`).join("")+'<option value="none">未入力</option>';
}
$("lSbtn").onclick=()=>{const o=$("lSrch").hidden;$("lSrch").hidden=!o;$("lSbtn").setAttribute("aria-expanded",String(o));if(o)$("lQ").focus();else if(LF.q){LF.q="";$("lQ").value="";render()}};
$("lQ").oninput=e=>{LF.q=e.target.value.trim();render()};
$("lQ").onkeydown=e=>{if(e.key==="Enter")e.target.blur()};
$("lQx").onclick=()=>{$("lSrch").hidden=true;$("lSbtn").setAttribute("aria-expanded","false");if(LF.q){LF.q="";$("lQ").value="";render()}};
$("lSort").onchange=e=>{lSort=e.target.value;localStorage.setItem(LS_SORT,lSort);render()};
$("lFbtn").onclick=()=>{const o=$("lFil").hidden;$("lFil").hidden=!o;$("lFbtn").setAttribute("aria-expanded",String(o))};
[["fReg","reg"],["fSpq","spq"],["fSea","sea"],["fTc","tc"],["fPhc","phc"]].forEach(([id,k])=>{$(id).onchange=e=>{LF[k]=e.target.value;render()}});
$("lClr").onclick=()=>{for(const k of ["reg","spq","sea","tc","phc"])LF[k]="";["fReg","fSpq","fSea","fTc","fPhc"].forEach(id=>$(id).value="");render()};
const REG=[["北海道",0,1],["東北",1,7],["関東",7,14],["中部",14,23],["近畿",23,30],["中国",30,35],["四国",35,39],["九州・沖縄",39,47]];
const PHC=[["酸性","pH3未満",x=>x<3,"#f07a66"],["弱酸性","3〜6",x=>x>=3&&x<6,"#f0a35e"],["中性","6〜7.5",x=>x>=6&&x<7.5,"#8fd3a6"],["弱アルカリ性","7.5〜8.5",x=>x>=7.5&&x<8.5,"#7fc4e6"],["アルカリ性","8.5以上",x=>x>=8.5,"#4f93d6"]];
const TC=[["冷鉱泉","25℃未満",x=>x<25],["低温泉","25〜34℃",x=>x>=25&&x<34],["温泉","34〜42℃",x=>x>=34&&x<42],["高温泉","42℃以上",x=>x>=42]];
const WD="日月火水木金土";
function hbars(rows,unit=""){const mx=Math.max(1,...rows.map(r=>r[1]));return `<div class="rank">${rows.map(([l,n,c,sub])=>`<div><span>${esc(l)}${sub?`<small> ${esc(sub)}</small>`:""}</span><i style="width:${n/mx*100}%;${c?"background:"+c:""}"></i><b class="n">${n}${unit}</b></div>`).join("")}</div>`}
function drawPass(v,s,all){
  $("pShare").hidden=!!who||!v.length;$("pShareL").textContent=year==="all"?"これまでのまとめをストーリーで共有":`${year}年のまとめをストーリーで共有`;
  $("pShare").onclick=()=>openStory(()=>storyYear(v,year==="all"?"これまでの湯めぐり":`${year}年の湯めぐり`),`yumeguri-${year==="all"?"all":year}.png`,"湯めぐりのまとめ");
  const name=who?`${esc(who.name)}さん`:"あなた";
  if(!v.length){$("pass").innerHTML=`<div class="pan"><h3>${who?name+"のパスポート":"パスポート"}</h3><p class="s">${who?"まだ記録がないか、公開されていません。":"記録を追加すると、ここに分析が出ます。"}</p></div>`;return}
  const by=(f)=>{const m={};v.forEach(x=>{const k=f(x);if(k!=null&&k!=="")(m[k]=m[k]||[]).push(x)});return m};
  const facs=new Set(v.map(x=>x.fac&&x.name+"|"+x.fac).filter(Boolean));
  const rated=v.filter(x=>+x.rate>0),avgR=rated.length?(rated.reduce((a,x)=>a+ +x.rate,0)/rated.length).toFixed(1):null;
  const temps=allOf(v,"temp"),phs=allOf(v,"ph");
  const avgT=temps.length?(temps.reduce((a,b)=>a+b,0)/temps.length).toFixed(1):null;
  const dates=v.map(x=>x.date).sort(),first=dates[0],last=dates[dates.length-1];
  const days=Math.round((Date.now()-new Date(last+"T00:00:00+09:00"))/864e5);
  const byMonth=by(x=>x.date.slice(0,7)),bestM=Object.entries(byMonth).sort((a,b)=>b[1].length-a[1].length)[0];
  const withAna=v.filter(x=>x.ana&&Object.keys(x.ana).some(k=>x.ana[k]&&(!Array.isArray(x.ana[k])||x.ana[k].length))).length;
  // 泉質
  const cnt={};v.forEach(x=>(x.sp||[]).forEach(k=>cnt[k]=(cnt[k]||0)+1));
  // よく行く温泉地・評価の高い温泉
  const top=Object.entries(by(x=>x.name)).map(([k,l])=>[k,l.length,l.filter(x=>+x.rate).reduce((a,x)=>a+ +x.rate,0)/Math.max(1,l.filter(x=>+x.rate).length)]).sort((a,b)=>b[1]-a[1]||b[2]-a[2]).slice(0,5);
  const best=Object.entries(by(x=>x.fac?x.name+"・"+x.fac:x.name)).map(([k,l])=>{const r=l.filter(x=>+x.rate);return[k,r.length?r.reduce((a,x)=>a+ +x.rate,0)/r.length:0,l.length]}).filter(r=>r[1]>0).sort((a,b)=>b[1]-a[1]||b[2]-a[2]).slice(0,5);
  // 分布
  const phRows=PHC.map(([l,sub,f,c])=>[l,phs.filter(f).length,c,sub]);
  const tRows=TC.map(([l,sub,f])=>[l,temps.filter(f).length,"#e8543a",sub]);
  const months=Array(12).fill(0);v.forEach(x=>months[+x.date.slice(5,7)-1]++);const mm=Math.max(1,...months);
  const wd=Array(7).fill(0);v.forEach(x=>wd[new Date(x.date+"T12:00:00+09:00").getDay()]++);
  const yrs=Object.entries(by(x=>x.date.slice(0,4))).sort();
  const regs=REG.map(([l,a,b])=>{const ps=PREFS.slice(a,b);return[l,ps.filter(p=>s.pr.has(p)).length,ps.length]});
  const box=(a,b)=>`<div><b class="n">${a}</b><small>${b}</small></div>`;
  // 記録ごとに、どの温泉・施設（・源泉）の値かを添える
  const where=r=>`${esc(r.x.name)}${r.x.fac?"・"+esc(r.x.fac):""}${r.o?.source?`（${esc(r.o.source)}）`:""}`;
  const recBox=(r,label,fmt,rk)=>r?`<button type="button" class="rb" data-rk="${rk}"><b class="n">${fmt(r.val)}</b><small>${label}</small><span class="rw">${where(r)}</span></button>`:box("—",label);
  const byDate=v.slice().sort((a,b)=>a.date.localeCompare(b.date));
  const firstV=byDate.length?{x:byDate[0]}:null,lastV=byDate.length?{x:byDate[byDate.length-1]}:null;
  const r5=v.filter(x=>+x.rate>0).sort((a,b)=>b.rate-a.rate||b.date.localeCompare(a.date)),best1=r5.length?{x:r5[0]}:null;
  const topName=l=>{const c={};l.forEach(x=>c[x.name]=(c[x.name]||0)+1);const t=Object.entries(c).sort((a,b)=>b[1]-a[1]);return t[0][0]+(t.length>1?` ほか${t.length-1}か所`:"")};
  let h=`<div class="pan ph"><h3>${who?name+"のパスポート":"パスポート"}</h3><p class="s">${year==="all"?"全期間":year+"年"}・${fmtMD(first)}${first.slice(0,4)!==last.slice(0,4)?"（"+first.slice(0,4)+"）":""}〜${fmtMD(last)}</p>
  <div class="rec r6">${box(s.n+"回","入湯")}${box(s.on,"温泉地")}${box(facs.size,"施設")}${box(s.pr.size+"/47","都道府県")}${box(s.sp.size+"/10","泉質")}${box(avgR?"★"+avgR:"—","平均の評価")}</div></div>`;
  if(who){const mine=board.find(r=>r.is_me),p=board.find(r=>r.id===who.id);if(mine&&p)h+=`<div class="pan"><h3>あなたと比べる</h3>${cmpHtml(p,mine,false)}</div>`}
  h+=`<div class="pan"><h3>泉質コレクション</h3><p class="s">環境省の療養泉10分類のうち <b class="n">${s.sp.size}</b> 種類</p>
  <div class="sp">${SP.map(([k,c])=>`<div class="${s.sp.has(k)?"on":""}" style="${s.sp.has(k)?"background:"+c:""}">${k.replace("泉","").replace("温","")}${s.sp.has(k)?`<b class="n">${cnt[k]}</b>`:""}</div>`).join("")}</div>
  ${s.sp.size<10?`<p class="s" style="margin-top:10px">まだの泉質：${SP.filter(([k])=>!s.sp.has(k)).map(([k])=>k).join("・")}</p>`:""}</div>
  <div class="pan"><h3>記録</h3><p class="s">押すと、ほかの温泉も並べたランキングが出ます</p><div class="rec rrec">
  ${recBox(ext(v,"temp",1),"最高の源泉温度",n=>n+"℃","tempHi")}${recBox(ext(v,"temp",-1),"最低の源泉温度",n=>n+"℃","tempLo")}
  ${recBox(ext(v,"ph",-1),"いちばん酸性",n=>"pH "+n,"phLo")}${recBox(ext(v,"ph",1),"いちばんアルカリ性",n=>"pH "+n,"phHi")}
  ${recBox(best1,"いちばん評価が高い",()=>"★"+best1.x.rate,"rate")}${recBox(firstV,firstV?`はじめての入湯（${firstV.x.date.slice(0,4)}年）`:"はじめての入湯",()=>fmtMD(firstV.x.date),"first")}
  ${recBox(lastV,"最後の入湯",()=>days<=0?"今日":days+"日前","last")}${box(bestM?bestM[1].length+"回":"—",bestM?`いちばん入った月（${+bestM[0].slice(0,4)}/${+bestM[0].slice(5)}）<br><span class="rw">${esc(topName(bestM[1]))}</span>`:"いちばん入った月")}</div>
  <p class="s" style="margin-top:10px">分析書の値がある記録：${withAna}件 ／ 源泉温度がある記録：${temps.length}件 ／ pHがある記録：${phs.length}件</p></div>
  <div class="pan"><h3>よく行く温泉地</h3>${hbars(top.map(([k,n])=>[k,n]),"回")}</div>
  ${best.length?`<div class="pan"><h3>評価の高い温泉</h3><div class="rank">${best.map(([k,r,n])=>`<div><span>${esc(k)}</span><i style="width:${r/5*100}%;background:#f6c64f"></i><b class="n">★${r.toFixed(1)}</b></div>`).join("")}</div></div>`:""}
  <div class="pan"><h3>よく入った泉質</h3>${hbars(Object.entries(cnt).sort((a,b)=>b[1]-a[1]).map(([k,n])=>[k,n,SC[k]]),"回")}</div>
  <div class="pan"><h3>液性（pH）の分布</h3><p class="s">pHがわかる${phs.length}件の内訳</p>${phs.length?hbars(phRows,"回"):'<p class="s">pHが入った記録がまだありません</p>'}</div>
  <div class="pan"><h3>源泉温度の分布</h3><p class="s">源泉温度がわかる${temps.length}件の内訳</p>${temps.length?hbars(tRows,"回"):'<p class="s">源泉温度が入った記録がまだありません</p>'}</div>
  <div class="pan"><h3>地方ごとの制覇</h3><div class="rank">${regs.map(([l,n,t])=>`<div><span>${l}</span><i style="width:${n/t*100}%"></i><b class="n">${n}/${t}</b></div>`).join("")}</div></div>
  <div class="pan"><h3>都道府県</h3><p class="s"><b class="n">${s.pr.size}</b> / 47 制覇</p><div class="pf">${PREFS.map(p=>`<div class="${s.pr.has(p)?"on":""}">${p.slice(0,p==="神奈川"||p==="和歌山"||p==="鹿児島"?3:2)}</div>`).join("")}</div></div>
  <div class="pan"><h3>月別の入湯回数</h3><p class="s">${year==="all"?"全期間の合計":year+"年"}</p><div class="bars">${months.map((n,i)=>`<div><span class="n">${n||""}</span><i style="height:${n/mm*90}%"></i><span class="n">${i+1}</span></div>`).join("")}</div></div>
  <div class="pan"><h3>曜日別</h3>${hbars(wd.map((n,i)=>[WD[i]+"曜",n,i===0||i===6?"#e8543a":""]),"回")}</div>
  ${year==="all"&&yrs.length>1?`<div class="pan"><h3>年ごとの入湯回数</h3>${hbars(yrs.map(([y,l])=>[y+"年",l.length]),"回")}</div>`:""}`;
  $("pass").innerHTML=h;
  $("pass").onclick=e=>{const b=e.target.closest(".rb[data-rk]");if(b)openRank(b.dataset.rk,v)};
}
function chips(sp){return `<div class="chips">${(sp||[]).map(k=>`<span class="chip" style="background:${SC[k]||"#ccc"}">${esc(k)}</span>`).join("")}</div>`}
// ---- 温泉地の3文字略号：みんなで共有する台帳（onsen_codes）の値をいつも使う
const nkey=s=>(s||"").normalize("NFKC").replace(/\s+/g,"").replace(/温泉郷?$/,"").toLowerCase();
const codes={},askedCodes=new Set();
D.forEach(d=>{if(d[3])codes[nkey(d[0])]=d[3]});  // 最初から入っている43の温泉地（台帳と同じ）
function codeOf(x){return esc(codes[nkey(x.name)]||x.code||x.name.slice(0,2))}
async function loadCodes(names){
  if(!sb)return;
  const keys=[...new Set(names.filter(Boolean).map(nkey))].filter(k=>k&&!codes[k]);
  for(let i=0;i<keys.length;i+=100){
    const {data}=await sb.from("onsen_codes").select("key,code").in("key",keys.slice(i,i+100));
    (data||[]).forEach(r=>codes[r.key]=r.code);
  }
  // 台帳にまだない温泉地は、AI関数に作ってもらう（ログイン中だけ。ポイントは使わない）
  if(!guest()){
    const miss=[...new Set(names.filter(n=>n&&!codes[nkey(n)]&&!askedCodes.has(nkey(n))))].slice(0,30);
    if(miss.length){miss.forEach(n=>askedCodes.add(nkey(n)));
      try{const r=await callFn("ai",{mode:"codes",names:miss});Object.assign(codes,r?.codes||{})}catch(e){}}
  }
  render();
}
// ログのカードの見た目（設定で選べる：お湯の波／シンプル）
const LS_CS="card-style";
function applyCS(){const v=localStorage.getItem(LS_CS)||"wave";document.body.classList.toggle("cs-simple",v==="simple");
  document.querySelectorAll("#sCard [data-cs]").forEach(b=>b.setAttribute("aria-checked",String(b.dataset.cs===v)))}
$("sCard").onclick=e=>{const b=e.target.closest("[data-cs]");if(!b)return;localStorage.setItem(LS_CS,b.dataset.cs);applyCS()};
applyCS();
// カード上部の「お湯」：泉質の色。泉質が2つ以上ならグラデーション
const springColors=x=>{const sp=[...new Set((x.sp||[]).concat(...(x.others||[]).map(o=>o.springs||[])))].filter(k=>SC[k]);return sp.length?sp.map(k=>SC[k]):null};
// 記録の詳細の背景：泉質の色がにじむ「液体ガラス」（触ると光が動く）
function glass(x){
  const cs=springColors(x)||["#9fe3da","#7fc4e6"];const c=i=>cs[i%cs.length];
  return `<span class="gl" aria-hidden="true" style="--c1:${c(0)};--c2:${c(1)};--c3:${c(2)}"><i class="gb"></i><i class="gf"></i><i class="gs"></i></span>`;
}
function liquid(x){
  const sp=[...new Set((x.sp||[]).concat(...(x.others||[]).map(o=>o.springs||[])))].filter(k=>SC[k]);
  const cs=sp.length?sp.map(k=>SC[k]):["#9fb8b6"];
  const g=cs.length>1?`linear-gradient(90deg,${cs.map((c,i)=>`${c} ${Math.round(i/(cs.length-1)*100)}%`).join(",")})`:`linear-gradient(90deg,${cs[0]},color-mix(in srgb,${cs[0]} 60%,#fff))`;
  return `<span class="liq${sp.length?"":" none"}" style="--g:${g}" aria-hidden="true"><i></i><i></i></span>`;
}
// 液性：pHから決める（なければ分析書の「液性」）
function liqHtml(x){
  const ph=phOf(x,false);let t=liquidOf(ph);
  if(!t){const a=String(x.ana?.liquid||"").replace(/性.*$/,"性");t=["酸性","弱酸性","中性","弱アルカリ性","アルカリ性"].find(k=>a===k)||""}
  if(!t)return"—";const c=PHC.find(r=>r[0]===t)?.[3]||"#999";
  return `<i style="background:${c}"></i>${t}`;
}
function card(x){
  const d=x.date.split("-"),own=x.ownerName&&(!who||who.id!==x.owner)?`<span class="own">${esc(x.ownerName)}</span>`:"";
  return `<button class="tk" data-id="${esc(x.id)}">${liquid(x)}<div class="r1"><span class="code n">${codeOf(x)}</span><div><div class="nm">${esc(x.name)}${own}${likes[x.id]?.n?`<span class="lkc">♨${likes[x.id].n}</span>`:""}${x.others?.length?`<span class="own" style="background:var(--card2);color:var(--mut)">源泉${x.others.length+1}</span>`:""}</div><div class="sub">${esc([x.pref,x.fac].filter(Boolean).join("・"))}</div>${chips(x.sp)}</div></div>
  <div class="r2"><span>日付<b class="n">${d[0]}/${+d[1]}/${+d[2]}</b></span><span>源泉<b class="n">${x.temp?esc(x.temp)+"℃":"—"}</b></span><span>pH<b class="n">${esc(x.ph||"—")}</b></span><span>液性<b class="lq">${liqHtml(x)}</b></span></div></button>`;
}
function heroMode(){document.body.classList.toggle("hero-min",tab==="fr"||(tab==="pass"&&pt!=="ana"))}
function setTab(t){if(t==="fr"&&guest())return askLogin("フレンドと比べるにはログインが必要です。このブラウザに保存した記録は、そのままアカウントに移ります。");tab=t;for(const[k,v,b]of[["log","vLog","tLog"],["map","vMap","tMap"],["fr","vFr","tFr"],["pass","vPass","tPass"]]){$(v).hidden=t!==k;$(b).setAttribute("aria-pressed",t===k)}scrollTo(0,0);document.body.classList.toggle("mp-open",t==="map"&&$("mapPop").classList.contains("open"));if(t==="map")showMap();if(t==="fr"){loadFriends();if(ft==="tl")seenLikes()}heroMode();if(t==="pass")setPT(pt)}
// パスポートの中の「分析」「ポイント」「設定」
function setPT(k){
  pt=k;document.querySelectorAll("#ptabs [data-pt]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.pt===k)));
  $("pass").hidden=k!=="ana";$("pShare").hidden=k!=="ana"||!!who||!shown().length;$("pPts").hidden=k!=="pts";$("pSet").hidden=k!=="set";$("pStp").hidden=k!=="stp";
  // 分析以外は自分のことなので、フレンドを見ていたら自分に戻す
  if(k!=="ana"&&who)setWho(null);
  if(k==="set")fillSet();if(k==="pts")fillPts();if(k==="stp")drawStamps();heroMode();
}
// ---- スタンプ帳：行った温泉地ごとに1つ、泉質の色のインクで押す
const STP_SEEN="stamp-seen";
function inkCol(h,f=.74){const n=parseInt(h.slice(1),16);const c=[n>>16,n>>8&255,n&255].map(v=>Math.round(v*f));return "#"+c.map(v=>v.toString(16).padStart(2,"0")).join("")}
function hashS(t){let h=2166136261;for(const ch of t){h^=ch.codePointAt(0);h=Math.imul(h,16777619)}return h>>>0}
function stampSvg(g,i){
  const id="sp"+i,h=hashS(g.key),shape=h%3,cs=(g.cols.length?g.cols:["#7a9a98","#5f7f86"]).map(c=>inkCol(c));
  const stops=(cs.length>1?cs:[cs[0],inkCol(cs[0],.85)]).map((c,j,a)=>`<stop offset="${(j/(a.length-1)).toFixed(2)}" stop-color="${c}"/>`).join("");
  const code=esc(g.code),nm=esc(g.name.replace(/温泉郷?$/,"")+"温泉"),pf=esc(g.pref||""),dt=g.first.replace(/-/g,".");
  const nmS=Math.min(8,64/Math.max(4,[...nm].length)*1.05).toFixed(1);
  const wide=/[^\x00-\x7f]/.test(g.code),cz=k=>wide?Math.round(k*.8):k;
  if(shape===0){
    const arc=(r,a0,a1,sw)=>{const P=a=>[60+r*Math.cos(a*Math.PI/180),60+r*Math.sin(a*Math.PI/180)].map(v=>v.toFixed(1)).join(" ");return `M${P(a0)}A${r} ${r} 0 0 ${sw} ${P(a1)}`};
    return `<svg viewBox="0 0 120 120"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient><path id="${id}t" d="${arc(37,200,340,1)}"/><path id="${id}b" d="${arc(45,160,20,0)}"/></defs>
<g fill="none" stroke="url(#${id})"><circle cx="60" cy="60" r="57" stroke-width="3"/><circle cx="60" cy="60" r="51" stroke-width="1"/><circle cx="60" cy="60" r="31" stroke-width="1"/></g>
<g fill="url(#${id})"><circle cx="15" cy="60" r="1.6"/><circle cx="105" cy="60" r="1.6"/><text class="jp" font-size="7.4" letter-spacing="1.5"><textPath href="#${id}t" startOffset="50%" text-anchor="middle">${pf||"ONSEN"}</textPath></text><text font-size="7" font-weight="700" letter-spacing="1.2"><textPath href="#${id}b" startOffset="50%" text-anchor="middle">${dt}</textPath></text>
<text x="60" y="63" text-anchor="middle" font-size="${cz(21)}" font-weight="800">${code}</text><text class="jp" x="60" y="76" text-anchor="middle" font-size="${Math.min(+nmS,7.5)}">${nm}</text></g></svg>`;
  }
  if(shape===1)return `<svg viewBox="0 0 136 100"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient></defs>
<g fill="none" stroke="url(#${id})"><rect x="2" y="2" width="132" height="96" rx="12" stroke-width="3"/><rect x="8" y="8" width="120" height="84" rx="7" stroke-width="1"/><path d="M8 27h120M8 75h120" stroke-width="1"/></g>
<g fill="url(#${id})" text-anchor="middle"><text class="jp" x="68" y="21" font-size="8" letter-spacing="2">${pf||"ONSEN"}</text><text x="68" y="55" font-size="${cz(25)}" font-weight="800">${code}</text><text class="jp" x="68" y="68" font-size="${nmS}">${nm}</text><text x="68" y="86.5" font-size="7.5" font-weight="700" letter-spacing="1.6">${dt}</text></g></svg>`;
  return `<svg viewBox="0 0 150 110"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">${stops}</linearGradient></defs>
<g fill="none" stroke="url(#${id})"><ellipse cx="75" cy="55" rx="72" ry="52" stroke-width="3"/><ellipse cx="75" cy="55" rx="65" ry="45" stroke-width="1"/><path d="M40 38h70M40 78h70" stroke-width="1"/></g>
<g fill="url(#${id})" text-anchor="middle"><text class="jp" x="75" y="32" font-size="7.6" letter-spacing="2">${pf||"ONSEN"}</text><text x="75" y="60" font-size="${cz(24)}" font-weight="800">${code}</text><text class="jp" x="75" y="71" font-size="${nmS}">${nm}</text><text x="75" y="91" font-size="7" font-weight="700" letter-spacing="1.4">${dt}</text></g></svg>`;
}
function stampGroups(){
  const m=new Map();
  for(const x of visits){const k=nkey(x.name);if(!k)continue;
    let g=m.get(k);if(!g){g={key:k,code:x.code,name:x.name,pref:x.pref,first:x.date,last:x.date,lastId:x.id,n:0,sp:new Set()};m.set(k,g)}
    g.n++;if(x.date<g.first)g.first=x.date;if(x.date>=g.last){g.last=x.date;g.lastId=x.id}
    if(!g.pref&&x.pref)g.pref=x.pref;
    (x.sp||[]).concat(...(x.others||[]).map(o=>o.springs||[])).forEach(k=>SC[k]&&g.sp.add(k));}
  return [...m.values()].sort((a,b)=>a.first.localeCompare(b.first)).map(g=>({...g,code:codes[g.key]||g.code||g.name.replace(/温泉郷?$/,"").slice(0,2),cols:SP.filter(s=>g.sp.has(s[0])).map(s=>s[1])}));
}
function drawStamps(){
  const el=$("pStp"),gs=stampGroups();
  if(!gs.length){el.innerHTML=`<div class="stp-empty"><b>まだスタンプがありません</b><p>温泉を記録すると、その温泉地のスタンプがここに押されます。インクの色は泉質の色です。</p></div>`;return}
  let seen;try{seen=new Set(JSON.parse(localStorage.getItem(STP_SEEN)||"[]"))}catch(e){seen=new Set()}
  const first=!localStorage.getItem(STP_SEEN);
  const per=6,pages=[];for(let i=0;i<gs.length;i+=per)pages.push(gs.slice(i,i+per));
  const yrs=new Set(gs.map(g=>g.first.slice(0,4)));
  let nNew=0;
  el.innerHTML=`<div class="stp-sum"><span><b class="n">${gs.length}</b>温泉地</span><span><b class="n">${new Set(gs.map(g=>g.pref).filter(Boolean)).size}</b>都道府県</span><span><b class="n">${visits.length}</b>回</span></div>
<div class="stp-book" id="stpBook">${pages.map((pg,pi)=>`<div class="stp-pg"><div class="stp-hd"><b>ONSEN PASSPORT</b><span class="n">${String(pi+1).padStart(2,"0")}</span></div><div class="stp-rule"></div><div class="stp-grid">${pg.map((g,j)=>{
    const i=pi*per+j,h=hashS(g.key),r=((h>>3)%9-4),dx=((h>>8)%9-4),dy=((h>>12)%7-3),isNew=!first&&!seen.has(g.key);
    const d=isNew?(.25+nNew++*.35):0;
    return `<button class="stmp${isNew?" new":""}" data-id="${esc(g.lastId)}" style="--r:${r}deg;--dx:${dx}px;--dy:${dy}px;--d:${d}s" aria-label="${esc(g.name)} ${g.n}回">${stampSvg(g,i)}${g.n>1?`<i class="stp-n n">×${g.n}</i>`:""}</button>`}).join("")}</div></div>`).join("")}</div>
${pages.length>1?`<div class="stp-dots">${pages.map((_,i)=>`<i${i?"":' class="on"'}></i>`).join("")}</div>`:""}
<p class="stp-note">インクの色はその温泉地で記録した泉質の色です。スタンプを押すと最新の記録を開きます。</p>`;
  localStorage.setItem(STP_SEEN,JSON.stringify(gs.map(g=>g.key)));
  const bk=$("stpBook");
  if(nNew){const pi=Math.floor(gs.findIndex(g=>!seen.has(g.key))/per);requestAnimationFrame(()=>bk.scrollTo({left:pi*bk.clientWidth}))}
  bk.onscroll=()=>{const i=Math.round(bk.scrollLeft/bk.clientWidth);el.querySelectorAll(".stp-dots i").forEach((d,j)=>d.classList.toggle("on",i===j))};
  bk.onclick=e=>{const b=e.target.closest(".stmp[data-id]");if(b)openDet(b.dataset.id)};
}
$("ptabs").onclick=e=>{const b=e.target.closest("[data-pt]");if(b)setPT(b.dataset.pt)};

// ---- form
function drawSp(){$("fSp").innerHTML=SP.map(([k,c])=>`<button type="button" data-sp="${k}" aria-pressed="${selSp.has(k)}" style="${selSp.has(k)?"background:"+c:""}">${k}</button>`).join("")}
function drawRate(){$("fRate").innerHTML=[1,2,3,4,5].map(i=>`<button type="button" data-r="${i}" class="${i<=rate?"on":""}" aria-label="${i}つ星">★</button>`).join("")}
// ---- 分析書の詳しい値
const AK=["location","date","flow","flowNote","airTemp","tsm","color","clarity","taste","smell","liquid","osmotic","tclass","radon"];
const AL={location:"湧出地",date:"分析年月日",flow:"湧出量",flowNote:"湧出の方法",airTemp:"気温",tsm:"溶存物質総量",color:"色",clarity:"清濁",taste:"味",smell:"臭い",liquid:"液性",osmotic:"浸透圧",tclass:"温度区分",radon:"ラドン"};
const AU={flow:" L/分",airTemp:"℃",tsm:" mg/kg"};
let ions={};
// 環境省の鉱泉分析法指針の区分
const liquidOf=ph=>ph==null?"":ph<3?"酸性":ph<6?"弱酸性":ph<7.5?"中性":ph<8.5?"弱アルカリ性":"アルカリ性";
const tclassOf=t=>t==null?"":t<25?"冷鉱泉":t<34?"低温泉":t<42?"温泉":"高温泉";
const osmoticOf=m=>m==null?"":m<8000?"低張性":m<10000?"等張性":"高張性";
function drawIons(){
  const g=[["cations","陽イオン"],["anions","陰イオン"],["free","遊離成分"]].filter(([k])=>ions[k]?.length);
  $("a_ions").innerHTML=g.length?`<p class="f" style="margin-bottom:4px">主な成分（試料1kg中）</p>`+g.map(([k,l])=>`<div class="ion"><b>${l}</b>${ions[k].map(x=>`<span>${esc(x.n)} <i class="n">${esc(x.mg||"—")}</i>mg</span>`).join("")}</div>`).join("")+`<button type="button" class="gear" id="ionClr" style="color:var(--acc)">成分を消す</button>`:"";
}
function setAna(a,force){a=a||{};for(const k of AK)put("a_"+k,a[k],force);
  for(const k of["cations","anions","free"])if(a[k]?.length&&(force||!ions[k]?.length))ions[k]=a[k];drawIons();
  if(AK.some(k=>a[k])||Object.keys(ions).length)$("anaD").open=true}
function getAna(){const a={};for(const k of AK){const v=$("a_"+k).value.trim();if(v)a[k]=v}
  const ph=num($("fPh").value),t=num($("fTemp").value),m=num(a.tsm);
  if(!a.liquid&&ph!=null)a.liquid=liquidOf(ph);if(!a.tclass&&t!=null)a.tclass=tclassOf(t);if(!a.osmotic&&m!=null)a.osmotic=osmoticOf(m);
  for(const k of["cations","anions","free"])if(ions[k]?.length)a[k]=ions[k];return a}
function anaHtml(a){a=a||{};const rows=AK.filter(k=>a[k]).map(k=>`<div><small>${AL[k]}</small><b>${esc(a[k])}${AU[k]&&/^[\d.〜\-約]+$/.test(a[k])?AU[k]:""}</b></div>`).join("");
  const io=[["cations","陽イオン"],["anions","陰イオン"],["free","遊離成分"]].filter(([k])=>a[k]?.length).map(([k,l])=>`<div class="ion"><b>${l}</b>${a[k].map(x=>`<span>${esc(x.n)} <i class="n">${esc(x.mg||"—")}</i>mg</span>`).join("")}</div>`).join("");
  return rows||io?`<div class="memo ana-v"><p class="mh" style="margin:0 0 8px">分析書のデータ</p><div class="ana-g">${rows}</div>${io}</div>`:""}
// ---- 源泉ごとのタブ（1本目は記録の主な欄、2本目以降は others）
let srcs=[{}],cur=0;
const dbToTab=o=>({src:o.source||"",spName:o.spring_name||"",temp:o.temp||"",ph:o.ph||"",ana:o.analysis||{},sp:o.springs||[]});
const tabToDb=o=>({source:o.src||"",spring_name:o.spName||"",springs:o.sp||[],temp:o.temp||"",ph:o.ph||"",analysis:o.ana||{}});
function readCur(){srcs[cur]={...(srcs[cur]||{}),src:$("fSrc").value.trim(),spName:$("fSpName").value.trim(),temp:$("fTemp").value.trim(),ph:$("fPh").value.trim(),ana:getAna(),mk:curMk()}}
function loadCur(i){
  cur=i;const o=srcs[i]||{};
  $("fSrc").value=o.src||"";$("fSpName").value=o.spName||"";$("fTemp").value=o.temp||"";$("fPh").value=o.ph||"";
  for(const k of AK)$("a_"+k).value="";ions={};setAna(o.ana,true);applyMk(o.mk);drawTabs();
}
function drawTabs(){
  $("sTabs").innerHTML=srcs.map((o,i)=>`<button type="button" data-s="${i}" aria-pressed="${i===cur}">${esc((o.src||"源泉"+(i+1)).slice(0,12))}</button>`).join("")+`<button type="button" class="sadd" data-s="add">＋源泉を追加</button>`;
  $("sDel").hidden=srcs.length<2;
}
$("sTabs").onclick=e=>{const b=e.target.closest("[data-s]");if(!b)return;readCur();
  if(b.dataset.s==="add"){srcs.push({});loadCur(srcs.length-1);$("fSrc").focus();return}
  loadCur(+b.dataset.s)};
$("sDel").onclick=()=>{if(srcs.length<2)return;srcs.splice(cur,1);loadCur(Math.max(0,cur-1))};
$("fSrc").addEventListener("input",()=>{const b=$("sTabs").querySelector(`[data-s="${cur}"]`);if(b)b.textContent=($("fSrc").value.trim()||"源泉"+(cur+1)).slice(0,12)});
// ---- AIで入った欄は緑、入らなかった欄は黄色で囲む
const PER=["fSrc","fSpName","fTemp","fPh",...AK.filter(k=>!["liquid","osmotic","tclass"].includes(k)).map(k=>"a_"+k)];
const GLOB=["fPref","fCode","fAddr","fSp"];
const has=v=>v!=null&&v!==""&&!(Array.isArray(v)&&!v.length);
function markFor(o){const a=o.an||{},m={fSrc:o.src,fSpName:o.sn,fTemp:o.t,fPh:o.ph};for(const id of PER)if(id.startsWith("a_"))m[id]=a[id.slice(2)];
  return Object.fromEntries(Object.entries(m).map(([k,v])=>[k,has(v)?"hit":"miss"]))}
function setMk(id,v){const e=$(id);if(!e)return;e.classList.remove("ai-hit","ai-miss");if(v)e.classList.add("ai-"+v)}
function applyMk(mk){for(const id of PER)setMk(id,mk?.[id])}
function curMk(){const m={};for(const id of PER){const e=$(id);if(e.classList.contains("ai-hit"))m[id]="hit";else if(e.classList.contains("ai-miss"))m[id]="miss"}return Object.keys(m).length?m:undefined}
function clearMk(){for(const id of[...PER,...GLOB])setMk(id,null);srcs.forEach(o=>delete o.mk)}
$("form").addEventListener("input",e=>{if(e.target.classList?.contains("ai-hit")||e.target.classList?.contains("ai-miss"))e.target.classList.remove("ai-hit","ai-miss")});
// AI（Web検索・みんなのデータ）の結果を入れる。ほかの源泉があればタブに足す
function applyAI(o,msg,force,note){
  readCur();if(cur!==0)loadCur(0);
  fill(o,msg,force,note);
  applyMk(markFor(o));
  setMk("fPref",has(o.p)?"hit":"miss");setMk("fCode",has(o.c)?"hit":"miss");setMk("fAddr",has(o.ad)?"hit":"miss");setMk("fSp",has(o.s)?"hit":"miss");
  readCur();
  const oth=(o.os||[]).map(dbToTab).map(t=>({...t,mk:markFor({src:t.src,sn:t.spName,t:t.temp,ph:t.ph,an:t.ana})}));
  if(oth.length){srcs=[srcs[0],...oth];oth.forEach(t=>(t.sp||[]).forEach(k=>SC[k]&&selSp.add(k)));drawSp()}
  drawTabs();$("aiLegend").hidden=false;
  if(PER.some(id=>id.startsWith("a_")&&$(id).classList.contains("ai-hit")))$("anaD").open=true;
}
function openForm(x){
  editId=x?x.id:null;$("fT").textContent=x?"記録を編集":"入湯を記録";
  $("fName").value=x?.name||"";$("fDate").value=x?.date||today();$("fPref").value=x?.pref||"";$("fCode").value=x?.code||"";$("fFac").value=x?.fac||"";
  $("fMin").value=x?.min||"";$("fMemo").value=x?.memo||"";$("fAddr").value=x?.addr||"";
  clearMk();$("aiLegend").hidden=true;
  geo=x?.lat!=null?{lat:x.lat,lng:x.lng}:null;showGeo();$("moreD").open=!!x?.addr;
  $("anaD").open=false;srcs=[{src:x?.src||"",spName:x?.spName||"",temp:x?.temp||"",ph:x?.ph||"",ana:x?.ana||{}},...(x?.others||[]).map(dbToTab)];loadCur(0);
  selSp=new Set(x?.sp||[]);rate=+x?.rate||0;drawSp();drawRate();$("sug").innerHTML="";$("srcNote").textContent="";$("aiMore").hidden=true;$("sugF").innerHTML="";$("lookNote").textContent="";$("quotaNote").textContent="";
  $("shForm").classList.add("open");if(!x)setTimeout(()=>$("fName").focus(),50);
}
function showGeo(){$("geoNote").textContent=geo?`地図の位置：${(+geo.lat).toFixed(3)}, ${(+geo.lng).toFixed(3)}${geo.src==="gsi"?"（住所から）":""}`:"位置がわからない記録は、地図では県の中心に表示されます。"}
// ---- 住所から正しい位置を出す（国土地理院の住所検索。AIが出した緯度経度はずれることがあるので、住所があればこちらを使う）
const prefShort=p=>{const t=String(p||"").trim();return t==="北海道"||t==="北海"?"北海道":t.replace(/[都府県]$/,"")};
const cleanAddr=a=>String(a||"").replace(/〒\s*/g,"").replace(/^\s*\d{3}[-－‐ー]?\d{4}\s*/,"").replace(/\s+/g,"").trim();
async function gsiGeo(addr,pref){
  addr=cleanAddr(addr);if(!addr||!/[市区町村郡]|丁目|番地|\d/.test(addr))return null;
  const ps=prefShort(pref),pf=!ps?"":ps==="北海道"?"北海道":ps==="東京"?"東京都":ps==="京都"||ps==="大阪"?ps+"府":ps+"県";
  if(ps&&!addr.includes(ps))addr=pf+addr;
  try{const c=new AbortController(),t=setTimeout(()=>c.abort(),4000);
    const r=await fetch("https://msearch.gsi.go.jp/address-search/AddressSearch?q="+encodeURIComponent(addr),{signal:c.signal});clearTimeout(t);
    const a=await r.json();const f=Array.isArray(a)&&a[0];if(!f)return null;
    const [lng,lat]=f.geometry?.coordinates||[];if(!(lat>20&&lat<46&&lng>122&&lng<154))return null;
    if(pref&&f.properties?.title&&!f.properties.title.includes(prefShort(pref)))return null;
    return {lat:+lat.toFixed(6),lng:+lng.toFixed(6),src:"gsi"};
  }catch(e){return null}
}
// 住所がないとき：「県＋温泉地の名前」で国土地理院の地名を探す
async function gsiPlace(name,pref){
  const core=String(name||"").replace(/温泉郷?$/,"").trim();if(!core)return null;
  const ps=prefShort(pref),pf=!ps?"":ps==="北海道"?"北海道":ps==="東京"?"東京都":ps==="京都"||ps==="大阪"?ps+"府":ps+"県";
  for(const q of [pf+core+"温泉",pf+core]){
    try{const c=new AbortController(),t=setTimeout(()=>c.abort(),4000);
      const r=await fetch("https://msearch.gsi.go.jp/address-search/AddressSearch?q="+encodeURIComponent(q),{signal:c.signal});clearTimeout(t);
      const a=await r.json();const f=Array.isArray(a)&&a.find(f=>!ps||String(f.properties?.title||"").includes(ps));if(!f)continue;
      const [lng,lat]=f.geometry?.coordinates||[];if(lat>20&&lat<46&&lng>122&&lng<154)return {lat:+lat.toFixed(6),lng:+lng.toFixed(6),src:"gsi"};
    }catch(e){}
  }
  return null;
}
// 位置が記録の都道府県と合っているか（ほかの県の中なら×。海の上は県の近くならよい）
function geoOK(lat,lng,pref){
  if(!G||lat==null||lng==null||!pref)return true;
  const f=G.find(f=>pkey(f.properties.name)===pkey(pref));if(!f)return true;
  const pt=[+lng,+lat];if(d3.geoContains(f,pt))return true;
  if(G.some(o=>o!==f&&d3.geoContains(o,pt)))return false;
  const [[x0,y0],[x1,y1]]=d3.geoBounds(f);return pt[0]>x0-.2&&pt[0]<x1+.2&&pt[1]>y0-.2&&pt[1]<y1+.2;
}
async function geoFromAddr(force){
  const g=await gsiGeo($("fAddr").value,$("fPref").value);if(g&&(force||geo?.src!=="gsi")){geo=g;showGeo()}return g;
}
$("fAddr").addEventListener("change",()=>geoFromAddr(true));
const put=(id,v,force)=>{if(v!=null&&v!==""&&(force||!$(id).value))$(id).value=v};
function fill(o,src,force,note="srcNote"){
  if(o.n)$("fName").value=o.n;put("fPref",o.p,force);put("fCode",o.c,force);put("fFac",o.f,force);
  if(o.s?.length){const s=o.s.filter(k=>SC[k]);if(s.length){selSp=new Set(s);drawSp()}}
  put("fTemp",o.t,force);put("fPh",o.ph,force);put("fSpName",o.sn,force);put("fSrc",o.src,force);put("fAddr",o.ad,force);
  if(o.sn||o.src||o.ad)$("moreD").open=true;
  if(o.an)setAna(o.an,force);
  if(isFinite(o.la)&&isFinite(o.lo)&&o.la>20&&o.la<46&&o.lo>122&&o.lo<154&&(force||!geo)&&geo?.src!=="gsi"){geo={lat:+o.la,lng:+o.lo};showGeo()}
  if(o.ad)geoFromAddr(true);
  $("sug").innerHTML="";$("sugF").innerHTML="";$(note).innerHTML=src;
}
const facO=r=>({n:r.onsen,f:r.facility,p:r.pref,c:r.code,s:r.springs,t:r.temp,ph:r.ph,sn:r.spring_name,src:r.source,ad:r.address,la:r.lat,lo:r.lng,an:r.analysis,os:r.others||[]});
// 主な温泉地の代表的な施設（名前だけ。泉質などはAI検索・分析書の読み取りで入れる）
const FAC={KSZ:"西の河原露天風呂,大滝乃湯,御座之湯,白旗の湯,千代の湯,地蔵の湯",MNZ:"日進舘,万座高原ホテル,万座プリンスホテル",IKH:"石段の湯,伊香保露天風呂,岸権旅館,横手館",SMA:"積善館,四万たむら,河原の湯,上之湯",HSI:"長寿館",TKG:"汪泉閣",HKN:"天山湯治郷,箱根湯寮,弥次喜多の湯,箱根小涌園ユネッサン,富士屋ホテル",YGW:"こごめの湯,ままねの湯",ATM:"日航亭大湯",SZJ:"筥湯,新井旅館,あさば",KNG:"鬼怒川公園岩風呂,あさやホテル",NSU:"鹿の湯,雲海閣",YMT:"温泉寺,休暇村日光湯元",MTM:"増富の湯,不老閣",NZW:"大湯,麻釜,熊の手洗湯,河原湯,上寺湯",SBU:"九番湯 大湯,金具屋",GER:"白鷺の湯,幸乃湯,クアガーデン露天風呂,水明館",WKR:"総湯,加賀屋",YMN:"菊の湯",NBT:"夢元さぎり湯,第一滝本館,大湯沼川天然足湯",JZK:"豊平峡温泉",SKY:"酸ヶ湯温泉旅館（ヒバ千人風呂）",NYT:"鶴の湯温泉,黒湯温泉,孫六温泉,蟹場温泉,大釜温泉,妙乃湯,休暇村乳頭温泉郷",TMG:"玉川温泉,新玉川温泉",AKU:"佐勘,TAOYA秋保（旧 岩沼屋）",NRK:"滝の湯,早稲田桟敷湯",GZN:"しろがね湯,能登屋旅館,藤屋",ZAO:"蔵王温泉大露天風呂,上湯,下湯,川原湯,新左衛門の湯",ARM:"金の湯,銀の湯,太閤の湯,陶泉 御所坊",KNS:"一の湯,御所の湯,まんだら湯,地蔵湯,柳湯,鴻の湯",SRH:"崎の湯,白良湯,牟婁の湯",YNM:"つぼ湯,湯の峰公衆浴場",MSA:"株湯,河原風呂,旅館大橋",DGO:"道後温泉本館,飛鳥乃湯泉,椿の湯",BPU:"竹瓦温泉,鉄輪むし湯,ひょうたん温泉,別府海浜砂湯,杉乃井ホテル",YFN:"下ん湯,玉の湯,亀の井別荘,山のホテル夢想園",NGY:"ラムネ温泉館,御前湯",URS:"シーボルトの湯,和多屋別荘",UNZ:"小地獄温泉館,雲仙観光ホテル",KRK:"新明館,山みず木,いこい旅館",IBS:"砂むし会館 砂楽,白水館,たまて箱温泉",KRS:"霧島ホテル,霧島新燃荘"};
let sugT=0,sugQ="",sharedF=[];
const sugRow=(r,i,k)=>`<button type="button" data-${k}="${i}"><span>${esc(r.facility||r.onsen)} <small>${esc(r.facility?r.onsen:r.pref)}</small></span><small>${esc((r.springs||[]).slice(0,2).join("・"))}<span class="tag">${r.origin==="scan"?"分析書":"みんな"}</span></small></button>`;
const cleanQ=t=>t.replace(/[,()%*\\.:"']/g,"").trim();
// 温泉名の欄：内蔵の温泉地＋みんなの温泉データ
function suggest(){
  clearTimeout(sugT);$("sugF").innerHTML="";
  const q=$("fName").value.trim();
  if(!q){$("sug").innerHTML="";return}
  const h=D.filter(o=>o.n.includes(q)||o.k.includes(q)||o.c.toLowerCase()===q.toLowerCase()).slice(0,4);
  const draw=()=>{
    let out=shared.map((r,i)=>sugRow(r,i,"f")).join("");
    out+=h.map(o=>`<button type="button" data-d="${D.indexOf(o)}"><span>${esc(o.n)} <small>${esc(o.p)}</small></span><small>${esc(o.s.slice(0,2).join("・"))}${o.s.length>2?"…":""}</small></button>`).join("");
    $("sug").innerHTML=out?`<div class="sug">${out}</div>`:"";
  };
  shared=[];draw();
  const key="n|"+q;sugQ=key;
  sugT=setTimeout(async()=>{
    const t=cleanQ(q);if(!t)return;
    const {data}=await sb.from("facilities").select("*").ilike("onsen",`%${t}%`).limit(5);
    if(sugQ!==key)return;shared=data||[];draw();
  },300);
}
// 施設の欄：打っている途中に候補を出す。みんなの温泉データ（値つき）を先に、内蔵の代表的な施設をその後に
function presetOf(q){const k=q.replace(/温泉郷?$/,"");if(!k)return null;return D.find(o=>o.n.replace(/温泉郷?$/,"")===k)||D.find(o=>k.includes(o.n.replace(/温泉郷?$/,""))||o.k===k)||null}
function suggestFac(){
  clearTimeout(sugT);$("sug").innerHTML="";
  const raw=$("fFac").value.trim(),f=cleanQ(raw),q=cleanQ($("fName").value).replace(/温泉郷?$/,"");
  if(!f&&!q){$("sugF").innerHTML="";return}
  const pre=presetOf(q),names=pre&&FAC[pre.c]?FAC[pre.c].split(","):[];
  const draw=()=>{
    const have=new Set(sharedF.map(r=>r.facility));
    const extra=names.filter(n=>!have.has(n)&&(!f||n.includes(f))).slice(0,8);
    const same=(r)=>!q||(r.onsen||"").includes(q);
    let out=sharedF.map((r,i)=>same(r)?sugRow(r,i,"g"):"").join("")+extra.map(n=>`<button type="button" data-p="${esc(n)}"><span>${esc(n)} <small>${esc(pre.n)}</small></span><small><span class="tag">よく行かれる</span></small></button>`).join("")+sharedF.map((r,i)=>same(r)?"":sugRow(r,i,"g")).join("");
    $("sugF").innerHTML=out?`<div class="sug">${out}</div>`:(f?`<p class="note">「${esc(raw)}」はまだ誰も調べていません。下の「施設をAI検索で調べる」か「分析書を撮影して読む」で追加できます。</p>`:"");
  };
  sharedF=[];draw();
  const key="f|"+q+"|"+f;sugQ=key;
  sugT=setTimeout(async()=>{
    let req=sb.from("facilities").select("*").neq("facility","").limit(8);
    if(f)req=req.ilike("facility",`%${f}%`);
    if(q&&!f)req=req.ilike("onsen",`%${q}%`);
    const {data}=await req;
    if(sugQ!==key)return;
    let rows=data||[];
    if(q&&f)rows.sort((a,b)=>(b.onsen||"").includes(q)-(a.onsen||"").includes(q));
    sharedF=rows.slice(0,6);draw();
  },f?250:0);
}
function srcLinks(arr){return(Array.isArray(arr)?arr:[]).filter(x=>/^https:\/\//.test(x?.url||"")).slice(0,3).map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title||x.url)}</a>`).join(" / ")}
const left=x=>Math.max(0,x.limit-x.used)+Math.max(0,x.bonus||0);
function quotaText(q){return q&&q.cost?`AIポイントの残り ${left(q)}pt（Web検索は${q.cost.web}pt・分析書は${q.cost.scan}pt）`:""}
const callAI=body=>callFn("ai",body);
// ---- AIの途中経過を表示しながら呼ぶ（関数から1行ずつ届く進み具合を、そのまま見せる）
const PROG={send:.06,check:.12,search:.3,found:.52,read:.62,retry:.74,sort:.84,save:.95};
let progTimer=0;
function progStart(first){
  clearInterval(progTimer);
  $("lookNote").innerHTML=`<div class="prog" role="status" aria-live="polite"><div class="pbar"><i id="progB"></i></div><ol id="progL"></ol><small id="progT">0秒</small></div>`;
  const t0=Date.now();progTimer=setInterval(()=>{const t=$("progT");if(t)t.textContent=`${Math.round((Date.now()-t0)/1000)}秒`;else clearInterval(progTimer)},500);
  progAdd("send",first);
}
function progAdd(k,text){
  const l=$("progL");if(!l)return;
  l.querySelectorAll("li.now").forEach(li=>li.className="ok");
  l.insertAdjacentHTML("beforeend",`<li class="now">${esc(text)}</li>`);
  const b=$("progB");if(b&&PROG[k])b.style.width=Math.max(parseFloat(b.style.width)||0,PROG[k]*100)+"%";
}
async function callAIProgress(body){
  progStart(body.mode==="scan"?"写真を送っています":"AIに頼んでいます");
  try{
    const {data:{session}}=await sb.auth.getSession();
    const r=await fetch(SUPABASE_URL.trim()+"/functions/v1/ai",{method:"POST",
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+(session?.access_token||""),apikey:SUPABASE_ANON_KEY.trim()},
      body:JSON.stringify({...body,stream:true})});
    // 古い関数（途中経過を送らない版）やエラーのときは、ふつうのJSONで返ってくる
    if(!(r.headers.get("content-type")||"").includes("ndjson")){
      const t=await r.text();let j=null;try{j=JSON.parse(t)}catch(e){}
      if(!r.ok)throw j&&(j.error||j.msg||j.message)?{...j,error:j.error||j.msg||j.message,status:r.status}:{error:`エラー（${r.status}）：${t.slice(0,120)}`,status:r.status};
      return j;
    }
    const rd=r.body.getReader(),dec=new TextDecoder();let buf="",fin=null;
    for(;;){
      const {value,done}=await rd.read();if(done)break;
      buf+=dec.decode(value,{stream:true});let i;
      while((i=buf.indexOf("\n"))>=0){const line=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!line)continue;
        let o;try{o=JSON.parse(line)}catch(e){continue}
        if(o.step)progAdd(o.step,o.text);if(o.final)fin=o}
    }
    if(!fin)throw{error:"途中で通信が切れました。もう一度試してください"};
    if(fin.status>=400)throw{...(fin.body||{}),error:fin.body?.error||"エラー",status:fin.status};
    return fin.body;
  }finally{clearInterval(progTimer)}
}
async function callFn(name,body){
  const {data,error}=await sb.functions.invoke(name,{body});
  if(error){
    const st=error.context?.status;let j=null,t="";
    try{t=await error.context.text();j=JSON.parse(t)}catch(e){}
    if(j&&(j.error||j.msg||j.message))throw{...j,error:j.error||j.msg||j.message,status:st};
    throw{error:`${error.name||"エラー"}${st?"（"+st+"）":""}：${(t||error.message||"").slice(0,120)}`,status:st};
  }
  return data;
}
function aiErr(e){
  if(e?.error==="limit")return `AIポイントが足りません（${quotaText(e.quota)}）。来月1日に戻ります。設定の「ポイントを増やす」から追加もできます。`;
  if(e?.status===401||/jwt/i.test(e?.error||""))return `AIの関数にログイン情報が通りませんでした（${e.error}）。SupabaseでAI関数の「Verify JWT」をオフにしてください。`;
  if(e?.status===404||/not found/i.test(e?.error||""))return "AIの関数が見つかりません。Supabaseで関数名が ai になっているか確認してください。";
  return e?.error?`調べられませんでした（${e.error}）`:"調べられませんでした。手入力してください。";
}
// 保存済みの値に足りないものがあれば、「AIで足りない値を調べる」を出す
const missingOf=x=>[!(x.spring_name||(x.springs||[]).length)&&"泉質",!x.temp&&"源泉温度",!x.ph&&"pH"].filter(Boolean);
function offerMore(x){
  const m=missingOf(x),b=$("aiMore");
  b.innerHTML=(m.length?`AIで足りない値を調べる（${m.join("・")}）`:"AIで調べ直す")+"<small>Web検索1回分のポイントを使います。わかった値はみんなのデータに足されます</small>";
  b.hidden=false;
}
$("aiMore").onclick=()=>lookup(true);
// 管理者にだけ、AIがどこで値を取れなかったかを出す（原因を調べるため）
function showTrace(r){
  if(!profile?.is_admin||r.cached)return;
  const t=Array.isArray(r.trace)?r.trace.join(" → "):"（関数が古いままです。ai 関数をDeployし直してください）";
  $("quotaNote").insertAdjacentHTML("beforeend",`<br><small style="color:var(--mut)">管理者用：${esc(t)}</small>`);
}
async function lookup(refresh=false){
  $("aiMore").hidden=true;
  if(guest())return askLogin("AI検索を使うにはログインが必要です（無料で毎月使えます）。このブラウザに保存した記録は、そのままアカウントに移ります。");
  const q=$("fName").value.trim(),fac=$("fFac").value.trim();
  if(!q&&!fac){$("lookNote").textContent="温泉名か施設名を入れてください。";return}
  const btn=refresh?$("aiMore"):$("webBtn2");btn.setAttribute("aria-busy","true");$("sug").innerHTML="";
  try{
    const r=await callAIProgress({mode:"web",onsen:q,facility:fac,refresh});
    const x=r.result; // 出典はデータベース（施設データ）と管理者ページにだけ残し、記録画面には出さない
    if(r.refreshed){
      applyAI(facO(x),r.filled?.length?`AIで調べて、${r.filled.join("・")}を足しました。浴槽ごとに源泉が違うことがあるので、掲示と照らしてください。`:`AIで調べましたが、新しくわかった値はありませんでした${r.counted?"":"（ポイントは使っていません）"}。分析書を撮ると読み取れます。`,true,"lookNote");
      $("quotaNote").textContent=quotaText(r.quota);showTrace(r);btn.removeAttribute("aria-busy");return;
    }
    if(r.cached)offerMore(x);
    applyAI(facO(x),(r.cached?(x.origin==="scan"?"ほかの人が読み取った分析書の値です（回数は使っていません）。":"ほかの人が調べた結果です（回数は使っていません）。"):r.empty?`泉質やpHの値は見つかりませんでした${r.counted?"":"（ポイントは使っていません）"}。分析書を撮ると読み取れます。`:"AI検索で調べました。浴槽ごとに源泉が違うことがあるので、掲示と照らしてください。")+(x.note?` ${esc(x.note)}`:""),!!fac,"lookNote");
    $("quotaNote").textContent=quotaText(r.quota);showTrace(r);
  }catch(e){$("lookNote").textContent=aiErr(e)}
  btn.removeAttribute("aria-busy");
}
async function shrink(file){
  const img=await createImageBitmap(file),m=1600,s=Math.min(1,m/Math.max(img.width,img.height));
  const c=document.createElement("canvas");c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  return c.toDataURL("image/jpeg",.85).split(",")[1];
}
async function scan(file){
  if(!file)return;
  if(guest()){$("fScan").value="";return askLogin("分析書の読み取りを使うにはログインが必要です（無料で毎月使えます）。このブラウザに保存した記録は、そのままアカウントに移ります。")}$("scanL").setAttribute("aria-busy","true");$("lookNote").textContent="分析書を読み取っています…";
  try{
    const image=await shrink(file);
    const r=await callAIProgress({mode:"scan",image,onsen:$("fName").value.trim(),facility:$("fFac").value.trim()});
    const x=r.result;
    if(r.empty||(!x.spring_name&&!x.temp&&!x.ph&&!(x.springs||[]).length))$("lookNote").textContent=`分析書の値を読み取れませんでした${r.counted===false?"（回数は使っていません）":""}。泉質・pHの欄が写るように撮り直してください。`;
    else{const o={...facO(x),n:"",f:""};fill(o,"分析書から読み取りました。数字が合っているか確認してください。",true,"lookNote");applyMk(markFor(o));setMk("fSp",has(o.s)?"hit":"miss");$("aiLegend").hidden=false;if(PER.some(id=>id.startsWith("a_")&&$(id).classList.contains("ai-hit")))$("anaD").open=true}
    $("quotaNote").textContent=quotaText(r.quota);
  }catch(e){$("lookNote").textContent=aiErr(e)}
  $("scanL").removeAttribute("aria-busy");$("fScan").value="";
}
async function save(e){
  e.preventDefault();
  if($("fAddr").value.trim()&&geo?.src!=="gsi")await geoFromAddr(true);
  // 位置が県と合わない・ないときは「県＋温泉地名」で出し直す
  if(!geo||!geoOK(geo.lat,geo.lng,$("fPref").value)){const g=await gsiPlace($("fName").value,$("fPref").value);geo=g&&geoOK(g.lat,g.lng,$("fPref").value)?g:(geo&&geoOK(geo.lat,geo.lng,$("fPref").value)?geo:null)}
  const x={date:$("fDate").value,name:$("fName").value.trim(),pref:$("fPref").value.trim(),code:codes[nkey($("fName").value)]||$("fCode").value.trim().toUpperCase(),fac:$("fFac").value.trim(),sp:[...selSp],temp:$("fTemp").value.trim(),ph:$("fPh").value.trim(),min:$("fMin").value.trim(),rate,memo:$("fMemo").value.trim(),spName:$("fSpName").value.trim(),src:$("fSrc").value.trim(),addr:$("fAddr").value.trim(),lat:geo?geo.lat:null,lng:geo?geo.lng:null,ana:getAna()};
  if(!x.name||!x.date)return;
  readCur();const m0=srcs[0]||{};
  Object.assign(x,{temp:m0.temp||"",ph:m0.ph||"",spName:m0.spName||"",src:m0.src||"",ana:m0.ana||{},
    others:srcs.slice(1).filter(o=>o.src||o.spName||o.temp||o.ph||Object.keys(o.ana||{}).length).map(tabToDb)});
  if(guest()){
    const v={...x,id:editId||gid()},i=visits.findIndex(y=>y.id===v.id);if(i>=0)visits[i]=v;else visits.push(v);
    gStore();$("shForm").classList.remove("open");$("form").reset();
    if(year!=="all"&&!v.date.startsWith(year))year="all";render();guestUI();
    const later=+localStorage.getItem("login-later")||0;
    if(!editId&&Date.now()-later>864e5)setTimeout(()=>askLogin(`${visits.length===1?"1件目を記録しました！":`記録が${visits.length}件になりました。`}${SAVE_MSG}`),400);
    else toast("このブラウザに保存しました");
    return;
  }
  const btn=e.submitter||$("form").querySelector(".save");btn.disabled=true;
  const q=editId?sb.from("visits").update(toRow(x)).eq("id",editId).select().single():sb.from("visits").insert(toRow(x)).select().single();
  const {data,error}=await q;btn.disabled=false;
  if(error){toast("保存できませんでした："+error.message);return}
  const v=fromRow(data),i=visits.findIndex(y=>y.id===v.id);if(i>=0)visits[i]=v;else visits.push(v);
  $("shForm").classList.remove("open");$("form").reset();
  if(year!=="all"&&!v.date.startsWith(year))year="all";render();toast("保存しました");loadCodes([v.name]);
}
async function del(id){
  if(guest()){visits=visits.filter(v=>v.id!==id);gStore();closeDet();render();guestUI();return}
  const {error}=await sb.from("visits").delete().eq("id",id);
  if(error){toast("削除できませんでした");return}
  visits=visits.filter(v=>v.id!==id);closeDet();render();
}
// ---- インスタのストーリー用の画像（1080×1920）を作って共有する
const APP_URL="https://dev-sourin.github.io/onsen-log/";
const ZEN='"Zen Kaku Gothic New","Hiragino Sans",sans-serif',INT='Inter,"Zen Kaku Gothic New",sans-serif';
async function storyFonts(){try{await Promise.all([document.fonts.load(`900 80px ${ZEN}`),document.fonts.load(`700 40px ${ZEN}`),document.fonts.load(`800 120px ${INT}`)])}catch(e){}}
function stBase(cs){
  const c=document.createElement("canvas");c.width=1080;c.height=1920;const g=c.getContext("2d");
  const bg=g.createLinearGradient(0,0,0,1920);bg.addColorStop(0,"#0a2c2e");bg.addColorStop(1,"#0f4a4c");g.fillStyle=bg;g.fillRect(0,0,1080,1920);
  const col=i=>cs[i%cs.length];
  [[180,520,620,0],[930,760,560,1],[460,1540,680,2]].forEach(([x,y,r,i])=>{const rg=g.createRadialGradient(x,y,0,x,y,r);rg.addColorStop(0,col(i)+"aa");rg.addColorStop(1,col(i)+"00");g.fillStyle=rg;g.fillRect(0,0,1080,1920)});
  return [c,g];
}
function stGlass(g,x,y,w,h,cs){
  g.save();g.beginPath();g.roundRect(x,y,w,h,56);g.fillStyle="rgba(255,255,255,0.13)";g.fill();
  g.clip();
  const hl=g.createLinearGradient(x,y,x+w,y+h);hl.addColorStop(0,"rgba(255,255,255,0.22)");hl.addColorStop(0.4,"rgba(255,255,255,0)");hl.addColorStop(1,"rgba(255,255,255,0.08)");g.fillStyle=hl;g.fillRect(x,y,w,h);
  // 上の波（泉質の色）
  const wg=g.createLinearGradient(x,0,x+w,0);(cs.length>1?cs:[cs[0],cs[0]]).forEach((c,i,a)=>wg.addColorStop(i/(a.length-1),c));
  for(const [amp,base,al,ph] of [[10,74,0.55,1.3],[12,64,1,0]]){g.beginPath();g.moveTo(x,y);g.lineTo(x+w,y);
    for(let t=w;t>=0;t-=6)g.lineTo(x+t,y+base+Math.sin(t/w*Math.PI*2+ph)*amp);g.closePath();g.globalAlpha=al;g.fillStyle=wg;g.fill();g.globalAlpha=1}
  const sh=g.createLinearGradient(0,y,0,y+80);sh.addColorStop(0,"rgba(255,255,255,0.45)");sh.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=sh;g.fillRect(x,y,w,70);
  g.restore();
  g.save();g.beginPath();g.roundRect(x+1.5,y+1.5,w-3,h-3,55);g.strokeStyle="rgba(255,255,255,0.45)";g.lineWidth=3;g.stroke();g.restore();
}
function fitText(g,t,font,size,maxW){let s=size;do{g.font=font.replace("$",s);if(g.measureText(t).width<=maxW)break;s-=2}while(s>20);return s}
function stText(g,t,x,y,{font=`700 $px ${ZEN}`,size=40,color="#eef7f6",align="left",maxW=900}={}){fitText(g,t,font,size,maxW);g.fillStyle=color;g.textAlign=align;g.textBaseline="alphabetic";g.fillText(t,x,y)}
function stChips(g,sp,x,y,maxW){let cx=x;g.font=`700 34px ${ZEN}`;
  for(const k of sp){const w=g.measureText(k).width+48;if(cx+w>x+maxW)break;g.beginPath();g.roundRect(cx,y,w,58,29);g.fillStyle=SC[k]||"#ccc";g.fill();g.fillStyle="#121719";g.textAlign="left";g.fillText(k,cx+24,y+41);cx+=w+14}}
function stFoot(g){
  g.save();g.strokeStyle="#9fe3da";g.lineWidth=7;g.lineCap="round";const ox=540-150,oy=1560;
  [[-26,0],[0,-6],[26,0]].forEach(([dx,dy])=>{g.beginPath();g.moveTo(ox+dx,oy-34+dy);g.bezierCurveTo(ox+dx-10,oy-24+dy,ox+dx+10,oy-14+dy,ox+dx,oy-4+dy);g.stroke()});
  g.beginPath();g.arc(ox,oy+2,30,0.15*Math.PI,0.85*Math.PI);g.stroke();g.restore();
  stText(g,"湯めぐりログ",ox+52,oy+16,{font:`900 $px ${ZEN}`,size:48});
  stText(g,APP_URL.replace("https://","").replace(/\/$/,""),540,oy+78,{font:`500 $px ${INT}`,size:30,color:"#9fe3da",align:"center"});
}
async function storyRecord(x){
  await storyFonts();const cs=springColors(x)||["#9fe3da","#7fc4e6"];const [c,g]=stBase(cs);const d=x.date.split("-");
  stText(g,"温泉の記録",90,250,{size:38,color:"#9fe3da"});
  stText(g,`${d[0]}年${+d[1]}月${+d[2]}日`,90,320,{font:`900 $px ${ZEN}`,size:60});
  const X=90,Y=380,W=900,H=820+(+x.rate?110:0)+(x.src?70:0);stGlass(g,X,Y,W,H,cs);
  stText(g,codeOf(x).replace(/&[^;]+;/g,""),X+60,Y+300,{font:`800 $px ${INT}`,size:200,maxW:780});
  stText(g,x.name,X+60,Y+410,{font:`900 $px ${ZEN}`,size:84,maxW:780});
  const sub=[x.pref,x.fac].filter(Boolean).join("・");if(sub)stText(g,sub,X+60,Y+472,{size:40,color:"#bfe0dc",maxW:780});
  stChips(g,(x.sp||[]).slice(0,4),X+60,Y+510,780);
  g.fillStyle="rgba(255,255,255,0.3)";for(let t=0;t<780;t+=18)g.fillRect(X+60+t,Y+620,9,3);
  const lq=liquidOf(phOf(x,false))||"";
  [["源泉温度",x.temp?num(x.temp)+"℃":"—"],["pH",x.ph?String(num(x.ph)??x.ph):"—"],["液性",lq||"—"]].forEach(([l,v],i)=>{const cx=X+60+i*270;
    stText(g,l,cx,Y+690,{size:32,color:"#9cc6c1",maxW:250});stText(g,v,cx,Y+780,{font:`800 $px ${INT}`,size:72,maxW:250})});
  if(+x.rate)stText(g,"★".repeat(+x.rate)+"☆".repeat(5-x.rate),X+60,Y+900,{font:`700 $px ${ZEN}`,size:60,color:"#f0a35e"});
  if(x.src)stText(g,"源泉："+x.src,X+60,Y+H-60,{size:32,color:"#bfe0dc",maxW:780});
  stFoot(g);return c;
}
async function storyYear(v,label){
  await storyFonts();const s=stats(v);const own=SP.map(([k])=>k).filter(k=>s.sp.has(k));
  const cs=own.length?own.map(k=>SC[k]):["#9fe3da","#7fc4e6","#4f93d6"];const [c,g]=stBase(cs);
  stText(g,"湯めぐりのまとめ",90,250,{size:38,color:"#9fe3da"});
  stText(g,label,90,325,{font:`900 $px ${ZEN}`,size:68});
  const hi0=ext(v,"temp",1),lo0=ext(v,"ph",-1),cn0={};v.forEach(x=>cn0[x.name]=(cn0[x.name]||0)+1);const nRows=[hi0,lo0,Math.max(0,...Object.values(cn0))>1].filter(Boolean).length;
  const X=90,Y=380,W=900,H=920+nRows*62;stGlass(g,X,Y,W,H,cs);
  stText(g,String(s.n),X+60,Y+300,{font:`800 $px ${INT}`,size:230,maxW:400});g.font=`800 230px ${INT}`;const nw=g.measureText(String(s.n)).width;
  stText(g,"回の入湯",X+80+nw,Y+300,{font:`700 $px ${ZEN}`,size:52,maxW:500});
  const hrs=Math.round(s.mins/6)/10;
  [["温泉地",s.on,""],["都道府県",s.pr.size,"/47"],["泉質",s.sp.size,"/10"],["入浴時間",hrs,"h"]].forEach(([l,n,u],i)=>{const cx=X+60+i*200,cy=Y+350;
    g.beginPath();g.roundRect(cx,cy,180,150,28);g.fillStyle="rgba(10,44,46,0.35)";g.fill();
    stText(g,String(n),cx+22,cy+82,{font:`800 $px ${INT}`,size:64,maxW:140});g.font=`800 64px ${INT}`;const w=g.measureText(String(n)).width;
    if(u)stText(g,u,cx+26+w,cy+82,{font:`700 $px ${INT}`,size:30,color:"#bfe0dc",maxW:60});
    stText(g,l,cx+22,cy+126,{size:28,color:"#bfe0dc",maxW:150})});
  stText(g,"泉質コレクション",X+60,Y+590,{size:36});stText(g,`${own.length}/10`,X+W-60,Y+590,{font:`800 $px ${INT}`,size:40,color:"#f0d354",align:"right"});
  SP.forEach(([k,col],i)=>{const cx=X+60+44+(i%5)*174,cy=Y+660+Math.floor(i/5)*130;g.beginPath();g.arc(cx,cy,40,0,Math.PI*2);
    if(s.sp.has(k)){g.fillStyle=col;g.fill()}else{g.setLineDash([8,8]);g.strokeStyle="rgba(255,255,255,0.35)";g.lineWidth=3;g.stroke();g.setLineDash([])}
    stText(g,k.replace(/温?泉$/,""),cx,cy+76,{size:22,color:s.sp.has(k)?"#eef7f6":"#7fa7a4",align:"center",maxW:160})});
  const hi=ext(v,"temp",1),lo=ext(v,"ph",-1);const cnt={};v.forEach(x=>cnt[x.name]=(cnt[x.name]||0)+1);const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0];
  const rows=[hi&&["最高の源泉温度",hi.val+"℃",hi.x.name],lo&&["いちばん酸性","pH "+lo.val,lo.x.name],top&&top[1]>1&&["よく行った温泉",top[1]+"回",top[0]]].filter(Boolean);
  rows.forEach(([l,val,nm],i)=>{const cy=Y+950+i*62;stText(g,l,X+60,cy,{size:32,color:"#bfe0dc",maxW:300});stText(g,val,X+390,cy,{font:`800 $px ${INT}`,size:38,maxW:200});stText(g,nm,X+W-60,cy,{size:34,align:"right",maxW:280})});
  stFoot(g);return c;
}
// 地図のストーリー画像：行った都道府県を泉質の色で塗り、温泉地に点を打つ
async function storyMap(v,label){
  await storyFonts();if(mapReady)await mapReady;
  const s=stats(v),own=SP.map(([k])=>k).filter(k=>s.sp.has(k));
  const cs=own.length?own.map(k=>SC[k]):["#9fe3da","#7fc4e6","#4f93d6"];const [c,g]=stBase(cs);
  stText(g,"湯めぐりマップ",80,230,{size:38,color:"#9fe3da"});
  stText(g,label,80,305,{font:`900 $px ${ZEN}`,size:68});
  const feats=G.filter(f=>f.properties.name!=="沖縄県");
  // 本州・北海道・九州・四国を画面いっぱいに（端は少しはみ出してよい）
  const pj=d3.geoMercator().fitExtent([[-30,330],[1110,1500]],{type:"MultiPoint",coordinates:[[129.8,31.2],[145.4,45.4]]});
  const path=d3.geoPath(pj,g),cpath=d3.geoPath(pj);
  const pc={};v.forEach(x=>{const k=pkey(x.pref||"");if(!k)return;(pc[k]=pc[k]||{});(x.sp||[]).forEach(t=>{if(SC[t])pc[k][t]=(pc[k][t]||0)+1})});
  const pcol=k=>{const t=Object.entries(pc[k]||{}).sort((a,b)=>b[1]-a[1])[0];return t?SC[t[0]]:"#9fe3da"};
  g.save();g.beginPath();g.rect(0,0,1080,1520);g.clip();g.lineJoin="round";
  // 地図の影
  g.shadowColor="rgba(0,0,0,0.35)";g.shadowBlur=40;g.shadowOffsetY=16;g.beginPath();feats.forEach(f=>path(f));g.fillStyle="rgba(255,255,255,0.13)";g.fill();g.shadowColor="transparent";
  for(const f of feats){const k=pkey(f.properties.name),on=k in pc;g.beginPath();path(f);
    if(on){g.globalCompositeOperation="screen";g.fillStyle=pcol(k)+"c0";g.fill();g.globalCompositeOperation="source-over"}
    g.strokeStyle=on?"rgba(255,255,255,0.9)":"rgba(255,255,255,0.28)";g.lineWidth=on?2.4:1.1;g.stroke()}
  g.restore();
  // 温泉地の点
  const by={};v.forEach(x=>{(by[x.name]=by[x.name]||[]).push(x)});
  const pts=Object.entries(by).map(([nm,L])=>{const w=L.map(vGeo).find(Boolean),pr=L.find(x=>x.pref)?.pref;let xy=null;
    if(w)xy=pj([w[1],w[0]]);else if(pr)xy=capXY(pr,pj);
    const sp=[...new Set(L.flatMap(x=>x.sp||[]))].filter(k=>SC[k]);
    return xy&&isFinite(xy[0])&&xy[0]>-20&&xy[0]<1100&&xy[1]>340&&xy[1]<1520?{nm:nm.replace(/温泉郷?$/,""),L,x:xy[0],y:xy[1],cols:sp.length?sp.map(k=>SC[k]):["#9fe3da"],code:codeOf(L[0]).replace(/&[^;]+;/g,"")}:null}).filter(Boolean)
    .sort((a,b)=>a.L.length-b.L.length);
  pts.forEach(p=>p.r=12+6*Math.sqrt(p.L.length));
  const boxes=pts.map(p=>[p.x-p.r-4,p.y-p.r-4,p.x+p.r+4,p.y+p.r+4]);
  const segs=[];
  const segX=(a,b)=>{const o=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));return o(a[0],a[1],b[0])!==o(a[0],a[1],b[1])&&o(b[0],b[1],a[0])!==o(b[0],b[1],a[1])};
  boxes.push([60,350,340,760]);  // 左上の数字
  const hit=b=>b[0]<16||b[2]>1064||b[1]<340||b[3]>1500||boxes.some(o=>!(b[2]<o[0]||b[0]>o[2]||b[3]<o[1]||b[1]>o[3]));
  // 温泉地の札を先に置く（混んでいる所から）。札どうし・点・県名とは重ならず、線どうしは交わらない
  const near=p=>pts.filter(q=>Math.hypot(q.x-p.x,q.y-p.y)<160).length;
  const cand=[];for(let d=18;d<=560;d+=22)for(let k=0;k<24;k++){const t=[0,180,30,150,-30,-150,60,120,-60,-120,90,-90,15,165,-15,-165,45,135,-45,-135,75,105,-75,-105][k]*Math.PI/180;cand.push([d,Math.cos(t),Math.sin(t)])}
  const tags=[];
  for(const p of pts.slice().sort((a,b)=>near(b)-near(a)||b.L.length-a.L.length)){
    let pl=null;
    for(const [fs,cs2] of [[30,22],[25,19]]){
      g.font=`800 ${fs}px ${ZEN}`;const wn=g.measureText(p.nm).width;g.font=`800 ${cs2}px ${INT}`;const wc=g.measureText(p.code).width;
      const W=wn+wc+(fs>28?46:38),H=fs>28?50:42;
      for(const [d,ux,uy] of cand){const ax=p.x+ux*(p.r+d),ay=p.y+uy*(p.r+d);
        const x0=ux>.35?ax:ux<-.35?ax-W:ax-W/2,y0=uy>.35&&Math.abs(ux)<=.35?ay:uy<-.35&&Math.abs(ux)<=.35?ay-H:ay-H/2,b=[x0,y0,x0+W,y0+H];
        if(hit(b))continue;
        const ex2=Math.max(b[0],Math.min(p.x,b[2])),ey2=Math.max(b[1],Math.min(p.y,b[3])),sg=[[p.x,p.y],[ex2,ey2]];
        if(segs.some(q=>segX(sg,q)))continue;
        pl={p,b,cy:y0+H/2,wc,sg,fs,cs:cs2};break}
      if(pl)break}
    if(!pl)continue;boxes.push(pl.b);segs.push(pl.sg);tags.push(pl)}
  // 都道府県の名前（行ったところ）：空いている所にだけ
  const prefL=[];
  for(const f of feats){const k=pkey(f.properties.name);if(!(k in pc))continue;let [x,y]=cpath.centroid(f);if(!isFinite(x))continue;
    const t=f.properties.name;g.font=`900 34px ${ZEN}`;const w=g.measureText(t).width;
    for(const [dx,dy] of [[0,0],[0,44],[0,-44],[60,0],[-60,0],[0,80],[0,-80],[90,40],[-90,40],[90,-40],[-90,-40]]){const b=[x+dx-w/2-6,y+dy-22,x+dx+w/2+6,y+dy+22];if(!hit(b)){boxes.push(b);prefL.push([t,x+dx,y+dy]);break}}}
  // 描く順：線 → 点 → 県名 → 札
  g.lineCap="round";for(const t of tags){g.beginPath();g.moveTo(...t.sg[0]);g.lineTo(...t.sg[1]);g.strokeStyle="rgba(255,255,255,0.8)";g.lineWidth=2.5;g.stroke()}
  for(const p of pts){const r=p.r;
    const gl=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r*3);gl.addColorStop(0,p.cols[0]+"aa");gl.addColorStop(1,p.cols[0]+"00");g.fillStyle=gl;g.beginPath();g.arc(p.x,p.y,r*3,0,7);g.fill();
    const lg=g.createLinearGradient(p.x-r,p.y-r,p.x+r,p.y+r);(p.cols.length>1?p.cols:[p.cols[0],p.cols[0]]).forEach((cc,i,a)=>lg.addColorStop(i/(a.length-1),cc));
    g.beginPath();g.arc(p.x,p.y,r,0,7);g.fillStyle=lg;g.fill();g.lineWidth=5;g.strokeStyle="#fff";g.stroke()}
  g.textBaseline="middle";g.lineJoin="round";g.textAlign="center";g.font=`900 34px ${ZEN}`;
  for(const [t,x,y] of prefL){g.lineWidth=10;g.strokeStyle="rgba(6,34,36,0.92)";g.strokeText(t,x,y);g.fillStyle="#fff";g.fillText(t,x,y)}
  for(const {p,b,cy,wc,fs,cs} of tags){const pd=fs>28?18:14;
    g.beginPath();g.roundRect(b[0],b[1],b[2]-b[0],b[3]-b[1],(b[3]-b[1])/2);g.fillStyle="rgba(6,34,36,0.92)";g.fill();g.lineWidth=2;g.strokeStyle=p.cols[0];g.stroke();
    g.textAlign="left";g.fillStyle=p.cols[0];g.font=`800 ${cs}px ${INT}`;g.fillText(p.code,b[0]+pd,cy+1);
    g.fillStyle="#fff";g.font=`800 ${fs}px ${ZEN}`;g.fillText(p.nm,b[0]+pd+10+wc,cy+1)}
  g.textBaseline="alphabetic";
  // 数字（右上の空いたところ）
  [["温泉地",s.on,""],["都道府県",s.pr.size,"/47"],["入湯",s.n,"回"]].forEach(([l,n,u],i)=>{const cx=80,cy=440+i*130;
    stText(g,String(n),cx,cy,{font:`800 $px ${INT}`,size:84,maxW:160});g.font=`800 84px ${INT}`;const w=g.measureText(String(n)).width;
    stText(g,u,cx+w+6,cy,{font:`700 $px ${ZEN}`,size:30,color:"#bfe0dc",maxW:80});stText(g,l,cx,cy+40,{size:28,color:"#bfe0dc",maxW:200})});
  // 泉質の色の見本
  let lx=80,ly=1548;g.font=`700 27px ${ZEN}`;g.textBaseline="middle";
  for(const k of own){const w=g.measureText(k).width+56;if(lx+w>1000){lx=80;ly+=46;if(ly>1600)break}
    g.beginPath();g.arc(lx+12,ly,10,0,7);g.fillStyle=SC[k];g.fill();g.textAlign="left";g.fillStyle="#eef7f6";g.fillText(k,lx+30,ly+1);lx+=w}
  g.textBaseline="alphabetic";
  g.save();g.translate(0,110);stFoot(g);g.restore();return c;
}
async function openStory(make,name,title){
  $("det").onclick=null;
  $("det").innerHTML=`<div class="grab"></div><div class="hd"><span style="width:60px"></span><h2>ストーリーで共有</h2><button id="dX">閉じる</button></div><div class="stp"><div class="stimg sk"></div></div><p class="note">画像を作っています…</p>`;
  $("dX").onclick=closeDet;$("shDet").classList.add("open");$("det").scrollTop=0;
  const cv=await make();const blob=await new Promise(r=>cv.toBlob(r,"image/png"));const url=URL.createObjectURL(blob);
  const file=new File([blob],name,{type:"image/png"});const canShare=!!(navigator.canShare&&navigator.canShare({files:[file]}));
  $("det").innerHTML=`<div class="grab"></div><div class="hd"><span style="width:60px"></span><h2>ストーリーで共有</h2><button id="dX">閉じる</button></div>
  <div class="stp"><img class="stimg" src="${url}" alt="${esc(title)}のストーリー画像"></div>
  ${canShare?`<button type="button" class="save" id="stShare">共有する（インスタを選ぶ）</button>`:""}
  <a class="save sub2" id="stSave" href="${url}" download="${esc(name)}" style="display:flex;align-items:center;justify-content:center;text-decoration:none">画像を保存</a>
  <div class="pan stl"><b>インスタのストーリーに載せるには</b><ol><li>${canShare?"「共有する」からInstagramを選び、「ストーリーズ」を押します":"画像を保存して、インスタのストーリーで写真を選びます"}</li><li>スタンプの「リンク」で、アプリのURLを貼ると、見た人がそのまま開けます</li></ol>
  <button type="button" class="pbtn" id="stCopy">アプリのURLをコピー</button></div>`;
  $("dX").onclick=()=>{closeDet();URL.revokeObjectURL(url)};
  if(canShare)$("stShare").onclick=async()=>{try{await navigator.share({files:[file],title})}catch(e){if(e.name!=="AbortError")toast("共有できませんでした。画像を保存してください")}};
  $("stCopy").onclick=async()=>{toast(await copyText(APP_URL)?"URLをコピーしました":APP_URL)};
}
let lastRank=null;
function openDet(id,fromRank){
  $("det").onclick=null;
  const x=shown().find(v=>v.id===id)||(fAll||[]).find(v=>v.id===id)||visits.find(v=>v.id===id);if(!x)return;
  const ro=isDemo||!!x.owner;const d=x.date.split("-");
  $("det").innerHTML=`<div class="grab"></div><div class="hd">${fromRank&&lastRank?'<button id="dBack" class="back">‹ ランキング</button>':'<span style="width:60px"></span>'}<h2>入湯記録</h2><button id="dX">閉じる</button></div>
  <div class="tkt" id="tkt">${glass(x)}${liquid(x)}<div class="tin"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px"><span class="code n">${codeOf(x)}</span><span class="n tdt">${d[0]}<br>${+d[1]}月${+d[2]}日</span></div>
  <div style="font-size:24px;font-weight:900;margin-top:6px">${esc(x.name)}</div><div class="tsub">${esc([x.pref,x.fac].filter(Boolean).join("・"))}</div>${chips(x.sp)}
  <div class="g"><div><small>源泉温度</small><b class="n">${x.temp?esc(x.temp)+"℃":"—"}</b></div><div><small>pH</small><b class="n">${esc(x.ph||"—")}</b></div><div><small>液性</small><b class="lq">${liqHtml(x)}</b></div><div><small>入浴</small><b class="n">${x.min?esc(x.min)+"分":"—"}</b></div></div>
  <div class="tst">${"★".repeat(+x.rate||0)}</div></div></div>
  ${!x.owner?`<button type="button" class="shr" id="dShare"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>ストーリーで共有</button>`:""}
  ${!guest()&&!String(x.id).startsWith("local-")?`<div class="dlk">${likeBtn(x.id)}<span data-lkn="${esc(x.id)}">${likeNames(x.id)||(x.owner?"":'<small class="lkn">フレンドが♨を付けると、ここに出ます</small>')}</span></div>`:""}
  ${x.spName||x.src||x.addr?`<div class="memo" style="white-space:normal">${x.spName?`<small style="color:var(--mut)">泉質名</small><br>${esc(x.spName)}<br>`:""}${x.src?`<small style="color:var(--mut)">源泉名</small><br>${esc(x.src)}<br>`:""}${x.addr?`<small style="color:var(--mut)">住所</small><br>${esc(x.addr)}`:""}</div>`:""}
  ${anaHtml(x.ana)}
  ${(x.others||[]).map((o,i)=>`<div class="memo oth" style="white-space:normal"><small style="color:var(--mut)">源泉${i+2}${o.source?"："+esc(o.source):""}</small><br>${[o.temp?esc(o.temp)+"℃":"",o.ph?"pH "+esc(o.ph):""].filter(Boolean).join("・")||"—"}${o.spring_name?`<br>${esc(o.spring_name)}`:""}${chips(o.springs)}</div>${anaHtml(o.analysis)}`).join("")}
  ${x.lat!=null?`<p class="note"><a href="https://www.google.com/maps/search/?api=1&query=${+x.lat},${+x.lng}" target="_blank" rel="noopener">Googleマップで開く</a></p>`:""}
  ${x.memo?`<div class="memo">${esc(x.memo)}</div>`:""}
  ${ro?`<p class="note">${esc(x.ownerName||who?.name||"")}さんの記録です。メモは本人だけが見られます。</p>`:`<div class="act"><button id="dE">編集</button><button class="del" id="dD">削除</button></div>`}`;
  const tk=$("tkt");if(tk&&!RM.matches){const mv=e=>{const r=tk.getBoundingClientRect();tk.style.setProperty("--mx",((e.clientX-r.left)/r.width*100).toFixed(1)+"%");tk.style.setProperty("--my",((e.clientY-r.top)/r.height*100).toFixed(1)+"%")};tk.addEventListener("pointermove",mv);tk.addEventListener("pointerdown",mv)}
  if($("dShare"))$("dShare").onclick=()=>openStory(()=>storyRecord(x),`yumeguri-${x.date}.png`,x.name);
  if(fromRank&&lastRank)$("dBack").onclick=()=>openRank(lastRank.k,lastRank.v);
  $("shDet").classList.add("open");
  $("dX").onclick=closeDet;
  if(!ro){$("dE").onclick=()=>{closeDet();openForm(x)};let armed=false;$("dD").onclick=()=>{if(armed)return del(x.id);armed=true;$("dD").textContent="もう一度押して削除";}}
}
function closeDet(){$("shDet").classList.remove("open")}
// ---- 記録のランキング（パスポートの「記録」の欄を押したとき）
const RANK={
  tempHi:["源泉温度が高い順","temp",-1,n=>n+"℃"],tempLo:["源泉温度が低い順","temp",1,n=>n+"℃"],
  phLo:["酸性が強い順（pHが低い順）","ph",1,n=>"pH "+n],phHi:["アルカリ性が強い順（pHが高い順）","ph",-1,n=>"pH "+n],
  rate:["評価が高い順","rate",-1,n=>"★"+n],first:["古い順","date",1,d=>fmtMD(d)+"（"+d.slice(0,4)+"）"],last:["新しい順","date",-1,d=>fmtMD(d)+"（"+d.slice(0,4)+"）"]};
const RPAIR={tempHi:"tempLo",tempLo:"tempHi",phLo:"phHi",phHi:"phLo",first:"last",last:"first"};
function openRank(k,v){
  lastRank={k,v};
  const [title,key,dir,fmt]=RANK[k];
  // 源泉温度・pHは、2本目以降の源泉も1行ずつ並べる
  let rows=[];
  for(const x of v){
    if(key==="temp"||key==="ph"){for(const o of[null,...(x.others||[])]){const n=num(o?o[key]:x[key]);if(n!=null)rows.push({x,o,val:n})}}
    else if(key==="rate"){if(+x.rate>0)rows.push({x,val:+x.rate})}
    else rows.push({x,val:x.date});
  }
  rows.sort((a,b)=>{const c=key==="date"?String(a.val).localeCompare(String(b.val)):a.val-b.val;return c*dir||b.x.date.localeCompare(a.x.date)});
  const vals=rows.map(r=>r.val),mx=Math.max(...vals.filter(n=>typeof n==="number"),1),mn=Math.min(...vals.filter(n=>typeof n==="number"),0);
  const bar=r=>typeof r.val!=="number"?"":`<i style="width:${Math.max(4,(r.val-Math.min(mn,0))/Math.max(1e-9,mx-Math.min(mn,0))*100)}%"></i>`;
  const missing=key==="temp"||key==="ph"?v.filter(x=>num(x[key])==null&&!(x.others||[]).some(o=>num(o[key])!=null)).length:0;
  $("det").innerHTML=`<div class="grab"></div><div class="hd"><span style="width:60px"></span><h2>${who?esc(who.name)+"さんの":""}記録のランキング</h2><button id="dX">閉じる</button></div>
  <div class="rk-h"><b>${title}</b>${RPAIR[k]?`<button type="button" class="rk-sw" data-rk="${RPAIR[k]}">逆の順にする</button>`:""}</div>
  <ol class="rk">${rows.map((r,i)=>`<li><button type="button" data-id="${esc(r.x.id)}"><span class="rk-n n">${i+1}</span><span class="rk-m"><b>${esc(r.x.name)}${r.x.fac?"・"+esc(r.x.fac):""}</b><small>${r.o?.source?esc(r.o.source)+"・":r.x.src&&(key==="temp"||key==="ph")&&(r.x.others||[]).length?esc(r.x.src)+"・":""}${fmtMD(r.x.date)}（${r.x.date.slice(0,4)}）${r.x.pref?"・"+esc(r.x.pref):""}</small><span class="rk-bar">${bar(r)}</span></span><b class="rk-v n">${fmt(r.val)}</b></button></li>`).join("")}</ol>
  ${rows.length?"":'<p class="empty">まだ記録がありません</p>'}
  ${missing?`<p class="note">${key==="temp"?"源泉温度":"pH"}が入っていない記録が${missing}件あります。記録を開いてAI検索や分析書の撮影で埋めると、ここに並びます。</p>`:""}`;
  $("dX").onclick=closeDet;
  $("det").onclick=e=>{const sw=e.target.closest(".rk-sw");if(sw){openRank(sw.dataset.rk,v);return}const b=e.target.closest(".rk [data-id]");if(b)openDet(b.dataset.id,true)};
  $("shDet").classList.add("open");$("det").scrollTop=0;
}

// ---- friends
let metric="springs",pick=null;
const METS=[["springs","泉質",10],["prefs","都道府県",47],["onsen","温泉地",0],["visits","入湯回数",0]];
const fromF=r=>({...fromRow(r),owner:r.owner,ownerName:r.owner_name});
async function loadBoard(){
  if(guest())return;
  const {data}=await sb.rpc("friend_board");board=data||[];drawWho();
}
async function loadAllFriendVisits(force){
  if(guest())return[];
  if(fAll&&!force)return fAll;
  const {data,error}=await sb.rpc("friend_visits",{fid:null});
  fAll=error?[]:(data||[]).map(fromF);loadCodes(fAll.map(x=>x.name));return fAll;
}
// ヒーローの「誰の記録を見るか」
function drawWho(){
  const fr=board.filter(r=>!r.is_me);
  $("who").hidden=!fr.length;if(!fr.length)return;
  $("who").innerHTML=`<button data-w="" aria-pressed="${!who}">自分</button>`+fr.map(r=>`<button data-w="${r.id}" aria-pressed="${who?.id===r.id}"${r.shares?"":' class="off"'}>${esc(r.name)}</button>`).join("");
}
async function setWho(id){
  if(!id){who=null;fv=[];year="all";loading=false;render();return}
  const r=board.find(b=>b.id===id);if(!r)return;
  if(!r.shares){toast(`${r.name}さんは記録を公開していません`);return}
  who={id,name:r.name};fv=[];year="all";loading=true;render();
  const {data,error}=await sb.rpc("friend_visits",{fid:id});
  if(who?.id!==id)return;
  loading=false;
  if(error){toast("読み込めませんでした");render();return}
  fv=(data||[]).map(fromF);render();loadCodes(fv.map(x=>x.name));loadLikes(fv.slice(0,500).map(x=>x.id)).then(()=>{if(who?.id===id)render()});
}
$("who").onclick=e=>{const b=e.target.closest("[data-w]");if(b)setWho(b.dataset.w||null)};
// ---- フレンド（SNSのように：上に丸いアイコン、タイムライン、ランキング、フレンド管理）
let ft="tl",feedN=15,likes={},notifs=[];
const LSEEN="likes-seen";
function avatar(name,id,cls=""){let h=2166136261;for(const c of String(id||name)+String(name)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)>>>0}h=h%360;
  return `<span class="av ${cls}" style="--h:${h}" aria-hidden="true">${esc(String(name||"?").trim().slice(0,1))}</span>`}
const DAY=864e5;
function ago(d){const n=Math.round((new Date(today()+"T00:00:00")-new Date(String(d).slice(0,10)+"T00:00:00"))/DAY);
  return n<=0?"今日":n===1?"昨日":n<7?n+"日前":n<35?Math.floor(n/7)+"週間前":fmtMD(d)+(String(d).slice(0,4)!==today().slice(0,4)?"（"+String(d).slice(0,4)+"）":"")}
function agoT(t){const m=Math.round((Date.now()-new Date(t))/6e4);return m<1?"たった今":m<60?m+"分前":m<1440?Math.floor(m/60)+"時間前":ago(new Date(t).toLocaleDateString("sv-SE"))}
function setFT(k){ft=k;document.querySelectorAll("#ftabs [data-ft]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.ft===k)));
  $("fTl").hidden=k!=="tl";$("fRk").hidden=k!=="rk";$("fMg").hidden=k!=="mg";if(k==="tl")seenLikes()}
$("ftabs").onclick=e=>{const b=e.target.closest("[data-ft]");if(b)setFT(b.dataset.ft)};
async function loadFriends(){
  if(guest())return askLogin("フレンドと比べるにはログインが必要です。このブラウザに保存した記録は、そのままアカウントに移ります。");
  $("myCode").textContent=profile?.friend_code||"------";
  if(!board.length){const c=`<div class="sk-card"><i class="sk sq"></i><div>${SK("50%")}${SK("80%",.8)}</div></div>`;$("feed").innerHTML=c+c+c;$("stories").innerHTML=`<span class="st-i">${SK("56px",3.5)}</span>`.repeat(4)}
  const [l,b]=await Promise.all([sb.rpc("friend_list"),sb.rpc("friend_board"),loadAllFriendVisits(true),loadNotifs()]);
  const list=l.data||[];board=b.data||[];drawWho();
  const inc=list.filter(f=>f.status==="pending"&&f.incoming);
  $("reqs").innerHTML=list.filter(f=>f.status==="pending").map(f=>`<div class="req"><span>${avatar(f.name,f.id,"s")}${esc(f.name)}${f.incoming?"さんから申請":"さんに申請中"}</span><div>${f.incoming?`<button class="ok" data-acc="${f.id}">承認</button><button data-rm="${f.id}">断る</button>`:`<button data-rm="${f.id}">取り消す</button>`}</div></div>`).join("");
  $("reqDot").hidden=!inc.length;
  await loadLikes((fAll||[]).slice(0,300).map(x=>x.id));
  drawStories();drawFeed();drawFriends();drawBoard();badge();
}
// 上の丸いアイコン（1週間以内に入った人は輪が光る）
function drawStories(){
  const fr=board.filter(r=>!r.is_me).sort((a,b)=>String(b.last_date||"").localeCompare(String(a.last_date||"")));
  const fresh=d=>d&&(Date.now()-new Date(d+"T00:00:00"))<7*DAY;
  $("stories").innerHTML=`<button class="st-i" data-add="1"><span class="av add-av" aria-hidden="true">＋</span><small>追加</small></button>`+
    fr.map(r=>`<button class="st-i${fresh(r.last_date)&&r.shares?" new":""}" data-fid="${r.id}">${avatar(r.name,r.id,"l")}<small>${esc(r.name)}</small></button>`).join("");
}
$("stories").onclick=e=>{const b=e.target.closest(".st-i");if(!b)return;if(b.dataset.add){setFT("mg");$("fCodeIn").focus();return}if(b.dataset.fid)openFriend(b.dataset.fid)};
// ♨（いいね）
async function loadLikes(ids){
  ids=ids.filter(id=>id&&!String(id).startsWith("local-"));if(!ids.length||guest())return;
  const {data,error}=await sb.rpc("visit_likes",{ids});if(error)return;
  for(const id of ids)likes[id]={n:0,mine:false,names:[]};
  for(const r of data||[])likes[r.visit_id]={n:r.n,mine:r.mine,names:r.names||[]};
}
const likeBtn=(id)=>{const L=likes[id]||{n:0,mine:false};return `<button type="button" class="like" data-like="${esc(id)}" aria-pressed="${L.mine}" aria-label="♨を${L.mine?"外す":"付ける"}"><span class="lk">♨</span><b class="n">${L.n||""}</b></button>`};
const likeNames=(id,mine)=>{const L=likes[id];if(!L?.n)return"";const ns=L.names.filter(n=>!(L.mine&&n===profile?.name));
  const who=[L.mine?"あなた":null,...ns].filter(Boolean);return `<small class="lkn">${esc(who.slice(0,3).join("、"))}${who.length>3?` ほか${who.length-3}人`:""}が♨</small>`};
async function toggleLike(id,btn){
  if(guest())return;btn.disabled=true;
  const {data,error}=await sb.rpc("toggle_like",{vid:id});btn.disabled=false;
  if(error){toast(/010|function/.test(error.message)?"♨はまだ使えません（010のSQLを実行してください）":"付けられませんでした");return}
  const L=likes[id]||{n:0,mine:false,names:[]};L.mine=data.liked;L.n=data.n;
  if(profile?.name){L.names=L.names.filter(n=>n!==profile.name);if(L.mine)L.names.unshift(profile.name)}likes[id]=L;
  document.querySelectorAll(`[data-like="${CSS.escape(id)}"]`).forEach(b=>{b.outerHTML=likeBtn(id)});
  document.querySelectorAll(`[data-lkn="${CSS.escape(id)}"]`).forEach(e=>{e.innerHTML=likeNames(id)});
  if(L.mine&&!RM.matches)document.querySelectorAll(`[data-like="${CSS.escape(id)}"] .lk`).forEach(e=>e.classList.add("pop"));
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-like]");if(b){e.stopPropagation();toggleLike(b.dataset.like,b)}},true);
// 自分の記録に付いた♨（お知らせ）
async function loadNotifs(){if(guest())return;const {data,error}=await sb.rpc("likes_received",{lim:30});notifs=error?[]:(data||[]);badge()}
function badge(){const seen=+localStorage.getItem(LSEEN)||0;const n=notifs.filter(x=>new Date(x.created_at)>seen).length;
  const dot=n>0||!$("reqDot").hidden;$("tFr").classList.toggle("has-dot",dot);return n}
function seenLikes(){if(!notifs.length)return;const n=badge();drawNotif(n);setTimeout(()=>{localStorage.setItem(LSEEN,Date.now());badge()},1500)}
function drawNotif(nNew){
  const list=notifs.slice(0,nNew>3?nNew:3);
  $("notif").innerHTML=list.length?`<div class="pan ntf"><h3>あなたの記録への♨${nNew?`<span class="new">${nNew}件の新着</span>`:""}</h3>${list.map((x,i)=>`<button class="nt${i<nNew?" fresh":""}" data-id="${esc(x.visit_id)}">${avatar(x.liker,x.liker,"s")}<span><b>${esc(x.liker)}</b>さんが <b>${esc(x.visit_name)}</b> に♨しました</span><small>${agoT(x.created_at)}</small></button>`).join("")}</div>`:"";
}
$("notif").onclick=e=>{const b=e.target.closest("[data-id]");if(b)openDet(b.dataset.id)};
// タイムライン
function drawFeed(){
  const all=fAll||[];const mine=new Set(visits.map(x=>nkey(x.name)));
  // その人にとって初めての温泉地か
  const firstOf={};for(const x of all.slice().sort((a,b)=>a.date.localeCompare(b.date))){const k=x.owner+"|"+nkey(x.name);if(!firstOf[k])firstOf[k]=x.id}
  const list=all.slice(0,feedN);
  $("feed").innerHTML=list.length?list.map(x=>{const d=x.date.split("-");
    const tags=[firstOf[x.owner+"|"+nkey(x.name)]===x.id?'<span class="tg t1">はじめての温泉地</span>':"",mine.has(nkey(x.name))?'<span class="tg t2">あなたも入った</span>':'<span class="tg t3">あなたはまだ</span>'].join("");
    return `<article class="post"><header><button class="ph" data-fid="${x.owner}">${avatar(x.ownerName,x.owner)}<span><b>${esc(x.ownerName)}</b><small>${ago(x.date)}${x.pref?"・"+esc(x.pref):""}</small></span></button></header>
    <button class="pb" data-id="${esc(x.id)}"><span class="code n">${codeOf(x)}</span><span class="pm"><b>${esc(x.name)}</b><small>${esc(x.fac||"")}</small>${chips(x.sp)}</span></button>
    <div class="pst"><span>源泉<b class="n">${x.temp?esc(x.temp)+"℃":"—"}</b></span><span>pH<b class="n">${esc(x.ph||"—")}</b></span><span>評価<b>${"★".repeat(+x.rate||0)||"—"}</b></span><span class="n dt">${+d[1]}/${+d[2]}</span></div>
    <div class="tags">${tags}</div>
    <footer>${likeBtn(x.id)}<span data-lkn="${esc(x.id)}">${likeNames(x.id)}</span></footer></article>`}).join("")
    :`<div class="empty first"><p><b>${board.some(r=>!r.is_me)?"フレンドの記録はまだありません":"フレンドを追加しよう"}</b></p><p>フレンドが温泉に入ると、ここに流れてきます。♨を付けて応援できます。</p><button class="save" type="button" id="goAdd">フレンドを追加</button></div>`;
  $("feedMore").hidden=all.length<=feedN;
}
$("feed").onclick=e=>{if(e.target.id==="goAdd"){setFT("mg");$("fCodeIn").focus();return}
  const f=e.target.closest("[data-fid]");if(f){openFriend(f.dataset.fid);return}const b=e.target.closest("[data-id]");if(b)openDet(b.dataset.id)};
$("feedMore").onclick=async()=>{feedN+=15;await loadLikes((fAll||[]).slice(feedN-15,feedN).map(x=>x.id));drawFeed()};
// フレンド管理の一覧
function drawFriends(){
  const fr=board.filter(r=>!r.is_me);$("frCnt").textContent=fr.length?fr.length+"人":"";
  $("frs").innerHTML=fr.length?fr.map(r=>`<button class="frow" data-fid="${r.id}">${avatar(r.name,r.id)}<span><b>${esc(r.name)}</b><small>${r.shares?(r.last_date?`最後の入湯 ${ago(r.last_date)}`:"まだ記録なし"):"記録は非公開"}・${r.visits}回・${r.onsen}温泉地</small></span><i>›</i></button>`).join(""):'<p class="note">フレンドが承認すると、ここに出ます。</p>';
}
$("frs").onclick=e=>{const b=e.target.closest("[data-fid]");if(b)openFriend(b.dataset.fid)};
// フレンドのプロフィール（インスタのプロフィールのように）
function openFriend(id){
  const r=board.find(x=>x.id===id);if(!r)return;const mine=board.find(x=>x.is_me);
  const v=(fAll||[]).filter(x=>x.owner===id);
  const myOn=new Set(visits.map(x=>nkey(x.name)));
  const notYet=[...new Map(v.filter(x=>!myOn.has(nkey(x.name))).map(x=>[nkey(x.name),x])).values()];
  const both=[...new Set(v.filter(x=>myOn.has(nkey(x.name))).map(x=>x.name))];
  $("det").onclick=null;
  $("det").innerHTML=`<div class="grab"></div><div class="hd"><span style="width:60px"></span><h2>プロフィール</h2><button id="dX">閉じる</button></div>
  <div class="prof">${avatar(r.name,r.id,"xl")}<div><b>${esc(r.name)}</b><small>${r.shares?(r.last_date?`最後の入湯 ${ago(r.last_date)}`:"まだ記録なし"):"記録は非公開"}</small></div></div>
  <div class="pnum"><div><b class="n">${r.visits}</b><small>入湯</small></div><div><b class="n">${r.onsen}</b><small>温泉地</small></div><div><b class="n">${r.prefs}</b><small>都道府県</small></div><div><b class="n">${r.springs}<span>/10</span></b><small>泉質</small></div>${r.avg_rate?`<div><b class="n">${r.avg_rate}</b><small>平均★</small></div>`:""}</div>
  ${r.shares?`<div class="pgo"><button data-go="log">ログ</button><button data-go="map">地図</button><button data-go="pass">パスポート</button></div>`:""}
  ${r.shares&&v.length?`<h3 class="sh3">最近の入湯</h3><div class="grid3">${v.slice(0,9).map(x=>`<button class="gi" data-id="${esc(x.id)}"><span class="code n">${codeOf(x)}</span><small>${esc(x.name)}</small><i class="n">${fmtMD(x.date)}</i></button>`).join("")}</div>`:""}
  ${notYet.length?`<h3 class="sh3">あなたがまだ入っていない温泉 <small>${notYet.length}</small></h3><div class="cands">${notYet.slice(0,12).map(x=>`<button data-id="${esc(x.id)}">${esc(x.name)}${x.rate?` <i>${"★".repeat(x.rate)}</i>`:""}</button>`).join("")}</div>`:""}
  ${both.length?`<h3 class="sh3">ふたりとも入った温泉</h3><p class="s">${both.slice(0,15).map(esc).join("、")}${both.length>15?` ほか${both.length-15}`:""}</p>`:""}
  ${mine?`<details class="pcmp"><summary>くわしく比べる</summary>${cmpHtml(r,mine,false)}</details>`:""}
  <button type="button" class="unf" data-unf="${r.id}">フレンドを解除</button>`;
  $("dX").onclick=closeDet;
  $("det").onclick=e=>{const g=e.target.closest("[data-go]");if(g){closeDet();const go=g.dataset.go;setWho(id);setTab(go);if(go==="pass")setPT("ana");return}
    const u=e.target.closest("[data-unf]");if(u){if(u.dataset.armed){closeDet();setRel(id,false);return}u.dataset.armed=1;u.textContent="もう一度押すと解除します";return}
    const b=e.target.closest("[data-id]");if(b)openDet(b.dataset.id)};
  $("shDet").classList.add("open");$("det").scrollTop=0;
}
function drawBoard(){
  $("met").innerHTML=METS.map(([k,l])=>`<button data-m="${k}" aria-pressed="${k===metric}">${l}</button>`).join("");
  const rows=board.slice().sort((a,b)=>b[metric]-a[metric]),mx=Math.max(1,...rows.map(r=>r[metric]));
  $("board").innerHTML=rows.length<2?`<p class="note">フレンドが承認すると、ここで比べられます。</p>`:"";
  $("board").innerHTML+=rows.map((r,i)=>`<button class="lb-row${r.is_me?" me":""}" data-p="${r.id}"><b class="n">${i+1}</b><span>${esc(r.name)}${r.is_me?"（自分）":""}</span><i style="width:${r[metric]/mx*100}%"></i><b class="n">${r[metric]}</b></button>`).join("");
  const mine=board.find(r=>r.is_me),p=board.find(r=>r.id===pick&&!r.is_me);
  $("cmp").innerHTML=p&&mine?cmpHtml(p,mine):"";
}
function cmpHtml(p,mine,unf=true){
  const same=p.onsen_names.filter(n=>mine.onsen_names.includes(n));
  const theirOn=p.onsen_names.filter(n=>!mine.onsen_names.includes(n));
  const myOn=mine.onsen_names.filter(n=>!p.onsen_names.includes(n));
  const theirSp=p.spring_list.filter(s=>!mine.spring_list.includes(s)),mySp=mine.spring_list.filter(s=>!p.spring_list.includes(s));
  const theirPr=p.pref_list.filter(s=>!mine.pref_list.includes(s)),myPr=mine.pref_list.filter(s=>!p.pref_list.includes(s));
  const vs=(l,a,b,u="")=>`<div class="vs"><span class="n">${a}${u}</span><small>${l}</small><span class="n">${b}${u}</span><i style="--a:${a/Math.max(1,a+b)*100}%"></i></div>`;
  const list=(t,a)=>`<p><small>${t}</small><br>${a.length?a.slice(0,15).map(esc).join("、")+(a.length>15?` ほか${a.length-15}`:""):"なし"}</p>`;
  return `<div class="cmp"><p class="cmph"><b>あなた</b><span>vs</span><b>${esc(p.name)}さん</b></p>
  ${vs("入湯回数",mine.visits,p.visits)}${vs("温泉地",mine.onsen,p.onsen)}${vs("都道府県",mine.prefs,p.prefs)}${vs("泉質",mine.springs,p.springs)}
  ${list("どちらも入った温泉",same)}${list(`${p.name}さんだけが入った温泉（次の候補に）`,theirOn)}${list("あなただけが入った温泉",myOn)}
  ${list(`${p.name}さんだけの泉質`,theirSp)}${list("あなただけの泉質",mySp)}${list(`${p.name}さんだけが行った県`,theirPr)}${list("あなただけが行った県",myPr)}
  ${unf?`<button class="unf" data-unf="${p.id}">フレンドを解除</button>`:""}</div>`;
}
async function setRel(id,accept){
  const q=accept?sb.from("friendships").update({status:"accepted"}).eq("requester",id).eq("addressee",me.id)
    :sb.from("friendships").delete().or(`and(requester.eq.${me.id},addressee.eq.${id}),and(requester.eq.${id},addressee.eq.${me.id})`);
  const {error}=await q;if(error)toast("うまくいきませんでした");loadFriends();
}

// ---- settings
// 右上の「設定」は、パスポートの「設定」タブを開く
function openSet(){setTab("pass");setPT("set")}
function fillSet(){
  $("sGuest").hidden=!guest();$("sAcct").hidden=guest();
  if(guest())return;
  $("sName").value=profile?.name||"";$("sEmail").textContent=me?.email?`ログイン中：${me.email.endsWith("@users.onsen-log.app")?me.email.split("@")[0]:me.email}`:"";
  $("sAdmin").hidden=!profile?.is_admin;$("sShare").checked=profile?.share_log!==false;
  $("sPtsV").textContent=(quotaInfo?.plan||profile?.plan)==="plus"?"plusプラン":"無料プラン";
}
$("sPts").onclick=()=>setPT("pts");
$("sCopyUrl").onclick=async()=>{toast(await copyText(APP_URL)?"アプリのURLをコピーしました":APP_URL)};
$("ptLogin").onclick=()=>askLogin(SAVE_MSG);
$("sShare").onchange=async e=>{
  const v=e.target.checked;const {error}=await sb.from("profiles").update({share_log:v}).eq("id",me.id);
  if(error){e.target.checked=!v;toast("変えられませんでした（007のSQLは実行しましたか？）");return}
  profile.share_log=v;toast(v?"フレンドに記録を見せます":"フレンドには記録を見せません");
};
let quotaInfo=null,usageRows=[],creditRows=[],histN=15;
async function fillPts(){
  $("ptGuest").hidden=!guest();$("ptBody").hidden=guest();if(guest())return;
  $("promoMsg").textContent="";
  if(!quotaInfo)$("planCard").innerHTML=`<div class="plan">${SK("40%",1.4)}${SK("70%",.9)}</div>`;
  await Promise.all([loadQuota(),loadBill(),loadUsage()]);drawPlan();
}
async function loadQuota(){
  try{const q=(await callAI({mode:"quota"})).quota;quotaInfo=q;
    const n=left(q),mLeft=Math.max(0,q.limit-q.used),d=new Date(),next=new Date(d.getFullYear(),d.getMonth()+1,1),days=Math.ceil((next-d)/DAY);
    $("quota").innerHTML=`<div class="qbig"><b class="n">${n}<span class="u">pt</span></b><small>いま使えるポイント</small></div>
    <div class="qbar" role="img" aria-label="今月のポイントの残り ${mLeft}/${q.limit}"><i style="width:${q.limit?mLeft/q.limit*100:0}%"></i>${q.bonus>0?`<i class="b" style="width:${Math.min(100,q.bonus/Math.max(q.limit,1)*100)}%"></i>`:""}</div>
    <div class="qrow"><span><i class="lg"></i>今月のポイント</span><b class="n">${mLeft} / ${q.limit}pt</b></div>
    <div class="qrow"><span><i class="lg b"></i>追加ポイント（期限なし）</span><b class="n">${Math.max(0,q.bonus||0)}pt</b></div>
    <div class="qrow"><span>今月のポイントが戻る日</span><b>${next.getMonth()+1}月1日（あと${days}日）</b></div>
    <div class="qrow"><span>目安</span><b>Web検索 ${Math.floor(n/q.cost.web)}回 / 分析書 ${Math.floor(n/q.cost.scan)}回</b></div>`;
    $("ptNote").textContent=`Web検索は1回${q.cost.web}pt、分析書の読み取りは1回${q.cost.scan}ptです。`;
  }catch(e){$("quota").innerHTML='<p class="note">ポイントを読み込めませんでした</p>'}
}
// 試験運用中（テスト用のキー）は、管理者だけが購入できる
const canBuy=()=>!!billInfo?.enabled&&(!billInfo.test||!!profile?.is_admin);
// いまのプラン
function drawPlan(){
  const b0=billInfo,q=quotaInfo,plus=(b0?.plan||q?.plan)==="plus";
  const b=b0&&{...b0,enabled:canBuy()};
  $("planCard").className="plan"+(plus?" plus":"");
  $("planCard").innerHTML=`<small>いまのプラン</small><b>${plus?"plusプラン":"無料プラン"}</b><span>毎月 ${q?.limit??(plus?200:30)}pt${plus&&b?.plan_until&&b?.plan_status!=="canceling"?`・次の更新 ${new Date(b.plan_until).toLocaleDateString("ja-JP")}`:""}</span>
  ${b?.plan_status==="past_due"?'<p class="warn">支払いができていません。「支払いの管理」からカードを確認してください。</p>':""}
  ${plus&&b?.plan_status==="canceling"?`<p class="warn soft">解約済みです。${b.plan_until?new Date(b.plan_until).toLocaleDateString("ja-JP")+"まで":"期間の終わりまで"}plusプランを使えて、そのあと自動で無料プランに戻ります。それ以降に支払いは発生しません。</p>`:""}
  ${plus&&b?.can_manage?`<button type="button" id="bManage">${b?.plan_status==="canceling"?"支払いの管理（解約の取り消し）":"支払いの管理・解約"}</button>`:""}
  ${!plus&&b?.enabled?`<button type="button" id="bUp">plusにする　${yen(b.plus.amount)}/月</button>`:""}
  ${!plus&&b?.enabled?`<p class="terms">月額${yen(b.plus.amount)}（税込）・毎月${b.plus.pt}pt。申し込み日から毎月自動で更新されます。いつでも解約でき、解約後も支払い済みの期間の終わりまで使えます。解約は、このカードの「支払いの管理・解約」から行えます。<a href="tokushoho.html">特定商取引法に基づく表記</a></p>`:""}
  ${!plus&&b?.can_manage?'<button type="button" class="lnk" id="bManage">支払いの履歴・領収書</button>':""}
  ${b?.test&&!profile?.is_admin&&!plus?'<p class="terms">いまは試験運用中のため、ポイントの購入とplusプランの申し込みはお休みしています。ポイントが足りないときは、プロモーションコードで追加できます。</p>':""}
  ${b?.test&&profile?.is_admin?'<em>テスト中（管理者にだけ購入ボタンを表示）：本物のカードでは支払えません</em>':""}`;
  if($("bManage"))$("bManage").onclick=e=>goBill({mode:"portal"},e.currentTarget);
  if($("bUp"))$("bUp").onclick=e=>goBill({mode:"checkout",item:"plus"},e.currentTarget);
  $("sPtsV").textContent=plus?"plusプラン":"無料プラン";
}
// 使用の推移と履歴
async function loadUsage(){
  const since=new Date();since.setMonth(since.getMonth()-5,1);since.setHours(0,0,0,0);
  const [u,c]=await Promise.all([
    sb.from("ai_usage").select("kind,cached,failed,pt,bonus_pt,created_at").eq("user_id",me.id).gte("created_at",since.toISOString()).order("created_at",{ascending:false}).limit(1000),
    sb.from("credits").select("pt,reason,ref,created_at").eq("user_id",me.id).order("created_at",{ascending:false}).limit(200)]);
  usageRows=u.data||[];creditRows=c.data||[];drawUsage();drawHist();
}
function drawUsage(){
  const now=new Date(),ms=[];for(let i=5;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);ms.push({k:d.getFullYear()+"-"+(d.getMonth()+1),l:(d.getMonth()+1)+"月",m:0,b:0,web:0,scan:0})}
  const by=Object.fromEntries(ms.map(x=>[x.k,x]));
  for(const r of usageRows){const d=new Date(r.created_at),x=by[d.getFullYear()+"-"+(d.getMonth()+1)];if(!x)continue;x.m+=+r.pt||0;x.b+=+r.bonus_pt||0;if(!r.cached&&!r.failed)x[r.kind==="web"?"web":"scan"]++}
  const mx=Math.max(1,...ms.map(x=>x.m+x.b)),cur=ms[5];
  $("usage").innerHTML=`<div class="ubars">${ms.map((x,i)=>`<div class="ub${i===5?" now":""}"><b class="n">${x.m+x.b||""}</b><div class="col"><i class="b" style="height:${x.b/mx*100}%"></i><i style="height:${x.m/mx*100}%"></i></div><small>${x.l}</small></div>`).join("")}</div>
  <div class="ulg"><span><i class="lg"></i>今月のポイント</span><span><i class="lg b"></i>追加ポイント</span></div>
  <p class="s">今月は ${cur.m+cur.b}pt 使いました（Web検索 ${cur.web}回・分析書 ${cur.scan}回）</p>`;
}
const fmtT=t=>{const d=new Date(t);return `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`};
function drawHist(){
  const rows=[...usageRows.map(r=>({t:r.created_at,l:r.kind==="web"?"Web検索":"分析書の読み取り",s:r.cached?"ほかの人が調べた結果を使ったので減りません":r.failed?"見つからなかったので減りません":(+r.bonus_pt?`追加ポイントから${r.bonus_pt}pt`:""),d:-((+r.pt||0)+(+r.bonus_pt||0))})),
    ...creditRows.map(r=>({t:r.created_at,l:r.reason==="purchase"?"ポイントパックを購入":r.reason==="promo"?"プロモーションコード":"運営からのポイント",s:r.reason==="promo"?r.ref||"":"",d:+r.pt}))].sort((a,b)=>String(b.t).localeCompare(String(a.t)));
  $("hist").innerHTML=rows.length?rows.slice(0,histN).map(r=>`<div class="hr"><span><b>${esc(r.l)}</b><small>${fmtT(r.t)}${r.s?"・"+esc(r.s):""}</small></span><b class="n ${r.d>0?"plus":r.d<0?"minus":""}">${r.d>0?"+":""}${r.d}pt</b></div>`).join(""):'<p class="note">まだ履歴はありません。</p>';
  $("histMore").hidden=rows.length<=histN;
}
$("histMore").onclick=()=>{histN+=30;drawHist()};
const yen=n=>"¥"+Number(n||0).toLocaleString("ja-JP");
let billInfo=null;
async function loadBill(){
  try{billInfo=await callFn("billing",{mode:"info"})}catch(e){billInfo=null}
  const b=billInfo;$("bill").hidden=!canBuy();if(!canBuy())return;
  const c=b.cost||{web:3,scan:1},ex=pt=>`Web検索なら${Math.floor(pt/c.web)}回、分析書なら${Math.floor(pt/c.scan)}回`;
  $("bPackD").textContent=`${b.pack.pt}pt（${ex(b.pack.pt)}）`;$("bPackP").textContent=yen(b.pack.amount);
  $("bPlusD").textContent=`毎月${b.plus.pt}pt（${ex(b.plus.pt)}）`;$("bPlusP").textContent=`${yen(b.plus.amount)}/月`;
  $("bPlus").hidden=true; // plusプランは上の「いまのプラン」から申し込む
  $("billNote").innerHTML=`1回払い（${yen(b.pack.amount)}・税込）で、自動で更新はされません。追加したポイントに期限はありません。購入後の返金はお受けしていません。<a href="tokushoho.html">特定商取引法に基づく表記</a>`+(b.test?"<br>テスト中：本物のカードでは支払えません。テスト用のカード番号 4242 4242 4242 4242 で試せます。":"");
}
async function goBill(body,btn){
  btn.setAttribute("aria-busy","true");
  try{const r=await callFn("billing",body);if(r?.url)location.href=r.url}
  catch(e){toast(e?.error==="already"?"すでにplusプランです":e?.error==="test_only"?"いまは試験運用中のため購入できません":"支払いの画面を開けませんでした");btn.removeAttribute("aria-busy")}
}
$("bPack").onclick=e=>goBill({mode:"checkout",item:"pack"},e.currentTarget);
$("bPlus").onclick=e=>goBill({mode:"checkout",item:"plus"},e.currentTarget);
const PROMO_ERR={invalid:"コードが正しくないか、期限が切れています。",used:"このコードはもう使いました。",full:"このコードは利用できる人数に達しました。",too_many:"間違いが続いたので、1時間ほどしてからもう一度試してください。",login:"ログインしてください。"};
$("promoF").onsubmit=async e=>{
  e.preventDefault();const code=$("promoIn").value.trim();if(!code)return;
  $("promoBtn").disabled=true;
  const {data,error}=await sb.rpc("redeem_promo",{p_code:code});
  $("promoBtn").disabled=false;
  if(error||!data)return($("promoMsg").textContent="使えませんでした。時間をおいてもう一度試してください。");
  if(data.error)return($("promoMsg").textContent=PROMO_ERR[data.error]||"使えませんでした。");
  $("promoIn").value="";$("promoMsg").textContent=`${data.pt}pt 追加しました`;loadQuota();loadUsage();
};
// ---- map
let gF=null,mapReady=null,G=null,proj,gRoot,gP,gD,zoom,curK=1,selName=null,cent={};
const pkey=n=>n==="北海道"?n:n.replace(/[都府県]$/,"");
const loadJS=u=>new Promise((r,j)=>{const e=document.createElement("script");e.src=u;e.onload=r;e.onerror=j;document.head.appendChild(e)});
function showMap(){
  setTimeout(fixGeo,800);
  if(!G)$("mapMsg").innerHTML='<span class="spin"></span>地図を読み込み中…';
  if(!mapReady)mapReady=(async()=>{
    await loadJS("https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js");
    await loadJS("https://cdnjs.cloudflare.com/ajax/libs/topojson/3.0.2/topojson.min.js");
    const t=await (await fetch("japan.json")).json();
    G=topojson.feature(t,t.objects.prefectures).features;initMap();
  })().catch(()=>{$("mapMsg").textContent="地図を読み込めませんでした";mapReady=null});
  mapReady&&mapReady.then(()=>drawMap());
}
function initMap(){
  const svg=d3.select("#map");gRoot=svg.append("g");gP=gRoot.append("g");gF=gRoot.append("g");gD=gRoot.append("g");
  gP.selectAll("path").data(G).join("path").attr("class","pr");
  zoom=d3.zoom().scaleExtent([1,20]).on("zoom",e=>{curK=e.transform.k;gRoot.attr("transform",e.transform);sizeDots()});
  svg.call(zoom).on("dblclick.zoom",null);svg.on("click",e=>{if(!e.target.closest("g.pt,g.fpt"))closePop()});
  $("zIn").onclick=()=>svg.transition().duration(250).call(zoom.scaleBy,1.8);
  $("zOut").onclick=()=>svg.transition().duration(250).call(zoom.scaleBy,1/1.8);
  $("zFit").onclick=()=>svg.transition().duration(300).call(zoom.transform,d3.zoomIdentity);
  const mapRO=new ResizeObserver(()=>{layout();drawMap()});mapRO.observe($("map"));
  layout();$("mapMsg").textContent="";
}
function layout(){
  const el=$("map"),w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
  proj=d3.geoMercator().fitExtent([[12,12],[w-12,h-12]],{type:"FeatureCollection",features:G.filter(f=>f.properties.name!=="沖縄県")});
  const path=d3.geoPath(proj);gP.selectAll("path").attr("d",path);
  cent={};G.forEach(f=>cent[pkey(f.properties.name)]=path.centroid(f));
}
// 位置がわからないときに置く場所：県庁所在地（県の真ん中だと、離島のある県では海の上になるため）
const PCAP={北海道:[43.064,141.347],青森:[40.824,140.740],岩手:[39.704,141.153],宮城:[38.269,140.872],秋田:[39.719,140.102],山形:[38.240,140.364],福島:[37.750,140.468],茨城:[36.341,140.447],栃木:[36.566,139.884],群馬:[36.391,139.061],埼玉:[35.857,139.649],千葉:[35.605,140.123],東京:[35.690,139.692],神奈川:[35.448,139.642],新潟:[37.902,139.023],富山:[36.695,137.211],石川:[36.595,136.626],福井:[36.065,136.222],山梨:[35.664,138.568],長野:[36.651,138.181],岐阜:[35.391,136.722],静岡:[34.977,138.383],愛知:[35.180,136.907],三重:[34.730,136.509],滋賀:[35.004,135.869],京都:[35.021,135.756],大阪:[34.686,135.520],兵庫:[34.691,135.183],奈良:[34.685,135.833],和歌山:[34.226,135.168],鳥取:[35.504,134.238],島根:[35.472,133.051],岡山:[34.662,133.935],広島:[34.397,132.460],山口:[34.186,131.471],徳島:[34.066,134.559],香川:[34.340,134.043],愛媛:[33.842,132.766],高知:[33.560,133.531],福岡:[33.607,130.418],佐賀:[33.249,130.299],長崎:[32.745,129.874],熊本:[32.790,130.742],大分:[33.238,131.613],宮崎:[31.911,131.424],鹿児島:[31.560,130.558],沖縄:[26.212,127.681]};
const capXY=(pr,pj=proj)=>{const c=PCAP[prefShort(pr)];return c&&pj?pj([c[1],c[0]]):null};
// 地図に出すための位置の控え（フレンドの記録など、書き換えられない記録の分も、住所や温泉地名から出しておく）
const LS_GC="geo-cache-v1";let gcache={};try{gcache=JSON.parse(localStorage.getItem(LS_GC)||"{}")}catch(e){}
const gkey=x=>cleanAddr(x.addr)||((x.pref||"")+"|"+(x.name||""));
function vGeo(x){if(x.lat!=null&&x.lng!=null&&geoOK(x.lat,x.lng,x.pref))return [+x.lat,+x.lng];const c=gcache[gkey(x)];return c&&c.lat!=null?[c.lat,c.lng]:null}
let gcBusy=false;
async function fillGeoCache(v){
  if(gcBusy)return;gcBusy=true;let n=0,tried=0;
  for(const x of v){if(vGeo(x)||gcache[gkey(x)]!==undefined)continue;if(tried++>=30)break;
    let g=x.addr?await gsiGeo(x.addr,x.pref):null;if(g&&!geoOK(g.lat,g.lng,x.pref))g=null;
    if(!g){g=await gsiPlace(x.name,x.pref);if(g&&!geoOK(g.lat,g.lng,x.pref))g=null}
    gcache[gkey(x)]=g?{lat:g.lat,lng:g.lng}:{lat:null,t:Date.now()};if(g)n++;
    await new Promise(r=>setTimeout(r,120))}
  try{localStorage.setItem(LS_GC,JSON.stringify(gcache))}catch(e){}
  gcBusy=false;if(n)drawMap();
}
// 記録を温泉地ごとにまとめて、地図上の点にする
function toPts(v){
  const by={};v.forEach(x=>{const k=x.name;(by[k]=by[k]||{name:x.name,list:[]}).list.push(x)});
  return Object.values(by).map(o=>{
    const w=o.list.map(vGeo).find(Boolean),pr=o.list.find(x=>x.pref)?.pref;
    let xy=null,ap=false;
    if(w)xy=proj([w[1],w[0]]);else if(pr){xy=capXY(pr)||cent[pkey(pr)];ap=!!xy}
    return xy&&isFinite(xy[0])?{...o,x:xy[0],y:xy[1],ap}:null;
  }).filter(Boolean);
}
$("ovl").onchange=async()=>{if($("ovl").checked)await loadAllFriendVisits();drawMap()};
// 前に保存した自分の記録の位置を、住所から直す（1件ずつ、1回だけ）
const LS_GEO="geo-gsi-v2";let fixingGeo=false;
async function fixGeo(){
  if(fixingGeo||who)return;fixingGeo=true;
  let done={},chk={};try{done=JSON.parse(localStorage.getItem(LS_GEO)||"{}");chk=JSON.parse(localStorage.getItem("geo-chk-v2")||"{}")}catch(e){}
  // 1) 住所がある記録：住所から位置を出す　2) 位置が県と合わない・位置がない記録：住所か「県＋温泉地名」から出し直す
  const bad=x=>x.lat==null||!geoOK(x.lat,x.lng,x.pref);
  const todo=visits.filter(x=>(x.addr&&!done[x.id])||(bad(x)&&!chk[x.id])).slice(0,40);let changed=0;
  for(const x of todo){
    let g=x.addr?await gsiGeo(x.addr,x.pref):null;
    if(g&&!geoOK(g.lat,g.lng,x.pref))g=null;
    if(!g&&bad(x)){g=await gsiPlace(x.name,x.pref);if(g&&!geoOK(g.lat,g.lng,x.pref))g=null}
    done[x.id]=1;chk[x.id]=1;
    if(g&&(x.lat==null||bad(x)||Math.hypot((g.lat-x.lat)*111,(g.lng-x.lng)*91)>0.3)){
      x.lat=g.lat;x.lng=g.lng;changed++;
      if(guest())gStore();else if(!String(x.id).startsWith("local-"))await sb.from("visits").update({lat:g.lat,lng:g.lng}).eq("id",x.id);
    }
    await new Promise(r=>setTimeout(r,150));
  }
  try{localStorage.setItem(LS_GEO,JSON.stringify(done));localStorage.setItem("geo-chk-v2",JSON.stringify(chk))}catch(e){}
  fixingGeo=false;if(changed){drawMap();toast(`${changed}件の記録の地図の位置を直しました`)}
}
function drawMap(){
  if(!G||!proj)return;
  $("mShare").hidden=!!who||!inYear(shown()).length;
  $("ovlL").hidden=!!who||!board.some(r=>!r.is_me&&r.shares);
  const v=inYear(shown()),by={};
  // フレンドの温泉（自分の地図を見ているときだけ、重ねる）
  const fpts=!who&&$("ovl").checked&&fAll?toPts(inYear(fAll)).map(p=>({...p,who:[...new Set(p.list.map(x=>x.ownerName))]})):[];
  const fg=gF.selectAll("g.fpt").data(fpts,d=>d.name).join(en=>{const g=en.append("g").attr("class","fpt");g.append("circle").attr("class","fdot");return g});
  fg.attr("transform",d=>`translate(${d.x},${d.y})`).on("click",(e,d)=>{e.stopPropagation();selectPin(d,"f:"+d.name,pts,fpts)});
  v.forEach(x=>{const k=x.name;(by[k]=by[k]||{name:x.name,list:[]}).list.push(x)});
  const pts=Object.values(by).map(o=>{
    const w=o.list.map(vGeo).find(Boolean),pr=o.list.find(x=>x.pref)?.pref;
    let xy=null,ap=false;
    if(w)xy=proj([w[1],w[0]]);else if(pr){xy=capXY(pr)||cent[pkey(pr)];ap=!!xy}
    const sp=o.list[0].sp?.[0];
    return xy&&isFinite(xy[0])?{...o,x:xy[0],y:xy[1],ap,c:SC[sp]||"#e8543a"}:null;
  }).filter(Boolean);
  const prs=new Set(v.map(x=>pkey(x.pref||"")));
  gP.selectAll("path").classed("on",f=>prs.has(pkey(f.properties.name)));
  const g=gD.selectAll("g.pt").data(pts,d=>d.name).join(en=>{const g=en.append("g").attr("class","pt");g.append("circle").attr("class","dot");g.append("text").attr("class","lb");return g});
  g.attr("transform",d=>`translate(${d.x},${d.y})`).on("click",(e,d)=>{e.stopPropagation();selectPin(d,d.name,pts,fpts)});
  g.select("circle").attr("fill",d=>d.c).attr("fill-opacity",d=>d.ap?.45:.95);
  g.select("text").text(d=>d.name.replace(/温泉郷?$/,""));
  sizeDots();drawSel(pts,fpts);
  $("mapMsg").textContent=pts.length?"":"地図に出せる記録がまだありません";
  setTimeout(()=>fillGeoCache(v.concat(fpts.flatMap(p=>p.list))),300);
}
function sizeDots(){
  if(!gD)return;
  gF&&gF.selectAll("g.fpt").select("circle").attr("r",d=>(9+3*Math.sqrt(d.list.length))/curK).style("stroke-width",(2.5/curK)+"px");
  gD.selectAll("g.pt").select("circle").attr("r",d=>(6+3*Math.sqrt(d.list.length))/curK);
  gD.selectAll("g.pt").select("text").attr("x",d=>(9+3*Math.sqrt(d.list.length))/curK).attr("y",4/curK).style("font-size",(12/curK)+"px").style("stroke-width",(3/curK)+"px").attr("display",curK>=2.5?null:"none");
}
function drawSel(pts,fpts=[]){
  $("mapSel").innerHTML=`<p class="note" style="margin:4px 6px">点をタップすると、その温泉の詳細が出ます。</p>`;
  gD&&gD.selectAll("g.pt").classed("sel",d=>d.name===selName);
  gF&&gF.selectAll("g.fpt").classed("sel",d=>"f:"+d.name===selName);
  const pop=$("mapPop");
  const f=selName?.startsWith("f:")?fpts.find(d=>"f:"+d.name===selName):null;
  const p=f||pts.find(d=>d.name===selName);
  if(!p){pop.classList.remove("open");document.body.classList.remove("mp-open");return}
  const L=p.list.slice().sort((a,b)=>b.date.localeCompare(a.date)),x=L[0];
  const sp=[...new Set(L.flatMap(v=>(v.sp||[]).concat(...(v.others||[]).map(o=>o.springs||[]))))].filter(k=>SC[k]);
  const md=d=>{const q=d.split("-");return `${q[0]}/${+q[1]}/${+q[2]}`};
  const facs=[...new Set(L.map(v=>v.fac).filter(Boolean))];
  let body;
  if(f){const mine=pts.find(d=>d.name===f.name);
    body=`<p class="mp-who">フレンド ${L.length}回・${f.who.map(esc).join("、")}${mine?"・あなたも入りました":"・あなたはまだ"}</p>
<div class="mp-list">${L.slice(0,6).map(v=>`<button data-id="${esc(v.id)}"><b>${esc(v.ownerName||"")}</b><span>${esc(v.fac||"")}</span><i class="n">${md(v.date)}</i></button>`).join("")}</div>`;
  }else{
    body=`<div class="mp-st"><span>入湯<b class="n">${L.length}回</b></span><span>最近<b class="n">${md(x.date)}</b></span><span>源泉<b class="n">${x.temp?esc(x.temp)+"℃":"—"}</b></span><span>pH<b class="n">${esc(x.ph||"—")}</b></span><span>液性<b class="lq">${liqHtml(x)}</b></span></div>
${L.length>1?`<div class="mp-dates">${L.slice(0,8).map(v=>`<button data-id="${esc(v.id)}" class="n">${md(v.date)}${v.fac&&facs.length>1?`<small>${esc(v.fac)}</small>`:""}</button>`).join("")}</div>`:""}
<button class="mp-go" data-id="${esc(x.id)}">${L.length>1?"最新の記録を開く":"記録を開く"}</button>`;
  }
  pop.innerHTML=`${liquid({sp})}<button class="mp-x" aria-label="閉じる">×</button>
<div class="mp-hd"><span class="code n">${codeOf(x)}</span><div><b>${esc(p.name)}</b><small>${esc([x.pref,facs.join("・")].filter(Boolean).join("・"))}</small></div></div>
${chips(sp)}${p.ap?`<p class="mp-ap">位置がわからないため、県庁所在地に表示しています</p>`:""}${body}`;
  pop.classList.add("open");document.body.classList.add("mp-open");
  setTimeout(()=>{const r=$("mapBox").getBoundingClientRect(),nav=document.querySelector("nav")?.offsetHeight||80;const over=r.bottom-(innerHeight-nav-8);if(over>0)scrollBy({top:over,behavior:"smooth"})},60);
}
function selectPin(d,key,pts,fpts){
  selName=key;drawSel(pts,fpts);
  // 点が詳細の上に見えるように、地図を少し動かす
  const el=$("map"),h=el.clientHeight,w=el.clientWidth,t=d3.zoomTransform(el);
  const X=t.applyX(d.x),Y=t.applyY(d.y),ty=h*.3;
  if(Math.abs(X-w/2)>w*.3||Math.abs(Y-ty)>h*.18)d3.select(el).transition().duration(350).call(zoom.translateBy,(w/2-X)/t.k,(ty-Y)/t.k);
}
function closePop(){selName=null;$("mapPop").classList.remove("open");document.body.classList.remove("mp-open");gD&&gD.selectAll("g.pt").classed("sel",false);gF&&gF.selectAll("g.fpt").classed("sel",false)}
$("mapPop").onclick=e=>{if(e.target.closest(".mp-x"))return closePop();const b=e.target.closest("[data-id]");if(b)openDet(b.dataset.id)};

// ---- events
$("yrs").onclick=e=>{const b=e.target.closest("[data-y]");if(b){year=b.dataset.y;render()}};
$("list").onclick=e=>{if(e.target.id==="firstAdd")return openForm();const b=e.target.closest(".tk");if(b)openDet(b.dataset.id)};
$("tLog").onclick=()=>setTab("log");$("tMap").onclick=()=>setTab("map");$("tFr").onclick=()=>setTab("fr");$("tPass").onclick=()=>setTab("pass");
$("tAdd").onclick=()=>openForm();
// 右上の「更新」：アプリの新しい版があれば読み直し、なければ今の画面のデータを取り直す
let refreshing=false;
$("tSet").onclick=async()=>{
  if(refreshing)return;refreshing=true;$("tSet").classList.add("spin-on");
  try{
    if(await checkVersion(true))return;
    if(guest()){visits=gLoad();render()}
    else{
      const jobs=[loadVisits(true),loadNotifs()];
      if(tab==="fr")jobs.push(loadFriends());else jobs.push(loadBoard());
      if(who)jobs.push(setWho(who.id));
      if(tab==="pass"&&pt==="pts")jobs.push(fillPts());
      if(tab==="pass"&&pt==="set")fillSet();
      await Promise.all(jobs);
    }
    toast("最新の情報にしました");
  }finally{refreshing=false;$("tSet").classList.remove("spin-on")}
};
$("webBtn2").onclick=lookup;$("fScan").onchange=e=>scan(e.target.files[0]);
$("fX").onclick=()=>$("shForm").classList.remove("open");
$("fName").addEventListener("input",suggest);$("fName").addEventListener("input",()=>{$("fCode").value=codes[nkey($("fName").value)]||""});$("fFac").addEventListener("input",suggestFac);$("fFac").addEventListener("focus",()=>{if(!$("fFac").value.trim()&&$("fName").value.trim())suggestFac()});
$("sug").onclick=e=>{const b=e.target.closest("button");if(!b)return;
  if(b.dataset.f!=null){const r=shared[+b.dataset.f];offerMore(r);applyAI(facO(r),r.origin==="scan"?"ほかの人が読み取った分析書の値です。":"ほかの人が調べた結果です。",true);return}
  const o=D[+b.dataset.d];fill({...o,la:o.la,lo:o.lo},"温泉地としての代表的な泉質です。施設が決まったら「施設をAI検索で調べる」か「分析書を撮影して読む」で正確な値に置き換えられます。")};
$("a_ions").onclick=e=>{if(e.target.id==="ionClr"){ions={};drawIons()}};
$("sugF").onclick=e=>{const p=e.target.closest("[data-p]");if(p){$("fFac").value=p.dataset.p;$("sugF").innerHTML="";$("lookNote").textContent="「施設をAI検索で調べる」を押すと、この施設の泉質・pH・分析書の値が入ります。";return}
  const b=e.target.closest("[data-g]");if(!b)return;const r=sharedF[+b.dataset.g];offerMore(r);applyAI(facO(r),r.origin==="scan"?"ほかの人が読み取った分析書の値です（回数は使っていません）。":"ほかの人が調べた結果です（回数は使っていません）。",true)};
$("fSp").onclick=e=>{const b=e.target.closest("[data-sp]");if(!b)return;setMk("fSp",null);const k=b.dataset.sp;selSp.has(k)?selSp.delete(k):selSp.add(k);drawSp()};
$("fRate").onclick=e=>{const b=e.target.closest("[data-r]");if(!b)return;rate=+b.dataset.r===rate?0:+b.dataset.r;drawRate()};
$("form").addEventListener("submit",save);
for(const s of["shForm","shDet"])$(s).addEventListener("click",e=>{if(e.target.id===s)$(s).classList.remove("open")});
addEventListener("keydown",e=>{if(e.key==="Escape"){$("shForm").classList.remove("open");closeDet()}});
$("prefs").innerHTML=PREFS.map(p=>`<option value="${p}">`).join("");fillLF();
$("met").onclick=e=>{const b=e.target.closest("[data-m]");if(b){metric=b.dataset.m;drawBoard()}};
$("board").onclick=e=>{const b=e.target.closest("[data-p]");if(b){pick=b.dataset.p;drawBoard()}};
$("cmp").onclick=e=>{const b=e.target.closest("[data-unf]");if(!b)return;if(b.dataset.armed)return setRel(b.dataset.unf,false);b.dataset.armed=1;b.textContent="もう一度押して解除"};
$("reqs").onclick=e=>{const a=e.target.closest("[data-acc]"),r=e.target.closest("[data-rm]");if(a)setRel(a.dataset.acc,true);if(r)setRel(r.dataset.rm,false)};
$("addF").onsubmit=async e=>{e.preventDefault();const c=$("fCodeIn").value.trim();if(!c)return;
  const {data,error}=await sb.rpc("add_friend",{code:c});$("addMsg").textContent=error?error.message:data;if(!error){$("fCodeIn").value="";loadFriends()}};
$("shareCode").onclick=async()=>{const t=`湯めぐりログでフレンドになろう！コード：${profile?.friend_code}\n${location.origin+location.pathname}`;
  try{if(navigator.share)await navigator.share({text:t});else{await navigator.clipboard.writeText(t);toast("コピーしました")}}catch(e){}};
$("sSave").onclick=async()=>{const n=$("sName").value.trim().slice(0,20);if(!n)return;const {error}=await sb.from("profiles").update({name:n}).eq("id",me.id);if(error)toast("保存できませんでした");else{profile.name=n;toast("保存しました")}};
$("sOut").onclick=async()=>{await sb.auth.signOut();location.reload()};

// ---- login（Google。予備としてユーザー名＋パスワード）
// GOOGLE_CLIENT_ID があれば Google 純正のボタン（確認画面にSupabaseのアドレスが出ない）。なければ従来の方法
$("lGoogle").onclick=async()=>{$("lErr").textContent="";
  const {error}=await sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+location.pathname}});
  if(error)$("lErr").textContent="Googleでログインできませんでした："+error.message};
async function setupGoogleButton(){
  if(!GOOGLE_CLIENT_ID)return;
  const raw=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))));
  const hashed=[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw)))].map(b=>b.toString(16).padStart(2,"0")).join("");
  await new Promise((res,rej)=>{const e=document.createElement("script");e.src="https://accounts.google.com/gsi/client";e.onload=res;e.onerror=rej;document.head.appendChild(e)});
  google.accounts.id.initialize({client_id:GOOGLE_CLIENT_ID,nonce:hashed,ux_mode:"popup",
    callback:async r=>{$("lErr").textContent="";
      const {error}=await sb.auth.signInWithIdToken({provider:"google",token:r.credential,nonce:raw});
      if(error)$("lErr").textContent="Googleでログインできませんでした："+error.message}});
  const box=$("gBtn");box.hidden=false;
  google.accounts.id.renderButton(box,{type:"standard",theme:"filled_white",size:"large",shape:"pill",text:"signin_with",locale:"ja",width:Math.min(380,box.clientWidth||340)});
  $("lGoogle").hidden=true;
}
const USER_RE=/^[a-z0-9_]{3,20}$/;
const mailOf=u=>`${u}@users.onsen-log.app`;
function creds(){const u=$("lUser").value.trim().toLowerCase(),p=$("lPass").value;
  if(!USER_RE.test(u)){$("lErr").textContent="ユーザー名は半角英数字と _ で3〜20文字にしてください。";return null}
  if(p.length<6){$("lErr").textContent="パスワードは6文字以上にしてください。";return null}
  return{u,p}}
$("lForm").onsubmit=async e=>{e.preventDefault();$("lErr").textContent="";const c=creds();if(!c)return;$("lBtn").disabled=true;
  const {error}=await sb.auth.signInWithPassword({email:mailOf(c.u),password:c.p});$("lBtn").disabled=false;
  if(error)$("lErr").textContent=/invalid/i.test(error.message)?"ユーザー名かパスワードが違います。はじめての人は「登録」を押してください。":"ログインできませんでした："+error.message};
$("lNew").onclick=async()=>{$("lErr").textContent="";const c=creds();if(!c)return;$("lNew").disabled=true;
  const {data,error}=await sb.auth.signUp({email:mailOf(c.u),password:c.p});$("lNew").disabled=false;
  if(error){$("lErr").textContent=/already/i.test(error.message)?"そのユーザー名はもう使われています。":"登録できませんでした："+error.message;return}
  if(!data.session)$("lErr").textContent="登録はできましたが、ログインできませんでした。Supabaseで「Confirm email」をオフにしてください。"};

async function enter(user){
  if(me?.id===user.id)return;me=user;
  $("login").hidden=true;$("login").classList.remove("over");$("app").hidden=false;$("gBar").hidden=true;
  const {data}=await sb.from("profiles").select("*").eq("id",user.id).maybeSingle();profile=data;
  loading=true;render();await migrateGuest();loadVisits();loadAnn();loadBoard();
  if(afterPay){afterPay=false;setTab("pass");setPT("pts");setTimeout(()=>{if(pt==="pts")fillPts()},5000)}
}
// ---- お知らせ（管理者ページから出したもの。×を押した人には次のお知らせまで出さない）
async function loadAnn(){
  const {data}=await sb.from("announcements").select("id,body,level").eq("active",true).order("created_at",{ascending:false}).limit(1);
  const n=data?.[0];if(!n||localStorage.getItem("ann-x")===String(n.id))return;
  $("annT").textContent=n.body;$("ann").classList.toggle("warn",n.level==="warn");$("ann").hidden=false;
  $("annX").onclick=()=>{localStorage.setItem("ann-x",String(n.id));$("ann").hidden=true};
}
let afterPay=false;
function paidReturn(){
  if(new URLSearchParams(location.search).get("from")==="portal"){history.replaceState(null,"",location.pathname);afterPay=true;return}
  const p=new URLSearchParams(location.search).get("paid");if(!p)return;
  history.replaceState(null,"",location.pathname);
  if(p!=="cancel")afterPay=true;
  if(p==="pack")toast("購入ありがとうございます。ポイントは数秒で増えます");
  else if(p==="plus")toast("plusプランへようこそ。数秒で反映されます");
}
async function boot(){
  paidReturn();
  if(!SUPABASE_URL||!SUPABASE_ANON_KEY){$("setup").hidden=false;hideSplash();return}
  sb=createClient(SUPABASE_URL.trim(),SUPABASE_ANON_KEY.trim(),{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  sb.auth.onAuthStateChange((ev,s)=>{if(s?.user)enter(s.user)});
  const {data:{session}}=await sb.auth.getSession();
  if(session?.user)enter(session.user);else enterGuest();
}
boot();

let afterTut=null;
// ---- アプリの中のブラウザ（インスタ・LINEなど）で開いたら、Safari／Chromeへ案内
// URLのコピーはどのアプリの中でも動くように、クリップボードの機能が使えないときは昔ながらの方法でコピーする
async function copyText(t){
  try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(t);return true}}catch(e){}
  try{const ta=document.createElement("textarea");ta.value=t;ta.setAttribute("readonly","");ta.style.cssText="position:fixed;top:0;left:0;opacity:0;font-size:16px";document.body.appendChild(ta);
    ta.focus();ta.select();ta.setSelectionRange(0,t.length);const ok=document.execCommand("copy");ta.remove();return ok}catch(e){return false}
}
(function(){
  const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),android=/Android/.test(ua);
  const standalone=navigator.standalone||matchMedia("(display-mode: standalone)").matches;
  if((!ios&&!android)||standalone)return;
  const url=location.origin+location.pathname;
  // LINEの中のブラウザは公式のパラメータで外のブラウザへ
  if(/Line\//.test(ua)&&!/openExternalBrowser=1/.test(location.search)){location.replace(url+"?openExternalBrowser=1");return}
  const inApp=/Instagram|FBAN|FBAV|FB_IAB|Line\/|Twitter|MicroMessenger|TikTok|musical_ly|BytedanceWebview|GSA\//i.test(ua)||(ios&&!/Safari/.test(ua));
  const safari=ios&&/Safari/.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)&&!inApp;
  if(ios?!safari:inApp){
    const ig=/Instagram/i.test(ua),fb=/FBAN|FBAV|FB_IAB/i.test(ua),app=ig?"Instagram":fb?"Facebook":/Line\//.test(ua)?"LINE":/Twitter/i.test(ua)?"X":/TikTok|musical_ly|Bytedance/i.test(ua)?"TikTok":"";
    const br=ios?"Safari":"Chrome";$("tsBr").textContent=br;
    $("tsWhy").textContent=/CriOS|FxiOS|EdgiOS/.test(ua)?"このブラウザでは、ホーム画面への追加やGoogleログインがうまく動かないことがあります。":`${app?app+"の":"アプリの"}中のブラウザでは、Googleログインやホーム画面への追加がうまく動きません。`;
    $("tsUrl").value=url;
    $("tsSteps").innerHTML=(ig||fb?[`右上の「…」を押して、<b>「外部ブラウザで開く」</b>を選ぶ`,`それでも${br}にならないときは、<b>「URLをコピー」</b>を押して、${br}のアドレス欄に貼り付ける`]
      :[`<b>「URLをコピー」</b>を押す`,`${br}を開いて、アドレス欄に貼り付ける`]).map(t=>`<li>${t}</li>`).join("");
    $("tsGoL").textContent=`${br}で開く`;
    const go=ios?"x-safari-"+url:`intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
    $("toSafariBtn").href=go;
    // 最初の1回だけ、自動で${br}へ移ってみる（Chromeやインスタの多くで、そのまま${br}が開く）。だめなら案内の画面が残る
    try{if(!sessionStorage.getItem("to-browser-tried")){sessionStorage.setItem("to-browser-tried","1");setTimeout(()=>{location.href=go},350)}}catch(e){}
    $("toSafari").hidden=false;$("tsSkip").onclick=()=>{$("toSafari").hidden=true};
    $("tsUrl").onclick=e=>e.target.select();
    $("copyUrl").onclick=async()=>{const ok=await copyText(url);const b=$("copyUrl");
      if(ok){b.textContent="コピーしました ✓";b.classList.add("ok");toast(`${br}を開いて、アドレス欄に貼り付けてください`);setTimeout(()=>{b.textContent="URLをコピー";b.classList.remove("ok")},3000)}
      else{$("tsUrl").focus();$("tsUrl").select();toast("URLを長押しして「コピー」を選んでください")}};
    return;
  }
  if(!ios)return;
  let seen=false;try{seen=localStorage.getItem("a2hs-seen")==="1"}catch(e){}
  if(seen)return;
  afterTut=()=>{
  $("a2hsBody").innerHTML=`<ol><li>画面下の<b>共有ボタン</b>（四角から矢印が上に出たマーク）を押す。見当たらないときは「…」を押すと出てきます</li><li>メニューを下へ送って<b>「ホーム画面に追加」</b>を押す</li><li>右上の<b>「追加」</b>を押す</li></ol><p>ホーム画面にできた「湯めぐり」のアイコンから開くと、アプリのように全画面で使えます。</p>`;
  $("a2hs").hidden=false;
  $("a2hsX").onclick=()=>{$("a2hs").hidden=true;try{localStorage.setItem("a2hs-seen","1")}catch(e){}};
  $("a2hsLater").onclick=()=>{$("a2hs").hidden=true};
  };
  if(tutDone())afterTut();
})();
// ---- 初めて開いたときのチュートリアル（横にめくる5枚）
function tutDone(){try{return localStorage.getItem("tut-done")==="1"}catch(e){return true}}
function openTut(){
  const tr=$("tutTrack"),n=tr.children.length;
  $("tutDots").innerHTML="<i></i>".repeat(n);
  const at=()=>Math.round(tr.scrollLeft/tr.clientWidth);
  const sync=()=>{const i=at();[...$("tutDots").children].forEach((d,j)=>d.classList.toggle("on",j===i));$("tutNext").textContent=i>=n-1?"はじめる":"次へ";$("tutSkip").hidden=i>=n-1};
  tr.onscroll=()=>requestAnimationFrame(sync);
  $("tutNext").onclick=()=>{const i=at();if(i>=n-1)closeTut();else tr.scrollTo({left:(i+1)*tr.clientWidth,behavior:RM.matches?"auto":"smooth"})};
  $("tutSkip").onclick=()=>closeTut();
  $("tutStart").onclick=()=>{closeTut();setTab("log");openForm()};
  $("tutLogin").hidden=!guest();$("tutLogin").onclick=()=>{closeTut();askLogin("Googleでログインすると、記録が機種変更しても残り、AIでの入力やフレンドも使えます。")};
  $("tut").hidden=false;tr.scrollLeft=0;sync();$("tutNext").focus();
}
function closeTut(){$("tut").hidden=true;try{localStorage.setItem("tut-done","1")}catch(e){}if(afterTut){const f=afterTut;afterTut=null;f()}}
$("sTut").onclick=()=>openTut();
// 起動のアニメーションが終わってから出す（アプリ内ブラウザの案内が出ているときは出さない）
splashDone.then(()=>setTimeout(()=>{if(!tutDone()&&$("toSafari").hidden)openTut()},500));
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});

$("mShare").onclick=()=>{const v=inYear(shown());if(!v.length)return;openStory(()=>storyMap(v,year==="all"?"これまでの湯めぐり":`${year}年の湯めぐり`),`yumeguri-map-${year}.png`,"湯めぐりマップ")};
