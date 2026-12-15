/* Build a double-clickable copy of the character gallery. The game itself
   continues to load its ES modules over HTTP, with no extra build step. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('../',import.meta.url));
const output=path.join(root,'output','character-gallery','Embergrave.html');
const read=name=>fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
const uri=(type,bytes)=>'data:'+type+';base64,'+bytes.toString('base64');
const resource=(type,name)=>uri(type,fs.readFileSync(path.join(root,name)));
const inline=value=>JSON.stringify(value).replace(/</g,'\\u003c');

// Only the starter outfits and ordinary equipment are selectable here.
const {BASES,PLAYER_STARTER_LOADOUTS}=vm.runInNewContext(
  read('js/utils.js')+'\n'+read('js/data.js')+'\nDATA',{console});
const data={BASES,PLAYER_STARTER_LOADOUTS};
const sheets={},imports={},visited=new Set();
function bundle(name){
  const key='embergrave/'+name;
  if(visited.has(name))return key;
  visited.add(name);
  let source=read(name);
  if(name==='js/character_finish3d.mjs'){
    for(const [,file] of source.matchAll(/loadAtlas\('([^']+)'/g)){
      sheets[file]=resource('image/webp','assets/characters/'+file);
    }
    source=source.replace("new URL('../assets/characters/'+file,import.meta.url).href","globalThis.characterSheets[file]");
    assert.ok(!source.includes('import.meta.url')&&Object.keys(sheets).length===4,'Review changed atlas paths');
  }
  // Resolve the static relative imports once. Named import-map entries keep a
  // single instance of Three.js and the decoded texture sources in the viewer.
  source=source.replace(/(\bfrom\s*['"])(\.\.?\/[^'"]+)(['"])/g,(_,start,ref,end)=>{
    const file=path.posix.join(path.posix.dirname(name),ref.split('?')[0]);
    return start+bundle(file)+end;
  });
  imports[key]=uri('text/javascript',Buffer.from(source));
  return key;
}
const entry=bundle('tests/character_showcase.mjs');
const license=read('js/vendor/three/LICENSE');
const html=read('tests/character_showcase.html')
  .replace('../assets/fonts/exocet.otf',resource('font/otf','assets/fonts/exocet.otf'))
  .replace(/<nav>.*?<\/nav>/,'<nav>Drag to rotate</nav>')
  .replace(/<script src="\.\.\/js\/utils\.js"><\/script>\s*<script src="\.\.\/js\/data\.js"><\/script>/,()=>
    '<!--\n'+license+'\n-->\n'+
    '<script>const DATA='+inline(data)+';\nwindow.characterSheets='+inline(sheets)+';</script>\n'+
    '<script type="importmap">'+inline({imports})+'</script>')
  .replace("import('./character_showcase.mjs')","import('"+entry+"')")
  .replace('Start python serve.py and use a WebGL2 browser.', 'Open this file in a current browser with WebGL2 enabled.');
assert.ok(html.includes('type="importmap"')&&html.includes("import('"+entry+"')"));
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,html,'utf8');
console.log('Built '+output+' with '+visited.size+' modules and '+Object.keys(sheets).length+' local textures');
