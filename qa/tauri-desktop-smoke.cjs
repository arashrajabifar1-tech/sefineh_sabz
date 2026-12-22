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
    const stage15=page.locator('#stageGrid .stageBtn[data-stage="15"]');
    if(!(await stage15.count())) throw new Error('Aircraft Stage 15 button is missing.');
    if(await stage15.evaluate(el=>el.classList.contains('locked'))) throw new Error('Aircraft Stage 15 is locked.');
    await stage15.click();
    await page.waitForFunction(()=>document.body.classList.contains('game-active'));
    await page.waitForFunction(()=>!!window.__SEFINEH_E2E?.snapshot()?.playerSize);
    const state=await page.evaluate(()=>window.__SEFINEH_E2E.snapshot());
    if(state.selectedTheme!=='halloween'||state.renderTheme!=='halloween'||state.ambientStage!==15) throw new Error('Stage 15 failed: '+JSON.stringify(state));
    if(state.playerSize<55) throw new Error('Aircraft is undersized on desktop: '+JSON.stringify(state));
    const character=await page.evaluate(()=>window.__SEFINEH_E2E.spawnThemeEnemy());
    if(!character.length||character[0].size<48) throw new Error('Stage 15 character is undersized: '+JSON.stringify(character));
    const boss=await page.evaluate(()=>window.__SEFINEH_E2E.spawn100PointBoss());
    if(!boss||boss.type!=='halloween_pumpkin_king'||boss.size<100) throw new Error('Stage 15 Pumpkin King is missing/undersized: '+JSON.stringify(boss));
    const audioProfiles=await page.evaluate(()=>window.__SEFINEH_E2E.stageAmbienceProfiles());
    if(!Array.isArray(audioProfiles)||audioProfiles.length!==15) throw new Error('15 stage audio profiles are missing.');
    await page.screenshot({path:path.join(root,'desktop','tauri','dist','desktop-stage-15.png'),fullPage:false});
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
