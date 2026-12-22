'use strict';
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');

(async()=>{
  const root=path.resolve(__dirname,'..');
  const html=path.join(root,'desktop','tauri','dist','index.html');
  if(!fs.existsSync(html)) throw new Error('Prepared Tauri HTML does not exist: '+html);
  const source=fs.readFileSync(html,'utf8');
  for(const id of ['breakerQuestBtn','breakerQuestOverlay','breakerQuestModule','gmBreakerSlot']){
    if(new RegExp('id=["\\x27]'+id+'["\\x27]','i').test(source)) throw new Error('Removed Breaker element remains: '+id);
  }

  // Serve the exact packaged single-file payload from localhost, which is closer to
  // a WebView origin than file:// and permits normal storage/audio initialization.
  const server=http.createServer((req,res)=>{
    const pathname=new URL(req.url,'http://127.0.0.1').pathname;
    if(pathname!=='/'&&pathname!=='/index.html'){res.writeHead(404);res.end('Not found');return;}
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
    fs.createReadStream(html).pipe(res);
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const address=server.address();
  const baseUrl='http://127.0.0.1:'+address.port+'/index.html';

  const browser=await chromium.launch({headless:true,channel:'msedge'});
  const context=await browser.newContext({viewport:{width:1180,height:820},deviceScaleFactor:1,isMobile:false,hasTouch:false,serviceWorkers:'block'});
  const page=await context.newPage();
  const pageErrors=[];
  const consoleErrors=[];
  const failedRequests=[];
  page.on('pageerror',error=>pageErrors.push(error.stack||error.message));
  page.on('console',message=>{if(message.type()==='error')consoleErrors.push(message.text());});
  page.on('requestfailed',request=>failedRequests.push({url:request.url(),error:request.failure()?.errorText||'failed'}));

  try{
    await page.goto(baseUrl+'?e2e=1',{waitUntil:'domcontentloaded'});
    await page.locator('#startBtn').waitFor({state:'visible'});
    try{
      await page.waitForFunction(()=>!!window.__SEFINEH_E2E&&typeof window.SEFINEH_START_AIRCRAFT==='function',{timeout:15000});
    }catch(error){
      const diagnostics=await page.evaluate(()=>({
        url:location.href,
        title:document.title,
        e2eType:typeof window.__SEFINEH_E2E,
        startAircraftType:typeof window.SEFINEH_START_AIRCRAFT,
        scripts:Array.from(document.scripts).map(s=>s.id||s.src||'inline').slice(-18),
        bodyText:(document.body.innerText||'').slice(0,1600)
      }));
      throw new Error('Game bootstrap did not expose its QA API: '+JSON.stringify({diagnostics,pageErrors,consoleErrors,failedRequests,error:String(error)}));
    }
    const initial=await page.evaluate(()=>({
      title:document.title,
      canvasRect:(()=>{const r=document.getElementById('gameCanvas').getBoundingClientRect();return{width:r.width,height:r.height};})(),
      breakerButton:!!document.getElementById('breakerQuestBtn'),
      breakerOverlay:!!document.getElementById('breakerQuestOverlay')
    }));
    if(initial.breakerButton||initial.breakerOverlay) throw new Error('Breaker UI is still present in desktop package.');
    await page.locator('#startBtn').click();
    await page.waitForFunction(()=>document.getElementById('gameModePicker')?.getAttribute('aria-hidden')==='false');
    await page.locator('#gmAircraftBtn').click();
    await page.waitForFunction(()=>getComputedStyle(document.getElementById('stageOverlay')).display!=='none');

    const stageButtons=page.locator('#stageGrid .stageBtn');
    const stageCount=await stageButtons.count();
    if(stageCount!==15) throw new Error('Expected 15 aircraft stages; found '+stageCount);
    const stageReports=[];
    let stage15State=null,character=null,boss=null;
    for(let stage=1;stage<=15;stage++){
      const button=page.locator('#stageGrid .stageBtn[data-stage="'+stage+'"]');
      if(!(await button.count())) throw new Error('Aircraft Stage '+stage+' button is missing.');
      if(await button.evaluate(el=>el.classList.contains('locked'))) throw new Error('Aircraft Stage '+stage+' is unexpectedly locked.');
      await button.click();
      await page.waitForFunction(()=>document.body.classList.contains('game-active'));
      await page.waitForFunction(()=>window.__SEFINEH_E2E?.snapshot()?.running===true);
      await page.waitForTimeout(700);
      const state=await page.evaluate(()=>window.__SEFINEH_E2E.snapshot());
      if(!state.canvasWidth||!state.canvasHeight||!state.playerSize||state.documentHidden||state.paused) {
        throw new Error('Stage '+stage+' runtime/canvas state invalid: '+JSON.stringify(state));
      }
      const pixels=await page.evaluate(()=>{
        const canvas=document.getElementById('gameCanvas');
        const ctx=canvas?.getContext('2d');
        if(!ctx||canvas.width<2||canvas.height<2)return {ok:false,reason:'canvas/context unavailable'};
        const x=Math.floor(canvas.width*.5),y=Math.floor(canvas.height*.5),w=Math.min(180,canvas.width-x),h=Math.min(180,canvas.height-y);
        const data=ctx.getImageData(Math.max(0,x-90),Math.max(0,y-90),w,h).data;
        const colors=new Set();let nonBlack=0,opaque=0;
        for(let i=0;i<data.length;i+=4){
          const r=data[i],g=data[i+1],b=data[i+2],a=data[i+3];
          if(a>0)opaque++;
          if(r+g+b>24)nonBlack++;
          if(i%16===0)colors.add(r+','+g+','+b);
        }
        return {ok:true,colors:colors.size,opaque,nonBlack,samplePixels:data.length/4,width:canvas.width,height:canvas.height};
      });
      if(!pixels.ok||pixels.colors<8||pixels.nonBlack<80) {
        throw new Error('Stage '+stage+' is not visibly rendered on canvas: '+JSON.stringify({state,pixels,pageErrors,consoleErrors,failedRequests}));
      }
      stageReports.push({stage,theme:state.renderTheme,playerSize:state.playerSize,canvas: pixels});
      if(stage===15){
        stage15State=state;
        if(state.selectedTheme!=='halloween'||state.renderTheme!=='halloween'||state.ambientStage!==15) throw new Error('Stage 15 theme/audio failed: '+JSON.stringify(state));
        character=await page.evaluate(()=>window.__SEFINEH_E2E.spawnThemeEnemy());
        if(!character.length||character[0].size<48) throw new Error('Stage 15 character is undersized: '+JSON.stringify(character));
        boss=await page.evaluate(()=>window.__SEFINEH_E2E.spawn100PointBoss());
        if(!boss||boss.type!=='halloween_pumpkin_king'||boss.size<100) throw new Error('Stage 15 Pumpkin King is missing/undersized: '+JSON.stringify(boss));
        const audioProfiles=await page.evaluate(()=>window.__SEFINEH_E2E.stageAmbienceProfiles());
        if(!Array.isArray(audioProfiles)||audioProfiles.length!==15) throw new Error('15 stage audio profiles are missing.');
        stageReports[stageReports.length-1].audioProfiles=audioProfiles.length;
        await page.screenshot({path:path.join(root,'desktop','tauri','dist','desktop-stage-15.png'),fullPage:false});
      } else {
        await page.evaluate(()=>window.SEFINEH_START_AIRCRAFT());
        await page.waitForFunction(()=>getComputedStyle(document.getElementById('stageOverlay')).display!=='none');
      }
    }
    const report={viewport:'1180x820 Edge headless (Windows runner)',origin:'localhost HTTP',package:'prepared Tauri local HTML',stageButtons:stageCount,allStagesRendered:stageReports.length===15,stages:stageReports,stage15:stage15State,character,boss,failedRequests,consoleErrors,pageErrors};
    fs.writeFileSync(path.join(root,'desktop','tauri','dist','desktop-smoke-report.json'),JSON.stringify(report,null,2));
    process.stdout.write(JSON.stringify(report,null,2)+'\n');
    if(pageErrors.length) throw new Error('JavaScript errors: '+pageErrors.join('\n'));
    const report={viewport:'1180x820 Edge headless (Windows runner)',origin:'localhost HTTP',package:'prepared Tauri local HTML',stageButtons:stageCount,stage15:state,character,boss,audioProfiles:audioProfiles.length,failedRequests,consoleErrors,pageErrors};
    fs.writeFileSync(path.join(root,'desktop','tauri','dist','desktop-smoke-report.json'),JSON.stringify(report,null,2));
    process.stdout.write(JSON.stringify(report,null,2)+'\n');
  }finally{
    await context.close();
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
