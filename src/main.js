import * as THREE from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {FXAAShader} from 'three/examples/jsm/shaders/FXAAShader.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const mergeSafe=(geos)=>{const cleaned=geos.filter(Boolean).map(g=>{const c=g.index?g.toNonIndexed():g.clone();return c;});return mergeGeometries(cleaned);};
const C=(h)=>new THREE.Color(h);
const isMobile=matchMedia('(pointer:coarse)').matches||innerWidth<700;
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,isMobile?1.5:1.75));
renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(isMobile?55:45,innerWidth/innerHeight,0.1,400);
scene.fog=new THREE.Fog(0xffe4cc,40,120);

// ---------- sky
const skyU={top:{value:C('#8ec5ff')},bot:{value:C('#ffe3c8')},sunDir:{value:new THREE.Vector3(0,1,0)},sunCol:{value:C('#fff2d6')},stars:{value:0},t:{value:0}};
const sky=new THREE.Mesh(new THREE.SphereGeometry(300,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:skyU,
 vertexShader:`varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 top,bot,sunDir,sunCol;uniform float stars,t;varying vec3 vP;
 float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
 void main(){float y=clamp(vP.y*1.3+.12,0.,1.);vec3 c=mix(bot,top,pow(y,.6));
 vec3 sd=normalize(sunDir);float d=max(dot(vP,sd),0.);
 float hz=exp(-abs(vP.y-.02)*9.);c=mix(c,mix(bot,sunCol,.35)*1.15,hz*.55);
 float az=max(dot(normalize(vP.xz+1e-4),normalize(sd.xz+1e-4)),0.);c+=sunCol*hz*pow(az,6.)*.45;
 c+=sunCol*(smoothstep(.9993,.9997,d)*6.+pow(d,1200.)*3.+pow(d,60.)*.6+pow(d,8.)*.25);
 c+=(h(vP*400.+t)-.5)/255.;
 vec3 q=floor(vP*180.);float s=step(.996,h(q))*stars*smoothstep(.05,.4,vP.y);s*=.6+.4*sin(t*2.+h(q)*30.);c+=vec3(s);
 gl_FragColor=vec4(c,1.);}`}));
scene.add(sky);

// ---------- lights
const hemi=new THREE.HemisphereLight(0xfff1e0,0xb8d89a,0.9);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff0d8,2.2);sun.castShadow=true;
sun.shadow.mapSize.set(isMobile?1024:2048,isMobile?1024:2048);
Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:120});sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.03;sun.shadow.radius=4;
scene.add(sun,sun.target);

const RIM={uRim:{value:C('#ffd9b0')},uRimI:{value:.62}};
function rimify(m,extra){m.onBeforeCompile=s=>{s.uniforms.uRim=RIM.uRim;s.uniforms.uRimI=RIM.uRimI;if(extra)extra(s);
 // softer Fresnel halo — dissolves hard plastic silhouettes into a slight 绒绒 glow
 s.fragmentShader='uniform vec3 uRim;uniform float uRimI;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 float ndv=clamp(dot(normalize(vViewPosition),normal),0.,1.);
 float rimF=pow(1.-ndv,1.55);float fuzz=pow(1.-ndv,3.2)*.35;
 totalEmissiveRadiance+=uRim*(rimF+fuzz)*uRimI*(diffuseColor.rgb*.6+.4)*.7;`);};return m;}
const M=(c,o={})=>rimify(new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.86,metalness:0},o)));
// frosted jelly + slight velvet sheen (peach-fuzz / moss pile — not noisy fur)
const jelly=(c,o={})=>{const col=C(c);const em=col.clone().lerp(C('#ffffff'),.55);const sheen=col.clone().lerp(C('#fff6f0'),.55);
 return rimify(new THREE.MeshPhysicalMaterial(Object.assign({color:col,roughness:.34,metalness:0,transmission:isMobile?.1:.48,thickness:.85,transparent:true,opacity:isMobile?.86:.9,emissive:em,emissiveIntensity:.2,clearcoat:.4,clearcoatRoughness:.42,sheen:1,sheenRoughness:.78,sheenColor:sheen,attenuationColor:col.clone().lerp(C('#ffffff'),.25),attenuationDistance:.95,ior:1.38},o)));};
const soft=(c,o={})=>{const col=C(c);return rimify(new THREE.MeshPhysicalMaterial(Object.assign({color:col,roughness:.72,metalness:0,emissive:col.clone().lerp(C('#ffffff'),.4),emissiveIntensity:.12,sheen:.85,sheenRoughness:.88,sheenColor:col.clone().lerp(C('#fff8f0'),.5)},o)));};
const add=(g,m,x=0,y=0,z=0,cs=true,rs=true)=>{const me=new THREE.Mesh(g,m);me.position.set(x,y,z);me.castShadow=cs;me.receiveShadow=rs;scene.add(me);return me;};
const colliders=[];const ISL=21;

// ---------- island & water
const ig=new THREE.CylinderGeometry(ISL+1,ISL-1.5,1.2,64,1);
const mkCanvasTex=(draw,size=1024,anis=4)=>{const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=anis;return t;};
const groundTex=mkCanvasTex((x,S)=>{
 // Monet meadow — saturated enough to survive mild fog (butter / lilac / rose / celadon / powder blue)
 x.fillStyle='#b6d478';x.fillRect(0,0,S,S);
 const dabs=[
  [210,235,140],[255,220,120],[210,175,235],[255,170,185],[140,205,185],[255,240,210],[160,200,255],[235,195,140],[155,190,115]
 ];
 for(let i=0;i<260;i++){const px=Math.random()*S,py=Math.random()*S,r=50+Math.random()*170;const dab=dabs[i%dabs.length];const g=x.createRadialGradient(px,py,0,px,py,r);
  g.addColorStop(0,`rgba(${dab[0]},${dab[1]},${dab[2]},${.38+Math.random()*.35})`);g.addColorStop(.5,`rgba(${dab[0]},${dab[1]},${dab[2]},${.12+Math.random()*.14})`);g.addColorStop(1,`rgba(${dab[0]},${dab[1]},${dab[2]},0)`);x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2);}
 for(let i=0;i<110;i++){const px=Math.random()*S,py=Math.random()*S,r=35+Math.random()*90;const warm=Math.random()<.5;const g=x.createRadialGradient(px,py,0,px,py,r);
  g.addColorStop(0,warm?`rgba(255,175,165,${.28+Math.random()*.22})`:`rgba(175,165,230,${.26+Math.random()*.22})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2);}
 // soft moss pile flecks
 for(let i=0;i<700;i++){const px=Math.random()*S,py=Math.random()*S,r=3+Math.random()*8;const g=x.createRadialGradient(px,py,0,px,py,r);
  g.addColorStop(0,`rgba(${110+Math.random()*55|0},${150+Math.random()*55|0},${85+Math.random()*45|0},${.1+Math.random()*.14})`);g.addColorStop(1,'rgba(120,160,100,0)');x.fillStyle=g;x.beginPath();x.arc(px,py,r,0,6.28);x.fill();}
 for(let i=0;i<36;i++){const px=300+Math.random()*280,py=240+Math.random()*260,r=18+Math.random()*40;const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,`rgba(230,200,155,${.1+Math.random()*.12})`);g.addColorStop(1,'rgba(230,200,155,0)');x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2);}
 const rim=x.createRadialGradient(S/2,S/2,S*.34,S/2,S/2,S*.5);rim.addColorStop(0,'rgba(255,245,220,0)');rim.addColorStop(1,'rgba(200,215,150,.35)');x.fillStyle=rim;x.fillRect(0,0,S,S);
});
const cliffTex=mkCanvasTex((x,S)=>{
 x.fillStyle='#d4a078';x.fillRect(0,0,S,S);
 for(let i=0;i<180;i++){const px=Math.random()*S,py=Math.random()*S,r=20+Math.random()*80;const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,`rgba(${160+Math.random()*60|0},${100+Math.random()*50|0},${70+Math.random()*40|0},${.15+Math.random()*.25})`);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2);}
 for(let y=0;y<S;y+=6){x.strokeStyle=`rgba(120,80,50,${.04+Math.random()*.08})`;x.beginPath();x.moveTo(0,y+Math.sin(y*.05)*4);x.lineTo(S,y+Math.sin(y*.05+1)*4);x.stroke();}
},512);
const groundMats=[];
const gIsle=soft('#b8d478',{roughness:.94,map:groundTex,emissiveIntensity:.04,sheen:1,sheenRoughness:.92});groundMats.push(gIsle);
add(ig,gIsle,0,-0.6,0,false,true);
{const top=new THREE.CircleGeometry(ISL+.2,64);top.rotateX(-Math.PI/2);const gTop=soft('#c6e08a',{roughness:.95,map:groundTex,emissiveIntensity:.05,sheen:1,sheenRoughness:.9});groundMats.push(gTop);add(top,gTop,0,0.005,0,false,true);}
{const gRim=soft('#a8c878',{emissiveIntensity:.04,sheen:.9,sheenRoughness:.9});groundMats.push(gRim);add(new THREE.TorusGeometry(ISL+0.5,0.7,10,64).rotateX(Math.PI/2),gRim,0,-0.25,0,false,true);}
{const edgeGeo=[];for(let i=0;i<36;i++){const a=i/36*Math.PI*2,r=ISL-.2+Math.sin(i*2.7)*.35;const g=new THREE.SphereGeometry(.4+Math.random()*.3,8,6);g.scale(1,.3+Math.random()*.2,1);g.translate(Math.cos(a)*r,.06,Math.sin(a)*r);edgeGeo.push(g);}
 const eg=mergeSafe(edgeGeo);const em=soft('#c5e0a0',{flatShading:true});const edge=new THREE.Mesh(eg,em);edge.receiveShadow=true;scene.add(edge);}
const cliff=new THREE.CylinderGeometry(ISL-1,6,10,48,4);{const p=cliff.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);if(y<4.9){const a=Math.atan2(p.getZ(i),p.getX(i));const k=1+0.1*Math.sin(a*7+y)+0.06*Math.sin(a*13)+0.04*Math.sin(a*3+y*2);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k);}}cliff.computeVertexNormals();}
add(cliff,M('#d9a77c',{flatShading:true,map:cliffTex,roughness:.92}),0,-6.2,0,false,false);
// rocky shelf near waterline
{const shelf=[];for(let i=0;i<36;i++){const a=i/36*Math.PI*2+Math.random()*.1,r=ISL-2.2+Math.random()*1.4;const g=new THREE.DodecahedronGeometry(.55+Math.random()*.45,0);g.scale(1,.4+Math.random()*.3,1);g.translate(Math.cos(a)*r,-1.1-Math.random()*.4,Math.sin(a)*r);shelf.push(g);}
 scene.add(Object.assign(new THREE.Mesh(mergeSafe(shelf),M('#c9b29a',{flatShading:true,roughness:.95})),{castShadow:false,receiveShadow:true}));}
