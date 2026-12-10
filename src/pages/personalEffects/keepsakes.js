import * as THREE from "three";
import { barrel, box, metal, part, rim, surface, tau, texture } from "./modelParts";

function turned(group, profile, material, x=0, y=0, z=0) {
  const section = profile.map(([radius,height]) => new THREE.Vector2(radius,height));
  return part(group,new THREE.LatheGeometry(section,48),material,x,y,z);
}

function outline(points) {
  return new THREE.Shape(points.map(([x,y]) => new THREE.Vector2(x,y)));
}

export function stopwatch() {
  const group = new THREE.Group();
  const nickel = metal(), brass = surface(0xad8446,.78,.25);
  barrel(group,1.03,.32,nickel,0,0,0,96);
  rim(group,.984,.061,nickel,0,0,.15);
  rim(group,.976,.042,nickel,0,0,-.151);
  const dial = texture(512,512,ctx => {
    ctx.fillStyle="#ece6ce"; ctx.fillRect(0,0,512,512);
    ctx.translate(256,256);
    for (let i=0;i<60;i++) {
      ctx.save(); ctx.rotate(i*tau/60);
      ctx.fillStyle=i%5 ? "#474941" : "#252b29";
      ctx.fillRect(i%5 ? -1.3 : -3,-237,i%5 ? 2.6 : 6,i%5 ? 12 : 26);
      ctx.restore();
    }
    ctx.save(); ctx.translate(0,100);
    ctx.beginPath(); ctx.arc(0,0,54,0,tau); ctx.lineWidth=2; ctx.strokeStyle="#777667"; ctx.stroke();
    for (let i=0;i<12;i++) {
      ctx.rotate(tau/12); ctx.fillStyle="#68675a"; ctx.fillRect(-1.4,-49,2.8,8);
    }
    ctx.rotate(.9); ctx.fillStyle="#3e4950"; ctx.fillRect(-2,-44,4,51); ctx.restore();
    ctx.rotate(.77); ctx.fillStyle="#bc4c31";
    ctx.beginPath(); ctx.moveTo(0,-205); ctx.lineTo(4.2,47); ctx.lineTo(-4.2,47); ctx.closePath(); ctx.fill();
  });
  part(group,new THREE.CircleGeometry(.94,96),new THREE.MeshStandardMaterial({map:dial,roughness:.57}),0,0,.167);
  barrel(group,.064,.024,brass,0,0,.19);
  rim(group,.32,.044,nickel,0,1.19,-.025);
  turned(group,[[0,0],[.085,0],[.085,.13],[.16,.15],[.17,.31],[.14,.34],[0,.34]],brass,0,.97,.03);
  for (const y of [1.15,1.19,1.23]) turned(group,[[.17,0],[.174,.014],[.17,.021]],nickel,0,y,.03);
  rim(group,.73,.012,brass,0,0,-.167);
  return group;
}

export function letter() {
  const group = new THREE.Group();
  const paper=surface(0xe3d6b9,0,.86), fold=surface(0xece1cb,0,.79), shadow=surface(0xcabd9e,0,.9);
  box(group,2.83,1.79,.12,.055,paper,0,0,0);
  part(group,new THREE.ShapeGeometry(outline([[-1.38,-.84],[0,.16],[1.38,-.84]])),fold,0,0,.064);
  const flap=outline([[-1.39,.86],[1.39,.86],[.13,-.14],[0,-.20],[-.13,-.14]]);
  part(group,new THREE.ShapeGeometry(flap),shadow,0,-.025,.067);
  part(group,new THREE.ShapeGeometry(flap),fold,0,0,.074);
  const seal=[];
  for(let i=0;i<60;i++) {
    const angle=tau*i/60;
    const radius=.295+.019*Math.sin(angle*5+.4)+.012*Math.sin(angle*9);
    seal.push([Math.cos(angle)*radius,Math.sin(angle)*radius]);
  }
  const wax = surface(0x8b2d3d,.12,.37);
  part(group,new THREE.ExtrudeGeometry(outline(seal),{depth:.049,bevelSize:.025,bevelThickness:.025,bevelSegments:3}),wax,0,-.13,.09);
  rim(group,.206,.016,wax,0,-.13,.163);
  const star=[[0,.15],[.032,.038],[.115,0],[.032,-.033],[0,-.15],[-.032,-.033],[-.115,0],[-.032,.038]];
  part(group,new THREE.ShapeGeometry(outline(star)),surface(0xb25654,.16,.48),0,-.13,.166);
  return group;
}

