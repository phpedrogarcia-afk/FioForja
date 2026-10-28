import {chromium} from 'playwright';import {createServer} from 'vite';import{resolve}from'node:path';import{writeFileSync}from'node:fs';import assert from'node:assert/strict';
const root=process.cwd();const server=await createServer({configFile:resolve('vite.mobile.config.ts'),server:{host:'127.0.0.1',port:8993,strictPort:true}});await server.listen();const b=await chromium.launch({channel:'msedge',headless:true});
try{const p=await b.newPage({viewport:{width:1100,height:800}});await p.goto('http://127.0.0.1:8993');const result=await p.evaluate(async(root)=>{
 const prefix='/@fs/'+root.replaceAll('\\','/');
 const{drawFinishedSword}=await import(prefix+'/src/game/swordDraw.ts');const{DEFAULT_DESIGN,PROFILES}=await import(prefix+'/src/game/catalog.ts');const{getWorkpieceImpactPoint}=await import(prefix+'/src/game/visuals/forgeMotion.ts');const{getForgeLayout}=await import(prefix+'/src/game/visuals/forgeLayout.ts');
 const canvas=document.createElement('canvas');canvas.width=1100;canvas.height=1500;document.body.replaceChildren(canvas);const ctx=canvas.getContext('2d');const checks=[];const fill=ctx.fill.bind(ctx);let outline;
 ctx.fill=(path,...args)=>{if(path instanceof Path2D&&!outline)outline=path;return path?fill(path,...args):fill();};

 for(const profile of Object.keys(PROFILES)){
  for(const shape of [.16,.3,.58,1])for(const warp of [0,.48,.9]){
   const design={...DEFAULT_DESIGN,profile,length:1.2};outline=null;ctx.clearRect(0,0,1100,1500);drawFinishedSword(ctx,design,100,350,310,{shape,assembled:false,quality:42,warp,heat:0,cracks:0});
   for(const zone of ['base','mid','tip']){const[x,y]=getWorkpieceImpactPoint(0,0,zone,true,{design,bladeLength:310,bladeAngle:0,bladeShape:shape,bladeWarp:warp,bladeQuality:42});checks.push({profile,shape,warp,zone,inside:!!outline&&ctx.isPointInPath(outline,x,y),x,y});}
  }
 }
 const contacts=checks;
 ctx.clearRect(0,0,1100,1500);ctx.fillStyle='#17120e';ctx.fillRect(0,0,1100,1500);let i=0;
 for(const profile of Object.keys(PROFILES)){
  const d={...DEFAULT_DESIGN,profile,runes:true,runeSymbol:'ᚠ',guard:i%2?'imperial':'cross',pommel:i%2?'crown':'disc'};
  const y=70+i*165;drawFinishedSword(ctx,d,90,y,340,{angle:0,assembled:true,quality:85,shape:1,cracks:0});drawFinishedSword(ctx,d,650,y,310,{angle:0,assembled:false,quality:42,shape:.58,warp:.48,cracks:2,zoneProgress:{base:2,mid:3,tip:1}});ctx.fillStyle='#fff';ctx.font='16px sans-serif';ctx.fillText(profile,15,y+55);i++;
 }
 const viewport=[];
 for(const [width,height]of[[360,800],[392,819],[1366,768],[819,392]])for(const profile of Object.keys(PROFILES))for(const phase of ['forge','quench']){
  const design={...DEFAULT_DESIGN,profile,length:1.2};const l=getForgeLayout(phase,width<height,design);const scale=Math.max(width/1280,height/720),ox=width/2-l.focusX*scale,oy=(height-720*scale)/2;const shape=1;outline=null;const tmp=document.createElement('canvas').getContext('2d');let path;const of=tmp.fill.bind(tmp);tmp.fill=(p,...args)=>{if(p instanceof Path2D&&!path)path=p;return p?of(p,...args):of();};drawFinishedSword(tmp,design,0,0,l.blade.length,{angle:0,assembled:false,shape,quality:75});
  const xs=[0,l.blade.length*(.62+design.length*.38)*PROFILES[profile].length], pts=xs.map(x=>({x:ox+(l.blade.x+x*Math.cos(l.blade.angle))*scale,y:oy+(l.blade.y+x*Math.sin(l.blade.angle))*scale}));viewport.push({width,height,profile,phase,pts,inFrame:pts.every(p=>p.x>=0&&p.x<width&&p.y>=0&&p.y<height)});
 }
 return{contacts,viewport,image:canvas.toDataURL()};
 },root);
 const{image,...data}=result;writeFileSync('experiments/INT-01/evidence/render-checks.json',JSON.stringify(data,null,2));writeFileSync('experiments/INT-01/evidence/renderer-profiles.png',Buffer.from(image.split(',')[1],'base64'));assert.ok(data.contacts.every(x=>x.inside),'all actual contours contain their impact points');assert.ok(data.viewport.every(x=>x.inFrame),'all tested full profiles fit forge/quench viewports');console.log('CONTACTS',data.contacts.length,'VIEWPORTS',data.viewport.length);
}finally{await b.close();await server.close();}
