import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {ROOMS,WALLS,FLOORS,PILLARS,TORCHES} from './dungeon.js';
import {PBRTextureBank} from './pbr-textures.js';

function stoneTexture(biome=0){
 if(typeof document==='undefined')return new T.Texture();
 const palettes=[
  {bg:'#252924',hi:'#d0c5a426',crack:'#242b2788',base:[94,93,88],accent:'#b6a7792b'}, // 0: Ashen Cathedral
  {bg:'#182627',hi:'#7dd3fc24',crack:'#0e2f30aa',base:[72,100,98],accent:'#38bdf826'}, // 1: Drowned Catacombs
  {bg:'#202719',hi:'#a3e63522',crack:'#1d2b15aa',base:[84,96,70],accent:'#84cc1622'},  // 2: Thornbound Ossuary
  {bg:'#0e0a1d',hi:'#a78bfa2e',crack:'#3b0764aa',base:[34,26,56],accent:'#c4b5fd2e'},  // 3: The Void Citadel
  {bg:'#2f2112',hi:'#fbbf242c',crack:'#5c3a14aa',base:[142,108,62],accent:'#fde04724'},// 4: Sunscorched Necropolis
  {bg:'#132433',hi:'#e0f2fe33',crack:'#0c4a6eaa',base:[102,136,158],accent:'#7dd3fc2e'},// 5: Rimebound Belfry
  {bg:'#24110c',hi:'#f9731630',crack:'#7c2d12bb',base:[86,52,44],accent:'#fb923c2a'},  // 6: Sanguine Foundry
  {bg:'#160e2e',hi:'#fef08a30',crack:'#4c1d95aa',base:[52,42,84],accent:'#fde0472e'},  // 7: The Shattered Crown
 ];
 const pal=palettes[biome%8]||palettes[0];
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.fillStyle=pal.bg;ctx.fillRect(0,0,256,256);ctx.scale(0.25,0.25);let seed=912+biome*131;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
 for(let row=0;row<8;row++)for(let col=0;col<8;col++){
  const x=col*128,y=row*128,j=(rand()-0.5)*22;
  const r=Math.max(12,Math.min(240,Math.round(pal.base[0]+j)));
  const g=Math.max(12,Math.min(240,Math.round(pal.base[1]+j)));
  const b=Math.max(12,Math.min(240,Math.round(pal.base[2]+j)));
  ctx.fillStyle=`rgb(${r},${g},${b})`;ctx.beginPath();ctx.moveTo(x+4,y+5);ctx.lineTo(x+120,y+3);ctx.lineTo(x+125,y+12);ctx.lineTo(x+123,y+119);ctx.lineTo(x+113,y+125);ctx.lineTo(x+5,y+122);ctx.closePath();ctx.fill();
  ctx.strokeStyle=pal.hi;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+5,y+120);ctx.lineTo(x+5,y+5);ctx.lineTo(x+119,y+5);ctx.stroke();
  if(biome===6){ctx.fillStyle='#f9731644';ctx.fillRect(x+18,y+18,10,10);ctx.fillRect(x+96,y+96,10,10);}
  if(rand()>.35){ctx.strokeStyle=pal.crack;ctx.lineWidth=2+rand()*2;ctx.beginPath();ctx.moveTo(x+40,y+3);ctx.lineTo(x+51,y+32);ctx.lineTo(x+44,y+48);ctx.lineTo(x+65,y+74);ctx.lineTo(x+58,y+123);ctx.stroke();}
  if(biome===3||biome===7){if(rand()>.55){ctx.fillStyle=pal.hi;ctx.fillRect(x+32+rand()*60,y+32+rand()*60,5,5);}}
 }
 ctx.strokeStyle=pal.accent;ctx.lineWidth=4;for(let i=-3;i<=3;i++){ctx.beginPath();ctx.moveTo(430+i*24,430);ctx.lineTo(448+i*21,448);ctx.lineTo(430+i*24,466);ctx.stroke();ctx.beginPath();ctx.moveTo(594-i*24,558);ctx.lineTo(576-i*21,576);ctx.lineTo(594-i*24,594);ctx.stroke();}
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(2,2);tex.anisotropy=1;return tex;
}
export class DungeonView{
 constructor(scene,pbr=null){
  this.root=new T.Group();scene.add(this.root);this.rooms=[];this.arches=[];this._floorTextures=new Map();this._lastFloorBiome=0;this.texture=stoneTexture(0);this._floorTextures.set(0,this.texture);
  this.pbr=pbr||new PBRTextureBank();
  const stoneSurf=this.pbr.getSurface('stone',2);
  const metalSurf=this.pbr.getSurface('metal',2);
  const clothSurf=this.pbr.getSurface('cloth',2);
  const bannerAlpha=this.pbr.getAlpha('banner');
  this.stone=[0x565c58,0x62665f,0x484e4c,0x727368,0x353d3c].map(color=>new T.MeshStandardMaterial({color,roughness:.92,normalMap:stoneSurf.normalMap,normalScale:new T.Vector2(.65,.65),roughnessMap:stoneSurf.roughnessMap,envMapIntensity:.45}));
  this.iron=new T.MeshStandardMaterial({color:0x242c2e,roughness:.54,metalness:.72,normalMap:metalSurf.normalMap,normalScale:new T.Vector2(.45,.45),roughnessMap:metalSurf.roughnessMap,envMapIntensity:1.1});
  this.brass=new T.MeshStandardMaterial({color:0x8b7147,roughness:.42,metalness:.78,normalMap:metalSurf.normalMap,normalScale:new T.Vector2(.35,.35),roughnessMap:metalSurf.roughnessMap,envMapIntensity:1.25});
  this.cloth=new T.MeshStandardMaterial({color:0x62302d,roughness:.96,normalMap:clothSurf.normalMap,normalScale:new T.Vector2(.4,.4),alphaMap:bannerAlpha,alphaTest:.42,side:T.DoubleSide,envMapIntensity:.3});
  this.floorMaterial=new T.MeshStandardMaterial({color:0xaaa596,map:this.texture,normalMap:stoneSurf.normalMap,normalScale:new T.Vector2(1.05,1.05),roughnessMap:stoneSurf.roughnessMap,roughness:.92,envMapIntensity:.7});
  const box=new T.BoxGeometry(1,1,1),mat=new T.Matrix4(),obj=new T.Object3D();
  ROOMS.forEach((room,index)=>{
   const group=new T.Group();this.root.add(group);this.rooms.push({group,room});const buckets=new Map();
   const add=(material,x,y,z,w,h,d,rot=0)=>{obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(0,0,rot);obj.updateMatrix();const geo=box.clone().applyMatrix4(obj.matrix);if(!buckets.has(material))buckets.set(material,[]);buckets.get(material).push(geo);};
   const owns=p=>ROOMS.reduce((best,r,i)=>Math.hypot(p.x-r.x,p.z-r.z)<Math.hypot(p.x-ROOMS[best].x,p.z-ROOMS[best].z)?i:best,0)===index;
   for(const w of WALLS.filter(owns)){
    const horizontal=w.w>w.d,length=horizontal?w.w:w.d,rows=Math.ceil(w.h/.58),count=Math.ceil(length/1.75);
    add(this.stone[4],w.x,w.h/2,w.z,w.w,w.h,w.d);
    for(let row=0;row<rows;row++)for(let col=0;col<count;col++){
     const offset=-length/2+(col+.5)*length/count;const h=Math.min(.54,w.h-row*.58);if(h<=0)continue;
     add(this.stone[(row*3+col+index)%4],w.x+(horizontal?offset:0),row*.58+h/2,w.z+(horizontal?0:offset),horizontal?length/count-.055:w.w+.06,h,horizontal?w.d+.06:length/count-.055);
    }
    add(this.stone[2],w.x,.13,w.z,w.w+.18,.26,w.d+.18);add(this.stone[3],w.x,w.h+.08,w.z,w.w+.18,.18,w.d+.18);
   }
   for(const p of PILLARS.filter(owns)){
    add(this.stone[2],p.x,.18,p.z,1.8,.36,1.8);add(this.stone[0],p.x,1.7,p.z,1.15,3.2,1.15);
    for(const y of [.5,1.5,2.5,3.2])add(this.stone[3],p.x,y,p.z,1.35,.15,1.35);
    add(this.stone[2],p.x,3.5,p.z,1.75,.35,1.75);
   }
   // A pointed arch frames the north entrance. Foreground walls stay cut away.
   if(room.z>-28){const arch=new T.Group();group.add(arch);this.arches.push({arch,x:room.x,z:room.z-12});for(const side of [-1,1]){for(const [x,y,w,h,rot]of[[side*3.65,1.8,.65,3.6,0],[side*1.85,4.55,.65,4.8,side*.85]]){const m=new T.Mesh(new T.BoxGeometry(w,h,1.2),this.stone[1]);m.position.set(room.x+x,y,room.z-12);m.rotation.z=rot;arch.add(m);}}}
   for(const side of [-1,1]){
    // Raised stone coffins and worn wall banners sit clear of the combat lanes.
    add(this.stone[2],room.x+side*10.7,.45,room.z+6,1.2,.9,2.5);add(this.stone[3],room.x+side*10.7,.95,room.z+6,1.4,.18,2.7);add(this.brass,room.x+side*10.7,1.06,room.z+6,.12,.04,1.35);
    add(this.iron,room.x+side*7,2.7,room.z-11.3,1.8,.08,.1);
    const banner=new T.Mesh(new T.PlaneGeometry(1.5,2),this.cloth);banner.position.set(room.x+side*7,1.65,room.z-11.25);group.add(banner);
    add(this.brass,room.x+side*7,1.7,room.z-11.2,.06,1.1,.02);add(this.brass,room.x+side*7,1.9,room.z-11.2,.55,.06,.02);
   }
   for(const [material,geometries]of buckets){const merged=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());const mesh=new T.Mesh(merged,material);mesh.castShadow=false;mesh.receiveShadow=true;group.add(mesh);}
  });box.dispose();
  // Center Cathedral: Grand Guardian Dais and Boss Arena Braziers
  this.bossArena=new T.Group();this.root.add(this.bossArena);
  const dais=new T.Mesh(new T.CylinderGeometry(5.2,5.6,.26,16),this.stone[1]);dais.position.set(0,.05,0);dais.receiveShadow=true;this.bossArena.add(dais);
  this.altarRuneMat=new T.MeshStandardMaterial({color:0xff6622,emissive:0xff4411,emissiveIntensity:1.8,roughness:.25,metalness:.7,toneMapped:false});
  const ring=new T.Mesh(new T.TorusGeometry(3.6,.07,8,32),this.altarRuneMat);ring.rotation.x=Math.PI/2;ring.position.y=.19;this.bossArena.add(ring);this.altarRing=ring;
  const sigil=new T.Mesh(new T.CircleGeometry(2.1,8),this.altarRuneMat);sigil.rotation.x=-Math.PI/2;sigil.position.y=.195;this.bossArena.add(sigil);this.altarSigil=sigil;
  this.braziers=[];
  for(const [bx,bz] of [[-5.2,-5.2],[5.2,-5.2],[-5.2,5.2],[5.2,5.2]]){
   const bGroup=new T.Group();bGroup.position.set(bx,0,bz);this.bossArena.add(bGroup);
   const ped=new T.Mesh(new T.BoxGeometry(.9,.9,.9),this.stone[0]);ped.position.y=.45;ped.castShadow=true;bGroup.add(ped);
   const bowl=new T.Mesh(new T.CylinderGeometry(.55,.32,.45,8),this.iron);bowl.position.y=1.05;bowl.castShadow=true;bGroup.add(bowl);
   const flameMat=new T.MeshBasicMaterial({color:0xff7722});
   const flame=new T.Mesh(new T.ConeGeometry(.28,1.1,6),flameMat);flame.position.y=1.65;bGroup.add(flame);
   this.braziers.push({group:bGroup,flame,mat:flameMat});
  }
  // Abbot Flame Vents: 4 inner dais grates that periodically erupt in Phase 2/3
  this.flameVents=[];
  for(const [vx,vz] of [[-2.4,-2.4],[2.4,-2.4],[-2.4,2.4],[2.4,2.4]]){
   const vGroup=new T.Group();vGroup.position.set(vx,0.19,vz);this.bossArena.add(vGroup);
   const grate=new T.Mesh(new T.CylinderGeometry(.42,.48,.06,8),this.iron);grate.position.y=.03;vGroup.add(grate);
   const ventMat=new T.MeshBasicMaterial({color:0xff7722,transparent:true,opacity:.88});
   const ventFlame=new T.Mesh(new T.ConeGeometry(.24,1.3,6),ventMat);ventFlame.position.y=.68;ventFlame.visible=false;vGroup.add(ventFlame);
   this.flameVents.push({group:vGroup,flame:ventFlame,mat:ventMat,x:vx,z:vz});
  }
  // Drowned Warden Flooded Shallow Water & Whirlpool Currents (Biome 1)
  this.wardenWaterMat=new T.MeshStandardMaterial({color:0x2e6b75,roughness:.14,metalness:.55,transparent:true,opacity:.32,depthWrite:false,envMapIntensity:1.35});
  this.wardenWater=new T.Mesh(new T.CircleGeometry(15.5,48),this.wardenWaterMat);
  this.wardenWater.rotation.x=-Math.PI/2;this.wardenWater.position.set(0,.026,0);this.bossArena.add(this.wardenWater);
  // Dedicated Rain-Ripple Wet Floor Shader (STRICTLY visible only in Biome 1: Drowned Catacombs)
  this.rainRippleMat=new T.ShaderMaterial({
   uniforms:{
    uTime:{value:0},
    uRainAmount:{value:0},
    uColor:{value:new T.Color(0x9be2ff)},
   },
   vertexShader:/* glsl */`
    varying vec2 vWorldXZ;
    void main(){
     vec4 wp=modelMatrix*vec4(position,1.0);
     vWorldXZ=wp.xz;
     gl_Position=projectionMatrix*viewMatrix*wp;
    }
   `,
   fragmentShader:/* glsl */`
    uniform float uTime;
    uniform float uRainAmount;
    uniform vec3 uColor;
    varying vec2 vWorldXZ;
    float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float rippleCell(vec2 uv,float t){
     vec2 id=floor(uv);
     vec2 gv=fract(uv)-0.5;
     float n=hash21(id);
     if(n<0.68)return 0.0;
     float ph=fract(t*0.72+n*3.7);
     float d=length(gv-(vec2(n,fract(n*17.3))-0.5)*0.32);
     float ring=smoothstep(0.028,0.0,abs(d-ph*0.36))*(1.0-ph)*(1.0-ph);
     return ring;
    }
    void main(){
     if(uRainAmount<=0.01)discard;
     float r=rippleCell(vWorldXZ*0.42,uTime)+rippleCell(vWorldXZ*0.58+vec2(4.2,1.7),uTime*1.08);
     float wetSheen=0.04+0.05*sin(vWorldXZ.x*0.25+vWorldXZ.y*0.22)*sin(uTime*0.35);
     gl_FragColor=vec4(uColor*(0.28+r*0.75),(wetSheen*0.22+r*0.22)*uRainAmount);
    }
   `,
   transparent:true,
   depthWrite:false,
   blending:T.AdditiveBlending,
  });
  this.rainRippleMesh=new T.Mesh(new T.PlaneGeometry(86,86),this.rainRippleMat);
  this.rainRippleMesh.rotation.x=-Math.PI/2;
  this.rainRippleMesh.position.set(0,.021,0);
  this.rainRippleMesh.visible=false;
  this.rainRippleMesh.name='rainRippleFloor';
  this.root.add(this.rainRippleMesh);
  // Half-Resolution Planar Reflection (HIGH quality only, Biome 1 & Biome 7)
  this.reflector=null;
  if(typeof document!=='undefined'&&typeof Reflector==='function'){
   try{
    const rw=Math.max(256,Math.floor((typeof window!=='undefined'?window.innerWidth:1024)*0.5));
    const rh=Math.max(256,Math.floor((typeof window!=='undefined'?window.innerHeight:720)*0.5));
    this.reflector=new Reflector(new T.CircleGeometry(15.2,32),{
     clipBias:0.004,
     textureWidth:rw,
     textureHeight:rh,
     color:0x365b68,
    });
    if(this.reflector.material){
     this.reflector.material.transparent=true;
     this.reflector.material.opacity=0.46;
     this.reflector.material.depthWrite=false;
    }
    this.reflector.rotation.x=-Math.PI/2;
    this.reflector.position.set(0,.014,0);
    this.reflector.visible=false;
    this.reflector.name='planarReflector';
    this.root.add(this.reflector);
   }catch{this.reflector=null;}
  }
  this.whirlpoolRings=[];
  for(let i=0;i<3;i++){
   const wMat=new T.MeshBasicMaterial({color:0x7be2ed,transparent:true,opacity:.35,depthWrite:false});
   const ring=new T.Mesh(new T.RingGeometry(2.0+i*2.2,2.3+i*2.2,32),wMat);
   ring.rotation.x=-Math.PI/2;ring.position.set(0,.032+i*.002,0);ring.visible=false;this.bossArena.add(ring);
   this.whirlpoolRings.push({ring,mat:wMat,radius:2.0+i*2.2});
  }
  // Thornbound Regent Perimeter Briar Barrier (Biome 2)
  this.regentRoots=[];
  const rootWoodMat=new T.MeshStandardMaterial({color:0x3d3022,roughness:.9});
  const rootThornMat=new T.MeshStandardMaterial({color:0x5a7a28,roughness:.6});
  for(let i=0;i<24;i++){
   const angle=(i/24)*Math.PI*2,r=11.2,rx=Math.sin(angle)*r,rz=Math.cos(angle)*r;
   const rGroup=new T.Group();rGroup.position.set(rx,-1.8,rz);rGroup.rotation.y=angle+Math.PI/2;this.bossArena.add(rGroup);
   const trunk=new T.Mesh(new T.CylinderGeometry(.22,.38,1.8,6),rootWoodMat);trunk.position.y=.9;trunk.rotation.z=Math.sin(i*1.5)*.25;rGroup.add(trunk);
   const thorn=new T.Mesh(new T.ConeGeometry(.14,.65,5),rootThornMat);thorn.position.set(-.2,1.4,0);thorn.rotation.z=1.1;rGroup.add(thorn);
   const thorn2=new T.Mesh(new T.ConeGeometry(.12,.55,5),rootThornMat);thorn2.position.set(.18,.9,0);thorn2.rotation.z=-1.2;rGroup.add(thorn2);
   this.regentRoots.push({group:rGroup,angle,rx,rz});
  }
  for(const f of FLOORS){const mesh=new T.Mesh(new T.BoxGeometry(f.w,.5,f.d),this.floorMaterial);mesh.position.set(f.x,-.26,f.z);mesh.receiveShadow=true;this.root.add(mesh);}
  this.regionProps=[];
  for(let region=0;region<4;region++){
   const group=new T.Group();this.root.add(group);this.regionProps.push(group);
   if(region<3){
    const deco=new T.InstancedMesh(region===2?new T.CylinderGeometry(.06,.13,1,5):new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:[0x9a8b6e,0x5b7168,0x554c34][region],roughness:.92,normalMap:stoneSurf.normalMap,normalScale:new T.Vector2(.4,.4)}),216);group.add(deco);const d=new T.Object3D(),tint=new T.Color();
    for(let i=0;i<216;i++){const room=ROOMS[Math.floor(i/24)],a=i*2.399,r=6+(i%5)*.9;d.position.set(room.x+Math.sin(a)*r,region===2?.12:.06,room.z+Math.cos(a)*r);d.rotation.set(region===2?1.3:0,a,region===2?.5:0);d.scale.set(region===2?1:.08+(i%3)*.08,region===2?1+(i%4)*.3:.08,region===2?1:.25+(i%4)*.15);d.updateMatrix();deco.setMatrixAt(i,d.matrix);const l=.88+((i*31)%24)/100;tint.setRGB(l,l*(region===1?1.04:.98),l*(region===1?1.08:.95));deco.setColorAt(i,tint);}
    if(deco.instanceColor)deco.instanceColor.needsUpdate=true;
    if(region===1)for(const room of ROOMS){const water=new T.Mesh(new T.CircleGeometry(4.5,40),new T.MeshStandardMaterial({color:0x4d7470,roughness:.12,metalness:.55,transparent:true,opacity:.34,depthWrite:false,envMapIntensity:1.35}));water.rotation.x=-Math.PI/2;water.scale.y=.6;water.position.set(room.x+4,.018,room.z-4);group.add(water);}
   }else{
    const crystalMat=new T.MeshStandardMaterial({color:0x8b5cf6,emissive:0x6d28d9,emissiveIntensity:1.85,roughness:.16,metalness:.55,toneMapped:false,envMapIntensity:1.2});
    const voidDeco=new T.InstancedMesh(new T.OctahedronGeometry(.45,0),crystalMat,180);
    group.add(voidDeco);
    const vd=new T.Object3D(),vTint=new T.Color();
    for(let i=0;i<180;i++){
     const room=ROOMS[Math.floor(i/20)],a=i*2.399,r=6.5+(i%6)*.85;
     vd.position.set(room.x+Math.sin(a)*r,0.35+Math.sin(i)*.15,room.z+Math.cos(a)*r);
     vd.rotation.set(a,a*1.5,a*0.5);
     vd.scale.setScalar(0.7+(i%4)*0.25);
     vd.updateMatrix();
     voidDeco.setMatrixAt(i,vd.matrix);
     vTint.setHSL(0.74+((i*17)%10)*0.01,0.75,0.62+((i*13)%15)*0.01);
     voidDeco.setColorAt(i,vTint);
    }
    if(voidDeco.instanceColor)voidDeco.instanceColor.needsUpdate=true;
   }
  }
  // Worlds 5–8 bespoke InstancedMesh landmarks (1 draw call per world, placed clear of combat lanes & doors).
  const cornerSpots=[[-10.2,-10.2],[10.2,-10.2],[-10.2,10.2],[10.2,10.2],[-6.2,-10.2],[6.2,-10.2],[-6.2,10.2],[6.2,10.2]];
  const worldConfigs=[
   {geo:new T.CylinderGeometry(.18,.44,2.2,4),mat:new T.MeshStandardMaterial({color:0xd8a84e,roughness:.62,metalness:.32,normalMap:stoneSurf.normalMap,envMapIntensity:1.1}),y:1.1,tilt:0,spin:Math.PI/4}, // 4: Sunscorched Necropolis obelisks
   {geo:new T.ConeGeometry(.34,1.95,5),mat:new T.MeshStandardMaterial({color:0x7dd3fc,emissive:0x0c4a6e,emissiveIntensity:1.35,roughness:.16,metalness:.45,toneMapped:false,envMapIntensity:1.3}),y:.95,tilt:.14,spin:.3}, // 5: Rimebound Belfry frost spires
   {geo:new T.BoxGeometry(.95,.72,.58),mat:new T.MeshStandardMaterial({color:0x52312a,emissive:0xc2410c,emissiveIntensity:1.4,roughness:.38,metalness:.75,toneMapped:false,normalMap:metalSurf.normalMap,envMapIntensity:1.2}),y:.36,tilt:0,spin:.5}, // 6: Sanguine Foundry forged anvils
   {geo:new T.OctahedronGeometry(.44,0),mat:new T.MeshStandardMaterial({color:0xe9d5ff,emissive:0x7c3aed,emissiveIntensity:1.85,roughness:.14,metalness:.7,toneMapped:false,envMapIntensity:1.4}),y:1.35,tilt:.28,spin:.6}, // 7: Shattered Crown monolith shards
  ];
  const wd=new T.Object3D(),wTint=new T.Color();
  for(const cfg of worldConfigs){
   const g=new T.Group();this.root.add(g);this.regionProps.push(g);
   const count=ROOMS.length*cornerSpots.length;
   const inst=new T.InstancedMesh(cfg.geo,cfg.mat,count);
   let idx=0;
   for(const room of ROOMS){
    for(let s=0;s<cornerSpots.length;s++){
     const [ox,oz]=cornerSpots[s];
     wd.position.set(room.x+ox,cfg.y+(s%2)*.14,room.z+oz);
     wd.rotation.set(cfg.tilt*(s%2?1:-1),cfg.spin*s,cfg.tilt*(s%3-1)*.5);
     const sc=0.82+(s%3)*0.16;
     wd.scale.set(sc,sc*(1+(s%2)*.18),sc);
     wd.updateMatrix();
     inst.setMatrixAt(idx,wd.matrix);
     const lum=.88+((idx*29)%22)/100;
     wTint.setRGB(lum,lum,lum);
     inst.setColorAt(idx,wTint);
     idx++;
    }
   }
   inst.instanceMatrix.needsUpdate=true;
   if(inst.instanceColor)inst.instanceColor.needsUpdate=true;
   g.add(inst);
   g.visible=false;
  }

  // Floating celestial columns for Biome 4 (The Void Citadel)
  this.celestialColumns=[];
  this.celestialGroup=new T.Group();
  this.root.add(this.celestialGroup);
  const colBaseMat=new T.MeshStandardMaterial({color:0x15102a,roughness:.35,metalness:.8});
  const colCrystalMat=new T.MeshStandardMaterial({color:0xa78bfa,emissive:0x7c3aed,emissiveIntensity:0.9,roughness:.15,metalness:.6});
  ROOMS.forEach((room,rIdx)=>{
   for(const [cx,cz] of [[-8,-8],[8,-8],[-8,8],[8,8]]){
    const colG=new T.Group();
    colG.position.set(room.x+cx,1.8,room.z+cz);
    const shaft=new T.Mesh(new T.CylinderGeometry(.32,.45,3.4,6),colBaseMat);
    colG.add(shaft);
    const crystal=new T.Mesh(new T.OctahedronGeometry(.42,0),colCrystalMat);
    crystal.position.y=2.1;
    colG.add(crystal);
    const ring=new T.Mesh(new T.TorusGeometry(.65,.04,6,18),colCrystalMat);
    ring.rotation.x=Math.PI/2;
    ring.position.y=1.2;
    colG.add(ring);
    this.celestialGroup.add(colG);
    this.celestialColumns.push({group:colG,shaft,crystal,ring,baseX:room.x+cx,baseZ:room.z+cz,offset:rIdx*0.7+cx*0.2});
   }
  });

  // Floating obsidian underside extrusions
  this.obsidianUnderplatforms=new T.Group();
  this.root.add(this.obsidianUnderplatforms);
  const underMat=new T.MeshStandardMaterial({color:0x0d091a,roughness:.7,metalness:.6});
  FLOORS.forEach(f=>{
   const under=new T.Mesh(new T.BoxGeometry(f.w*0.96,2.4,f.d*0.96),underMat);
   under.position.set(f.x,-1.5,f.z);
   this.obsidianUnderplatforms.add(under);
  });

  // Glowing gravity wells (rooms 1 and 7)
  this.gravityWells=[];
  this.gravityWellGroup=new T.Group();
  this.root.add(this.gravityWellGroup);
  const gwRuneMat=new T.MeshStandardMaterial({color:0x8b5cf6,emissive:0x9333ea,emissiveIntensity:1.8,roughness:.2,metalness:.8});
  for(const rIdx of [1,7]){
   const r=ROOMS[rIdx];
   const gwG=new T.Group();
   gwG.position.set(r.x,0.06,r.z);
   const core=new T.Mesh(new T.SphereGeometry(.48,16,16),new T.MeshBasicMaterial({color:0x090514}));
   core.position.y=0.45;
   gwG.add(core);
   const outerRing=new T.Mesh(new T.TorusGeometry(2.2,.08,8,32),gwRuneMat);
   outerRing.rotation.x=Math.PI/2;
   gwG.add(outerRing);
   const innerRing=new T.Mesh(new T.TorusGeometry(1.2,.06,8,24),gwRuneMat);
   innerRing.rotation.x=Math.PI/2;
   gwG.add(innerRing);
   this.gravityWellGroup.add(gwG);
   this.gravityWells.push({group:gwG,core,outerRing,innerRing,x:r.x,z:r.z});
  }

  // Procedural Starfield & Celestial Cosmic Nebula Shader
  this.nebulaShader=new T.ShaderMaterial({
   uniforms:{
    uTime:{value:0},
    uColorA:{value:new T.Color(0x060312)},
    uColorB:{value:new T.Color(0x3b0764)},
    uColorC:{value:new T.Color(0x8b5cf6)},
    uColorStar:{value:new T.Color(0x67e8f9)}
   },
   vertexShader:`
    varying vec2 vUv;
    void main(){
     vUv=uv;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    }
   `,
   fragmentShader:`
    uniform float uTime;
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    uniform vec3 uColorC;
    uniform vec3 uColorStar;
    varying vec2 vUv;
    void main(){
     vec2 p=(vUv-0.5)*6.0;
     float r=length(p);
     float a=atan(p.y,p.x);
     float spiral=a+r*1.2-uTime*0.08;
     float w1=sin(spiral*2.0+sin(r*2.5-uTime*0.12))*0.5+0.5;
     float w2=cos(p.x*0.9+cos(p.y*1.1+uTime*0.1))*0.5+0.5;
     float nebula=smoothstep(0.2,0.9,(w1*0.65+w2*0.35)*exp(-r*0.06));
     vec2 grid=fract(p*8.0)-0.5;
     float starId=dot(floor(p*8.0),vec2(127.1,311.7));
     float starRnd=fract(sin(starId)*43758.5453);
     float star=step(0.96,starRnd)*smoothstep(0.14,0.0,length(grid))*(0.5+0.5*sin(uTime*3.5+starRnd*6.28));
     float runes=sin(p.x*4.0+sin(p.y*4.0))*cos(p.y*4.0)*0.5+0.5;
     runes=smoothstep(0.85,1.0,runes)*0.35*exp(-r*0.1);
     vec3 col=mix(uColorA,uColorB,nebula);
     col+=uColorC*(nebula*0.5+runes);
     col+=uColorStar*(star*1.6);
     gl_FragColor=vec4(col,1.0);
    }
   `,
   depthWrite:false
  });
  this.nebulaMesh=new T.Mesh(new T.PlaneGeometry(280,280),this.nebulaShader);
  this.nebulaMesh.rotation.x=-Math.PI/2;
  this.nebulaMesh.position.set(0,-8.5,0);
  this.root.add(this.nebulaMesh);
  this.flames=new T.InstancedMesh(new T.ConeGeometry(.18,.65,5),new T.MeshBasicMaterial({color:0xffb65a,toneMapped:false}),TORCHES.length);this.flames.frustumCulled=false;this.root.add(this.flames);this.dummy=new T.Object3D();
  for(const t of TORCHES){const sconce=new T.Mesh(new T.CylinderGeometry(.28,.12,.18,6),this.iron);sconce.position.set(t.x,t.y-.3,t.z);this.root.add(sconce);}
  // Volumetric Light Shaft Cones (additive Fresnel-faded god rays, 1 draw call)
  this.volumetricMat=new T.ShaderMaterial({
   uniforms:{
    uColor:{value:new T.Color(0xffb65a)},
    uIntensity:{value:0.16},
    uTime:{value:0},
   },
   vertexShader:/* glsl */`
    varying vec2 vUv;
    varying vec3 vNormalW;
    varying vec3 vViewDir;
    void main(){
     vUv=uv;
     vec4 wp=modelMatrix*instanceMatrix*vec4(position,1.0);
     vNormalW=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
     vViewDir=normalize(cameraPosition-wp.xyz);
     gl_Position=projectionMatrix*viewMatrix*wp;
    }
   `,
   fragmentShader:/* glsl */`
    uniform vec3 uColor;
    uniform float uIntensity;
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vNormalW;
    varying vec3 vViewDir;
    void main(){
     float fresnel=pow(abs(dot(normalize(vNormalW),normalize(vViewDir))),1.8);
     float vertFade=smoothstep(0.0,0.45,vUv.y)*smoothstep(1.0,0.2,vUv.y);
     float dustPulse=0.9+0.1*sin(uTime*0.8+vUv.y*6.0);
     gl_FragColor=vec4(uColor,fresnel*vertFade*uIntensity*dustPulse);
    }
   `,
   transparent:true,
   depthWrite:false,
   blending:T.AdditiveBlending,
   side:T.DoubleSide,
  });
  const coneGeo=new T.ConeGeometry(3.8,9.5,16,1,true);
  this.volumetricCones=new T.InstancedMesh(coneGeo,this.volumetricMat,ROOMS.length);
  this.volumetricCones.frustumCulled=false;
  this.volumetricCones.name='volumetricLightCones';
  const vdCone=new T.Object3D();
  ROOMS.forEach((room,i)=>{
   vdCone.position.set(room.x,4.6,room.z);
   vdCone.rotation.set(0.12,0,-0.1);
   vdCone.scale.set(1,1,1);
   vdCone.updateMatrix();
   this.volumetricCones.setMatrixAt(i,vdCone.matrix);
  });
  this.volumetricCones.instanceMatrix.needsUpdate=true;
  this.root.add(this.volumetricCones);
  this.lights=Array.from({length:2},()=>{const light=new T.PointLight(0xffa657,0,18,2);scene.add(light);return light;});
  this._staticTorchSet=false;
  const points=new Float32Array(180*3);for(let i=0;i<180;i++){points[i*3]=Math.sin(i*2.39)*20;points[i*3+1]=(i%20)*.15;points[i*3+2]=Math.cos(i*2.39)*20;}const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(points,3));this.dust=new T.Points(geometry,new T.PointsMaterial({color:0xe3b878,size:.035,transparent:true,opacity:.45,depthWrite:false}));scene.add(this.dust);
 }
 update(player,time,biome,reduced,bossActive=false,bossPhase=1,highVisuals=false,qualityMode='auto'){
  const bIdx=biome%8;
  if(this._lastFloorBiome!==bIdx){
   this._lastFloorBiome=bIdx;
   if(!this._floorTextures.has(bIdx))this._floorTextures.set(bIdx,stoneTexture(bIdx));
   this.floorMaterial.map=this._floorTextures.get(bIdx);
   this.floorMaterial.needsUpdate=true;
  }
  this.regionProps.forEach((g,i)=>g.visible=i===bIdx);
  this.cloth.color.setHex([0x62302d,0x345957,0x515737,0x3b185f,0x8a6128,0x356482,0x7d2c20,0x4c3682][bIdx]||0x3b185f);
  const abbotTones=[0xff4411,0x2288ff,0xaa22ff];
  const tones=[0xffaf62,0x99c9c3,0xb4c38a,0xa78bfa,0xf5b951,0x8ad0f0,0xeb6a42,0xc8b8ff];
  const bossTones=[abbotTones[Math.min(2,Math.max(0,bossPhase-1))],bossPhase>=3?0x0feeee:0x22eedd,bossPhase>=3?0x77ff33:0x55ff44,bossPhase>=3?0xe879f9:0xc084fc,0xfde047,0x7dd3fc,0xf97316,0xd8b4fe];
  const activeColor=bossActive?(bossTones[bIdx]||0xc084fc):(tones[bIdx]||0xa78bfa);
  this.arches.forEach(({arch,x,z})=>arch.visible=!(Math.abs(player.x-x)<6&&player.z<z+1&&player.z>z-8));
  this.rooms.forEach(({group,room})=>group.visible=Math.hypot(player.x-room.x,player.z-room.z)<45);
  this.flames.material.color.setHex(activeColor);
  if(!this._staticTorchSet){
   TORCHES.forEach((t,i)=>{this.dummy.position.set(t.x,t.y,t.z);this.dummy.scale.set(1,1,1);this.dummy.rotation.z=0;this.dummy.updateMatrix();this.flames.setMatrixAt(i,this.dummy.matrix);});
   this.flames.instanceMatrix.needsUpdate=true;
   this._staticTorchSet=true;
  }
  this.lights.forEach((light,i)=>{
   if(!highVisuals||reduced){light.intensity=0;return;}
   light.position.set(player.x+(i===0?-7:7),3.4,player.z-7);
   light.color.setHex(activeColor);
   light.intensity=bossActive?26:18;
  });
  // Guardian Altar & Braziers: calm steady glow (zero strobe flicker)
  if(this.altarRuneMat){
   this.altarRuneMat.color.setHex(activeColor);
   this.altarRuneMat.emissive.setHex(activeColor);
   this.altarRuneMat.emissiveIntensity=bossActive?0.95:0.42;
  }
  if(this.braziers)this.braziers.forEach(b=>{
   b.mat.color.setHex(activeColor);
   const flareMult=bossActive?(1.15+(bossPhase-1)*0.18):1;
   b.flame.scale.set(flareMult,flareMult,flareMult);
  });
  // Abbot Inner Sanctuary Periodic Flame Vents
  if(this.flameVents){
   const ventsActive=bossActive&&biome===0&&bossPhase>=2;
   this.flameVents.forEach((v,i)=>{
    v.flame.visible=ventsActive;
    if(ventsActive){
     v.mat.color.setHex(activeColor);
     const ventBurst=Math.max(0.12,Math.sin(time*6+i*1.57));
     v.flame.scale.set(1.15,(0.7+ventBurst*1.25)*(bossPhase===3?1.55:1.0),1.15);
    }
   });
  }
  // Drowned Warden Flooded Shallow Water & Whirlpool Ripples
  const isRaining=bIdx===1;
  if(this.rainRippleMesh&&this.rainRippleMat){
   this.rainRippleMesh.visible=isRaining&&!reduced;
   if(this.rainRippleMesh.visible){
    this.rainRippleMat.uniforms.uTime.value=time;
    this.rainRippleMat.uniforms.uRainAmount.value=highVisuals?0.62:0.45;
    this.rainRippleMat.uniforms.uColor.value.setHex(bossActive?activeColor:0x9be2ff);
   }
  }
  if(this.reflector){
   const useReflect=!!(!reduced&&(bIdx===1||bIdx===7));
   this.reflector.visible=useReflect;
   if(useReflect){
    this.reflector.position.x=bIdx===1?0:player.x;
    this.reflector.position.z=bIdx===1?0:player.z;
    const rt=this.reflector.getRenderTarget?.();
    const targetRes=qualityMode==='performance'?256:qualityMode==='high'?512:384;
    if(rt&&rt.width!==targetRes){rt.setSize(targetRes,targetRes);}
   }
  }
  if(this.volumetricCones&&this.volumetricMat){
   this.volumetricCones.visible=!reduced;
   this.volumetricMat.uniforms.uColor.value.setHex(activeColor);
   this.volumetricMat.uniforms.uTime.value=time;
   this.volumetricMat.uniforms.uIntensity.value=highVisuals?(bossActive?0.32:0.24):(bossActive?0.24:0.18);
  }
  if(this.wardenWater){
   this.wardenWater.visible=biome===1;
   if(biome===1){
    const baseOpacity=bossActive?(0.45+(bossPhase-1)*0.18):0.25;
    this.wardenWaterMat.opacity=baseOpacity;
    this.wardenWater.position.y=0.024+(bossActive?Math.sin(time*(5+bossPhase*2))*0.008:0);
   }
  }
  if(this.whirlpoolRings){
   const ringsActive=bossActive&&biome===1&&bossPhase>=2;
   this.whirlpoolRings.forEach((w,i)=>{
    w.ring.visible=ringsActive;
    if(ringsActive){
     w.ring.rotation.z=time*(1.6+i*0.7+bossPhase*0.5);
     const rScale=1.0+Math.sin(time*3+i)*0.08;
     w.ring.scale.set(rScale,rScale,1);
     w.mat.opacity=0.28+(bossPhase===3?0.25:0.1)+Math.sin(time*4+i)*0.08;
    }
   });
  }
  // Thornbound Regent Inward Briar Root Barrier
  if(this.regentRoots){
   const rootsVisible=biome===2;
   this.regentRoots.forEach((r,i)=>{
    r.group.visible=rootsVisible;
    if(rootsVisible){
     let targetY=-1.8,scaleY=0.01;
     if(bossActive){
      if(bossPhase===1){targetY=-0.3;scaleY=0.45;}
      else if(bossPhase===2){targetY=0.4+Math.sin(time*2.5+i)*0.06;scaleY=1.05;}
      else{targetY=0.95+Math.sin(time*3.2+i)*0.08;scaleY=1.6;}
     }
     r.group.position.y+=(targetY-r.group.position.y)*(reduced?1.0:0.18);
     r.group.scale.y+=(scaleY-r.group.scale.y)*(reduced?1.0:0.18);
    }
   });
  }
  // Biome 4: The Void Citadel (Celestial animations & dynamic nebula)
  const isVoid=biome===3;
  if(this.nebulaMesh){
   this.nebulaMesh.visible=isVoid;
   if(isVoid){
    this.nebulaShader.uniforms.uTime.value=time;
    this.nebulaMesh.position.x=player.x*0.35;
    this.nebulaMesh.position.z=player.z*0.35;
   }
  }
  if(this.celestialGroup)this.celestialGroup.visible=isVoid;
  if(this.obsidianUnderplatforms)this.obsidianUnderplatforms.visible=isVoid;
  if(this.gravityWellGroup)this.gravityWellGroup.visible=isVoid;
  if(isVoid){
   this.celestialColumns.forEach(c=>{
    const near=Math.hypot(player.x-c.baseX,player.z-c.baseZ)<45;
    c.group.visible=near;
    if(!near)return;
    c.group.position.y=1.8+Math.sin(time*1.5+c.offset)*0.22;
    c.crystal.rotation.y=time*0.8+c.offset;
    c.ring.rotation.z=time*1.2+c.offset;
   });
   this.gravityWells.forEach((gw,i)=>{
    gw.outerRing.rotation.z=time*2.2+i*1.5;
    gw.innerRing.rotation.z=-time*3.1+i*1.5;
    const s=1.0+Math.sin(time*4.0+i)*0.08;
    gw.outerRing.scale.set(s,s,1);
    gw.core.position.y=0.45+Math.sin(time*2.5+i)*0.06;
   });
  }
  this.dust.material.color.setHex(bossActive?activeColor:(isVoid?0xa78bfa:0xe3b878));
  this.dust.position.set(player.x,reduced?0:(time*(bossActive?.35:.12))%1,player.z);
 }
}