const waterU={t:{value:0},deep:{value:C('#5fb7d0')},col:{value:C('#9fd8e6')},skyc:{value:C('#ffe3c8')},sunDir:{value:new THREE.Vector3(0,1,0)},sunCol:{value:C('#fff')},spark:{value:1}};
function waterMat(isPond){return new THREE.ShaderMaterial({fog:true,transparent:true,uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{}]),
 vertexShader:`varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){vec4 wp=modelMatrix*vec4(position,1.);vW=wp.xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
 fragmentShader:`uniform float t,spark;uniform vec3 deep,col,skyc,sunDir,sunCol;varying vec3 vW;\n#include <fog_pars_fragment>\n
 float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 void main(){vec2 p=vW.xz*${isPond?'1.4':'0.32'};float a=t*${isPond?'0.55':'0.4'};
  float dx=cos(p.x*1.1+a)*.45+cos((p.x+p.y)*1.8-a*1.1)*.3+cos(p.x*3.8+p.y*1.0+a*1.5)*.12;
  float dz=cos(p.y*1.0-a*.7)*.45+cos((p.y-p.x)*1.6+a*.9)*.3+cos(p.y*4.2-p.x*.6+a*1.3)*.12;
  vec3 N=normalize(vec3(dx*.14,1.,dz*.14));vec3 V=normalize(cameraPosition-vW);
  float fr=.06+.9*pow(1.-max(dot(N,V),0.),4.2);
  float r=length(vW.xz);vec3 base=${isPond?'mix(deep*.7,col,.4+.45*smoothstep(3.2,.4,length(vW.xz-vec2(6.,5.))))':'mix(col,deep,smoothstep(24.,90.,r))'};
  // Monet broken color dabs on water
  float dab=h2(floor(vW.xz*${isPond?'5.5':'2.2'}+t*.15));
  vec3 pastel=mix(vec3(.95,.88,.98),vec3(.85,.93,.98),dab);
  pastel=mix(pastel,vec3(1.,.9,.86),h2(floor(vW.xz*3.1+7.)));
  base=mix(base,pastel,${isPond?'.34':'.14'});
  vec3 c=mix(base,skyc,clamp(fr*${isPond?'0.95':'1.05'},0.,${isPond?'0.72':'0.75'}));
  // soft jelly thickness / luminous smear
  ${isPond?'c=mix(c,mix(skyc,vec3(.98,.92,.95),.4),.18);c+=vec3(.08,.1,.12)*(1.-fr)*.25;':''}
  vec3 Rf=reflect(-V,N);vec3 sd=normalize(sunDir);float sp=pow(max(dot(Rf,sd),0.),${isPond?'48.':'120.'});
  vec2 g=floor(vW.xz*${isPond?'5.':'2.6'});float gl=step(.985,h2(g+floor(t*1.2)))*pow(max(dot(Rf,sd),0.),5.);
  c+=sunCol*(sp*${isPond?'1.1':'1.6'}+gl*${isPond?'0.9':'1.4'})*spark*.7;
  ${isPond?'float sh=smoothstep(2.3,3.2,length(vW.xz-vec2(6.,5.)));c=mix(c,mix(skyc,vec3(1.,.94,.9),.55),sh*.38*(.55+.45*sin(t*1.2+atan(vW.z-5.,vW.x-6.)*5.)));':'float f=smoothstep(4.5,0.,r-22.5+sin(atan(vW.z,vW.x)*10.+t*.6)*.5);c=mix(c,vec3(1.,.97,.94),f*(.45+.2*sin(r*2.5-t*1.5)));'}
  gl_FragColor=vec4(c,${isPond?'0.86':'0.96'});\n#include <fog_fragment>\n}`});}
const mkW=(isPond)=>{const m=waterMat(isPond);Object.assign(m.uniforms,waterU);return m;};
const water=add(new THREE.CircleGeometry(260,96).rotateX(-Math.PI/2),mkW(false),0,-3.2,0,false,false);
// big soft clouds
const cloudM=new THREE.MeshLambertMaterial({color:'#ffffff',emissive:'#ffffff',emissiveIntensity:.35});const clouds=new THREE.Group();scene.add(clouds);
for(let i=0;i<9;i++){const g=new THREE.Group();const a=i/9*Math.PI*2,r=70+Math.random()*30;g.position.set(Math.cos(a)*r,18+Math.random()*14,Math.sin(a)*r);
 for(let j=0;j<7;j++){const s=new THREE.Mesh(new THREE.SphereGeometry(2.5+Math.random()*3.5,20,14),cloudM);s.position.set((j-2)*3.5,Math.random()*2-(Math.abs(j-2)),Math.random()*2);s.scale.y=.75;g.add(s);}
 g.lookAt(0,g.position.y,0);clouds.add(g);}

// ---------- cottage
const house=new THREE.Group();house.position.set(-6,0,-6);house.rotation.y=0.5;scene.add(house);
const hAdd=(g,m,x,y,z)=>{const me=new THREE.Mesh(g,m);me.position.set(x,y,z);me.castShadow=me.receiveShadow=true;house.add(me);return me;};
const rbox=(w,h,d,r=.25)=>{const g=new THREE.BoxGeometry(w,h,d,4,4,4);const p=g.attributes.position,v=new THREE.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const hx=w/2-r,hy=h/2-r,hz=d/2-r;const c=new THREE.Vector3(THREE.MathUtils.clamp(v.x,-hx,hx),THREE.MathUtils.clamp(v.y,-hy,hy),THREE.MathUtils.clamp(v.z,-hz,hz));v.sub(c).normalize().multiplyScalar(r).add(c);p.setXYZ(i,v.x,v.y,v.z);}g.computeVertexNormals();return g;};
const wallTex=mkCanvasTex((x,S)=>{x.fillStyle='#fff3e2';x.fillRect(0,0,S,S);for(let i=0;i<120;i++){x.fillStyle=`rgba(220,190,160,${.04+Math.random()*.08})`;x.fillRect(Math.random()*S,Math.random()*S,8+Math.random()*40,6+Math.random()*20);}for(let i=0;i<40;i++){x.strokeStyle=`rgba(210,175,140,${.05+Math.random()*.08})`;x.beginPath();x.moveTo(0,Math.random()*S);x.lineTo(S,Math.random()*S);x.stroke();}},256);
const roofTex=mkCanvasTex((x,S)=>{x.fillStyle='#e8836b';x.fillRect(0,0,S,S);for(let y=0;y<S;y+=14){const off=(y/14|0)%2*10;x.strokeStyle='rgba(160,70,50,.35)';x.lineWidth=2;x.beginPath();x.moveTo(0,y);x.lineTo(S,y);x.stroke();
 for(let xx=off;xx<S;xx+=20){x.strokeStyle='rgba(150,65,48,.28)';x.beginPath();x.moveTo(xx,y);x.lineTo(xx,y+14);x.stroke();x.fillStyle=`rgba(${200+Math.random()*40|0},${100+Math.random()*40|0},${80+Math.random()*30|0},${.08+Math.random()*.12})`;x.fillRect(xx+1,y+1,18,12);}}},256);
const woodTex=mkCanvasTex((x,S)=>{x.fillStyle='#b5775a';x.fillRect(0,0,S,S);for(let i=0;i<8;i++){x.fillStyle=`rgba(140,80,55,${.15+Math.random()*.2})`;x.fillRect(i*(S/8)+2,0,S/8-4,S);}for(let i=0;i<30;i++){x.strokeStyle=`rgba(90,50,35,${.08+Math.random()*.12})`;x.beginPath();x.moveTo(Math.random()*S,0);x.lineTo(Math.random()*S,S);x.stroke();}},128);
hAdd(rbox(6,4,5,.35),soft('#fff6ea',{map:wallTex,roughness:.78,emissiveIntensity:.06}),0,2,0);
hAdd(rbox(6.5,.55,5.5,.18),soft('#e0c4a4',{roughness:.88}),0,.22,0); // stone foundation
{const stones=[];for(let i=0;i<18;i++){const a=i/18*Math.PI*2;const g=new THREE.BoxGeometry(.55+Math.random()*.2,.35+Math.random()*.15,.4+Math.random()*.15);g.translate(Math.cos(a)*3.15,.12,Math.sin(a)*2.7);stones.push(g);}
 hAdd(mergeSafe(stones),M('#cbb59a',{flatShading:true}),0,0,0);}
const roofShape=new THREE.Shape();roofShape.moveTo(-3.8,0);roofShape.lineTo(0,2.9);roofShape.lineTo(3.8,0);roofShape.lineTo(-3.8,0);
const roofG=new THREE.ExtrudeGeometry(roofShape,{depth:6.2,bevelEnabled:true,bevelSize:.28,bevelThickness:.22,bevelSegments:3});roofG.translate(0,0,-3.1);
hAdd(roofG,soft('#ef9478',{map:roofTex,roughness:.7,flatShading:true,emissiveIntensity:.05}),0,3.9,0);
// soft eaves only (shingle look lives in the roof canvas texture — avoids floating tile dashes)
{const eaves=[];for(const side of[-1,1]){for(let z=-2.8;z<=2.8;z+=.7){const g=new THREE.BoxGeometry(.1,.06,.45);g.translate(side*3.45,4.02,z);eaves.push(g);}}
 const ridge=new THREE.BoxGeometry(.12,.08,6.0);ridge.translate(0,6.7,0);eaves.push(ridge);
 hAdd(mergeSafe(eaves),soft('#e07a62',{roughness:.7,emissiveIntensity:.04}),0,0,0);}
// chimney with brick + pot
hAdd(rbox(.95,2.1,.95,.12),soft('#d4b49a',{map:woodTex,roughness:.86}),1.8,6.15,-1);
hAdd(rbox(1.15,.18,1.15,.08),soft('#b89878'),1.8,7.2,-1);
hAdd(new THREE.CylinderGeometry(.22,.28,.35,10),soft('#9a8070'),1.8,7.45,-1);
const winMat=jelly('#b8d8e8',{emissive:C('#ffb85c'),emissiveIntensity:0,roughness:.28,opacity:.82,transmission:isMobile?0:.4,thickness:.4});
const curtainM=jelly('#ffd6c8',{opacity:.55,roughness:.55,transmission:isMobile?0:.45,side:THREE.DoubleSide,emissiveIntensity:.06});
// door with planks + frame
{hAdd(rbox(1.55,2.45,.18,.08),M('#efe0d0'),0,1.45,2.48);
 const door=hAdd(rbox(1.25,2.15,.22,.06),M('#b5775a',{map:woodTex,roughness:.82}),0,1.4,2.55);
 for(const ox of[-.35,0,.35])hAdd(new THREE.BoxGeometry(.04,2.05,.04),M('#9a6148'),ox,1.4,2.67);
 hAdd(new THREE.BoxGeometry(1.15,.05,.04),M('#9a6148'),0,1.9,2.67);
 hAdd(new THREE.BoxGeometry(1.15,.05,.04),M('#9a6148'),0,1.1,2.67);
 hAdd(new THREE.SphereGeometry(.07,10,8),M('#ffd27a',{metalness:.65,roughness:.28}),.42,1.4,2.72);
 hAdd(new THREE.CylinderGeometry(.03,.03,.12,8),M('#e8b86a',{metalness:.5,roughness:.35}),.42,1.4,2.66);}
for(const [x,y,z,ry] of [[-1.8,2.3,2.52,0],[1.8,2.3,2.52,0],[3.02,2.3,0,Math.PI/2],[-3.02,2.3,0,Math.PI/2]]){
 const w=hAdd(rbox(1.15,1.15,.1,.04),winMat,x,y,z);w.rotation.y=ry;
 const fr=hAdd(rbox(1.42,1.42,.1,.05),M('#fffaf2'),x+(ry?Math.sign(x)*-.04:0),y,z+(ry?0:-.04));fr.rotation.y=ry;
 // mullions
 const mx=hAdd(new THREE.BoxGeometry(ry?.06:1.05,.06,.06),M('#fffaf2'),x,y,z+(ry?0:.06));mx.rotation.y=ry;
 const my=hAdd(new THREE.BoxGeometry(ry?1.05:.06,1.05,.06),M('#fffaf2'),x+(ry?.06:0),y,z+(ry?0:.06));my.rotation.y=ry;
 // soft curtains
 for(const s of[-.28,.28]){const cu=hAdd(new THREE.PlaneGeometry(.42,1.0,1,4),curtainM,0,0,0);cu.position.set(x+(ry?Math.sign(x)*.08:s),y,z+(ry?s:.08));cu.rotation.y=ry;cu.castShadow=false;}
 // window box with soil + tiny flowers
 const box=hAdd(rbox(1.45,.32,.42,.08),M('#c98a62'),x+(ry?Math.sign(x)*.28:0),y-.82,z+(ry?0:.28));box.rotation.y=ry;
 hAdd(rbox(1.3,.1,.3,.04),M('#6b5340'),x+(ry?Math.sign(x)*.3:0),y-.7,z+(ry?0:.3)).rotation.y=ry;
 for(let k=-1;k<=1;k++){const cols=['#ffb7c8','#ffe29a','#ffc2d4'];const off=k*.38;
  const stem=hAdd(new THREE.CylinderGeometry(.025,.03,.28,5),soft('#8fc97a'),0,0,0);
  const blossom=hAdd(new THREE.SphereGeometry(.1,8,6),jelly('#fff6c8',{emissiveIntensity:.18}),0,0,0);
  for(let p=0;p<5;p++){const petal=hAdd(new THREE.SphereGeometry(.1,6,5),jelly(cols[k+1],{opacity:.85,emissiveIntensity:.14}),0,0,0);petal.scale.set(1.1,.32,1);const ang=p/5*Math.PI*2;petal.position.set(x+(ry?Math.sign(x)*.32:off)+Math.cos(ang)*.11,y-.48,z+(ry?off:.32)+Math.sin(ang)*.11);}
  stem.position.set(x+(ry?Math.sign(x)*.3:off),y-.58,z+(ry?off:.3));blossom.position.set(stem.position.x,y-.42,stem.position.z);}}
const houseLight=new THREE.PointLight(0xffa952,0,14,1.6);houseLight.position.set(0,2.2,3.6);house.add(houseLight);
house.updateMatrixWorld();
{const p=new THREE.Vector3(0,0,0).applyMatrix4(house.matrixWorld);colliders.push({x:p.x,z:p.z,r:3.9});
 for(const s of [-1.6,1.6]){const q=new THREE.Vector3(s,0,0).applyMatrix4(house.matrixWorld);colliders.push({x:q.x,z:q.z,r:2.9});}}

// ---------- trees (softer layered candy canopies)
const leafCols=['#a8d98a','#c5e8a0','#9fd47a','#ffc2d6','#ffd9b0','#d4e8ff','#e8d0ff','#b8e0c0'];
const barkTex=mkCanvasTex((x,S)=>{x.fillStyle='#c9a07a';x.fillRect(0,0,S,S);for(let i=0;i<40;i++){x.strokeStyle=`rgba(140,95,70,${.1+Math.random()*.16})`;x.lineWidth=1+Math.random()*2;x.beginPath();x.moveTo(Math.random()*S,0);x.bezierCurveTo(Math.random()*S,S*.3,Math.random()*S,S*.7,Math.random()*S,S);x.stroke();}
 for(let i=0;i<60;i++){x.fillStyle=`rgba(120,80,55,${.04+Math.random()*.08})`;x.fillRect(Math.random()*S,Math.random()*S,2,6+Math.random()*14);}},128);
function tree(x,z,s=1,ci){const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);scene.add(g);
 const barkM=soft('#c9a07a',{map:barkTex,roughness:.88,emissiveIntensity:.03});
 const wood=[];const trunk=new THREE.CylinderGeometry(.18,.38,2.2,10);trunk.translate(0,1.05,0);wood.push(trunk);
 for(let i=0;i<5;i++){const a=i/5*Math.PI*2+Math.random()*.4;const root=new THREE.CylinderGeometry(.05,.12,.5,5);root.translate(Math.cos(a)*.26,.16,Math.sin(a)*.26);root.rotateZ(Math.cos(a)*.65);root.rotateX(Math.sin(a)*.65);wood.push(root);}
 for(const[bx,by,bz,br,len,rx,rz]of [[.18,2.0,.08,.07,.75,.55,.25],[-.22,2.15,.12,.06,.7,-.6,.2],[.08,2.4,-.2,.06,.65,.25,-.55],[-.1,2.55,.15,.05,.55,-.35,.4]]){
  const brch=new THREE.CylinderGeometry(br*.5,br,len,5);brch.translate(0,len/2,0);brch.rotateZ(rz);brch.rotateX(rx);brch.translate(bx,by,bz);wood.push(brch);}
 const tr=new THREE.Mesh(mergeSafe(wood),barkM);tr.castShadow=true;tr.receiveShadow=true;g.add(tr);
 const col=leafCols[ci??Math.floor(Math.random()*leafCols.length)];
 const lm=jelly(col,{flatShading:false,roughness:.46,vertexColors:true,emissive:C(col).lerp(C('#ffffff'),.42),emissiveIntensity:.18,opacity:.84,transmission:isMobile?.12:.48,clearcoat:.3,sheen:1,sheenRoughness:.86,sheenColor:C(col).lerp(C('#fff8f0'),.5)});
 const edgeM=jelly(col,{flatShading:false,roughness:.5,emissive:C(col).lerp(C('#ffffff'),.5),emissiveIntensity:.16,opacity:.55,transmission:isMobile?.15:.62,clearcoat:.15,sheen:1,sheenRoughness:.9,sheenColor:C('#fff8f0')});
 // cotton-cloud canopy + softer fuzzy rim poufs
 const blobs=[[0,2.9,0,1.35],[.9,2.55,.4,.95],[-.8,2.6,-.3,1.0],[.2,3.85,.15,.9],[-.4,3.4,.6,.72],[.6,3.45,-.5,.7],[-.15,2.4,-.75,.68],[.55,2.35,.7,.6],[-.65,3.1,-.55,.58],[.05,4.35,0,.55],[.35,3.1,.85,.48],[-.5,2.75,.55,.45],[.7,3.7,.2,.42],[-.25,4.0,-.35,.4]];
 for(const[a,b,c,r]of blobs){const m=new THREE.Mesh(leafGeo(r*(.9+Math.random()*.18),b),lm);m.position.set(a,b,c);m.scale.y=.8+Math.random()*.22;m.castShadow=true;m.receiveShadow=true;g.add(m);}
 for(const[a,b,c,r]of [[1.15,2.7,.55,.55],[-1.05,2.8,-.4,.5],[.15,4.55,.1,.42],[.85,3.9,-.55,.4],[-.8,3.7,.7,.38]]){const m=new THREE.Mesh(leafGeo(r,b),edgeM);m.position.set(a,b,c);m.scale.y=.7;g.add(m);}
 g.userData.ph=Math.random()*6;trees.push(g);colliders.push({x,z,r:.7*s});}
