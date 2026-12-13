// Run inside the cathedral review iframe's parent. Use the packed alpha
// as an independent reference for the production picking transform.
function checkAct4Frames(){
  const r=cathedralReview,S=r.win.eval('SpriteAssets'),A=r.win.eval('Act4EnemyAnimation');
  let samples=0,frames=0;
  for(const [id,rows] of Object.entries(A.sequences)){
    const mon=new r.api.Monster(id,10,10),asset='actor.act4.'+id;
    for(let index=0;index<rows.length*6;index++){
      const f=S.getFrame(asset,index),c=document.createElement('canvas');
      c.width=f.sw;c.height=f.sh;
      const ctx=c.getContext('2d');ctx.drawImage(f.image,f.sx,f.sy,f.sw,f.sh,0,0,f.sw,f.sh);
      const pixels=ctx.getImageData(0,0,c.width,c.height).data;
      for(const ang of [0,Math.PI]){
        const pose={state:'attack',t:.5,ang,ex:{act4Animation:{asset,index,alpha:1}}};
        const g=S.actorGeometry(mon.spriteOpts,pose,160,240,1.6);
        if(g.frame.id!==asset||g.frame.index!==index||g.left<0||g.right>320||g.top<0||g.bottom>260)
          throw Error('Missing or clipped '+id+'/'+index);
        let hits=0;
        for(let y=0;y<f.sh;y+=3)for(let x=0;x<f.sw;x+=3)if(pixels[(y*f.sw+x)*4+3]>=128){
          const sx=g.a*x+g.c*y+g.e,sy=g.b*x+g.d*y+g.f;
          if(!S.hitTestGeometry(g,sx,sy,1))throw Error('Picking misses visible actor '+id+'/'+index);
          hits++;
        }
        if(!hits||S.hitTestGeometry(g,g.left-10,g.top-10))throw Error('Invalid picking mask '+id+'/'+index);
        samples+=hits;
      }
      frames++;
    }
  }
  return {frames,facings:2,pixelSamples:samples};
}
module.exports=checkAct4Frames;