export function pen() {
  const group = new THREE.Group();
  const lacquer=new THREE.MeshPhysicalMaterial({color:0x134640,roughness:.24,metalness:.19,clearcoat:.75});
  const brass=surface(0xc19a55,.82,.24), grip=surface(0x212527,.15,.37);
  turned(group,[[0,-1.65],[.125,-1.65],[.207,-1.53],[.216,-.40],[.184,-.37],[.182,.69],[.162,.86],[0,.86]],lacquer);
  turned(group,[[.215,-.49],[.217,-.47],[.217,-.415],[.212,-.40]],brass);
  turned(group,[[.179,.70],[.184,.72],[.184,.79],[.174,.80]],brass);
  turned(group,[[.167,.80],[.16,.89],[.124,1.12],[.143,1.16],[.127,1.21],[0,1.21]],grip);
  const clip=new THREE.CatmullRomCurve3([new THREE.Vector3(0,-1.51,.14),new THREE.Vector3(0,-1.47,.25),new THREE.Vector3(0,-1.08,.255),new THREE.Vector3(0,-.67,.23)]);
  part(group,new THREE.TubeGeometry(clip,20,.027,8,false),brass);
  // A curved sheet gives the nib a raised spine and two tapered shoulders.
  const sections=[[1.13,.105],[1.28,.15],[1.44,.173],[1.53,.136],[1.87,.009]];
  const vertices=[],indices=[];
  for(const [y,r] of sections) vertices.push(-r,y,.018, 0,y,.05+.33*r, r,y,.018);
  for(let row=0;row<sections.length-1;row++) for(let col=0;col<2;col++) {
    const a=row*3+col;
    indices.push(a,a+1,a+3,a+1,a+4,a+3);
  }
  const nib=new THREE.BufferGeometry();
  nib.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3)); nib.setIndex(indices); nib.computeVertexNormals();
  const nibGold=brass.clone(); nibGold.side=THREE.DoubleSide;
  part(group,nib,nibGold);
  barrel(group,.034,.009,grip,0,1.47,.109,24);
  const slit=new THREE.LineCurve3(new THREE.Vector3(0,1.47,.109),new THREE.Vector3(0,1.867,.055));
  part(group,new THREE.TubeGeometry(slit,1,.005,6,false),grip);
  return group;
}

