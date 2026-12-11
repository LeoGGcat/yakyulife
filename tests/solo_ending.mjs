import assert from 'node:assert/strict';
import {chromium} from 'playwright';

/* v2.1.8 沒有結婚的人的結局：單身／離婚「一個人」，交往中「兩個人」。 */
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
  await page.goto(`${url}?seed=solo-ending`,{waitUntil:'domcontentloaded'});
  const r=await page.evaluate(async()=>{
    const state=await import('./src/core/state.js?v=2.1.8');
    const love=await import('./src/flow/love.js?v=2.1.8');
    const girls=await import('./src/data/girls.js?v=2.1.8');
    const fam=await import('./src/data/family.js?v=2.1.8');
    const solo=await import('./src/data/solo.js?v=2.1.8');
    const retire=await import('./src/ui/retire.js?v=2.1.8');
    const ids=girls.GIRLS.map(g=>g.id);
    const lifeKeys=['coach','national','scout','clay','booth','lab','next','home','job'];
    const fresh=()=>{ const S=state.newState('單身測試',1,'IF',null); state.setS(S); love.ensureLove(); return S; };
    let S=fresh();
    const never=retire.soloEnding('coach');
    const neverAll=lifeKeys.map(k=>retire.soloEnding(k,fam.FAMILY_SECOND[1]));
    /* 交往過、沒結婚：最後分開的是凜（目標達成），先前分開的是美咲 */
    S=fresh(); Object.assign(S.love,{datedTimes:2,past:{misaki:{yr:2030,ch:0,n:1,how:'cold'},rin:{yr:2035,ch:3,n:1,how:'left'}}});
    const parted=retire.soloEnding('booth');
    S.love.past.rin.ch=1; const partedUnmet=retire.soloEnding('booth');
    S.love.past.rin.how='cheat'; const cheat=retire.soloEnding('booth');
    S.traits.confidante=true; S.traits.jiejiri=true; S.traits.scum=true; const tagged=retire.soloEnding('booth');
    /* 離婚 */
    S=fresh(); Object.assign(S.love,{st:'divorced',datedTimes:1,exes:[{id:'maya',name:'瑪雅・柯林斯',kids:0}],past:{maya:{yr:2040,ch:3,n:1,how:'cold',wed:true}}});
    const div=retire.soloEnding('home');
    S.love.exes[0].kids=2; const divKids=retire.soloEnding('home');
    const newsAll=ids.map(id=>{ S.love.past={[id]:{yr:1,ch:3,n:1}}; const a=retire.soloEnding('coach'); S.love.past[id].ch=0; const b=retire.soloEnding('coach'); return [id,a.body,b.body]; });
    /* 交往中 */
    S=fresh(); Object.assign(S.love,{st:'dating',pid:'peici',partner:'張沛慈',ch:3,datedTimes:1,apart:false,relRef:0});
    const dating=retire.soloEnding('clay');
    S.love.ch=0; S.love.apart=true; S.love.relRef=1; const datingFar=retire.soloEnding('job',fam.FAMILY_SECOND[4]);
    S.love.exes=[{id:'sae',name:'橘紗英',kids:1}]; const datingKids=retire.soloEnding('home');
    const duoAll=ids.flatMap(id=>{ Object.assign(S.love,{pid:id,partner:girls.GIRL[id].n}); return lifeKeys.map(k=>[id,k,retire.soloEnding(k,fam.FAMILY_SECOND[2])]); });
    /* 已婚：交給家庭結局 */
    S.love.st='married'; const married=retire.soloEnding('coach');
    const shape=ids.every(id=>solo.SOLO.news[id]&&solo.DUO.end[id]&&solo.DUO.end[id].t)
      &&lifeKeys.every(k=>solo.SOLO.life[k]&&solo.DUO.life[k]);
    return {never,neverAll,parted,partedUnmet,cheat,tagged,div,divKids,newsAll,dating,datingFar,datingKids,duoAll,married,shape};
  });
  const leak=/〔|〕|\{(her|job|off|kid)\}|\[\[|\]\]|undefined/;
  const ok=(e,k)=>{ assert.ok(e&&e.title&&e.body,k); assert.ok(!leak.test(e.body),`${k}：${e.body}`); };
  ok(r.never,'never'); assert.equal(r.never.pre,'一個人'); assert.equal(r.never.title,'一個人的球季');
  assert.ok(r.never.body.includes('沒有交過女朋友')&&r.never.body.includes('高中時期的捕手')&&!r.never.body.includes('她的'));
  r.neverAll.forEach((e,i)=>ok(e,'never-'+i));
  assert.ok(r.neverAll[8].body.includes('在工地帶班')||r.neverAll[8].body.includes('帶看房子'));
  ok(r.parted,'parted'); assert.equal(r.parted.title,'各自的路');
  assert.ok(r.parted.body.includes('正式棋士桐谷凜')&&r.parted.body.includes('沒有名字的相簿')&&!r.parted.body.includes('早瀨'));
  assert.ok(r.parted.body.includes('一個人去了你職業生涯的第一個主場')&&!r.parted.body.includes('高中時期的捕手'));
  ok(r.partedUnmet,'partedUnmet'); assert.ok(r.partedUnmet.body.includes('錯過了年齡限制'));
  ok(r.cheat,'cheat'); assert.ok(r.cheat.body.includes('沒有那個資格')&&!r.cheat.body.includes('沒有名字的相簿'));
  ok(r.tagged,'tagged'); assert.ok(r.tagged.body.includes('三個以上很好的人')&&r.tagged.body.includes('跪下來過兩次')&&r.tagged.body.includes('親手弄壞'));
  ok(r.div,'div'); assert.equal(r.div.title,'兩把鑰匙'); assert.ok(r.div.body.includes('學會了煮飯')&&r.div.body.includes('瑪雅'));
  ok(r.divKids,'divKids'); assert.equal(r.divKids.title,'週末的爸爸');
  assert.ok(r.divKids.body.includes('兩個孩子')&&r.divKids.body.includes('少棒場邊')&&r.divKids.body.includes('這裡。」'));
  r.newsAll.forEach(([id,a,b])=>{ assert.ok(!leak.test(a)&&!leak.test(b),id); assert.notEqual(a,b,`${id}：目標達成與否文字不同`); });
  ok(r.dating,'dating'); assert.equal(r.dating.pre,'兩個人'); assert.equal(r.dating.title,'寒假');
  assert.ok(r.dating.body.includes('教務主任')&&r.dating.body.includes('老師')&&!r.dating.body.includes('換你來飛')&&!r.dating.body.includes('還不是現在'));
  ok(r.datingFar,'datingFar'); assert.ok(r.datingFar.body.includes('裁併')&&r.datingFar.body.includes('經營早餐店')&&r.datingFar.body.includes('換你來飛')&&r.datingFar.body.includes('還不是現在'));
  ok(r.datingKids,'datingKids'); assert.ok(r.datingKids.body.includes('叫她「阿姨」')&&r.datingKids.body.includes('張沛慈'));
  r.duoAll.forEach(([id,k,e])=>ok(e,`${id}-${k}`));
  assert.equal(r.duoAll.length,16*9);
  assert.equal(r.married,null,'已婚交給家庭結局');
  assert.ok(r.shape,'16 位都有她的消息與交往結尾、九種日子');
  assert.deepEqual(errors,[]);
  console.log('solo ending ok');
}finally{
  await browser.close();
}
