import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const url=process.env.YAKYOLIFE_URL||'http://127.0.0.1:8124/';
const browser=await chromium.launch({
  headless:true,
  executablePath:process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  args:['--disable-gpu'],
});

/* 國際賽投手定位沿用球季：終結者／中繼(純投手與二刀流)以後援登板、可以拿救援；
   先發才走一到兩場先發、沒有救援。舊版二刀流一律走先發線。 */
try{
  const page=await browser.newPage();
  const errors=[]; page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${url}?seed=intl-pitcher-role`,{waitUntil:'domcontentloaded'});
  const result=await page.evaluate(async()=>{
    const state=await import('./src/core/state.js?v=2.1.8');
    const intl=await import('./src/engine/intl.js?v=2.1.8');
    const rows=[];
    for(const pos of ['P','TW']) for(const role of ['SP','MR','CL']){
      for(let n=0;n<250;n++){
        const s=state.newState('國際賽定位測試',1,pos,null);
        s.stage='PRO'; s.lv='NPB1'; s.role=role; s.ab.sta=role==='SP'?70:40;
        Object.keys(s.ab).forEach(k=>{ if(k!=='sta')s.ab[k]=80; });
        s.seasonFactor=1; s.rehab=0; s.skipMid=false; s.intlLock=s.year=2030;
        state.setS(s);
        intl.maybeIntl(()=>{});
        const btn=document.querySelector('#act button'); if(btn)btn.click();
        const log=s.intlLog[s.intlLog.length-1];
        if(log)rows.push({pos,role,teamGames:log.teamGames,line:intl.intlStatLine(log.st),...log.st});
      }
    }
    return rows;
  });
  assert.deepEqual(errors,[]);
  assert.ok(result.length>1400,`expected intl rows, got ${result.length}`);
  for(const pos of ['P','TW']) for(const role of ['SP','MR','CL']){
    const rs=result.filter(r=>r.pos===pos&&r.role===role);
    assert.ok(rs.length>200,`${pos}/${role}: ${rs.length} rows`);
    const app=r=>pos==='TW'?r.GP:r.G;
    if(role==='SP'){
      rs.forEach(r=>{ assert.ok(app(r)<=2,`${pos} starter pitched ${app(r)} games`); assert.equal(r.SV,0); });
    }else{
      /* 後援：登板數隨賽程、平均每次不到兩局，不會是先發的局數 */
      assert.ok(rs.some(r=>app(r)>=3),`${pos}/${role} should pitch out of the bullpen`);
      rs.forEach(r=>{ assert.ok(app(r)<=r.teamGames); assert.ok(r.W<=1); assert.ok(r.IP<=app(r)*1.7,`${pos}/${role} ${r.IP} IP in ${app(r)} G`); });
      assert.ok(rs.some(r=>r.SV>0),`${pos}/${role} should earn saves`);
      if(pos==='TW')assert.ok(rs.some(r=>r.SV>0&&/救援/.test(r.line)),'two-way save shows on the card');
    }
    if(pos==='TW')rs.forEach(r=>assert.equal(r.G,r.teamGames,'two-way still bats every game'));
  }
  console.log(`intl_pitcher_role: ${result.length} tournaments OK`);
}finally{
  await browser.close();
}
