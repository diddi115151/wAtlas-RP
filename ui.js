"use strict";
const $=id=>document.getElementById(id),world=$("world"),ctx=world.getContext("2d");
let project=sample(),active=0,layer=0,tool="draw",yaw=-.62,pitch=.61,scale=58,focus=[2,.45,0],W,H,drag=null,hover=null,undo=[],redo=[],timer,frame,swatches=new Map();
const cur=()=>project.points[active],clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),copy=p=>JSON.parse(JSON.stringify(p));
const encoded=()=>JSON.stringify({project,active,layer});
function say(s){$("toast").textContent=s;$("toast").style.display="block";clearTimeout(timer);timer=setTimeout(()=>$("toast").style.display="none",4500)}
function safe(fn){return async(...args)=>{try{await fn(...args)}catch(e){say(e.message||String(e))}}}
function remember(s=encoded()){if(undo.at(-1)!==s)undo.push(s);if(undo.length>40)undo.shift();redo=[]}
function historyStep(from,to){if(!from.length)return;to.push(encoded());({project,active,layer}=JSON.parse(from.pop()));sync()}
function saveLocal(){try{localStorage.setItem("watlasRP1",JSON.stringify(project))}catch{}}
function request(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;render()})}
function canvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;return c}
function compose(a){
 const k=JSON.stringify([a.icon,a.label,a.image,a.color,a.font]);
 if(swatches.has(k))return swatches.get(k);
 const {data,width}=pixels(a),c=canvas(256,texH(a));c.getContext("2d").putImageData(new ImageData(data,256,texH(a)),0,0);
 const n=iconSize(a),icon=canvas(n,n);icon.getContext("2d").drawImage(c,0,12,n,n,0,0,n,n);
 if(swatches.size>80)swatches.clear();const result={icon,c,width};swatches.set(k,result);return result
}
function chip(a){
 const c=canvas(32,32);c.getContext("2d").drawImage(compose(a).icon,0,0,32,32);return c
}
function pos(x,y,z){
 x-=focus[0];y-=focus[1];z-=focus[2];
 const u=x*Math.cos(yaw)+z*Math.sin(yaw),d=-x*Math.sin(yaw)+z*Math.cos(yaw);
 return [W/2+scale*u,H*.53+scale*(d*Math.sin(pitch)-y*Math.cos(pitch)),d*Math.cos(pitch)+y*Math.sin(pitch)]
}
function locate(ev){
 const r=world.getBoundingClientRect(),u=(ev.clientX-r.left-W/2)/scale,y=layer+cur().dy;
 const d=((ev.clientY-r.top-H*.53)/scale+(y-focus[1])*Math.cos(pitch))/Math.sin(pitch);
 return [Math.round(focus[0]+u*Math.cos(yaw)-d*Math.sin(yaw)-cur().dx),Math.round(focus[2]+u*Math.sin(yaw)+d*Math.cos(yaw)-cur().dz)]
}
function poly(points,fill,stroke,w=1){
 ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));if(points.length>2)ctx.closePath();
 if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke()}
}
function line(a,b,col,w){poly([pos(...a),pos(...b)],null,col,w)}
function tile(x,y,z,w,d,col,edge){poly([pos(x,y,z),pos(x+w,y,z),pos(x+w,y,z+d),pos(x,y,z+d)],col,edge,1.5)}
function text(s,x,y,col="#ecf6ff",align="center"){ctx.textAlign=align;ctx.fillStyle=col;ctx.font="bold 12px Consolas,monospace";ctx.shadowColor="#070d11";ctx.shadowBlur=3;ctx.shadowOffsetY=1;ctx.fillText(s,x,y);ctx.shadowBlur=ctx.shadowOffsetY=0}
function solid(x,y,z,w,h,d,base){
 let X=x+w,Y=y+h,Z=z+d,px=Math.sin(yaw)>0?x:X,pz=Math.cos(yaw)>0?Z:z;
 const quad=(pts,c)=>poly(pts.map(v=>pos(...v)),c,"#20160877",.7);
 quad([[px,y,z],[px,Y,z],[px,Y,Z],[px,y,Z]],base[0]);
 quad([[x,y,pz],[x,Y,pz],[X,Y,pz],[X,y,pz]],base[1]);
 quad([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],base[2])
}
// The preview surface is independent of project geometry and pack export.
let ground=true;
function terrainTexture(w,h,side){
 const c=canvas(w*16,h*16),g=c.getContext("2d");
 let seed=47;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const grass=["#628444","#71944c","#73984e","#759a50","#80a554","#7b9f50","#73964b"];
 const dirt=["#6d4a35","#86583e","#956648","#82563c","#74503b","#a27250"];
 for(let x=0;x<c.width;x++){
  const edge=3+Math.floor(random()*3);
  for(let y=0;y<c.height;y++){
   const colors=side&&y>=edge?dirt:grass;
   g.fillStyle=colors[Math.floor(random()*colors.length)];
   g.fillRect(x,y,1,1)
  }
 }
 if(side){
  g.fillStyle="#130e1040";g.fillRect(0,0,c.width,c.height);
  g.fillStyle="#160e1544";for(let x=0;x<c.width;x+=16)g.fillRect(x,0,1,16)
 }
 return c
}
const turf=terrainTexture(8,6,false),longWall=terrainTexture(8,1,true),shortWall=terrainTexture(6,1,true);
function island(){
 function face(c,p,q,r,shade=false){
  const [x,y]=pos(...p),[u,v]=pos(...q),[a,b]=pos(...r);
  ctx.save();ctx.imageSmoothingEnabled=scale<22;
  ctx.transform((u-x)/c.width,(v-y)/c.width,(a-x)/c.height,(b-y)/c.height,x,y);
  ctx.drawImage(c,0,0);
  if(shade){ctx.fillStyle="#18100e42";ctx.fillRect(0,0,c.width,c.height)}
  ctx.restore()
 }
 const l=-1.5,r=6.5,t=-3.5,b=2.5,X=Math.sin(yaw)>0?l:r,Z=Math.cos(yaw)>0?b:t;
 if(pitch<1.5707){
  face(shortWall,[X,0,t],[X,0,b],[X,-1,t],true);
  face(longWall,[l,0,Z],[r,0,Z],[l,-1,Z])
 }
 face(turf,[l,0,t],[r,0,t],[l,0,b]);
 for(let x=l;x<=r;x++)line([x,0,t],[x,0,b],"#19290d66",1);
 for(let z=t;z<=b;z++)line([l,0,z],[r,0,z],"#19290d66",1)
}
function stand(){
 const wood=["#805029","#ba8445","#f5c278"],rock=["#586471","#8e99a3","#c6cdd2"];
 tile(-.5,0,-.5,1,1,"#ffcc571c","#edba58");
 for(let x of [-.5,.5])for(let z of [-.5,.5])line([x,0,z],[x,2,z],"#e4bc5f85",1);
 for(let y of [1,2])tile(-.5,y,-.5,1,1,null,"#e4bc5f72");
 solid(-.38,0,-.38,.76,.08,.76,rock);
 for(let x of [-.2,.08])solid(x,.08,-.07,.12,.68,.14,wood);
 solid(-.28,.76,-.11,.56,.14,.22,wood);
 for(let x of [-.2,.08])solid(x,.9,-.07,.12,.55,.14,wood);
 for(let x of [-.54,.42])solid(x,.79,-.075,.12,.7,.15,wood);
 solid(-.54,1.45,-.1,1.08,.17,.2,wood);solid(-.075,1.62,-.075,.15,.36,.15,wood);
 if(pitch<1.39){
 let [x,y]=pos(0,2,0);text("2 blocks",x,y-11,"#ffd984");
 }
}
function selection(a,ghost){
 const {rects,lines,mid}=region(a),yOff=a.dy;
 ctx.save();ctx.globalAlpha=(ghost?.34:1)*a.alpha/100;
 for(let [x,y,z,w,d] of rects)tile(x+a.dx-.5,y+yOff+1/128,z+a.dz-.5,w,d,a.fillColor||a.color);
 ctx.globalAlpha=(ghost?.42:1)*a.stroke/100;ctx.lineCap="square";
 for(let [x,y,z,w,d] of lines)line([x+a.dx-.5,y+yOff+3/256,z+a.dz-.5],[x+a.dx+w-.5,y+yOff+3/256,z+a.dz+d-.5],a.color,Math.max(1,scale*a.weight/16*(w?Math.sin(pitch):.86)));
 ctx.restore();
 return ()=>{
  if(!a.cells.length)return;
  const [x,y]=pos(mid[0]+a.dx,mid[1]+yOff+a.lift,mid[2]+a.dz);
  const {c,width,icon}=compose(a),s=Math.max(.72,scale*.54/16)*a.size;
  ctx.save();ctx.globalAlpha=ghost?.56:1;ctx.imageSmoothingEnabled=false;
  if(a.label.trim())ctx.drawImage(c,0,labelY(a),width,12,Math.round(x-s*width/2),Math.round(y-12*s),width*s,12*s);
  if(a.icon!=="None")ctx.drawImage(icon,Math.round(x-s*9.26),Math.round(y-s*(a.label.trim()?32.78:18.52)),18.52*s,18.52*s);
  ctx.restore()
 }
}
function render(){
 if(!W||!H)return;
 ctx.clearRect(0,0,W,H);
 const a=cur(),Y=a.dy+layer,span=Math.min(169,Math.ceil((W+H)/scale/Math.sin(pitch))+3);
 if(ground&&Y===0)island();
 for(let j=-span;j<=span;j++){
  const x=Math.round(focus[0])+j-.5,z=Math.round(focus[2])+j-.5;
  let shade=k=>k%5===0?"#8bb9ba54":"#98bdc12a";
  line([x,Y,focus[2]-span],[x,Y,focus[2]+span],shade(x+.5),1);
  line([focus[0]-span,Y,z],[focus[0]+span,Y,z],shade(z+.5),1)
 }
 for(let [dx,dz,t,c] of [[1,0,"+X","#fd9789"],[0,1,"+Z","#85bfff"]]){
  line([0,0,0],[dx*2,0,dz*2],c,1.6);let [x,y]=pos(dx*2.4,0,dz*2.4);text(t,x,y,c);
 }
 let labels=[];for(const b of project.points)if(b!==a&&a.tag===b.tag)labels.push(selection(b,true));
 labels.push(selection(a,false));
 if(hover&&["draw","box","erase"].includes(tool)){
  let [x,z]=hover,[X,Z]=drag?.mode==="box"?drag.start:hover;
  tile(Math.min(x,X)+a.dx-.5,Y,Math.min(z,Z)+a.dz-.5,Math.abs(X-x)+1,Math.abs(Z-z)+1,tool==="erase"?"#ff647e44":"#ebf8ff2a",tool==="erase"?"#ff6273":"#fff")
 }
 stand();labels.forEach(f=>f());
 $("plane").textContent="Y "+Y;
 $("stats").textContent=a.cells.length+" blocks  /  "+(hover?"X "+(hover[0]+a.dx)+"  Y "+Y+"  Z "+(hover[1]+a.dz):"Y "+Y)+"  /  "+Math.round(scale/58*100)+"%";
 $("hint").textContent=tool==="orbit"?"Drag to rotate":"Right-drag to orbit";
}
function resize(){const r=world.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);if(W&&H&&r.width&&r.height){
  const span=(w,h)=>Math.min(w*.09,Math.max(120,h-150)/6.6,78);
  scale=clamp(scale*span(r.width,r.height)/span(W,H),2,185);hover=null
 }
 W=r.width;H=r.height;world.width=Math.round(W*dpr);world.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);request()}
