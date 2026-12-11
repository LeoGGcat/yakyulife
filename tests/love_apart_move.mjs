import assert from 'node:assert/strict';
import {chromium} from 'playwright';

/* v2.1.8 遠距中換國家，依實際距離判斷：她在日本，你從大聯盟轉回中職是更近，不能出現「重新加了一個時區」。 */
const url=process.env.YAKYOLIFE_URL||'http://127.0.0.1:8124/';
const browser=await chromium.launch({
  headless:true,
  executablePath:process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  args:['--disable-gpu'],
});

try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${url}?seed=love-apart-move`,{waitUntil:'domcontentloaded'});
  const r=await page.evaluate(async()=>{
    const rng=await import('./src/core/rng.js?v=2.1.8');
    const state=await import('./src/core/state.js?v=2.1.8');
    const love=await import('./src/flow/love.js?v=2.1.8');
    const girls=await import('./src/data/girls.js?v=2.1.8');
    rng.seedInit('apart'); const S=state.newState('遠距搬家',1,'IF',null); state.setS(S);
    S.stage='PRO'; S.age=28; love.ensureLove();
    const ORG={TW:'CPBL',JP:'NPB',US:'MLB'};
    const lastCard=()=>{ const c=document.getElementById('log').querySelectorAll('.card'); return c[c.length-1].textContent; };
    const run=(id,herC,from,to)=>{
      Object.assign(S.love,{st:'dating',pid:id,partner:girls.GIRL[id].n,ch:0,kids:0,bond:50,apart:true,herC,apartYrs:2,lastC:from,farOffer:false});
      S.org=ORG[to]; let done=0;
      love.loveEvent(()=>done++);
      return {done,bond:S.love.bond,apart:S.love.apart,lastC:S.love.lastC,txt:lastCard()};
    };
    const jp=girls.GIRLS.find(g=>g.c==='JP').id, tw=girls.GIRLS.find(g=>g.c==='TW').id, us=girls.GIRLS.find(g=>g.c==='US').id;
    const sh={};
    for(const h of ['TW','JP','US'])for(const a of ['TW','JP','US'])for(const b of ['TW','JP','US'])
      if(a!==b&&a!==h&&b!==h)sh[h+a+b]=love.apartShift(a,b,h);
    return {sh,
      usToTwJp:run(jp,'JP','US','TW'), twToUsJp:run(jp,'JP','TW','US'),
      usToJpTw:run(tw,'TW','US','JP'), jpToTwUs:run(us,'US','JP','TW')};
  });
  /* 她在 h，你從 a 轉到 b */
  assert.deepEqual(r.sh,{TWJPUS:1,TWUSJP:-1,JPTWUS:1,JPUSTW:-1,USTWJP:0,USJPTW:0});
  for(const k of ['usToTwJp','usToJpTw']){
    assert.equal(r[k].bond,55,`${k}：更近了，感情值 +5`);
    assert.ok(r[k].txt.includes('近了一點')&&!r[k].txt.includes('重新加了一個時區'),`${k}：不能寫成更遠`);
    assert.ok(r[k].apart,`${k}：仍是遠距`);
  }
  assert.equal(r.twToUsJp.bond,45); assert.ok(r.twToUsJp.txt.includes('重新加了一個時區'));
  assert.equal(r.jpToTwUs.bond,50); assert.ok(r.jpToTwUs.txt.includes('換了一座城市'));
  for(const k of ['usToTwJp','twToUsJp','usToJpTw','jpToTwUs']) assert.equal(r[k].done,1,`${k}：流程繼續`);
  assert.deepEqual(errors,[]);
  console.log('love apart move ok');
}finally{ await browser.close(); }