const trees=[];
function leafGeo(r,yo){const g=new THREE.IcosahedronGeometry(r,2);const p=g.attributes.position;const cs=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const y=(p.getY(i)+yo-1.5)/3;const k=THREE.MathUtils.clamp(.7+y*.4,.65,1.15)+(Math.random()-.5)*.05;cs[i*3]=k*1.04;cs[i*3+1]=k;cs[i*3+2]=k*.96;
  const nx=p.getX(i),ny=p.getY(i),nz=p.getZ(i);const bump=1+(Math.sin(nx*4+ny*2.5)+Math.cos(nz*3.5+nx*2))*.035;p.setXYZ(i,nx*bump,ny*bump,nz*bump);}
 g.setAttribute('color',new THREE.BufferAttribute(cs,3));g.computeVertexNormals();return g;}
[[6,-9,1.2,0],[10,-4,1,3],[-12,4,1.1,1],[-9,9,.9,4],[6,15,1,2],[13,7,.95,5],[-14,-5,1.15,0],[-2,-14,1.05,3],[9,-13,.9,1],[15,-1,.8,6],[-6,15,.85,7],[-16,1,.8,3]].forEach(a=>tree(...a));

// ---------- pond
const pond={x:6,z:5,r:3.2};
add(new THREE.CircleGeometry(pond.r,48).rotateX(-Math.PI/2),mkW(true),pond.x,0.03,pond.z,false,false);
const shoreTex=mkCanvasTex((x,S)=>{x.fillStyle='#cfe6a8';x.fillRect(0,0,S,S);for(let i=0;i<80;i++){const px=Math.random()*S,py=Math.random()*S,r=20+Math.random()*40;const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,'rgba(160,140,90,.25)');g.addColorStop(1,'rgba(160,140,90,0)');x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2);}for(let i=0;i<40;i++){const px=Math.random()*S,py=Math.random()*S,r=15+Math.random()*30;const g=x.createRadialGradient(px,py,0,px,py,r);g.addColorStop(0,'rgba(100,150,80,.3)');g.addColorStop(1,'rgba(100,150,80,0)');x.fillStyle=g;x.fillRect(px-r,py-r,r*2,r*2);}},256);
add(new THREE.RingGeometry(pond.r-.15,pond.r+.65,48).rotateX(-Math.PI/2),M('#cfe6a8',{map:shoreTex,roughness:.95}),pond.x,0.02,pond.z,false,true);
colliders.push({x:pond.x,z:pond.z,r:pond.r+.2});
const stoneM=M('#e6ddd3',{flatShading:true,vertexColors:true});
function mossyStone(r){const g=new THREE.DodecahedronGeometry(r,0);const p=g.attributes.position,cs=new Float32Array(p.count*3);const c1=new THREE.Color('#e6ddd3'),c2=new THREE.Color('#8fbf6a');
 for(let i=0;i<p.count;i++){const y=p.getY(i);const k=THREE.MathUtils.smoothstep(y,-r*.2,r*.6);const c=c1.clone().lerp(c2,k*(.4+Math.random()*.5));cs[i*3]=c.r;cs[i*3+1]=c.g;cs[i*3+2]=c.b;}
 g.setAttribute('color',new THREE.BufferAttribute(cs,3));return g;}
{const stones=[];for(let i=0;i<12;i++){const a=i/12*Math.PI*2+Math.random()*.2;const rr=.32+Math.random()*.28;const g=new THREE.SphereGeometry(rr,8,6);g.scale(1.15,.42+Math.random()*.22,1.1);g.translate(pond.x+Math.cos(a)*(pond.r+.4+Math.random()*.2),.06,pond.z+Math.sin(a)*(pond.r+.4+Math.random()*.2));stones.push(g);}
 const softStone=soft('#b8c8a0',{roughness:.88,emissiveIntensity:.06});const sm=new THREE.Mesh(mergeSafe(stones),softStone);sm.castShadow=sm.receiveShadow=true;scene.add(sm);}
function lilyPad(rad){const shape=new THREE.Shape();shape.absarc(0,0,rad,0.2,Math.PI*2-0.2,false);shape.lineTo(Math.cos(0)*rad*.25,Math.sin(0)*rad*.25);
 const g=new THREE.ExtrudeGeometry(shape,{depth:.22,bevelEnabled:true,bevelThickness:.07,bevelSize:.06,bevelSegments:3});g.rotateX(-Math.PI/2);
 const rim=new THREE.TorusGeometry(rad*.88,.055,8,24,Math.PI*1.75);rim.rotateX(Math.PI/2);rim.rotateZ(0.2);rim.translate(0,.14,0);
 const dome=new THREE.SphereGeometry(rad*.62,14,10,0,Math.PI*2,0,Math.PI*.45);dome.translate(0,.1,0);
 const bump=new THREE.SphereGeometry(rad*.28,10,8);bump.scale(1.2,.35,1.1);bump.translate(rad*.15,.16,-rad*.05);
 return mergeSafe([g,rim,dome,bump]);}
const pads=[];for(let i=0;i<5;i++){const a=i*1.35+.3,rr=1.0+((i%3)*.5);const p=add(lilyPad(.52+Math.random()*.14),jelly(i%2?'#a8e08a':'#8fd472',{roughness:.28,opacity:.88,emissiveIntensity:.2,clearcoat:.75,transmission:isMobile?.08:.42}),pond.x+Math.cos(a)*rr,.04,pond.z+Math.sin(a)*rr*.9,false,true);p.rotation.y=Math.random()*6;pads.push(p);}
for(const [a,rr,col] of [[1.7,1.5,'#ffd0e8'],[3.4,1.1,'#fff0d8'],[5.1,.9,'#ffe6f2']]){const lx=pond.x+Math.cos(a)*rr,lz=pond.z+Math.sin(a)*rr*.85;
 add(new THREE.CylinderGeometry(.03,.035,.2,6),soft('#9ed47a'),lx,.12,lz,false,false);
 add(new THREE.SphereGeometry(.11,10,8),jelly('#fff0a8',{emissiveIntensity:.28}),lx,.26,lz,false,false);
 for(let p=0;p<8;p++){const pet=add(new THREE.SphereGeometry(.13,8,6),jelly(col,{opacity:.82,emissiveIntensity:.2}),lx+Math.cos(p/8*6.28)*.14,.24,lz+Math.sin(p/8*6.28)*.14,false,false);pet.scale.set(1.15,.32,1);}}