function fit(anchor=false){
 let xs=[0],ys=[0,2],zs=[0];
 if(!anchor)for(const b of project.points.filter(p=>p.tag===cur().tag))for(const c of b.cells){
  const [x,y,z]=c.split(",").map(Number);xs.push(x+b.dx);ys.push(y+b.dy,y+b.dy+b.lift);zs.push(z+b.dz)
 }
 focus=[xs,ys,zs].map(r=>(Math.max(...r)+Math.min(...r))/2);
 scale=1;const xx=[],yy=[];for(let x of [Math.min(...xs)-1,Math.max(...xs)+1])for(let y of [Math.min(...ys),Math.max(...ys)+1])for(let z of [Math.min(...zs)-1,Math.max(...zs)+1]){let p=pos(x,y,z);xx.push(p[0]);yy.push(p[1])}
 scale=clamp(Math.min(W*.84/(Math.max(...xx)-Math.min(...xx)),H*.72/(Math.max(...yy)-Math.min(...yy))),2,anchor?82:78);
 if(ground&&!anchor&&Math.min(...xs)>=-1&&Math.max(...xs)<=6&&Math.min(...zs)>=-3&&Math.max(...zs)<=2&&Math.min(...ys)>=0&&Math.max(...ys)<=2){
  focus=[2.5,.18,-.5];scale=Math.min(scale,W*.09,Math.max(120,H-150)/6.6)
 }
 request()
}
function applyCell(x,z,mode){
 if(Math.abs(x)>64||Math.abs(z)>64)return;
 let c=key(x,layer,z);if(mode==="erase")drag.cells.delete(c);else if(drag.cells.size<8192)drag.cells.add(c)
}
function brush(p){
 let [x,z]=drag.last,[u,v]=p,n=Math.min(260,Math.max(1,Math.abs(u-x),Math.abs(v-z)));
 for(let j=0;j<=n;j++)applyCell(Math.round(x+(u-x)*j/n),Math.round(z+(v-z)*j/n),drag.mode);
 drag.last=p;cur().cells=[...drag.cells]
}
world.oncontextmenu=e=>e.preventDefault();
world.onpointerdown=e=>{
 if(drag)return;world.setPointerCapture(e.pointerId);const p=locate(e);
 drag={id:e.pointerId,mode:e.button===2||e.altKey?"orbit":e.button===1||e.shiftKey?"pan":tool,x:e.clientX,y:e.clientY,start:p,last:p,before:encoded(),cells:new Set(cur().cells)};
 if(["draw","erase"].includes(drag.mode))brush(p);hover=p;request()
};
world.onpointermove=e=>{
 if(drag&&drag.id!==e.pointerId)return;
 hover=locate(e);
 if(drag){
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
  if(drag.mode==="orbit"){yaw+=dx*.009;pitch=clamp(pitch+dy*.008,.17,Math.PI/2);hover=null}
  else if(drag.mode==="pan"){focus[0]-=(dx*Math.cos(yaw)-dy*Math.sin(yaw)/Math.sin(pitch))/scale;focus[2]-=(dx*Math.sin(yaw)+dy*Math.cos(yaw)/Math.sin(pitch))/scale;hover=null}
  else if(drag.mode!=="box")brush(hover)
 }
 request()
};
world.onpointerup=e=>{
 if(!drag||e.pointerId!==drag.id)return;
 if(drag.mode==="box"){
  const [x,z]=drag.start,[u,v]=locate(e);
  if(Math.max(...[x,z,u,v].map(Math.abs))>64||(Math.abs(x-u)+1)*(Math.abs(z-v)+1)>8192)say("Box is outside the workspace.");
  else{for(let i=Math.min(x,u);i<=Math.max(x,u);i++)for(let j=Math.min(z,v);j<=Math.max(z,v);j++)drag.cells.add(key(i,layer,j));cur().cells=[...drag.cells]}
 }
 if(project.points.reduce((n,p)=>n+p.cells.length,0)>8192){project=JSON.parse(drag.before).project;say("Pack limit is 8,192 blocks.")}
 if(drag.before!==encoded())remember(drag.before);drag=null;sync()
};
world.onpointercancel=()=>{if(drag)project=JSON.parse(drag.before).project;drag=null;sync()};
world.onpointerleave=()=>{hover=null;request()};
function zoom(f){scale=clamp(scale*f,2,185);hover=null;request()}
world.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?.88:1.14)};

