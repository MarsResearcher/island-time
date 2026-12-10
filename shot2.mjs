// 截图脚本：node shot2.mjs
// 环境变量：CHROME_PATH（浏览器路径）、SHOTS_DIR（输出目录，默认 ./shots/v6）
import {fileURLToPath, pathToFileURL} from 'node:url';
import {dirname, join, resolve} from 'node:path';
import {mkdirSync, writeFileSync} from 'node:fs';
const here=dirname(fileURLToPath(import.meta.url));
const pageUrl=pathToFileURL(join(here,'index.html')).href;
const outDir=resolve(process.env.SHOTS_DIR||join(here,'shots','v6'));mkdirSync(outDir,{recursive:true});
const out=n=>join(outDir,n);
import {chromium} from 'playwright-core';
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});

async function measureFrameMs(page,samples=24){
 // Bound the evaluate: headless SwiftShader can stall nested rAF promises.
 return Promise.race([
  page.evaluate(async(n)=>{
   const waits=[];
   for(let i=0;i<n;i++){
    const t0=performance.now();
    await new Promise(r=>requestAnimationFrame(r));
    waits.push(performance.now()-t0);
   }
   waits.sort((a,b)=>a-b);
   const mean=waits.reduce((s,v)=>s+v,0)/waits.length;
   return {mean:Math.round(mean*10)/10,p50:Math.round(waits[Math.floor(waits.length*.5)]*10)/10,p95:Math.round(waits[Math.floor(waits.length*.95)]*10)/10,n:waits.length,note:'SwiftShader software GL — not a real-device FPS'};
  },samples),
  new Promise(resolve=>setTimeout(()=>resolve({mean:null,p50:null,p95:null,n:0,note:'perf sample timed out under SwiftShader; no FPS invented'}),20000))
 ]);
}

async function assertTime(page,i,label){
 const got=await page.evaluate(i=>{
  __cozy.setTime(i,true);
  const on=[...document.querySelectorAll('#times button')].findIndex(b=>b.classList.contains('on'));
  return {timeIdx:__cozy.timeIdx(),on};
 },i);
 if(got.timeIdx!==i||got.on!==i)console.log('TIME MISMATCH',label,got,'expected',i);
 else console.log('time ok',label,i);
}

async function run(w,h,mob){const p=await b.newPage({viewport:{width:w,height:h},isMobile:mob,hasTouch:mob});p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()==='error'&&console.log('CE',m.text()));p.setDefaultTimeout(180000);
await p.goto(pageUrl,{waitUntil:'commit'});await p.waitForTimeout(5000);
const pre=mob?'mobile':'desk';await p.screenshot({path:out(`${pre}-0-start.png`)});
await p.evaluate(()=>__cozy.begin());await p.waitForTimeout(2500);
if(!mob){
 for(const [i,n] of [[0,'morning'],[1,'afternoon'],[2,'dusk'],[3,'night']]){
  await assertTime(p,i,n);
  // keep bunny facing the default camera so identity reads in panorama shots
  await p.evaluate(()=>{__cozy.hero.rotation.y=0.35;__cozy.cam(0.35,0.42,14);});
  await p.waitForTimeout(3500);await p.screenshot({path:out(`desk-${i+1}-${n}.png`)});
 }
 await assertTime(p,2,'walk-dusk');await p.evaluate(()=>{__cozy.sim.y=-1;});await p.waitForTimeout(2500);
 await p.evaluate(()=>{__cozy.sim.y=0;__cozy.sim.x=0;__cozy.rot(2.4,-.15)});await p.waitForTimeout(4000);await p.screenshot({path:out('desk-5-walk-rotate.png')});
 await assertTime(p,3,'night-house');await p.evaluate(()=>__cozy.rot(-1.5,.1));await p.waitForTimeout(4000);await p.screenshot({path:out('desk-6-night-house.png')});
 // bunny face
 await assertTime(p,1,'bunny-face');await p.evaluate(()=>{__cozy.hero.visible=true;__cozy.hero.position.set(-3.0,0,-2.6);__cozy.cam(0.45,0.35,5.6);__cozy.hero.rotation.y=0.45;});await p.waitForTimeout(3000);await p.screenshot({path:out('desk-7-close-bunny.png')});
 // bunny back
 await p.evaluate(()=>{__cozy.hero.visible=true;__cozy.hero.position.set(-2.8,0,-2.4);__cozy.cam(0.45,0.38,5.8);__cozy.hero.rotation.y=0.45+Math.PI;});await p.waitForTimeout(3000);await p.screenshot({path:out('desk-7b-bunny-back.png')});
 // pond close — free look-at pond surface; bunny hidden; low angle across water
 await assertTime(p,1,'pond');
 await p.evaluate(()=>{
  __cozy.hero.visible=false;
  __cozy.lookAt(6.0,0.12,5.0);
  __cozy.cam(0.15,0.22,5.6);
 });
 await p.waitForTimeout(3500);await p.screenshot({path:out('desk-8-close-pond.png')});
 await p.evaluate(()=>{__cozy.clearLook();__cozy.hero.visible=true;__cozy.hero.position.set(0,0,4);});
 const perf=await measureFrameMs(p,48);
 writeFileSync(out('perf-desk.json'),JSON.stringify({viewport:{w,h},...perf},null,2));
 console.log('perf desk',perf);
}else{
 await p.screenshot({path:out('mobile-1-afternoon.png')});
 await assertTime(p,2,'mobile-dusk');await p.waitForTimeout(4000);await p.screenshot({path:out('mobile-2-dusk.png')});
 const perf=await measureFrameMs(p,36);
 writeFileSync(out('perf-mobile.json'),JSON.stringify({viewport:{w,h},...perf},null,2));
 console.log('perf mobile',perf);
}
await p.close();}
await run(1280,800,false);await run(390,844,true);await b.close();
console.log('shots →',outDir);