// tiny ambient fish (just under the surface)
const fish=[];for(let i=0;i<(isMobile?3:5);i++){const fg=new THREE.Group();const body=new THREE.Mesh(new THREE.SphereGeometry(.14,8,6),M(i%2?'#f0a070':'#e8c070',{roughness:.55}));body.scale.set(1.7,.65,1);fg.add(body);
 const tail=new THREE.Mesh(new THREE.ConeGeometry(.09,.16,4),M('#e09060'));tail.rotation.z=Math.PI/2;tail.position.x=-.18;fg.add(tail);
 const fin=new THREE.Mesh(new THREE.SphereGeometry(.06,6,4),M('#f5c090'));fin.scale.set(.3,1.2,.6);fin.position.set(0,.06,0);fg.add(fin);
 fg.position.set(pond.x,.02,pond.z);scene.add(fg);fish.push({g:fg,a:Math.random()*6.28,r:1.0+Math.random()*1.5,sp:.35+Math.random()*.45,ph:Math.random()*6});}

// ---------- one soft winding path (no scattered hex-slab field)
{const d0=new THREE.Vector3(0,0,3.5).applyMatrix4(house.matrixWorld);const geo=[];
 const placeStone=(x,z,s)=>{const g=new THREE.CylinderGeometry(s*(.95+Math.random()*.12),s*(1.02+Math.random()*.1),.06+Math.random()*.02,12+Math.floor(Math.random()*4));
  g.translate(x,.018+Math.random()*.01,z);g.rotateY(Math.random()*6);g.scale(1.05+Math.random()*.15,.7,1.05+Math.random()*.15);geo.push(g);};
 for(let t=0;t<=1.01;t+=.085){const x=THREE.MathUtils.lerp(d0.x,pond.x-2.0,t)+Math.sin(t*4.2)*.7,z=THREE.MathUtils.lerp(d0.z,pond.z-1.0,t)+Math.cos(t*3)*.25;
  placeStone(x,z,.42+Math.random()*.12);if(Math.random()<.28)placeStone(x+(Math.random()-.5)*.35,z+(Math.random()-.5)*.3,.28+Math.random()*.08);}
 const pathMat=soft('#f0e4d0',{roughness:.92,flatShading:false,vertexColors:true,emissiveIntensity:.03,sheen:.5,sheenRoughness:.95});
 const merged=mergeSafe(geo);{const p=merged.attributes.position,cs=new Float32Array(p.count*3);const base=new THREE.Color('#f0e4d0'),warm=new THREE.Color('#e8d4b8');
  for(let i=0;i<p.count;i++){const c=base.clone().lerp(warm,Math.random()*.35);cs[i*3]=c.r;cs[i*3+1]=c.g;cs[i*3+2]=c.b;}merged.setAttribute('color',new THREE.BufferAttribute(cs,3));}
 const ps=new THREE.Mesh(merged,pathMat);ps.receiveShadow=true;ps.castShadow=true;scene.add(ps);}
{const geo=[];const picket=(x,z)=>{const h=1.05+Math.random()*.12;const post=new THREE.BoxGeometry(.11,h,.08);post.translate(x,h/2,z);geo.push(post);
  const tip=new THREE.ConeGeometry(.09,.18,4);tip.translate(x,h+.06,z);geo.push(tip);
  const cap=new THREE.SphereGeometry(.06,6,4);cap.translate(x,h+.14,z);geo.push(cap);};
 for(let i=0;i<9;i++)picket(-13.5,-1+i*1.1);
 for(const y of[.42,.82]){const r=new THREE.BoxGeometry(.07,.1,8.9);r.translate(-13.5,y,3.4);geo.push(r);}
 for(let i=0;i<6;i++)picket(-13.5+i*1.1,-1.4);
 for(const y of[.42,.82]){const r=new THREE.BoxGeometry(5.6,.1,.07);r.translate(-10.75,y,-1.4);geo.push(r);}
 const fenceTex=mkCanvasTex((x,S)=>{x.fillStyle='#fff6ea';x.fillRect(0,0,S,S);for(let i=0;i<20;i++){x.strokeStyle=`rgba(210,190,160,${.15+Math.random()*.2})`;x.beginPath();x.moveTo(Math.random()*S,0);x.lineTo(Math.random()*S,S);x.stroke();}},64);
 const f=new THREE.Mesh(mergeSafe(geo),soft('#fffaf2',{map:fenceTex,roughness:.72,emissiveIntensity:.06}));f.castShadow=f.receiveShadow=true;scene.add(f);
 for(let i=0;i<9;i++)colliders.push({x:-13.5,z:-1+i*1.1,r:.35});for(let i=0;i<6;i++)colliders.push({x:-13.5+i*1.1,z:-1.4,r:.35});}
// veggie garden — leafy rows
for(let i=0;i<3;i++)for(let j=0;j<4;j++){const col=['#f4a261','#9fd47a','#ff8fa3'][i];const gx=-12.2+i*1.1,gz=0+j*1.6;
 add(new THREE.SphereGeometry(.28,10,8),M(col),gx,.22,gz);add(new THREE.SphereGeometry(.18,8,6),M(col),gx+.18,.18,gz+.1);
 add(new THREE.ConeGeometry(.2,.25,6),M('#7bb862'),gx,.42,gz);add(new THREE.CylinderGeometry(.03,.04,.2,5),M('#6aa850'),gx,.12,gz);}
add(new THREE.BoxGeometry(3.6,.08,6.2),M('#c4a882',{roughness:.95}),-12.2,.02,2.4,false,true); // soil bed
// lanterns — paper lanterns on posts
const lanternM=jelly('#fff4dd',{emissive:C('#ffc46b'),emissiveIntensity:0,opacity:.74,roughness:.28,transmission:isMobile?.15:.62,thickness:.95,clearcoat:.45});const lanterns=[];
const woodPostM=soft('#a88870',{map:barkTex,roughness:.86,emissiveIntensity:.03});
for(const [x,z] of [[-.6,1],[2.2,2.4],[-3.4,8],[-.6,13],[3.5,7.8]]){
 const postGeo=[];const post=new THREE.CylinderGeometry(.06,.09,1.55,8);post.translate(0,.78,0);postGeo.push(post);
 const arm=new THREE.BoxGeometry(.5,.06,.06);arm.translate(.18,1.55,0);postGeo.push(arm);
 const hook=new THREE.TorusGeometry(.06,.015,6,10,Math.PI);hook.rotateZ(Math.PI);hook.translate(.38,1.48,0);postGeo.push(hook);
 add(mergeSafe(postGeo),woodPostM,x,0,z);
 const lg=[];const top=new THREE.CylinderGeometry(.18,.22,.08,10);top.translate(0,1.95,0);lg.push(top);
 const bot=new THREE.CylinderGeometry(.22,.18,.08,10);bot.translate(0,1.55,0);lg.push(bot);
 for(let r=0;r<6;r++){const rib=new THREE.BoxGeometry(.02,.36,.02);const a=r/6*Math.PI*2;rib.translate(Math.cos(a)*.2,1.75,Math.sin(a)*.2);lg.push(rib);}
 add(mergeSafe(lg),soft('#d4b08a'),x,0,z);
 add(new THREE.CylinderGeometry(.2,.2,.34,12,1,true),lanternM,x,1.75,z,false,false);
 const glow=add(new THREE.SphereGeometry(.15,12,10),lanternM,x,1.75,z,false,false);lanterns.push(glow);colliders.push({x,z,r:.3});}
// bench with plank detail
{const g=[];for(let i=0;i<4;i++){const plank=new THREE.BoxGeometry(2.2,.06,.14);plank.translate(0,.58, -.22+i*.16);g.push(plank);}
 const bk=new THREE.BoxGeometry(2.2,.55,.08);bk.translate(0,.95,-.32);g.push(bk);
 for(let i=0;i<3;i++){const slat=new THREE.BoxGeometry(2.05,.08,.05);slat.translate(0,.75+i*.14,-.32);g.push(slat);}
 for(const s of[-.95,.95]){const l=new THREE.BoxGeometry(.12,.6,.5);l.translate(s,.3,0);g.push(l);const foot=new THREE.BoxGeometry(.16,.08,.4);foot.translate(s,.04,0);g.push(foot);}
 const bench=new THREE.Mesh(mergeSafe(g),M('#c99572',{map:woodTex,roughness:.85}));bench.position.set(9.8,0,4.3);bench.rotation.y=-1.6;bench.castShadow=bench.receiveShadow=true;scene.add(bench);colliders.push({x:9.8,z:4.3,r:1});}
// rocks with moss + mushrooms with spots
for(const[x,z,s]of[[14,-8,1],[-8,-12,.8],[16,4,.7],[-17,8,.9],[1,-17,.7]]){const r=add(mossyStone(s),stoneM,x,s*.28,z);r.scale.y=.65+Math.random()*.15;colliders.push({x,z,r:s*.9});}
for(const[x,z]of[[8,-8],[-10,6],[11,-5],[-13,-3.5],[4,13]]){add(new THREE.CylinderGeometry(.09,.14,.38,8),M('#fff4e6'),x,.19,z);
 const c=add(new THREE.SphereGeometry(.3,14,8,0,Math.PI*2,0,Math.PI/2),M('#ff7a6b'),x,.32,z);c.scale.y=.72;
 for(let k=0;k<4;k++){const spot=add(new THREE.SphereGeometry(.04,6,4),M('#fff8e8'),x+Math.cos(k*1.7)*.12,.4,z+Math.sin(k*1.7)*.12,false,false);spot.scale.y=.5;}}