const fields=["font","tag","label","dx","dy","dz","color","hide","icon","weight","alpha","stroke","lift","size"];
function sync(){
 const a=cur();$("name").value=project.name;$("count").textContent=project.points.length;
 $("list").replaceChildren();
 project.points.forEach((p,i)=>{
  const b=document.createElement("button"),t=document.createElement("span"),title=document.createElement("b"),tag=document.createElement("small");
  b.style.setProperty("--c",p.color);title.textContent=p.label||"No label";tag.textContent=p.tag;t.append(title,tag);b.append(chip(p),t);b.classList.toggle("active",active===i);
  b.onclick=()=>{active=i;layer=0;sync();fit()};$("list").append(b)
 });
 $("badge").textContent=String(active+1).padStart(2,"0");
 for(let f of fields){
  const el=$(f);if(f==="hide")el.checked=a.hide;else if(document.activeElement!==el||el.type==="select-one")el.value=a[f];
  if(el.type==="range")$(f+"Val").textContent=a[f]+el.dataset.unit
 }
 if(document.activeElement!==$("hex"))$("hex").value=a.color.toUpperCase();
 $("tagHint").textContent=a.tag;
 $("remove").disabled=project.points.length===1;$("add").disabled=$("dup").disabled=project.points.length>=32;
 $("undo").disabled=!undo.length;$("redo").disabled=!redo.length;
 const icon=$("ico").getContext("2d");icon.clearRect(0,0,64,64);icon.imageSmoothingEnabled=false;icon.drawImage(compose(a).icon,0,0,64,64);
 const t=$("sampleText"),r=compose(a);t.hidden=!a.label.trim();t.width=r.width;t.style.width=r.width*2+"px";t.getContext("2d").drawImage(r.c,0,labelY(a),r.width,12,0,0,r.width,12);
 $("linkFill").checked=!a.fillColor;$("paintFill").value=a.fillColor||a.color;
 $("custom").textContent=a.artName||"Custom";
 $("custom").disabled=!a.image;
 $("tag").style.borderColor=tagRE.test(a.tag)?"":"#ee817e";
 saveLocal();request()
}
function add(clone){
 if(project.points.length>=32)return;
 let i=1;while(project.points.some(p=>p.tag==="atlas:"+i))i++;
 const a=clone?copy(cur()):point(i);
 if(clone){a.tag="atlas:"+i;a.label=(a.label.slice(0,27)+" copy")}
 remember();project.points.push(a);active=project.points.length-1;layer=0;sync();fit();
}
function download(data,file,type){
 const link=document.createElement("a"),url=URL.createObjectURL(new Blob([data],{type}));
 link.href=url;link.download=file;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function filename(){return project.name.replace(/[^a-zA-Z0-9 _-]/g,"_").trim()||"wAtlas"}
function pixelTitle(id,scale){
 const el=$(id),s=el.textContent;if(!s)return;
 const c=canvas([...s].reduce((n,ch)=>n+(GLYPHS[ch]||GLYPHS["?"]).length+1,0)-1,8);
 const g=c.getContext("2d");g.fillStyle="#f7f6eb";
 let x=0;for(const ch of s){
  const cols=GLYPHS[ch]||GLYPHS["?"];
  cols.forEach((bits,i)=>{for(let j=0;j<8;j++)if(bits>>j&1)g.fillRect(x+i,j,1,1)});
  x+=cols.length+1
 }
 c.style.width=c.width*scale+"px";c.style.height=8*scale+"px";c.style.imageRendering="pixelated";
 el.setAttribute("aria-label",s);el.replaceChildren(c)
}
function init(){
 pixelTitle("brand",3);pixelTitle("wayTitle",2);pixelTitle("props",2);
 $("terrain").onclick=()=>{ground=!ground;$("terrain").setAttribute("aria-pressed",String(ground));request()};
 $("linkFill").onchange=()=>{remember();cur().fillColor=$("linkFill").checked?"":cur().color;sync()};
 $("paintFill").onfocus=()=>remember();
 $("paintFill").oninput=()=>{cur().fillColor=$("paintFill").value;sync()};
 $("probe").onclick=safe(async()=>download(await probePack(),"wAtlas Stand Test.mcpack","application/octet-stream"));
 try{let p=JSON.parse(localStorage.getItem("watlasRP1"));check(p,false);project=p}catch{}
 $("logo").src="data:image/png;base64,"+LOGO;
 for(let c of ["#51ceff","#58e093","#ffcd51","#ff647e","#c392ff"]){let b=document.createElement("button");b.style.background=c;b.title=c;b.onclick=()=>{remember();cur().color=c;sync()};$("swatches").append(b)}
 for(const [f,label,min,max,step,unit] of [["alpha","Fill",0,100,1,"%"],["stroke","Outline",0,100,1,"%"],["weight","Line width",.25,4,.05," px"],["lift","Height",0,16,.05," blocks"],["size","Scale",.5,3,.05,"×"]]){
  const l=document.createElement("label");l.innerHTML=label+'<output id="'+f+'Val"></output><input type="range" id="'+f+'" min="'+min+'" max="'+max+'" step="'+step+'" data-unit="'+unit+'">';
  $(["lift","size"].includes(f)?"sizes":"ranges").append(l)
 }
 for(let name of ["Letter",...Object.keys(icons),"None","Custom"]){let opt=new Option(name,name);if(name==="Custom")opt.id="custom";$("icon").append(opt)}
 for(let f of fields.concat(["name","hex"])){
  let el=$(f),before=null;
  el.onfocus=()=>{before=encoded()};el.onblur=()=>{before=null;if(el.type==="number")el.value=cur()[f];if(f==="hex")el.value=cur().color.toUpperCase()};
  el.oninput=()=>{
   let a=cur(),value=el.value;
   if(el.type==="number"||el.type==="range"){if(!el.validity.valid||value==="")return;value=Number(value)}
   if(f==="hex"&&!/^#[a-f0-9]{6}$/i.test(value))return;
   if(before!==false){remember(before||encoded());before=false}
   if(f==="name")project.name=value;
   else if(f==="hide")project.points.filter(b=>b.tag===a.tag).forEach(b=>b.hide=el.checked);
   else if(f==="tag"){a.tag=value.toLowerCase();const other=project.points.find(b=>b!==a&&b.tag===a.tag);if(other)a.hide=other.hide}
   else a[f==="hex"?"color":f]=value;
   if(["dx","dy","dz"].includes(f))fit();sync()
  };
  el.onchange=()=>{before=null;if(f==="tag"){el.value=cur().tag;fit()}}
 }
 for(const b of $("tools").children)b.onclick=()=>{tool=b.dataset.tool;for(const v of $("tools").children)v.classList.toggle("active",v===b);world.style.cursor=tool==="orbit"||tool==="pan"?"grab":"crosshair";request()};
 $("tools").firstElementChild.click();
 $("help").onclick=()=>$("guide").showModal();$("done").onclick=()=>$("guide").close();
 $("undo").onclick=()=>historyStep(undo,redo);$("redo").onclick=()=>historyStep(redo,undo);
 $("clear").onclick=()=>{remember();cur().cells=[];sync()};
 $("add").onclick=()=>add(false);$("dup").onclick=()=>add(true);
 $("remove").onclick=()=>{remember();project.points.splice(active,1);active=Math.max(0,active-1);layer=0;sync();fit()};
 $("higher").onclick=()=>{layer=Math.min(64,layer+1);focus[1]=cur().dy+layer;request()};
 $("lower").onclick=()=>{layer=Math.max(-64,layer-1);focus[1]=cur().dy+layer;request()};
 $("fit").onclick=()=>fit();$("home").onclick=()=>{yaw=-.62;pitch=.61;layer=0;fit(true)};
 $("top").onclick=()=>{pitch=Math.PI/2;yaw=0;fit()};$("in").onclick=()=>zoom(1.25);$("out").onclick=()=>zoom(.8);
 $("copy").onclick=safe(async()=>{try{await navigator.clipboard.writeText(cur().tag);say("Name tag copied")}catch{$("tag").focus();$("tag").select();say("Copy the selected name tag")}});
 $("save").onclick=safe(()=>{check(project,false);download(JSON.stringify(project),filename()+".watlasrp","application/json")});
 $("load").onclick=()=>$("openFile").click();$("openFile").onchange=safe(async e=>{
  let file=e.target.files[0];e.target.value="";if(!file)return;if(file.size>3000000)throw Error("Project exceeds 3 MB.");
  const p=JSON.parse(await file.text());check(p,false);remember();project=p;active=0;layer=0;sync();fit()
 });
 $("upload").onclick=()=>$("imageFile").click();$("imageFile").onchange=safe(async e=>{
  let file=e.target.files[0];e.target.value="";if(!file)return;
  if(file.size>12000000||!["image/png","image/webp","image/jpeg"].includes(file.type))throw Error("Use a PNG, WebP or JPEG under 12 MB.");
  const img=await createImageBitmap(file);useIcon(img,0,0,img.width,img.height,file.name);img.close()
 });
 $("export").onclick=safe(async()=>{
  $("export").disabled=true;
  try{const archive=await pack(copy(project));download(archive,filename()+".mcpack","application/octet-stream");say("Pack ready. Activate it and name the stand "+cur().tag)}finally{$("export").disabled=false}
 });
 document.addEventListener("keydown",e=>{
  if(e.target.matches("input,select")||document.querySelector("dialog[open]"))return;
  if((e.ctrlKey||e.metaKey)&&["z","y"].includes(e.key.toLowerCase())){e.preventDefault();$(e.shiftKey||e.key==="y"?"redo":"undo").click()}
 });
 new ResizeObserver(resize).observe($("stage"));sync();resize();fit()
}
function useIcon(img,x,y,w,h,name="Drawing"){
 const ctx=canvas(64,64).getContext("2d"),s=Math.min(64/w,64/h);ctx.imageSmoothingEnabled=w>64||h>64;ctx.imageSmoothingQuality="high";
 ctx.drawImage(img,x,y,w,h,(64-w*s)/2,(64-h*s)/2,w*s,h*s);
 const data=ctx.getImageData(0,0,64,64).data;remember();cur().image=btoa(String.fromCharCode(...data));cur().artName=name.slice(0,48);cur().icon="Custom";sync()
}
init();
function inventory(data,names){
 let sheet=new Image(),ready=false;
 const btn=document.createElement("button"),d=document.createElement("dialog");
 btn.textContent="Browse icons";btn.style.width="100%";
 $("lib").append(btn);
 const f=document.createElement("input");f.type="file";f.accept=".mcpack,.zip,.png";f.hidden=true;document.body.append(f);
 d.innerHTML='<h2>Icon library <button id="exitLib">Close</button></h2><p><input id="find" placeholder="Search items or blocks" style="width:100%"></p><select id="section" aria-label="Category"><option value="">All categories</option><option value="0">Symbols</option><option value="1">Construction</option><option value="2">Equipment</option><option value="3">Items</option><option value="4">Nature</option><option value="5">Operator</option></select><p id="itemName">Select an icon</p><div id="grid"></div><div class="row" style="margin-top:16px"><button id="prevLib">Previous</button><small id="pageLib"></small><button id="nextLib">Next</button></div>';document.body.append(d);
 let page=0;d.className="library";btn.title=names.filter(Boolean).length+" built-in icons";
 function show(){
  const items=names.map((name,i)=>({name,i})).filter(o=>o.name&&(!$("section").value||ICON_GROUPS[o.i]===$("section").value)&&o.name.toLowerCase().includes($("find").value.toLowerCase()));
  $("grid").replaceChildren();$("grid").style="display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px";
  for(let {name,i} of items.slice(page*40,page*40+40)){
   const b=document.createElement("button"),c=canvas(64,64);
   b.title=name;b.setAttribute("aria-label",name);b.style="height:56px;padding:0";c.style="width:44px;height:44px;image-rendering:pixelated";
   c.getContext("2d").drawImage(sheet,i%64*64,Math.floor(i/64)*64,64,64,0,0,64,64);
   b.onfocus=b.onpointerenter=()=>{$("itemName").textContent=name};b.append(c);b.onclick=()=>{useIcon(c,0,0,64,64,name);d.close()};$("grid").append(b)
  }
  $("pageLib").textContent=(page+1)+" / "+Math.max(1,Math.ceil(items.length/40))+" · "+items.length;
  $("prevLib").disabled=page===0;$("nextLib").disabled=(page+1)*40>=items.length
 }
 $("exitLib").onclick=()=>d.close();$("prevLib").onclick=()=>{page--;show()};$("nextLib").onclick=()=>{page++;show()};$("section").onchange=$("find").oninput=()=>{page=0;show()};
 function open(){show();d.showModal();$("find").focus()}
 async function load(src){sheet.src=src;await sheet.decode();if(sheet.width!==4096||sheet.height!==2048)throw Error("Icon library has the wrong dimensions.");ready=true;btn.textContent="Browse icons";open()}
 
 btn.onclick=safe(async()=>{if(ready)open();else if(data)await load("data:image/png;base64,"+data);else {btn.disabled=true;btn.textContent="Loading icons…";try{await load("./icons.png")}finally{btn.disabled=false;btn.textContent="Browse icons"}}});
 f.onchange=safe(async()=>{let file=f.files[0];f.value="";if(!file)return;if(file.size>40000000)throw Error("Choose the wAtlas Icons pack.");
  if(!/\.png$/i.test(file.name)){const zip=await JSZip.loadAsync(file);const entry=zip.file("textures/watlas/clean8.png");if(!entry)throw Error("Choose wAtlas Icons from the local app’s Textures section.");file=await entry.async("blob")}
  const url=URL.createObjectURL(file);try{await load(url)}finally{URL.revokeObjectURL(url)}
 })
}
inventory(window.ATLAS_LOCAL||"",ICON_NAMES);
function studio(){
 const pad=$("pad"),ctx=pad.getContext("2d",{willReadFrequently:true}),dlg=$("studioDlg");
 let back=[],next=[],last=null;
 const snapshot=()=>ctx.getImageData(0,0,pad.width,pad.height);
 function buttons(){$("backInk").disabled=!back.length;$("nextInk").disabled=!next.length}
 function checkpoint(){back.push(snapshot());if(back.length>48)back.shift();next=[];buttons()}
 function size(n){pad.width=pad.height=n;$("resolution").value=String(n);ctx.imageSmoothingEnabled=false}
 function restore(a,b){if(!a.length)return;b.push(snapshot());let d=a.pop();size(d.width);ctx.putImageData(d,0,0);buttons()}
 $("studio").onclick=()=>{back=[];next=[];last=null;size(64);ctx.drawImage(compose(cur()).icon,0,0,64,64);buttons();$("brush").value="Pencil";dlg.showModal()};
 $("backInk").onclick=()=>restore(back,next);$("nextInk").onclick=()=>restore(next,back);
 $("clearInk").onclick=()=>{checkpoint();ctx.clearRect(0,0,pad.width,pad.width)};
 $("cancelInk").onclick=()=>dlg.close();
 $("applyInk").onclick=()=>{useIcon(pad,0,0,pad.width,pad.width);dlg.close()};
 $("pngInk").onclick=()=>pad.toBlob(b=>download(b,"wAtlas-icon.png","image/png"));
 $("resolution").onchange=()=>{checkpoint();let c=canvas(pad.width,pad.width);c.getContext("2d").drawImage(pad,0,0);size(+$("resolution").value);ctx.drawImage(c,0,0,pad.width,pad.width)};
 function xy(e){const b=pad.getBoundingClientRect();return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height].map(v=>clamp(Math.floor(v*pad.width),0,pad.width-1))}
 function draw(e){
  const [x,y]=xy(e),[a,b]=last,steps=Math.max(1,Math.abs(x-a),Math.abs(y-b));
  ctx.fillStyle=$("ink").value;
  for(let i=0;i<=steps;i++)ctx[$("brush").value==="Eraser"?"clearRect":"fillRect"](Math.round(a+(x-a)*i/steps),Math.round(b+(y-b)*i/steps),1,1);
  last=[x,y]
 }
 pad.onpointerdown=e=>{
  if(last||e.isPrimary===false||e.button!==0)return;
  const [x,y]=xy(e),mode=$("brush").value;
  if(mode==="Pick"){
   const p=ctx.getImageData(x,y,1,1).data;$("ink").value="#"+[...p.slice(0,3)].map(n=>n.toString(16).padStart(2,"0")).join("");$("brush").value="Pencil";return
  }
  checkpoint();
  if(mode==="Fill"){
   const d=snapshot(),v=new Uint32Array(d.data.buffer),n=d.width,q=[y*n+x],old=v[q[0]],seen=new Set(),color=$("ink").value.slice(1).match(/../g).map(s=>parseInt(s,16)).concat(255);
   while(q.length){
    const i=q.pop();if(seen.has(i)||v[i]!==old)continue;
    seen.add(i);d.data.set(color,i*4);if(i%n)q.push(i-1);if(i%n<n-1)q.push(i+1);q.push(i-n,i+n)
   }
   ctx.putImageData(d,0,0);return
  }
  pad.setPointerCapture(e.pointerId);last=[x,y];draw(e)
 };
 pad.onpointermove=e=>{if(last&&e.isPrimary!==false)draw(e)};
 pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=()=>{last=null};
 dlg.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&["z","y"].includes(e.key.toLowerCase())){e.preventDefault();$(e.shiftKey||e.key==="y"?"nextInk":"backInk").click()}}
}
studio();
