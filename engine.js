"use strict";
const icons={
House:["....ww....","...wrrw...","..wrrrrw..",".wrrrrrrw.","wrrrrrrrrw","..yywwyy..","..yybbyy..","..yybbyy..","..yyyyyy.."],
Gem:["..wwwww..",".wccccww.","wccwwwccw","bcwwwwccb",".bwcaccb.","..bacab..","...bab...","....b...."],
Star:["....y....","...ywy...","...ywy...","yyyywyyyy",".yyyyyyy.","..yyyyy..","..yy.yy..",".yy...yy."],
Portal:["ppppppp","pvvvvvp","pvffvvp","pvfvfvp","pvvvfvp","pvfvfvp","pvvfvvp","pvvvvvp","ppppppp"],
Flag:["wwwwwww.","wrrrrrrr","wrrrrrr.","wrrrrr..","w.......","w.......","w.......","w......."],
Heart:[".rr..rr.","rwwrrrrr","rwrrrrrr","rrrrrrrr",".rrrrrr.","..rrrr..","...rr..."],
Chest:["yyyyyyyyy","yoooooooy","yoooooooy","bbbbwbbbb","yoobwbooy","yoooooooy","yyyyyyyyy"],
Tree:["....g....","...ggg...","..ggggg..","...ggg...",".ggggggg.","..ggggg..","ggggggggg","...oo....","...oo...."],
Sword:[".......ww","......wcw",".....wcw.","....wcw..",".y.wcw...","..ycw....","...y.....","..o.y....",".o......."],
Mark:["..aaaaa..",".awwwwwa.","aawaaawaa","aawaaawaa",".awwwwwa.","..aaaaa..","...aaa...","....a...."]
};
const inks={w:"#ffffff",r:"#ff5659",y:"#ffcc43",o:"#b16b30",c:"#6cf7ff",b:"#245485",p:"#371f59",v:"#9937e4",f:"#e3aaff",g:"#63d45c"};
const tagRE=/^[a-z0-9:_-][a-z0-9:_ .-]{0,39}$/;
function point(n=1){return {tag:"atlas:"+n,label:"Waypoint "+n,icon:"Letter",image:"",font:"Pixel",fillColor:"",color:"#51ceff",alpha:26,stroke:100,weight:1.15,dx:0,dy:0,dz:0,size:1,lift:1.45,hide:true,cells:[]}}
const key=(x,y,z)=>[x,y,z].join(",");
function sample(){
 const a=Object.assign(point(),{label:"Base camp",tag:"atlas:base",icon:"House"});
 for(let x=1;x<=5;x++)for(let z=-2;z<=1;z++)a.cells.push(key(x,0,z));
 return {format:"wAtlasRP1",name:"My waypoints",points:[a]}
}
function check(p,final=true){
 if(!p||p.format!=="wAtlasRP1"||typeof p.name!=="string"||!p.name.trim()||p.name.length>55||!Array.isArray(p.points)||!p.points.length||p.points.length>32)throw Error("Use a pack name and 1 to 32 waypoints.");
 let total=0;
 for(const a of p.points){
  if(typeof a.tag!=="string"||!tagRE.test(a.tag)||a.tag!==a.tag.trim())throw Error("Use lowercase letters, numbers, spaces or : _ . - for the name tag.");
  if(typeof a.label!=="string"||!/^[ -~]{0,32}$/.test(a.label))throw Error("Use up to 32 printable English characters per label.");
  if(!/^#[\da-f]{6}$/i.test(a.color)||!["None","Letter","Custom",...Object.keys(icons)].includes(a.icon))throw Error("Invalid icon or color.");
  if(a.font===undefined)a.font="Pixel";
  if(a.fillColor===undefined)a.fillColor="";
  if(!["Pixel","Pixel Bold","Pixel Mono"].includes(a.font)||a.fillColor!==""&&!/^#[a-f0-9]{6}$/i.test(a.fillColor))throw Error("Invalid font or fill color.");
  if((a.icon==="Custom"||a.image)&&(![5464,21848].includes(a.image?.length)||![4096,16384].includes(atob(a.image).length)))throw Error("Choose a valid custom image.");
  if(typeof a.hide!=="boolean"||!Array.isArray(a.cells)||new Set(a.cells).size!==a.cells.length)throw Error("Invalid waypoint data.");
  for(const [f,l,h] of [["dx",-64,64],["dy",-64,64],["dz",-64,64],["weight",0.25,4],["lift",0,16],["alpha",0,100],["stroke",0,100],["size",0.5,3]]){
   if(!Number.isFinite(a[f])||a[f]<l||a[f]>h||(f[0]==="d"&&!Number.isInteger(a[f])))throw Error("Check "+f+" ("+l+" to "+h+").");
  }
  if(final&&!a.cells.length)throw Error("Draw at least one block for "+a.tag+".");
  if(final&&!a.alpha&&!a.stroke&&!a.label.trim()&&a.icon==="None")throw Error("Nothing visible for "+a.tag);
  total+=a.cells.length;
  for(const c of a.cells)if(typeof c!=="string"||!/^(-?\d+,){2}-?\d+$/.test(c)||c.split(",").some(n=>Math.abs(+n)>64||String(+n)!==n))throw Error("Draw inside the 64-block workspace.");
  if(p.points.some(b=>a.tag===b.tag&&a.hide!==b.hide))throw Error("Use the same stand visibility for matching name tags.");
 }
 if(total>8192)throw Error("Maximum 8,192 highlighted blocks per pack.");
}
function region(a){
 let cells=a.cells.map(c=>c.split(",").map(Number)).sort((a,b)=>a[1]-b[1]||a[2]-b[2]||a[0]-b[0]);
 let mask=new Set(a.cells),todo=new Set(mask),rects=[],border=new Map();
 function edge(axis,y,k,i){const id=[axis,y,k].join();if(!border.has(id))border.set(id,[]);border.get(id).push(i)}
 let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity,top=-Infinity;
 for(const [x,y,z] of cells){
  x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);top=Math.max(top,y);
  if(!mask.has(key(x-1,y,z)))edge("z",y,x,z);
  if(!mask.has(key(x+1,y,z)))edge("z",y,x+1,z);
  if(!mask.has(key(x,y,z-1)))edge("x",y,z,x);
  if(!mask.has(key(x,y,z+1)))edge("x",y,z+1,x);
  if(!todo.has(key(x,y,z)))continue;
  let w=1,d=1;
  while(todo.has(key(x+w,y,z)))w++;
  outer:while(true){for(let i=0;i<w;i++)if(!todo.has(key(x+i,y,z+d)))break outer;d++}
  rects.push([x,y,z,w,d]);
  for(let i=0;i<w;i++)for(let j=0;j<d;j++)todo.delete(key(x+i,y,z+j))
 }
 const lines=[];
 for(const [id,is] of border){
  let [axis,y,k]=id.split(",");is.sort((a,b)=>a-b);
  for(let i=0;i<is.length;){let start=is[i++];while(i<is.length&&is[i]===is[i-1]+1)i++;
   const length=is[i-1]-start+1;lines.push(axis==="x"?[start,+y,+k,length,0]:[+k,+y,start,0,length])}
 }
 return {rects,lines,mid:cells.length?[(x0+x1)/2,top,(z0+z1)/2]:[0,0,0]}
}
function crc(bytes){let n=-1;for(let c of bytes){n^=c;for(let j=0;j<8;j++)n=n>>>1^(n&1?0xedb88320:0)}return (n^-1)>>>0}
function png(w,h,data){
 const be=n=>[n>>>24,n>>>16&255,n>>>8&255,n&255];
 function chunk(name,b){const x=[...name].map(c=>c.charCodeAt(0)).concat(b);return [...be(b.length),...x,...be(crc(x))]}
 let raw=[],a=1,b=0;
 for(let i=0;i<h;i++)raw.push(0,...data.subarray(i*w*4,(i+1)*w*4));
 for(const x of raw){a=(a+x)%65521;b=(a+b)%65521}
 let stream=[120,1];for(let i=0;i<raw.length;i+=16000){let l=Math.min(16000,raw.length-i);stream.push(i+l===raw.length?1:0,l&255,l>>8,~l&255,(~l>>8)&255,...raw.slice(i,i+l))}
 stream.push(...be(b*65536+a));
 return Uint8Array.from([137,80,78,71,13,10,26,10,...chunk("IHDR",[...be(w),...be(h),8,6,0,0,0]),...chunk("IDAT",stream),...chunk("IEND",[])])
}
const iconSize=a=>a.icon==="Custom"&&a.image.length===21848?64:32;
const labelY=a=>iconSize(a)+16;
const texH=a=>iconSize(a)*2;
function pixels(a){
 let data=new Uint8ClampedArray(256*texH(a)*4);
 const rgba=(color,alpha=255)=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)).concat(alpha);
 function box(x,y,w,h,color){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)data.set(color,(j*256+i)*4)}
 function glyph(c,x,y,s,ink=[255,255,255,255],bold=0){let cols=GLYPHS[c]||GLYPHS["?"];cols.forEach((v,i)=>{for(let r=0;r<8;r++)if(v>>r&1)box(x+i*s,y+r*s,s+bold,s,ink)});return (cols.length||3)+1}
 box(0,0,8,8,rgba(a.fillColor||a.color,a.alpha*2.55));box(10,0,8,8,rgba(a.color,a.stroke*2.55));
 if(a.icon==="Custom"){
  let bytes=atob(a.image);const row=iconSize(a)*4;for(let i=0;i<bytes.length;i++)data[(12+Math.floor(i/row))*1024+i%row]=bytes.charCodeAt(i);
 }else if(a.icon==="Letter"){
  const c=(a.label.trim()[0]||"A").toUpperCase();box(0,12,32,32,rgba(a.color));box(3,15,26,26,[10,26,39,232]);glyph(c,Math.round(16-(GLYPHS[c]||[]).length*1.5),17,3);
 }else if(a.icon!=="None"){
  let rows=icons[a.icon],s=Math.floor(32/Math.max(rows.length,rows[0].length));
  rows.forEach((row,y)=>[...row].forEach((v,x)=>{if(v!==".")box(Math.floor((32-row.length*s)/2)+x*s,12+Math.floor((32-rows.length*s)/2)+y*s,s,s,rgba(inks[v]||a.color))}))
 }
 const bold=Number(a.font==="Pixel Bold"),mono=a.font==="Pixel Mono",v=labelY(a);
 const letters=[];let x=3;
 for(const c of a.label){
  const n=(GLYPHS[c]||GLYPHS["?"]).length||3;
  letters.push([c,x+(mono?Math.floor((5-n)/2):0)]);x+=(mono?6:n+1)+bold;
 }
 const width=x+3;
 box(0,v,width,12,[7,13,19,205]);
 for(const [c,left] of letters)glyph(c,left+1,v+3,1,[0,0,0,255],bold);
 for(const [c,left] of letters)glyph(c,left,v+2,1,undefined,bold);
 return {data,width}
}
function geometry(a,id,width){
 const {rects,lines,mid}=region(a),cubes=[],sign=[];
 function plane(x,y,z,w,d,u){
  const uv={uv:[u,2],uv_size:[4,4]};
  cubes.push({origin:[(x+a.dx-.5)*16,(y+a.dy)*16+(u===2?.125:.1875),(z+a.dz-.5)*16],size:[w*16,.05,d*16],uv:{up:uv,down:uv}})
 }
 if(a.alpha)for(const r of rects)plane(...r,2);
 if(a.stroke)for(const [x,y,z,w,d] of lines){let t=a.weight/16;plane(x-t/2,y,z-t/2,w+t,d+t,12)}
 const cx=(mid[0]+a.dx)*16,cz=(mid[2]+a.dz)*16,cy=(mid[1]+a.dy+a.lift)*16;
 function panel(w,h,v,pw,ph,y){sign.push({origin:[cx-w/2,y,cz],size:[w,h,.06],uv:{north:{uv:[0,v],uv_size:[pw,ph]},south:{uv:[0,v],uv_size:[pw,ph]}}})}
 if(a.label.trim())panel(width*.54*a.size,6.48*a.size,labelY(a),width,12,cy);
 if(a.icon!=="None")panel(10*a.size,10*a.size,12,iconSize(a),iconSize(a),cy+(a.label.trim()?7.7*a.size:0));
 const bones=[{name:id+"_ground",pivot:[0,0,0],cubes}];
 if(sign.length)bones.push({name:id+"_sign",pivot:[cx,cy,cz],cubes:sign});
 if(!cubes.length)bones.shift();
 const all=cubes.concat(sign),extent=i=>Math.max(1,...all.map(c=>Math.max(Math.abs(c.origin[i]),Math.abs(c.origin[i]+c.size[i]))/16));
 return {description:{identifier:"geometry."+id,texture_width:256,texture_height:texH(a),visible_bounds_width:Math.ceil(Math.max(extent(0),extent(2))*2)+4,visible_bounds_height:Math.ceil(extent(1)*2)+4,visible_bounds_offset:[0,0,0]},bones}
}
async function pack(p,probe=false){
 check(p);const zip=new JSZip(),write=(path,data)=>zip.file(path,JSON.stringify(data,null,2));
 const entity=JSON.parse(JSON.stringify(VANILLA)),desc=entity["minecraft:client_entity"].description;
 desc.min_engine_version="1.21.0";
 const tags=[...new Set(p.points.map(a=>a.tag))];
 const match=tag=>"variable.watlas_match_"+tags.indexOf(tag);
 desc.scripts.pre_animation=tags.map(tag=>match(tag)+" = query.is_name_any('"+tag+"');");
 if(probe)desc.scripts.pre_animation[0]=match(tags[0])+" = 1.0;";
 const hide=[...new Set(p.points.filter(a=>a.hide).map(a=>a.tag))];
 if(hide.length)desc.render_controllers=[{"controller.render.armor_stand":"query.is_in_ui || !("+hide.map(match).join(" || ")+")"}];
 desc.materials.watlas="entity_alphablend";
 desc.materials.watlas_solid="entity_alphatest";
 const controllers={},models=[];let cost=0;
 p.points.forEach((a,i)=>{
  const id=(probe?"watlas_probe_":"watlas_v2_")+i,controller="controller.render."+id,texture="textures/watlas_rp/"+id;
  const {data,width}=pixels(a),geo=geometry(a,id,width);cost+=geo.bones.reduce((s,b)=>s+b.cubes.length,0);
  if(cost>6000)throw Error("Over 6,000 surfaces. Simplify fragmented shapes.");
  models.push(geo);desc.geometry[id]=geo.description.identifier;desc.textures[id]=texture;
  if(probe&&i===0)desc.render_controllers.push(controller);
  else desc.render_controllers.push({[controller]:"!query.is_in_ui && "+match(a.tag)});
  const material=probe&&i===0?"Material.watlas_solid":"Material.watlas";
  controllers[controller]={geometry:"Geometry."+id,materials:[{"*":material}],textures:["Texture."+id],filter_lighting:true};
  zip.file(texture+".png",png(256,texH(a),data));
 });
 const uuid=()=>{const h=crypto.getRandomValues(new Uint8Array(16));h[6]=h[6]&15|64;h[8]=h[8]&63|128;return Array.from(h,(x,i)=>([4,6,8,10].includes(i)?"-":"")+x.toString(16).padStart(2,"0")).join("")};
 write("manifest.json",{format_version:2,header:{name:p.name,description:"wAtlas RP  /  "+p.points.length+" waypoints",uuid:uuid(),version:[1,1,0],min_engine_version:[1,21,0]},modules:[{type:"resources",uuid:uuid(),version:[1,0,0]}]});
 zip.file("pack_icon.png",LOGO,{base64:true});
 write("entity/armor_stand.entity.json",entity);
 write("render_controllers/watlas_rp.render_controllers.json",{format_version:"1.8.0",render_controllers:controllers});
 write("models/entity/watlas_rp.geo.json",{format_version:"1.12.0","minecraft:geometry":models});
 return zip.generateAsync({type:"uint8array",compression:"DEFLATE"})
}

function probePack(){
 const blue=Object.assign(point(),{label:"PACK ON",tag:"probe",hide:false,icon:"Gem",color:"#43dbff",alpha:0,stroke:100,weight:2.2,lift:2.35,cells:["0,0,0"]});
 const gold=Object.assign(point(),{label:"TAG OK",tag:"atlas:base",hide:false,icon:"Star",color:"#ffcc32",alpha:40,stroke:100,weight:2,lift:1.15,cells:["1,0,0","2,0,0","1,0,1","2,0,1"]});
 return pack({format:"wAtlasRP1",name:"wAtlas RP - Stand test",points:[blue,gold]},true)
}