// ---------- moss: soft radial velvet stains (not blocky cubes / not prairie)
const sway={value:0};
function swayMat(col,opts={}){const base=C(col);const m=rimify(new THREE.MeshPhysicalMaterial(Object.assign({color:base,side:THREE.DoubleSide,roughness:.88,metalness:0,transparent:true,opacity:.92,sheen:.85,sheenRoughness:.9,sheenColor:base.clone().lerp(C('#fff8e0'),.35),emissive:base.clone().lerp(C('#ffffff'),.2),emissiveIntensity:.05},opts)));
 const prev=m.onBeforeCompile;m.onBeforeCompile=s=>{if(prev)prev(s);s.uniforms.uT=sway;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vec4 wp=instanceMatrix*vec4(0.,0.,0.,1.);float k=max(position.y,0.)*0.55;transformed.x+=sin(uT*1.2+wp.x*.28+wp.z*.2)*.06*k;transformed.z+=cos(uT*1.05+wp.x*.16)*.05*k;`);};return m;}
const free=(x,z,pad=.4)=>{if(Math.hypot(x,z)>ISL-1)return false;for(const c of colliders)if(Math.hypot(x-c.x,z-c.z)<c.r+pad)return false;return true;};
const mossTex=mkCanvasTex((x,S)=>{
 const g=x.createRadialGradient(S/2,S/2,0,S/2,S/2,S*.48);
 g.addColorStop(0,'rgba(150,190,115,.9)');g.addColorStop(.35,'rgba(130,175,100,.55)');g.addColorStop(.7,'rgba(120,165,95,.18)');g.addColorStop(1,'rgba(110,150,85,0)');
 x.fillStyle=g;x.fillRect(0,0,S,S);
 for(let i=0;i<18;i++){const px=S*.25+Math.random()*S*.5,py=S*.25+Math.random()*S*.5,r=4+Math.random()*10;const gg=x.createRadialGradient(px,py,0,px,py,r);
  gg.addColorStop(0,`rgba(${160+Math.random()*40|0},${200+Math.random()*30|0},${110+Math.random()*40|0},.35)`);gg.addColorStop(1,'rgba(140,180,100,0)');x.fillStyle=gg;x.beginPath();x.arc(px,py,r,0,6.28);x.fill();}
},128,2);
{const N=isMobile?380:780;const g=new THREE.CircleGeometry(1,20);g.rotateX(-Math.PI/2);
 const mat=new THREE.MeshStandardMaterial({map:mossTex,transparent:true,depthWrite:false,roughness:.95,metalness:0,color:'#c8dea8',emissive:C('#a8c888'),emissiveIntensity:.04,side:THREE.DoubleSide});
 const im=new THREE.InstancedMesh(g,mat,N);const d=new THREE.Object3D();const col=new THREE.Color();let n=0;
 const clumps=[];for(let i=0;i<18;i++){const a=Math.random()*6.28,r=2.8+Math.sqrt(Math.random())*(ISL-3.8);clumps.push([Math.cos(a)*r,Math.sin(a)*r]);}
 while(n<N){let x,z;if(Math.random()<.7){const cl=clumps[Math.floor(Math.random()*clumps.length)];x=cl[0]+(Math.random()-.5)*2.4;z=cl[1]+(Math.random()-.5)*2.4;}
  else{const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*(ISL-1.6);x=Math.cos(a)*r;z=Math.sin(a)*r;}
  if(!free(x,z,.35))continue;
  if(Math.hypot(x,z-4)<2.0&&Math.random()<.94)continue;
  if(Math.hypot(x-6,z-5)<4.0&&Math.random()<.8)continue;
  d.position.set(x,0.012+Math.random()*.01,z);d.rotation.set(0,Math.random()*6,(Math.random()-.5)*.05);const sc=.35+Math.random()*.55;d.scale.set(sc*(1.1+Math.random()*.5),1,sc*(1.1+Math.random()*.5));d.updateMatrix();im.setMatrixAt(n,d.matrix);
  {const k=Math.random();im.setColorAt(n,col.set(k<.25?'#d8eca8':k<.55?'#b8d890':k<.8?'#a8c878':'#c8e0a0'));}n++;}
 im.receiveShadow=true;im.renderOrder=1;scene.add(im);}
// impressionist flower drifts — rounded jelly petals in loose masses
function flowerHead(){const parts=[];const center=new THREE.SphereGeometry(.09,8,6);center.translate(0,.28,0);
 const cCol=new Float32Array(center.attributes.position.count*3);for(let i=0;i<cCol.length;i+=3){cCol[i]=1;cCol[i+1]=.92;cCol[i+2]=.6;}center.setAttribute('color',new THREE.BufferAttribute(cCol,3));parts.push(center);
 for(let i=0;i<7;i++){const pet=new THREE.SphereGeometry(.13,8,6);pet.scale(1.25,.3,1.05);const a=i/7*Math.PI*2;pet.translate(Math.cos(a)*.14,.28,Math.sin(a)*.14);
  const pc=new Float32Array(pet.attributes.position.count*3);pc.fill(1);pet.setAttribute('color',new THREE.BufferAttribute(pc,3));parts.push(pet);}
 return mergeSafe(parts);}
function flowerStem(){const parts=[];const stem=new THREE.CylinderGeometry(.014,.02,.26,5);stem.translate(0,.13,0);parts.push(stem);
 for(const side of[-1,1]){const leaf=new THREE.SphereGeometry(.07,6,4);leaf.scale(1.5,.22,1);leaf.translate(side*.07,.12,0);leaf.rotateZ(side*.55);parts.push(leaf);}
 return mergeSafe(parts);}
{const N=isMobile?160:320;const head=flowerHead();const stem=flowerStem();
 const fm=jelly('#ffffff',{roughness:.45,opacity:.88,emissiveIntensity:.24,side:THREE.DoubleSide,sheen:1,sheenRoughness:.8,sheenColor:C('#fff0f5'),clearcoat:.25});
 fm.onBeforeCompile=s=>{s.uniforms.uT=sway;s.uniforms.uRim=RIM.uRim;s.uniforms.uRimI=RIM.uRimI;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vec4 wp=instanceMatrix*vec4(0.,0.,0.,1.);float k=max(position.y,0.)*0.75;transformed.x+=sin(uT*1.4+wp.x*.3+wp.z*.22)*.1*k;transformed.z+=cos(uT*1.15+wp.x*.18)*.08*k;`);
  s.fragmentShader='uniform vec3 uRim;uniform float uRimI;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 float ndv=clamp(dot(normalize(vViewPosition),normal),0.,1.);float rimF=pow(1.-ndv,1.55);totalEmissiveRadiance+=uRim*rimF*uRimI*(diffuseColor.rgb*.6+.4)*.65;`);};
 const ih=new THREE.InstancedMesh(head,fm,N),is=new THREE.InstancedMesh(stem,swayMat('#9dcf7e',{opacity:.88}),N);
 const fc=['#ffc2d4','#ffe6f0','#fff8e8','#e8d8ff','#ffe8b0','#f0e6ff','#ffd0e0'];const d=new THREE.Object3D();let n=0;const c=new THREE.Color();
 while(n<N){let x,z;if(Math.random()<.78){const cl=[[-8,-8],[4,8],[11,-1],[-3,5],[-14,3],[7,11],[-10,-1],[2,-6],[9,6],[-5,10]][Math.floor(Math.random()*10)];x=cl[0]+(Math.random()-.5)*3.2;z=cl[1]+(Math.random()-.5)*3.2;}else{const a=Math.random()*6.28,r=Math.sqrt(Math.random())*(ISL-2);x=Math.cos(a)*r;z=Math.sin(a)*r;}
  if(!free(x,z,.32))continue;d.position.set(x,0,z);d.rotation.y=Math.random()*6;d.scale.setScalar(.75+Math.random()*.5);d.updateMatrix();ih.setMatrixAt(n,d.matrix);is.setMatrixAt(n,d.matrix);ih.setColorAt(n,c.set(fc[Math.floor(Math.random()*fc.length)]));n++;}
 scene.add(ih,is);}

// lantern halos & lights
const haloM=new THREE.SpriteMaterial({map:null,color:'#ffc27a',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0});
const halos=[];const lampLights=[];
// ---------- character: mochi jelly bunny — readable ears + fluffy back
const hero=new THREE.Group();scene.add(hero);hero.position.set(0,0,4);
const body=new THREE.Group();hero.add(body);
const furTex=mkCanvasTex((x,S)=>{x.fillStyle='#fffaf4';x.fillRect(0,0,S,S);
 for(let i=0;i<1200;i++){const a=Math.random()*Math.PI*2,r=Math.random()*S*.48;x.strokeStyle=`rgba(255,230,210,${.04+Math.random()*.07})`;x.lineWidth=1+Math.random();x.beginPath();x.moveTo(S/2+Math.cos(a)*r,S/2+Math.sin(a)*r);x.lineTo(S/2+Math.cos(a)*(r+2+Math.random()*4),S/2+Math.sin(a)*(r+2+Math.random()*4));x.stroke();}
 for(let i=0;i<400;i++){x.fillStyle=`rgba(255,255,255,${.1+Math.random()*.14})`;x.beginPath();x.arc(Math.random()*S,Math.random()*S,1+Math.random()*2,0,6.28);x.fill();}},128);
const bodyM=jelly('#fffaf4',{roughness:.48,map:furTex,transmission:isMobile?.06:.32,opacity:.95,emissiveIntensity:.14,clearcoat:.28,sheen:1,sheenRoughness:.68,sheenColor:C('#fff0e8')});
const torsoM=jelly('#ffe4c4',{roughness:.5,map:furTex,transmission:isMobile?.04:.28,opacity:.95,emissiveIntensity:.12,sheen:1,sheenRoughness:.7,sheenColor:C('#ffe8d8')});
const fluffM=jelly('#fff8f2',{roughness:.58,opacity:.72,transmission:isMobile?.08:.4,emissiveIntensity:.1,clearcoat:.15,sheen:1,sheenRoughness:.88,sheenColor:C('#ffe8dc')});
const torso=new THREE.Mesh(new THREE.SphereGeometry(.38,28,20),torsoM);torso.scale.set(1.15,.9,1.05);torso.position.y=.46;body.add(torso);
const belly=new THREE.Mesh(new THREE.SphereGeometry(.28,18,14),jelly('#fff6ea',{opacity:.94,emissiveIntensity:.14,sheen:1,sheenRoughness:.75}));belly.scale.set(1.1,.9,.7);belly.position.set(0,.44,.2);body.add(belly);
const head=new THREE.Mesh(new THREE.SphereGeometry(.78,32,24),bodyM);head.position.y=1.22;body.add(head);
// soft fuzzy shell around head/body (slight 绒绒 silhouette, not fur explosion)
const fuzzShell=new THREE.Mesh(new THREE.SphereGeometry(.82,24,18),fluffM);fuzzShell.scale.set(1.06,1.04,1.05);fuzzShell.position.y=1.22;body.add(fuzzShell);
const fuzzBody=new THREE.Mesh(new THREE.SphereGeometry(.42,20,16),fluffM);fuzzBody.scale.set(1.2,.95,1.12);fuzzBody.position.y=.46;body.add(fuzzBody);
const cheekL=new THREE.Mesh(new THREE.SphereGeometry(.24,14,12),jelly('#ffe8d6',{opacity:.88,emissiveIntensity:.1,sheen:1,sheenRoughness:.65}));cheekL.position.set(-.48,1.12,.38);body.add(cheekL);
const cheekR=cheekL.clone();cheekR.position.x=.48;body.add(cheekR);
for(const[x,y,z,s]of[[-.55,1.18,.2,.13],[.55,1.18,.2,.13],[-.22,1.74,.04,.11],[.22,1.74,.04,.11],[0,1.82,-.04,.1],[-.38,1.58,-.16,.09],[.38,1.58,-.16,.09],[-.5,1.35,.05,.09],[.5,1.35,.05,.09]]){const f=new THREE.Mesh(new THREE.SphereGeometry(s,10,8),fluffM);f.position.set(x,y,z);body.add(f);}
const muzzle=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),jelly('#ffeede',{opacity:.95,emissiveIntensity:.12}));muzzle.scale.set(1.1,.7,.95);muzzle.position.set(0,1.06,.58);body.add(muzzle);
const nose=new THREE.Mesh(new THREE.SphereGeometry(.06,12,10),jelly('#ff8fab',{roughness:.28,emissiveIntensity:.28,transmission:0}));nose.scale.set(1.4,.65,1);nose.position.set(0,1.08,.76);body.add(nose);
const mouth=new THREE.Mesh(new THREE.TorusGeometry(.055,.014,8,16,Math.PI),M('#e8899a',{roughness:.45}));mouth.rotation.x=Math.PI;mouth.position.set(0,.98,.74);body.add(mouth);
const ears=[];
for(const s of[-1,1]){
 // clearly readable soft bunny ears — longer, rounded, fuzzy outline + pink jelly inside
 const ear=new THREE.Mesh(new THREE.SphereGeometry(.18,18,14),bodyM);ear.scale.set(.62,2.35,.42);ear.position.set(s*.38,1.95,.0);ear.rotation.z=-s*.42;ear.rotation.x=-.08;body.add(ear);ears.push(ear);
 const tip=new THREE.Mesh(new THREE.SphereGeometry(.12,12,10),bodyM);tip.scale.set(.7,1.1,.45);tip.position.set(s*.52,2.45,-.02);tip.rotation.z=-s*.5;body.add(tip);
 const earFuzz=new THREE.Mesh(new THREE.SphereGeometry(.14,12,10),fluffM);earFuzz.scale.set(.75,2.1,.5);earFuzz.position.set(s*.38,1.95,-.04);earFuzz.rotation.z=-s*.42;body.add(earFuzz);
 const inner=new THREE.Mesh(new THREE.SphereGeometry(.12,14,12),jelly('#ffb8c8',{opacity:.88,emissiveIntensity:.28,transmission:isMobile?.1:.55,roughness:.32,sheen:1,sheenRoughness:.7,sheenColor:C('#ffd0dc')}));inner.scale.set(.55,2.0,.28);inner.position.set(s*.38,1.95,.1);inner.rotation.z=-s*.42;body.add(inner);
 const white=new THREE.Mesh(new THREE.SphereGeometry(.15,14,12),jelly('#ffffff',{roughness:.2,transmission:0,opacity:1,emissiveIntensity:.08}));white.position.set(s*.28,1.28,.62);white.scale.set(1.05,1.15,.7);body.add(white);
 const eye=new THREE.Mesh(new THREE.SphereGeometry(.105,14,12),M('#2a2222',{roughness:.18}));eye.position.set(s*.28,1.26,.7);eye.scale.set(1,1.08,.55);body.add(eye);
 const iris=new THREE.Mesh(new THREE.SphereGeometry(.04,10,8),jelly('#6b4a3a',{roughness:.28,transmission:0,emissiveIntensity:.08}));iris.position.set(s*.275,1.245,.76);body.add(iris);
 const shine=new THREE.Mesh(new THREE.SphereGeometry(.048,8,8),M('#ffffff',{roughness:.08}));shine.position.set(s*.23,1.34,.78);body.add(shine);
 const shine2=new THREE.Mesh(new THREE.SphereGeometry(.022,6,6),M('#ffffff',{roughness:.08}));shine2.position.set(s*.33,1.2,.78);body.add(shine2);
 const bl=new THREE.Mesh(new THREE.SphereGeometry(.14,12,10),jelly('#ff9db8',{transparent:true,opacity:.62,transmission:0,emissiveIntensity:.28}));bl.scale.set(1.55,.75,.3);bl.position.set(s*.52,1.1,.48);body.add(bl);}
