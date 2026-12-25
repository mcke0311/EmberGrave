// Playwright boots each scenario with a separate browser context and local saves.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const runtime=path.join(process.env.USERPROFILE||'','.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,runtime]}));
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';
const out=process.env.CINEMATIC_QA_OUT||path.join(__dirname,'../tmp/cinematics');
const ids=['game_intro','act1','oathsworn','theft','act2','act3','act4','act5'];
fs.mkdirSync(out,{recursive:true});
async function run(name,test){
  const browser=await chromium.launch({channel:'chrome',headless:true}),errors=[];
  let checks=0,page;
  const check=(value,message)=>{assert.ok(value,message);checks++;};
  const equal=(actual,expected,message)=>{assert.deepEqual(actual,expected,message);checks++;};
  async function create(options={}){
    page=await browser.newPage({viewport:{width:1280,height:720},...options});
    page.on('pageerror',error=>errors.push(error.stack||error.message));
    return page;
  }
  try{
    const results=await test({create,check,equal});
    equal(errors,[],'Uncaught page errors');
    fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({checks,results,errors},null,2));
    console.log('PASS '+checks+' cinematic '+name+' checks');
  }catch(error){
    if(page&&!page.isClosed()){
      await page.screenshot({path:path.join(out,name+'-failure.png')}).catch(()=>{});
      console.error(await page.evaluate(()=>({
        scene:typeof Cinematics!=='undefined'?Cinematics.state:null,
        map:typeof Game!=='undefined'?Game.state?.map?.id:null,
        fatal:document.querySelector('#appFatalDetail')?.textContent
      })).catch(()=>null));
    }
    throw error;
  }finally{await browser.close();}
}
async function boot(page,{hero=true}={}){
  await page.goto(base+'/index.html');await page.waitForSelector('#titleMenu button',{timeout:120000});
  await page.evaluate(()=>Sfx.setVol('master',0));
  if(hero)await page.evaluate(async()=>{
    await Game.newGame('Intro QA','vanguard',false);
    await (await import('/tests/completed_hero_fixture.mjs')).loadCompletedHero(Game,{freshIntroductions:true});
    UI.closeAll();Game.debugFlags.god=true;
  });
}
async function ready(page,id){
  await page.waitForFunction(id=>Cinematics.state?.id===id&&Cinematics.state.ready,id,{timeout:60000});
  const state=await page.evaluate(()=>Cinematics.state);
  assert.equal(state.fallback,false,id+' failed to prepare. '+(state.error||''));
  return state;
}
module.exports={run,boot,ready,base,out,ids};
