// Run once on each revision. Isolated storage, fixed session seed and camera.
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),{chromium}=require('playwright');
const phase=process.argv[2]||'after',dir='tmp/middle_acts/'+phase;
fs.mkdirSync(dir,{recursive:true});
const server=http.createServer((req,res)=>{
  const file=path.resolve('.'+decodeURIComponent(req.url.split('?')[0]));
  if(!file.startsWith(process.cwd()+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);return res.end();}
  const type={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',mjs:'text/javascript',webp:'image/webp',png:'image/png',json:'application/json',svg:'image/svg+xml'}[file.split('.').pop()];
  res.writeHead(200,{'Content-Type':type||'application/octet-stream'});fs.createReadStream(file).on('error',()=>res.end()).pipe(res);
});
server.listen(0,'127.0.0.1',async()=>{
  let browser;
  try{
    browser=await chromium.launch({channel:'chrome',headless:true});
    const rows=[],errors=[];
    for(const width of [844,1920]){
      const mobile=width===844,viewport={width,height:mobile?390:1080};
      const page=await browser.newPage({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile});
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
      await page.goto('http://127.0.0.1:'+server.address().port+'/tests/random_maps_review.html');
      await page.waitForFunction(()=>window.__reviewReady||window.__reviewError,null,{timeout:120000});
      const zones=await page.evaluate(()=>randomMapsQA.api.DATA.ACTS.slice(1,3).flatMap(a=>a.zones));
      for(const zone of zones){
        const ids=await page.evaluate(async({zone,width})=>{
          const qa=randomMapsQA;
          // Unlock locations only in the isolated art-review save.
          for(let i=10;i<=15;i++)qa.state.quests['q'+i]={state:'done'};
          await qa.load(zone,12345,width);
          const m=qa.state.map;if(m.id!==zone)throw Error(zone+' failed');
          window.points=Object.fromEntries((m.act2||m.act3)?.landmarks?.map(p=>[p.id,p])||[]);
          for(const e of m.exits)points['to_'+e.target]=m.thresholds?.find(t=>t.id===e.thresholdId)?.approach||m.arenaEntrance?.approach||{x:(e.x0+e.x1)/2,y:(e.y0+e.y1)/2};
          return Object.keys(points);
        },{zone,width});
        if(phase==='after'&&!zone.startsWith('arena_'))for(const id of ['to_ritual_site','to_khal_palace','to_arena_azram','to_arena_mire_mother'])
          if(ids.includes(id))ids.push(id+'_locked');
        for(const id of ids){
          const data=await page.evaluate(id=>{
            const {api,state}=randomMapsQA,p=api.MapGen.recoveryPoint(state.map,points[id.replace(/_locked$/,'')],.36);
            const q=state.quests[{to_ritual_site_locked:'q11',to_khal_palace_locked:'q14',to_arena_azram_locked:'q15',to_arena_mire_mother_locked:'q12'}[id]];
            if(q)q.state='active';
            api.Game.__mapQA.place(p.x,p.y);api.Game.__mapQA.render();
            if(q)q.state='done';
            return document.querySelector('iframe').contentDocument.querySelector('#view').toDataURL('image/jpeg',.89).split(',')[1];
          },id);
          fs.writeFileSync(dir+'/'+zone+'_'+width+'_'+id+'.jpg',Buffer.from(data,'base64'));
        }
        console.log(zone,width,ids.length);rows.push({zone,width,ids});
        if(['weeping_marsh','khal_palace'].includes(zone))for(const mode of ['moving','combat'])rows.at(-1)[mode]=await page.evaluate(mode=>randomMapsQA.profile(mode),mode);
      }
      await page.close();
    }
    fs.writeFileSync(dir+'/report.json',JSON.stringify({rows,errors},null,2));
    if(phase==='after'){
      const options=rows.filter(r=>r.width===844).map(r=>'<optgroup label="'+r.zone.replaceAll('_',' ')+'">'+r.ids.map(id=>'<option value="'+r.zone+'/'+id+'">'+r.zone.replaceAll('_',' ')+' · '+id.replaceAll('_',' ')+'</option>').join('')+'</optgroup>').join('');
      fs.writeFileSync('tmp/middle_acts/index.html',`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Embergrave · Acts II & III</title><style>body{background:#10191b;color:#ecd6ad;font:16px system-ui;margin:2%}main{display:grid;grid-template-columns:1fr 1fr;gap:1%}img{width:100%}select,button{background:#283638;color:inherit;padding:8px;margin:2px;max-width:99%;font:inherit;border:1px solid #68746b}h2{font:20px Georgia}@media(max-width:900px){main{display:block}}</style>
<h2>Embergrave · Acts II & III</h2><button id="back">←</button><select id="view">${options}</select><button id="next">→</button><select id="size"><option value="1920">Desktop</option><option value="844">Phone</option></select>
<main><section><h2>Before</h2><a target="_blank"><img alt="Original map"></a></section><section><h2>After</h2><a target="_blank"><img alt="New map"></a></section></main>
<script>
const menu=document.querySelector('#view'),resolution=document.querySelector('#size');
function render(step=0){menu.selectedIndex=(menu.selectedIndex+step+menu.length)%menu.length;
const [zone,id]=menu.value.split('/');
document.querySelectorAll('img').forEach((img,i)=>{img.src=img.parentNode.href=(i?'after/':'before/')+zone+'_'+resolution.value+'_'+(i?id:id.replace(/_locked$/,''))+'.jpg';});}
menu.onchange=resolution.onchange=()=>render();document.querySelector('#next').onclick=()=>render(1);document.querySelector('#back').onclick=()=>render(-1);render();
</script>`);
    }
    if(errors.length)process.exitCode=1;
  }catch(e){console.error(e);process.exitCode=1;}finally{await browser?.close();server.close();}
});