const scarfM=jelly('#ff8fab',{roughness:.32,opacity:.92,emissiveIntensity:.22,transmission:isMobile?.08:.4});
const scarf=new THREE.Mesh(new THREE.TorusGeometry(.4,.15,12,28).rotateX(Math.PI/2),scarfM);scarf.position.y=.82;body.add(scarf);
const scarfBow=new THREE.Mesh(new THREE.SphereGeometry(.15,12,10),scarfM);scarfBow.scale.set(1.35,.7,1);scarfBow.position.set(.22,.76,.4);body.add(scarfBow);
const scarfKnot=new THREE.Mesh(new THREE.SphereGeometry(.08,10,8),scarfM);scarfKnot.position.set(.22,.76,.5);body.add(scarfKnot);
for(const[sx,sy,sz,rx]of[[.3,.58,.4,.4],[.42,.46,.48,.65]]){const t=new THREE.Mesh(new THREE.SphereGeometry(.1,10,8),scarfM);t.scale.set(.7,1.35,.5);t.position.set(sx,sy,sz);t.rotation.x=rx;t.rotation.z=.35;body.add(t);}
const feet=[];for(const s of[-1,1]){const f=new THREE.Mesh(new THREE.SphereGeometry(.16,14,12),jelly('#ffd0a8',{opacity:.96,roughness:.4}));f.scale.set(1.2,.55,1.45);f.position.set(s*.2,.09,0);hero.add(f);
 const pad=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),jelly('#ffb0a0',{opacity:.9}));pad.scale.set(1.4,.35,1.7);pad.position.set(s*.2,.03,.08);hero.add(pad);feet.push(f);}
// fluffy round cotton tail — readable from the default behind-camera view
const puff=new THREE.Mesh(new THREE.SphereGeometry(.3,16,14),bodyM);puff.position.set(0,.48,-.5);body.add(puff);
const puff2=new THREE.Mesh(new THREE.SphereGeometry(.24,12,10),fluffM);puff2.position.set(0,.54,-.62);body.add(puff2);
for(const[x,y,z,s]of[[-.14,.56,-.58,.14],[.14,.56,-.58,.14],[0,.66,-.52,.13],[-.1,.42,-.58,.12],[.1,.42,-.58,.12],[0,.5,-.7,.11],[-.18,.48,-.52,.1],[.18,.48,-.52,.1]]){const f=new THREE.Mesh(new THREE.SphereGeometry(s,10,8),fluffM);f.position.set(x,y,z);body.add(f);}
hero.traverse(o=>{if(o.isMesh)o.castShadow=true;});
const shadowBlob=new THREE.Mesh(new THREE.CircleGeometry(.55,20).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.11,depthWrite:false}));shadowBlob.position.y=.02;hero.add(shadowBlob);

// ---------- particles: petals & fireflies
function dotTex(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.6)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);}
const tex=dotTex();haloM.map=tex;
for(const l of lanterns){const s=new THREE.Sprite(haloM);s.scale.setScalar(1.7);s.position.copy(l.position);scene.add(s);halos.push(s);}
for(let i=0;i<lanterns.length;i++){const pl=new THREE.PointLight(0xffb060,0,i%2?7.5:6.5,2.0);pl.position.copy(lanterns[i].position);scene.add(pl);lampLights.push(pl);}
{const pl=new THREE.PointLight(0xffc070,0,9,1.8);pl.position.set(-6,2.4,-4.2);scene.add(pl);lampLights.push(pl);}
{const ws=[[0,2.3,2.7],[1.8,2.3,2.7],[-1.8,2.3,2.7]];for(const w of ws){const s=new THREE.Sprite(haloM);s.scale.setScalar(1.8);s.position.set(...w);house.add(s);halos.push(s);}}
const DN=isMobile?90:200,dG=new THREE.BufferGeometry(),dP=new Float32Array(DN*3),dB=[];
for(let i=0;i<DN;i++){dB.push([(Math.random()-.5)*30,.3+Math.random()*6,(Math.random()-.5)*30,Math.random()*6]);}
dG.setAttribute('position',new THREE.BufferAttribute(dP,3));
const dustM=new THREE.PointsMaterial({color:'#fff0c8',size:.11,map:tex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.6});const dust=new THREE.Points(dG,dustM);scene.add(dust);
const PN=160,petG=new THREE.BufferGeometry(),petP=new Float32Array(PN*3),petV=[];
for(let i=0;i<PN;i++){petP[i*3]=(Math.random()-.5)*44;petP[i*3+1]=Math.random()*12;petP[i*3+2]=(Math.random()-.5)*44;petV.push(Math.random()*6);}
petG.setAttribute('position',new THREE.BufferAttribute(petP,3));
const petM=new THREE.PointsMaterial({color:'#ffc8d6',size:.22,map:tex,transparent:true,depthWrite:false,opacity:.9});scene.add(new THREE.Points(petG,petM));
const FN=120,ffG=new THREE.BufferGeometry(),ffP=new Float32Array(FN*3),ffB=[];
for(let i=0;i<FN;i++){const a=Math.random()*6.28,r=Math.random()*(ISL-2);ffB.push([Math.cos(a)*r,.5+Math.random()*2.5,Math.sin(a)*r,Math.random()*6]);}
ffG.setAttribute('position',new THREE.BufferAttribute(ffP,3));
const ffM=new THREE.PointsMaterial({color:'#fff1a0',size:.5,map:tex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0});scene.add(new THREE.Points(ffG,ffM));
// chimney smoke — very soft sprites parented to house
const smokeSpr=[];
{const smMat=()=>new THREE.SpriteMaterial({map:tex,color:'#fff8f0',transparent:true,depthWrite:false,opacity:0,blending:THREE.NormalBlending});
 for(let i=0;i<(isMobile?6:10);i++){const s=new THREE.Sprite(smMat());s.scale.setScalar(.7);s.position.set(1.8,7.5,-1);house.add(s);smokeSpr.push({s,ph:Math.random()*5,sp:.28+Math.random()*.3});}}
// gentle butterflies
const butterflies=[];
function mkButterfly(col){const g=new THREE.Group();const wingM=jelly(col,{side:THREE.DoubleSide,opacity:.75,roughness:.4,emissiveIntensity:.12,transmission:isMobile?0:.35});
 const L=new THREE.Mesh(new THREE.CircleGeometry(.12,10),wingM);L.position.x=-.08;const R=new THREE.Mesh(new THREE.CircleGeometry(.12,10),wingM);R.position.x=.08;
 g.add(L,R);g.userData.wings=[L,R];return g;}
for(let i=0;i<(isMobile?3:6);i++){const b=mkButterfly(['#ffc2d4','#ffe6a8','#d9c2ff','#ffffff'][i%4]);
 const a=Math.random()*6.28,r=4+Math.random()*10;b.position.set(Math.cos(a)*r,1.2+Math.random()*1.5,Math.sin(a)*r);scene.add(b);
 butterflies.push({g:b,a,r:3+Math.random()*8,h:1+Math.random()*2,sp:.15+Math.random()*.2,ph:Math.random()*6});}

// ---------- time of day
const TIMES=[
 {name:'上午',top:'#8ec8f8',bot:'#ffe8d0',sun:[18,26,14],sunCol:'#fff4dc',sunI:1.55,hemiS:'#fff4e8',hemiG:'#c8e090',hemiI:1.0,fog:'#e8eef2',fogN:58,fogF:155,win:0,ff:0,stars:0,exp:.96,water:'#7ec4d6',bloom:.18,gain:'#fff8f0',lift:'#f2eef8',sat:1.08,rays:.1,rim:'#ffeeda',rimI:.42,tilt:1.05},
 {name:'下午',top:'#9ebef0',bot:'#ffd8b8',sun:[-20,18,12],sunCol:'#ffe0b8',sunI:1.6,hemiS:'#ffe8d8',hemiG:'#c8dc88',hemiI:.98,fog:'#f0e0d0',fogN:55,fogF:150,win:0,ff:0,stars:0,exp:.98,water:'#82c0d0',bloom:.22,gain:'#fff2e4',lift:'#fceef2',sat:1.1,rays:.12,rim:'#ffd8b8',rimI:.48,tilt:1.08},
 {name:'黄昏',top:'#6a64c0',bot:'#ff9e78',sun:[-30,5,-6],sunCol:'#ffaa78',sunI:1.15,hemiS:'#ffc8b0',hemiG:'#a88898',hemiI:.88,fog:'#e8a890',fogN:40,fogF:120,win:1.2,ff:.45,stars:.12,exp:1.0,water:'#8894c8',bloom:.52,gain:'#ffe4d4',lift:'#eee4ff',sat:1.1,rays:.42,rim:'#ffaa88',rimI:.75,tilt:1.1},
 {name:'夜晚',top:'#0a1034',bot:'#2c2860',sun:[14,22,-20],sunCol:'#9a92e8',sunI:.22,hemiS:'#6870b0',hemiG:'#16142e',hemiI:.38,fog:'#100e22',fogN:14,fogF:72,win:1.65,ff:.7,stars:1,exp:.9,water:'#243068',bloom:.58,gain:'#d8d4ec',lift:'#b8b4d8',sat:1.1,rays:.05,rim:'#ffb888',rimI:.65,tilt:.9}];
