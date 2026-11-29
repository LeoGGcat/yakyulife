import assert from 'node:assert/strict';
import {chromium} from 'playwright';

/* 玩家回報的五個合約／紀錄問題：
   1. 母隊延長／球團續約之後又跳出旅外報價 → 旅外報價改成先問，留下來才談母隊。
   2. 剛簽完新約、隔年春訓就簽一日球員約領買斷 → 新約一場未打不給一日約，記者會改合意解約。
   3. 二刀流 TJ 復健年（只停投球）卻在國際賽登板 → 只以打者身分入選。
   4. 一日球員約那一列（ERA 0.00）被拿去比生涯最佳 → 排除。
   5. 合約最後一年打完被交易 → 不交易，直接進合約到期流程。 */
const url=process.env.YAKYOLIFE_URL||'http://127.0.0.1:8124/';
const browser=await chromium.launch({
  headless:true,
  executablePath:process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  args:['--disable-gpu'],
});

try{
  const page=await browser.newPage();
  const errors=[]; page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${url}?seed=contractfix`,{waitUntil:'domcontentloaded'});
  const result=await page.evaluate(async()=>{
    const state=await import('./src/core/state.js?v=2.1.8');
    const rng=await import('./src/core/rng.js?v=2.1.8');
    const phases=await import('./src/flow/phases.js?v=2.1.8');
    const contract=await import('./src/engine/contract.js?v=2.1.8');
    const intl=await import('./src/engine/intl.js?v=2.1.8');
    const retire=await import('./src/ui/retire.js?v=2.1.8');
    const dom=await import('./src/ui/dom.js?v=2.1.8');
    const teamName=function(){ return this.orgTeam; };
    const mk=(pos,lv,abl,age,year)=>{
      const s=state.newState('合約測試',9,pos,null);
      s.stage='PRO'; s.org='CPBL'; s.lv=lv; s.orgTeam='新北騎士'; s.teamName=teamName;
      s.age=age; s.year=year; s.rehab=0; s.seasonFactor=1;
      Object.keys(s.ab).forEach(k=>s.ab[k]=abl);
      state.setS(s); document.getElementById('log').innerHTML=''; dom.divider('測試');
      return s;
    };
    const act=()=>document.getElementById('act').textContent;
    const btns=()=>[...document.querySelectorAll('#act .btn')].map(b=>b.textContent);
    const click=t=>[...document.querySelectorAll('#act .btn')].find(b=>b.textContent.includes(t)).click();
    const log=()=>document.getElementById('log').textContent;
    const out={};

    /* 1. 延長約：旅外報價先出現；選「留在中職」後才輪到母隊延長。 */
    out.ext={crossFirst:0,extAfterStay:0,signedBeforeCross:0};
    for(let i=0;i<600&&out.ext.crossFirst<8;i++){
      rng.seedInit('ext'+i);
      const s=mk('IF','CPBL1',75,23,2040); s.faElig=true; s.lastD=4; s.svc=6;
      s.ct=contract.makeContract(2,1,'CPBL1',4,undefined,{extOffered:false},'簽約');
      phases.finishContractYear(75);
      const a=act();
      if(a.includes('旅外合約')||a.includes('大聯盟球探')){
        out.ext.crossFirst++;
        if(log().includes('延長續約'))out.ext.signedBeforeCross++;
        click('留在中職');
        if(act().includes('母隊提前延長續約'))out.ext.extAfterStay++;
      }
    }
    /* 1b. 球團續約（控制期）：同樣先看旅外，留下後才續約。 */
    out.ctl={crossFirst:0,renewAfterStay:0,renewBeforeCross:0};
    for(let i=0;i<400&&out.ctl.crossFirst<3;i++){
      rng.seedInit('ctl'+i);
      const s=mk('IF','CPBL1',75,23,2040); s.faElig=false; s.lastD=4; s.svc=3;
      s.ct=contract.makeContract(1,1,'CPBL1',4,undefined,null,'簽約');
      phases.finishContractYear(75);
      const a=act();
      if(log().includes('行使續約權')&&(a.includes('旅外合約')||a.includes('大聯盟球探')))out.ctl.renewBeforeCross++;
      if(a.includes('旅外合約')||a.includes('大聯盟球探')){
        out.ctl.crossFirst++;
        click('留在中職');
        if(log().includes('行使續約權'))out.ctl.renewAfterStay++;
      }
    }

    /* 2. 新約一場未打：不給一日球員約，記者會不買斷。 */
    const prior=()=>{ const t=state.blankStat(); t.yr=5; t.G=300; t.PA=1000; t.AB=900; t.H=250; t.yrB=5; return t; };
    let s=mk('IF','CPBL2',36,36,2045); s.stats.CPBL=prior();
    s.ct=contract.makeContract(1,1,'CPBL2',0,500,null,'簽約'); s.year=2046;
    phases.phasePre();
    out.fresh={btns:btns()};
    const salary0=s.salary;
    click('召開引退記者會');
    out.fresh.done=!!s.done; out.fresh.paid=s.salary-salary0; out.fresh.card=log().includes('合意解約');
    /* 對照：同一份約已經打過一季 → 一日球員約照常 */
    s=mk('IF','CPBL2',36,36,2044); s.stats.CPBL=prior();
    s.ct=contract.makeContract(2,1,'CPBL2',0,500,null,'簽約');
    s.log.push({y:2045,age:35,tm:'新北騎士',lv:'CPBL2',st:{...state.blankStat(),G:80,PA:200},ctId:s.ct.__ctid});
    s.ct.yrs=1; s.year=2046;
    phases.phasePre();
    out.played={btns:btns()};

    /* 3. 二刀流 TJ 復健年的國際賽：只有打擊成績。 */
    s=mk('TW','CPBL1',80,26,2026); s.pitchOut=true; s.intlLock=null;
    intl.maybeIntl(()=>{});
    click('報到');
    const ist=s.intlLog[s.intlLog.length-1].st;
    out.intl={IP:ist.IP||0,GP:ist.GP||0,PA:ist.PA||0,note:log().includes('只以打者身分入選')};
    /* 對照：沒有停投的二刀流兩邊都上 */
    s=mk('TW','CPBL1',80,26,2026); s.pitchOut=false; s.intlLock=null;
    intl.maybeIntl(()=>{}); click('報到');
    const ist2=s.intlLog[s.intlLog.length-1].st;
    out.intl2={IP:ist2.IP||0,PA:ist2.PA||0};

    /* 4. 一日球員約那一列不參與生涯最佳。 */
    s=mk('P','CPBL1',60,36,2046); s.role='CL';
    const pst=(ip,er,sv)=>({...state.blankStat(),G:50,IP:ip,ER:er,SO:40,H:40,BB:15,SV:sv});
    const logs=[
      {y:2044,age:34,tm:'新北騎士',lv:'CPBL1',role:'CL',st:pst(60,20,30)},
      {y:2045,age:35,tm:'新北騎士',lv:'CPBL1',role:'CL',st:pst(60,15,20)},
      {y:2046,age:36,tm:'新北騎士（一日球員約）',lv:'CPBL1',role:'CL',st:{...pst(1,0,0),G:1,SO:1,H:0,BB:0,oneDay:true}},
    ];
    const d=retire.rpProData(logs,null), rows=d.blocks.flatMap(b=>b.rows);
    out.best={rows:rows.map(r=>({y:r.y,era:r.best[7],sv:r.best[3]}))};

    /* 5. 合約最後一年打完：不進交易；還有兩年以上才可能被交易。 */
    s=mk('IF','CPBL1',60,28,2040); s.tradeHeat=1000; s.ct=contract.makeContract(1,1,'CPBL1',0,undefined,null,'簽約');
    let cont=0; contract.offseasonTradeCheck(()=>cont++);
    out.trade={lastYearCont:cont,lastYearAct:act()};
    s=mk('IF','CPBL1',60,28,2040); s.tradeHeat=1000; s.ct=contract.makeContract(3,1,'CPBL1',0,undefined,null,'簽約');
    cont=0; contract.offseasonTradeCheck(()=>cont++);
    out.trade.midCont=cont; out.trade.midAct=act();
    return out;
  });

  /* 1 */
  assert.ok(result.ext.crossFirst>=1,`應抽到旅外報價：${JSON.stringify(result.ext)}`);
  assert.equal(result.ext.signedBeforeCross,0,'旅外報價出現時不應已簽下母隊延長');
  assert.ok(result.ext.extAfterStay>=1,'留在中職之後才談母隊延長');
  assert.ok(result.ctl.crossFirst>=1,`應抽到旅外報價：${JSON.stringify(result.ctl)}`);
  assert.equal(result.ctl.renewBeforeCross,0,'球團續約不應在旅外報價之前完成');
  assert.equal(result.ctl.renewAfterStay,result.ctl.crossFirst,'留在中職之後才行使續約權');
  /* 2 */
  assert.ok(!result.fresh.btns.some(t=>t.includes('一日球員約')),'新約一場未打不應有一日球員約');
  assert.ok(result.fresh.btns.some(t=>t.includes('召開引退記者會')&&t.includes('合意解約')));
  assert.equal(result.fresh.done,true);
  assert.equal(result.fresh.paid,0,'合意解約不給付剩餘合約');
  assert.ok(result.fresh.card);
  assert.ok(result.played.btns.some(t=>t.includes('一日球員約')),'打過一季的合約照常有一日球員約');
  /* 3 */
  assert.equal(result.intl.IP,0,'TJ 復健年不應在國際賽登板');
  assert.equal(result.intl.GP,0);
  assert.ok(result.intl.PA>0,'仍以打者身分出賽');
  assert.ok(result.intl.note);
  assert.ok(result.intl2.IP>0&&result.intl2.PA>0,'正常的二刀流兩邊都上');
  /* 4 */
  const r=result.best.rows;
  assert.deepEqual(r.map(x=>x.era),[false,true,false],'ERA 最佳應是 2045，不是一日球員約');
  assert.deepEqual(r.map(x=>x.sv),[true,false,false]);
  /* 5 */
  assert.equal(result.trade.lastYearCont,1,'合約最後一年直接往下走');
  assert.ok(!/交易/.test(result.trade.lastYearAct),'合約最後一年不應出現交易選項');
  assert.equal(result.trade.midCont,0);
  assert.match(result.trade.midAct,/交易/,'合約還有兩年以上才會有交易');
  assert.equal(errors.length,0,errors.join('\n'));
  console.log(JSON.stringify(result.ext),JSON.stringify(result.ctl));
}finally{
  await browser.close();
}
