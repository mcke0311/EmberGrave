/* Exercise the live gallery without requiring a running game server. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
const types={'.mjs':'text/javascript','.js':'text/javascript','.webp':'image/webp','.otf':'font/otf','.html':'text/html'};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(root,'.'+url),type=types[path.extname(file)];
  if(!type||!file.startsWith(root+path.sep)||!/^\/(assets|js|tests)\//.test(url))return res.writeHead(404).end();
  fs.readFile(file,(error,bytes)=>{
    if(error)return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':type}).end(bytes);
  });
});

async function controls(page){
  const actor=id=>page.locator('button[data-id="'+id+'"]');
  assert.equal(await page.locator('#heroes button').count(),5);
  assert.equal(await page.locator('#forms button').count(),4);
  assert.equal(await page.locator('#action option').count(),31);
  assert.equal(await actor('wildkeeper').getAttribute('aria-pressed'),'true');
  assert.equal(await page.inputValue('#action'),'cast');
  assert.equal(await page.inputValue('#tier'),'13');
  assert.equal(await page.locator('#play').textContent(),'Play','Reduced motion should start paused');
  await page.selectOption('#action','draw');
  await actor('form_fang').click();
  assert.ok(await page.isDisabled('#tier'));
  assert.equal(await page.inputValue('#action'),'attack');
  await actor('form_apex').click();
  assert.equal(await page.inputValue('#tier'),'form');
  await actor('emberwitch').click();
  assert.equal(await page.inputValue('#tier'),'13','Shifting lost the previous outfit');
  assert.equal(await page.locator('#tier option').count(),6);
  await page.selectOption('#tier','0');
  await page.selectOption('#action','walk');
  await page.locator('#time').fill('0.39');
  await page.waitForFunction(()=>document.querySelector('#phase').textContent==='39%');
  const exported=page.waitForEvent('download');
  await page.click('#save');
  const png=await exported;
  assert.equal(png.suggestedFilename(),'emberwitch-walk-figure-390.png');
  const bytes=fs.readFileSync(await png.path());
  assert.equal(bytes.readUInt32BE(16),1536);
  assert.equal(bytes.readUInt32BE(20),1536);
  assert.equal(bytes[25],6,'Expected RGBA image');
  assert.ok(bytes.length>60000,'Empty render export');
  await page.selectOption('#action','conversation');
  await page.selectOption('#lens','detail');
  await page.locator('#time').fill('0.49');
  await page.waitForFunction(()=>document.querySelector('#phase').textContent==='49%');
  await page.press('#stage canvas','ArrowRight');
  await page.press('#stage canvas','Space');
  await page.waitForFunction(()=>document.querySelector('#time').value!=='0.49');
  await page.click('#play');
  await page.click('#orbit');
  assert.equal(await page.locator('#orbit').getAttribute('aria-pressed'),'true');
  await page.click('#home');
  assert.equal(await page.inputValue('#lens'),'figure');
  assert.equal(await page.locator('#orbit').getAttribute('aria-pressed'),'false');
  await actor('form_apex').click();
  for(const [width,height] of [[1440,900],[1024,740],[844,390],[390,844],[360,740],[320,610]]){
    await page.setViewportSize({width,height});
    const bounds=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);
    assert.ok(bounds[0]<=width+1,'Gallery overflows at width '+width);
    if(width>=360)assert.ok(bounds[1]<=height+1,'Playback controls below fold at '+width+' × '+height);
  }
}

async function inspect(){
  const {createStudio}=await import('/tests/character_showcase.mjs');
  const ids=[...document.querySelectorAll('#roster button')].map(el=>el.dataset.id);
  const clips=[...document.querySelectorAll('#action option')].map(o=>o.value);
  const size=192,{render,stage}=createStudio(DATA,size);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  let count=0;
  function check(id,action,u,yaw,tier,lens='figure'){
    const frame=render({id,tier,action,yaw,u,lens});
    ctx.clearRect(0,0,size,size);
    ctx.drawImage(frame,0,0);
    const px=ctx.getImageData(0,0,size,size).data;
    // A portrait intentionally extends outside the frame. Only the two
    // full-length cameras should keep all four edges transparent.
    for(let i=0;i<size;i++){
      if(px[i*4+3]>66||px[((size-1)*size+i)*4+3]>66||
         px[(i*size+size-1)*4+3]>66||px[i*size*4+3]>66)
        throw Error('Clipping in '+[id,action,u,yaw,tier,lens].join('/'));
    }
    if(!px.some((byte,i)=>i%4===3&&byte>150))throw Error('Empty frame '+id+'/'+action);
    count++;
  }
  try{
    for(const id of ids)for(const action of clips){
      if(id.startsWith('form_')&&action==='draw')continue;
      if(!id.startsWith('form_')){
        for(const tier of [-2,0,4,7])check(id,action,.5,.35,tier);
      }
      for(const u of [.11,.33,.5,.67,.87]){
        for(const yaw of [.35,1.55,3,4.6])check(id,action,u,yaw,13);
        check(id,action,u,.8,-1);
        check(id,action,u,1.55,13,'world');
      }
    }
    return count;
  }finally{stage.dispose();}
}

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch({channel:'chrome',headless:true});
    const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto('http://127.0.0.1:'+server.address().port+'/tests/character_showcase.html?hero=wildkeeper&tier=13&clip=cast');
    await page.waitForFunction(()=>document.body.dataset.testStatus,null,{timeout:120000});
    assert.equal(await page.locator('body').getAttribute('data-test-status'),'ready',await page.locator('#status').textContent());
    await controls(page);
    const count=await page.evaluate(inspect);
    assert.equal(count,8870);
    assert.deepEqual(errors,[]);
    console.log('PASS gallery controls, six viewports and '+count+' WebGL samples');
  }finally{
    if(browser)await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