const cur={};const tgt={};
function P(t){return{top:C(t.top),bot:C(t.bot),sun:new THREE.Vector3(...t.sun),sunCol:C(t.sunCol),sunI:t.sunI,hemiS:C(t.hemiS),hemiG:C(t.hemiG),hemiI:t.hemiI,fog:C(t.fog),fogN:t.fogN,fogF:t.fogF,win:t.win,ff:t.ff,stars:t.stars,exp:t.exp,water:C(t.water),bloom:t.bloom,gain:C(t.gain),lift:C(t.lift),sat:t.sat,rays:t.rays,rim:C(t.rim),rimI:t.rimI};}
let timeIdx=1;Object.assign(cur,P(TIMES[1]));Object.assign(tgt,P(TIMES[1]));
function setTime(i,instant){timeIdx=i;Object.assign(tgt,P(TIMES[i]));if(instant){Object.assign(cur,P(TIMES[i]));lerpEnv(1);}document.querySelectorAll('#times button').forEach((b,j)=>b.classList.toggle('on',j===i));audio.mood(i);}
const _gDay=C('#c6e08a'),_gDusk=C('#a89890'),_gNight=C('#2a2848');
function lerpEnv(k){for(const key in cur){const a=cur[key],b=tgt[key];if(typeof a==='number')cur[key]=a+(b-a)*k;else if(a.isColor)a.lerp(b,k);else a.lerp(b,k);}
 skyU.top.value.copy(cur.top);skyU.bot.value.copy(cur.bot);skyU.sunDir.value.copy(cur.sun).normalize();skyU.sunCol.value.copy(cur.sunCol);skyU.stars.value=cur.stars;
 sun.color.copy(cur.sunCol);sun.intensity=cur.sunI;hemi.color.copy(cur.hemiS);hemi.groundColor.copy(cur.hemiG);hemi.intensity=cur.hemiI;
 scene.fog.color.copy(cur.fog);scene.fog.near=cur.fogN;scene.fog.far=cur.fogF;winMat.emissiveIntensity=cur.win;lanternM.emissiveIntensity=cur.win*1.05;houseLight.intensity=cur.win*3.2;document.body.classList.toggle('dark',cur.stars>.5);
 ffM.opacity=cur.ff;petM.opacity=.9*(1-cur.ff*.8);renderer.toneMappingExposure=cur.exp;bloom.strength=cur.bloom;
 gradeU.gain.value.copy(cur.gain);gradeU.lift.value.copy(cur.lift);gradeU.sat.value=cur.sat;gradeU.rays.value=cur.rays;RIM.uRim.value.copy(cur.rim);RIM.uRimI.value=cur.rimI;
 waterU.col.value.copy(cur.water);waterU.deep.value.copy(cur.water).multiplyScalar(.7);waterU.skyc.value.copy(cur.bot).lerp(cur.top,.3);waterU.sunDir.value.copy(cur.sun).normalize();waterU.sunCol.value.copy(cur.sunCol);waterU.spark.value=1-cur.stars*.6;
 haloM.opacity=Math.min(1,cur.win)*.55;lampLights.forEach((l,i)=>l.intensity=cur.win*(i===lampLights.length-1?3.6:2.4));dustM.opacity=.35*(1-cur.ff)+.05;
 cloudM.color.copy(cur.bot).lerp(C('#ffffff'),.55);cloudM.emissive.copy(cur.bot);
 // ground cools at dusk and falls blue-violet at night so amber pools read (map * color)
 {const nk=cur.stars,dk=Math.max(0,cur.win*(1-nk)*.55);
  const tint=new THREE.Color(
   THREE.MathUtils.lerp(.8, .12, Math.max(nk,dk*.55)),
   THREE.MathUtils.lerp(.88, .16, Math.max(nk,dk*.5)),
   THREE.MathUtils.lerp(.52, .36, Math.max(nk,dk*.4))
  );
  for(const m of groundMats){m.color.copy(tint);m.emissive.setRGB(.08*nk,.09*nk,.18*nk);m.emissiveIntensity=nk*.04;}}}