export function clipboard() {
  const group=new THREE.Group();
  const backing=surface(0x8e583e,.05,.68), paper=surface(0xf2ecdf,0,.81), nickel=metal();
  box(group,1.94,2.70,.14,.105,backing,0,0,0);
  for(let i=0;i<3;i++) box(group,1.73,2.43,.024,.028,paper,.014*i,-.015*i,.082+i*.026);
  const chart=texture(320,420,ctx=>{
    ctx.fillStyle="#f2ecdf"; ctx.fillRect(0,0,320,420);
    ctx.fillStyle="#497875"; ctx.fillRect(31,44,10,31); ctx.fillRect(20.5,54.5,31,10);
    ctx.strokeStyle="#c2d3c6"; ctx.lineWidth=1.4;
    for(let x=24;x<300;x+=17){ctx.beginPath();ctx.moveTo(x,109);ctx.lineTo(x,272);ctx.stroke();}
    for(let y=110;y<274;y+=16){ctx.beginPath();ctx.moveTo(24,y);ctx.lineTo(296,y);ctx.stroke();}
    ctx.strokeStyle="#3f7772";ctx.lineWidth=4;ctx.lineJoin="round";ctx.beginPath();ctx.moveTo(25,205);
    for(const [x,y] of [[71,205],[84,197],[95,205],[124,205],[134,216],[146,153],[154,227],[164,205],[196,205],[211,187],[228,205],[296,205]]) {
      ctx.lineTo(x,y);
    }
    ctx.stroke();
  });
  part(group,new THREE.PlaneGeometry(1.62,2.14),new THREE.MeshStandardMaterial({map:chart,roughness:.83}),.022,-.04,.149);
  box(group,.96,.30,.09,.045,nickel,0,1.11,.20);
  box(group,.97,.068,.085,.025,surface(0x35464b,.21,.45),0,.982,.238);
  const arch=new THREE.CatmullRomCurve3([[-.25,1.20,.23],[-.19,1.37,.24],[0,1.42,.24],[.19,1.37,.24],[.25,1.20,.23]].map(p=>new THREE.Vector3(...p)));
  part(group,new THREE.TubeGeometry(arch,20,.032,8,false),nickel);
  for (const x of [-.35,.35]) barrel(group,.043,.027,nickel,x,1.14,-.081,20);
  return group;
}

export function die() {
  const group=new THREE.Group();
  // BoxGeometry orders faces in opposing pairs. Opposite faces of a die total seven.
  const pips=[[[0,0]], [[-1,1],[1,-1]], [[-1,1],[0,0],[1,-1]], [[-1,-1],[1,-1],[-1,1],[1,1]],
    [[-1,-1],[1,-1],[0,0],[-1,1],[1,1]], [[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]];
  const faces=[3,4,2,5,1,6].map(number=>{
    const map=texture(256,256,ctx=>{
      ctx.fillStyle="#2c4290";ctx.fillRect(0,0,256,256);
      for(const [x,y] of pips[number-1]) {
        const cx=128+x*63,cy=128+y*63;
        const shade=ctx.createRadialGradient(cx+4,cy+5,1,cx,cy,17);
        shade.addColorStop(0,"#fff2c9");shade.addColorStop(.73,"#e8dcb7");shade.addColorStop(.91,"#9d937e");shade.addColorStop(1,"#1a2859");
        ctx.fillStyle=shade;ctx.beginPath();ctx.arc(cx,cy,17,0,tau);ctx.fill();
      }
    });
    return new THREE.MeshPhysicalMaterial({map,roughness:.27,clearcoat:.56,metalness:.07});
  });
  box(group,1.58,1.58,1.58,.20,faces,0,0,0);
  return group;
}

export function motor() {
  const group=new THREE.Group();
  const steel=metal(), brass=surface(0xb18942,.76,.33), dark=surface(0x323635,.19,.43);
  // Model the can, gearbox and output spindle along the same shaft.
  const can=new THREE.Group();group.add(can);can.rotation.y=Math.PI/2;
  box(can,1.13,1.29,1.28,.23,steel,0,0,-.36);
  box(can,1.12,1.27,.17,.12,dark,0,0,-1.02);
  box(can,1.16,1.32,.47,.08,brass,0,0,.49);
  barrel(can,.38,.14,brass,0,0,.765);
  barrel(can,.15,.63,steel,0,0,1.13);
  for(const x of [-.36,.36]) {
    box(can,.115,.18,.27,.025,brass,x,0,-1.21);
    for(const y of [-.46,.46]) {
      barrel(can,.075,.035,steel,x,y,.738,24);
      box(can,.078,.018,.009,.004,dark,x,y,.76);
    }
  }
  for (const side of [-1,1]) {
    for(const z of [-.69,-.44,-.19]) box(can,.012,.43,.10,.024,dark,side*.566,0,z);
    box(can,.40,.012,.20,.032,dark,0,side*.648,-.58);
  }
  return group;
}