// ---------- post
const rt=new THREE.WebGLRenderTarget(innerWidth,innerHeight,{type:THREE.HalfFloatType,samples:isMobile?0:4});
const composer=new EffectComposer(renderer,rt);composer.addPass(new RenderPass(scene,camera));
const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth/2,innerHeight/2),.42,.52,.9);composer.addPass(bloom);composer.addPass(new OutputPass());
const gradeU={tDiffuse:{value:null},sunPos:{value:new THREE.Vector2(.5,.5)},sunVis:{value:0},sunCol:{value:C('#fff')},rays:{value:.5},gain:{value:C('#fff')},lift:{value:C('#fff')},sat:{value:1.1},t:{value:0},res:{value:new THREE.Vector2(innerWidth,innerHeight)},tilt:{value:isMobile?.6:1}};
const grade=new ShaderPass({uniforms:gradeU,vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 sunPos,res;uniform float sunVis,rays,sat,t,tilt;uniform vec3 sunCol,gain,lift;varying vec2 vUv;
 float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;
  float b=smoothstep(.2,.48,abs(vUv.y-.52))*tilt;if(b>.01){vec3 acc=c;float px=b*3.2/res.y;
   for(int i=0;i<${isMobile?6:12};i++){float a=float(i)*2.39996;float r=sqrt(float(i)+.5)/${isMobile?'2.45':'3.46'};acc+=texture2D(tDiffuse,vUv+vec2(cos(a),sin(a))*r*b*6./res).rgb;}
   c=acc/${isMobile?'7.':'13.'};}
  if(sunVis>0.){vec2 d=(vUv-sunPos);float acc2=0.;float dec=1.;vec2 st=d/${isMobile?'16.':'28.'}*.9;vec2 uv=vUv;
   for(int i=0;i<${isMobile?16:28};i++){uv-=st;vec3 s=texture2D(tDiffuse,uv).rgb;float l=max(max(s.r,s.g),s.b);acc2+=smoothstep(.9,1.,l)*dec;dec*=.96;}
   acc2/=${isMobile?'16.':'28.'};float fall=1.-smoothstep(0.,.9,length(d*vec2(res.x/res.y,1.)));c+=sunCol*acc2*rays*sunVis*fall*1.8;}
  c=c*gain*.95+lift*.08;
  float L=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(L),c,sat);
  c=mix(c,c*c*(3.-2.*c),.16);
  vec2 q=vUv-.5;float v=smoothstep(1.05,.25,length(q*vec2(1.1,1.)));c*=mix(.82,1.,v);
  c+=(hs(vUv*res+fract(t)*91.)-.5)*.018;
  gl_FragColor=vec4(c,1.);}`});
composer.addPass(grade);
let fxaa=null;if(isMobile){fxaa=new ShaderPass(FXAAShader);fxaa.material.uniforms.resolution.value.set(1/(innerWidth*renderer.getPixelRatio()),1/(innerHeight*renderer.getPixelRatio()));composer.addPass(fxaa);}

// ---------- audio
const audio=(()=>{let ctx,master,muted=false,mood=1,started=false;const scale=[0,2,4,7,9];
 const note=(m)=>440*Math.pow(2,(m-69)/12);
 function pluck(f,t,v=.12,d=2.2,type='sine'){const o=ctx.createOscillator(),g=ctx.createGain(),o2=ctx.createOscillator();o.type=type;o.frequency.value=f;o2.type='sine';o2.frequency.value=f*2;const g2=ctx.createGain();g2.gain.value=.25;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);o2.connect(g2).connect(g);g.connect(master);g.connect(rev);o.start(t);o2.start(t);o.stop(t+d);o2.stop(t+d);}
 let rev;
 function pad(){const now=ctx.currentTime;const roots=[[57,64,69,72],[53,60,65,69],[55,62,67,71],[52,59,64,67]];let i=0;
  const loop=()=>{const t=ctx.currentTime;const ch=roots[i++%4];for(const m of ch){const o=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();o.type='triangle';o.frequency.value=note(m-12+(mood===3?-2:0));f.type='lowpass';f.frequency.value=900;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.025,t+2.5);g.gain.linearRampToValueAtTime(0,t+8.5);o.connect(f).connect(g).connect(master);g.connect(rev);o.start(t);o.stop(t+9);}
   for(let k=0;k<6;k++)if(Math.random()<.7){const m=ch[0]+12+scale[Math.floor(Math.random()*5)]+(Math.random()<.3?12:0);pluck(note(m+(mood===3?-2:0)),t+k*1.3+Math.random()*.3,.05,2.8);}
   setTimeout(loop,8000);};loop();}
 function ambient(){const t=ctx.currentTime;
  if(mood<2&&Math.random()<.6){const f0=2200+Math.random()*1500;for(let k=0;k<2+Math.floor(Math.random()*3);k++){const o=ctx.createOscillator(),g=ctx.createGain();const s=t+k*.14;o.frequency.setValueAtTime(f0,s);o.frequency.exponentialRampToValueAtTime(f0*1.35,s+.06);o.frequency.exponentialRampToValueAtTime(f0*.9,s+.11);g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(.02,s+.02);g.gain.linearRampToValueAtTime(0,s+.12);o.connect(g).connect(master);g.connect(rev);o.start(s);o.stop(s+.15);}}
  if(mood>=2){for(let k=0;k<6;k++){const o=ctx.createOscillator(),g=ctx.createGain();const s=t+k*.07;o.frequency.value=4300;g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(.006,s+.02);g.gain.linearRampToValueAtTime(0,s+.05);o.connect(g).connect(master);o.start(s);o.stop(s+.06);}}
  setTimeout(ambient,1500+Math.random()*3000);}
 let noiseBuf;
 return{start(){if(started)return;started=true;ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=muted?0:.9;master.connect(ctx.destination);
   rev=ctx.createConvolver();const L=ctx.sampleRate*2.5,b=ctx.createBuffer(2,L,ctx.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<L;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/L,3);}rev.buffer=b;const rg=ctx.createGain();rg.gain.value=.35;rev.connect(rg).connect(master);
   noiseBuf=ctx.createBuffer(1,ctx.sampleRate*.12,ctx.sampleRate);const nd=noiseBuf.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=(Math.random()*2-1)*(1-i/nd.length);
   pad();ambient();},
  step(){if(!ctx)return;const s=ctx.createBufferSource();s.buffer=noiseBuf;const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=700+Math.random()*300;const g=ctx.createGain();g.gain.value=.07;s.connect(f).connect(g).connect(master);s.start();},
  land(v=1){if(!ctx)return;const t=ctx.currentTime;const s=ctx.createBufferSource();s.buffer=noiseBuf;const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=420;const g=ctx.createGain();g.gain.value=.11*v;s.connect(f).connect(g).connect(master);s.start(t);
   const o=ctx.createOscillator(),og=ctx.createGain();o.frequency.setValueAtTime(160,t);o.frequency.exponentialRampToValueAtTime(70,t+.12);og.gain.setValueAtTime(.05*v,t);og.gain.exponentialRampToValueAtTime(.0001,t+.16);o.connect(og).connect(master);o.start(t);o.stop(t+.18);},
  chime(){if(ctx)pluck(note(81+scale[Math.floor(Math.random()*5)]),ctx.currentTime,.08,2.5);},
  mood(i){mood=i;this.chime();},
  toggle(){muted=!muted;if(master)master.gain.setTargetAtTime(muted?0:.9,ctx.currentTime,.2);return muted;}};})();

// ---------- input
const keys={};let jumpReq=false;addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Space'){e.preventDefault();if(!e.repeat)jumpReq=true;if(document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();}});
addEventListener('keyup',e=>{if(e.code==='Space')e.preventDefault();},true);addEventListener('keyup',e=>{keys[e.code]=false;});
let yaw=0.35,pitch=0.42,dist=isMobile?18:14,camT=new THREE.Vector3();let yawT=yaw,pitchT=pitch,distT=dist,camD=dist,lastInput=0;
let lookOverride=null; // screenshot helper: free look-at (pond etc.)
const cvs=renderer.domElement;let drag=null;
cvs.addEventListener('pointerdown',e=>{if(e.target!==cvs)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};cvs.setPointerCapture(e.pointerId);});
cvs.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;yawT-=(e.clientX-drag.x)*.006;pitchT=THREE.MathUtils.clamp(pitchT+(e.clientY-drag.y)*.004,.08,1.25);lastInput=performance.now();drag.x=e.clientX;drag.y=e.clientY;});
cvs.addEventListener('pointerup',()=>drag=null);cvs.addEventListener('pointercancel',()=>drag=null);
cvs.addEventListener('wheel',e=>{distT=THREE.MathUtils.clamp(distT+e.deltaY*.01,6,26);e.preventDefault();},{passive:false});
// joystick
const joy={x:0,y:0};const jb=document.getElementById('joy'),jk=document.getElementById('knob');
if(isMobile)jb.style.display='block';
let jid=null;jb.addEventListener('pointerdown',e=>{jid=e.pointerId;jb.setPointerCapture(jid);jmove(e);e.stopPropagation();});
const jmove=e=>{if(e.pointerId!==jid)return;const r=jb.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/(r.width/2),y=(e.clientY-r.top-r.height/2)/(r.height/2);const l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}joy.x=x;joy.y=y;jk.style.transform=`translate(${x*34}px,${y*34}px)`;};
jb.addEventListener('pointermove',jmove);const jend=()=>{jid=null;joy.x=joy.y=0;jk.style.transform='';};jb.addEventListener('pointerup',jend);jb.addEventListener('pointercancel',jend);

// ---------- UI
document.querySelectorAll('#times button').forEach((b,i)=>b.onclick=()=>setTime(i));
const muteB=document.getElementById('mute');muteB.onclick=()=>{const m=audio.toggle();muteB.textContent=m?'♪ 静音':'♪ 声音';muteB.classList.toggle('off',m);};
const start=document.getElementById('start');
function begin(){start.classList.add('hide');document.body.classList.add('live');audio.start();setTimeout(()=>start.remove(),900);}
start.addEventListener('click',begin);

// ---------- loop
const ray=new THREE.Raycaster();const occluders=[];house.traverse(o=>{if(o.isMesh)occluders.push(o);});trees.forEach(g=>g.traverse(o=>{if(o.isMesh)occluders.push(o);}));
const clock=new THREE.Clock();let walkPh=0,lastStep=0,speedNow=0;const sim={x:0,y:0};
const JUMP_V=6.2,GRAV=18;let vy=0,grounded=true,squash=0,squashV=0;
function jump(dt){if(jumpReq&&grounded){vy=JUMP_V;grounded=false;squash=-.12;squashV=0;}jumpReq=false;
 if(!grounded){vy-=GRAV*dt;hero.position.y+=vy*dt;if(hero.position.y<=0){const impact=Math.min(1,-vy/JUMP_V);hero.position.y=0;grounded=true;squash=.28*impact;squashV=0;vy=0;audio.land(impact);}}
 // spring back: squash>0 = flattened, <0 = stretched
 squashV+=(-squash*260-squashV*16)*dt;squash+=squashV*dt;if(!grounded&&squash>-.08)squash+=(-.08-squash)*Math.min(1,dt*10);
 {const br=Math.sin(clock.elapsedTime*2.1)*.018;body.scale.set(1+squash*.6-br*.55,1-squash+br,1+squash*.6-br*.55);}
 shadowBlob.position.y=.02-hero.position.y;const k=1/(1+hero.position.y*.35);shadowBlob.scale.setScalar(k);shadowBlob.material.opacity=.12*k;}
function move(dt){jump(dt);let ix=0,iz=0;if(keys.KeyW||keys.ArrowUp)iz-=1;if(keys.KeyS||keys.ArrowDown)iz+=1;if(keys.KeyA||keys.ArrowLeft)ix-=1;if(keys.KeyD||keys.ArrowRight)ix+=1;ix+=joy.x+sim.x;iz+=joy.y+sim.y;
 const l=Math.hypot(ix,iz);let moving=l>.1;if(l>1){ix/=l;iz/=l;}
 const fwd=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
 const dir=fwd.multiplyScalar(-iz).add(right.multiplyScalar(ix));
 speedNow+=((moving?4.2:0)-speedNow)*Math.min(1,dt*8);
 if(moving){const p=hero.position;let nx=p.x+dir.x*speedNow*dt,nz=p.z+dir.z*speedNow*dt;
  for(const c of colliders){const dx=nx-c.x,dz=nz-c.z,d=Math.hypot(dx,dz),R=c.r+.5;if(d<R){nx=c.x+dx/d*R;nz=c.z+dz/d*R;}}
  const rr=Math.hypot(nx,nz);if(rr>ISL-1.2){nx*=(ISL-1.2)/rr;nz*=(ISL-1.2)/rr;}
  p.x=nx;p.z=nz;const ta=Math.atan2(dir.x,dir.z);let da=ta-hero.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));hero.rotation.y+=da*Math.min(1,dt*10);}
 walkPh+=dt*speedNow*2.6;const s=speedNow/4.2;
 body.position.y=Math.abs(Math.sin(walkPh))*.14*s+Math.sin(clock.elapsedTime*2.2)*.035;body.rotation.z=Math.sin(walkPh)*.1*s;body.rotation.x=Math.sin(walkPh)*.04*s;
 feet[0].position.z=Math.sin(walkPh)*.22*s;feet[1].position.z=-Math.sin(walkPh)*.22*s;feet[0].position.y=.1+Math.max(0,Math.cos(walkPh))*.1*s;feet[1].position.y=.1+Math.max(0,-Math.cos(walkPh))*.1*s;
 if(grounded&&s>.5&&Math.floor(walkPh/Math.PI)!==lastStep){lastStep=Math.floor(walkPh/Math.PI);audio.step();}}
function tick(){const dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;sway.value=t;skyU.t.value=t;
 move(dt);lerpEnv(Math.min(1,dt*1.6));
 const follow=lookOverride||new THREE.Vector3(hero.position.x,hero.position.y+1.15,hero.position.z);
 camT.lerp(follow,Math.min(1,dt*(lookOverride?12:5)));
 const ek=Math.min(1,dt*6);yaw+=(yawT-yaw)*ek;pitch+=(pitchT-pitch)*ek;dist+=(distT-dist)*Math.min(1,dt*4);
 const idle=performance.now()-lastInput>6000&&speedNow<.1&&!lookOverride;if(idle)yawT+=dt*.02;
 const breathe=Math.sin(t*.35)*.25;
 const cdir=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
 ray.set(camT,cdir);ray.far=dist+.5;const hit=lookOverride?null:ray.intersectObjects(occluders,false)[0];const want=hit?Math.max(2.5,hit.distance-.6):dist+breathe;
 camD+=(want-camD)*Math.min(1,dt*(want<camD?12:2.5));
 camera.position.copy(camT).addScaledVector(cdir,camD);camera.lookAt(camT);
 {const sp=camT.clone().add(cur.sun.clone().normalize().multiplyScalar(200)).project(camera);gradeU.sunPos.value.set(sp.x*.5+.5,sp.y*.5+.5);const vis=sp.z<1?1-THREE.MathUtils.smoothstep(Math.max(Math.abs(sp.x),Math.abs(sp.y)),1.,1.8):0;gradeU.sunVis.value=vis;gradeU.sunCol.value.copy(cur.sunCol);}
 gradeU.t.value=t;waterU.t.value=t;
 for(let i=0;i<DN;i++){const b=dB[i];dP[i*3]=camT.x+b[0]+Math.sin(t*.15+b[3])*2;dP[i*3+1]=b[1]+Math.sin(t*.3+b[3]*2)*.6;dP[i*3+2]=camT.z+b[2]+Math.cos(t*.12+b[3])*2;}dG.attributes.position.needsUpdate=true;
 sun.position.copy(camT).add(cur.sun.clone().normalize().multiplyScalar(50));sun.target.position.copy(camT);
 for(const tr of trees){tr.rotation.z=Math.sin(t*.8+tr.userData.ph)*.02;}
 clouds.rotation.y=t*.004;
 for(let i=0;i<PN;i++){petP[i*3+1]-=dt*.5;petP[i*3]+=Math.sin(t+petV[i])*dt*.6+dt*.3;petP[i*3+2]+=Math.cos(t*.7+petV[i])*dt*.4;if(petP[i*3+1]<0){petP[i*3+1]=12;petP[i*3]=(Math.random()-.5)*44;petP[i*3+2]=(Math.random()-.5)*44;}}petG.attributes.position.needsUpdate=true;
 for(let i=0;i<FN;i++){const b=ffB[i];ffP[i*3]=b[0]+Math.sin(t*.4+b[3])*1.5;ffP[i*3+1]=b[1]+Math.sin(t*.9+b[3]*2)*.5;ffP[i*3+2]=b[2]+Math.cos(t*.35+b[3])*1.5;}ffG.attributes.position.needsUpdate=true;
 ffM.size=.5+Math.sin(t*3)*.08;
 pads.forEach((p,i)=>p.position.y=.055+Math.sin(t*.8+i)*.012);
 // fish glide gently in the pond
 for(const f of fish){f.a+=dt*f.sp;const px=pond.x+Math.cos(f.a)*f.r,pz=pond.z+Math.sin(f.a)*f.r*.85;f.g.position.set(px,.015+Math.sin(t*2+f.ph)*.025,pz);f.g.rotation.y=-f.a+Math.PI/2;f.g.rotation.z=Math.sin(t*3+f.ph)*.15;}
 // soft chimney smoke sprites (local to house)
 for(const sm of smokeSpr){const life=(t*sm.sp+sm.ph)%5.5;const k=life/5.5;const fade=Math.sin(Math.min(1,k*2.8)*Math.PI)*(.12+.08*(1-cur.stars*.35));
  sm.s.position.set(1.8+Math.sin(t*.35+sm.ph)*.22*k,7.55+life*.95,-1+Math.cos(t*.3+sm.ph)*.16*k);sm.s.material.opacity=Math.max(0,fade);sm.s.scale.setScalar(.8+k*1.6);}
 // butterflies
 for(const b of butterflies){b.a+=dt*b.sp;const px=Math.cos(b.a)*b.r,pz=Math.sin(b.a)*b.r;b.g.position.set(px,b.h+Math.sin(t*1.2+b.ph)*.4,pz);b.g.lookAt(px+Math.cos(b.a+.2),b.g.position.y,pz+Math.sin(b.a+.2));
  const flap=Math.sin(t*8+b.ph)*.7;b.g.userData.wings[0].rotation.y=-.4+flap;b.g.userData.wings[1].rotation.y=.4-flap;}
 // cute idle: soft ear sway + fluffy tail breath
 for(const e of ears){e.rotation.x=Math.sin(t*1.5+e.position.x*3)*.08-.08;e.rotation.z=Math.sign(e.position.x)*-.42+Math.sin(t*1.05+e.position.x)*.05;}
 puff.scale.setScalar(1+Math.sin(t*2.1+1)*.045);
 composer.render();requestAnimationFrame(tick);}
setTime(1,true);lerpEnv(1);tick();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);gradeU.res.value.set(innerWidth,innerHeight);if(fxaa)fxaa.material.uniforms.resolution.value.set(1/(innerWidth*renderer.getPixelRatio()),1/(innerHeight*renderer.getPixelRatio()));});
window.__cozy={setTime,begin,sim,jump:()=>{jumpReq=true;},state:()=>({y:hero.position.y,grounded,sy:body.scale.y,timeIdx}),rot:(dy,dp=0)=>{yaw+=dy;yawT=yaw;pitch=pitchT=THREE.MathUtils.clamp(pitch+dp,.08,1.25);lastInput=performance.now();},zoom:(d)=>{dist=distT=THREE.MathUtils.clamp(d,4,26);},cam:(y,p,d)=>{if(y!=null)yaw=yawT=y;if(p!=null)pitch=pitchT=THREE.MathUtils.clamp(p,.08,1.25);if(d!=null)dist=distT=d;camD=dist;lastInput=performance.now();},lookAt:(x,y,z)=>{lookOverride=new THREE.Vector3(x,y,z);camT.copy(lookOverride);lastInput=performance.now();},clearLook:()=>{lookOverride=null;},hero,timeIdx:()=>timeIdx};
