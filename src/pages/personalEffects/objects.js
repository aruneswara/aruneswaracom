import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const tau = Math.PI * 2;
const surface = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
const metal = () => new THREE.MeshPhysicalMaterial({color:0xd2d8dc, metalness:1, roughness:.235, anisotropy:.36});

function part(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function box(parent, w, h, d, radius, material, x, y, z) {
  return part(parent, new RoundedBoxGeometry(w, h, d, 3, radius), material, x, y, z);
}
function barrel(parent, r, depth, material, x, y, z, sides = 64) {
  const geometry = new THREE.CylinderGeometry(r, r, depth, sides);
  geometry.rotateX(Math.PI / 2);
  return part(parent, geometry, material, x, y, z);
}
function rim(parent, r, tube, material, x, y, z) {
  return part(parent, new THREE.TorusGeometry(r, tube, 12, 80), material, x, y, z);
}
function texture(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function decal(parent, w, h, x, y, z, map) {
  const material = new THREE.MeshStandardMaterial({
    map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    metalness: .05, roughness: .5,
  });
  const mesh = part(parent, new THREE.PlaneGeometry(w, h), material, x, y, z);
  mesh.castShadow = false;
  return mesh;
}
function roundedOutline(w, h, r) {
  const s = new THREE.Shape();
  const x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

function keycap() {
  const group = new THREE.Group();
  const enamel = new THREE.MeshPhysicalMaterial({color: 0xd63b18, metalness: .09, roughness: .38, clearcoat: .18, clearcoatRoughness: .25});
  const rings = [
    [2.32, 1.99, -.45, .16], [2.38, 2.05, -.39, .18], [2.38, 2.05, -.28, .18],
    [2.00, 1.68, .36, .21], [1.94, 1.62, .43, .22], [1.83, 1.51, .465, .20],
  ];
  const points = [], indices = [];
  const samples = 12;
  const n = 4*(samples+1);
  for (const [w, h, z, r] of rings) {
    // Sample identical corners on each tier so the tapered sidewalls line up.
    for (let corner=0; corner<4; corner++) {
      const cx=(corner<2 ? 1 : -1)*(w/2-r);
      const cy=(corner===1 || corner===2 ? 1 : -1)*(h/2-r);
      for (let i=0;i<=samples;i++) {
        const a=(corner-1+i/samples)*Math.PI/2;
        points.push(cx+r*Math.cos(a),cy+r*Math.sin(a),z);
      }
    }
  }
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * n + i, b = j * n + (i + 1) % n;
      indices.push(a, b, a + n, b, b + n, a + n);
    }
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  shell.setIndex(indices); shell.computeVertexNormals();
  part(group, shell, enamel);
  part(group, new THREE.ShapeGeometry(roundedOutline(1.83, 1.51, .2)), enamel, 0, 0, .465);
  const base = new THREE.ShapeGeometry(roundedOutline(2.32, 1.99, .16));
  base.rotateY(Math.PI);
  part(group, base, surface(0x8a2c1a, .05, .58), 0, 0, -.45);
  const underside = surface(0x8b301c, .05, .54);
  const socket = surface(0x4c231b, .06, .54);
  for (const side of [-1,1]) {
    box(group,2.14,.08,.12,.025,underside,0,side*.83,-.50);
    box(group,.08,1.62,.12,.025,underside,side*.99,0,-.50);
    const rib = box(group,1.70,.04,.085,.016,underside,0,0,-.49);
    rib.rotation.z = side*.62;
  }
  barrel(group,.225,.18,underside,0,0,-.57);
  box(group,.28,.082,.016,.012,socket,0,0,-.663);
  box(group,.082,.28,.016,.012,socket,0,0,-.663);
  decal(group, 1.69, 1.40, 0, 0, .469, texture(620, 510, ctx => {
    ctx.fillStyle = "#fff1d7";
    ctx.font = '500 236px "Arial", sans-serif'; ctx.fillText("⌘", 36, 275);
    ctx.font = "600 43px sans-serif"; ctx.fillText("command", 45, 447);
    ctx.font = "bold 21px monospace"; ctx.textAlign = "right"; ctx.fillText("RIBBON", 572, 67);
  }));
  return group;
}

function record() {
  const group = new THREE.Group();
  const r = 1.75, hole = .067;
  const map = texture(1024, 1024, (ctx, w) => {
    const c = w / 2;
    ctx.fillStyle = "#222226"; ctx.fillRect(0, 0, w, w);
    ctx.translate(c, c);
    const sheen = ctx.createConicGradient(-.35, 0, 0);
    for (const [stop, color] of [[0,"#29292c"],[.13,"#909297"],[.22,"#27272b"],[.39,"#111216"],[.58,"#727278"],[.71,"#242528"],[.94,"#121317"],[1,"#29292c"]]) sheen.addColorStop(stop, color);
    ctx.fillStyle = sheen; ctx.fillRect(-c,-c,w,w);
    for (let i = 154; i < 506; i += 2.05) {
      ctx.beginPath(); ctx.arc(0, 0, i, 0, tau); ctx.lineWidth = i % 54 < 3 ? 2.8 : .8;
      ctx.strokeStyle = i % 54 < 3 ? "#141418" : "rgba(193,193,200,.26)"; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0,0,154,0,tau); ctx.fillStyle = "#f1dfbc"; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(0,0,153,0,tau); ctx.clip();
    ctx.fillStyle = "#ed6737"; ctx.fillRect(-155,29,310,126);
    ctx.fillStyle = "#201c19"; ctx.textAlign = "center";
    ctx.font = "bold 32px sans-serif"; ctx.fillText("LYRIC LEARNER", 0,-57);
    ctx.font = "bold 13px monospace"; ctx.fillText("MARKOV SERIES", 0,-32);
    ctx.fillText("33 ⅓ RPM     SIDE A",0,76);
    ctx.restore();
  });
  // The groove tangent changes around the spindle. Encode it in UV space so the
  // highlight sweeps across the record as the viewer turns it under the softbox.
  const grooveDirection = texture(256,256,(ctx,w,h) => {
    const pixels = ctx.createImageData(w,h);
    for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
      const u = (x+.5)/w-.5, v = .5-(y+.5)/h;
      const radius = Math.hypot(u,v), i = 4*(y*w+x);
      pixels.data[i] = 127.5*(1-v/radius);
      pixels.data[i+1] = 127.5*(1+u/radius);
      pixels.data[i+2] = radius > .153 ? 255 : 0;
      pixels.data[i+3] = 255;
    }
    ctx.putImageData(pixels,0,0);
  });
  grooveDirection.colorSpace = THREE.NoColorSpace;
  const face = new THREE.MeshPhysicalMaterial({map, metalness: .49, roughness: .31, clearcoat: .42, clearcoatRoughness: .22, anisotropy:.85, anisotropyMap:grooveDirection, iridescence:.14, iridescenceIOR:1.35});
  // Planar UVs keep the printed label and individual grooves concentric with the spindle hole.
  const disc = new THREE.RingGeometry(hole, r, 160);
  const pos = disc.attributes.position, uv = disc.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 + pos.getX(i) / (r * 2), .5 + pos.getY(i) / (r * 2));
  part(group, disc, face, 0, 0, .045);
  const back = part(group, disc, face, 0, 0, -.045);
  back.rotation.y = Math.PI;
  const reverseLabel = decal(group,.55,.11,0,-.25,-.048,texture(240,48,ctx => {
    ctx.fillStyle = "#ed6737"; ctx.fillRect(0,0,240,48);
    ctx.fillStyle = "#201c19"; ctx.textAlign = "center"; ctx.font = "bold 23px monospace";
    ctx.fillText("33 ⅓ RPM   SIDE B",120,30);
  }));
  reverseLabel.rotation.y = Math.PI;
  rim(group, r - .024, .041, surface(0x222226,.38,.27), 0, 0, 0);
  rim(group, hole, .014, surface(0xc6b79c,.3,.36), 0, 0, .026);
  return group;
}

function sensor() {
  const group = new THREE.Group();
  const nickel = metal(), black = surface(0x25292b,.25,.55), gold = surface(0xc7a262,.74,.29);
  box(group, 2.8, 1.47, .14, .11, surface(0x214d46,.34,.46), 0, 0, 0);
  const print = texture(900,420, ctx => {
    ctx.strokeStyle = "#719182"; ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      const x = 120 + 19 * i;
      ctx.beginPath(); ctx.moveTo(x,92); ctx.lineTo(x,221+i*3); ctx.lineTo(x+58,279+i*3); ctx.lineTo(590+i*17,279+i*3); ctx.lineTo(635+i*17,325+i*3); ctx.stroke();
    }
    ctx.fillStyle = "#e5e7d6"; ctx.font = "bold 24px monospace"; ctx.fillText("BIOPROTECT", 51,368);
    ctx.font = "18px monospace"; ctx.fillText("TRIG    ECHO", 655,369);
  });
  decal(group,2.64,1.32,0,0,.076,print);
  const grille = texture(256, 256, (ctx,w,h) => {
    ctx.fillStyle = "#363d3e"; ctx.fillRect(0,0,w,h);
    for (let y = -8; y < h+8; y += 9) for (let x = -8; x < w+8; x += 9) {
      const xx = x + (y % 2 ? 4.5 : 0);
      ctx.fillStyle = "#a9afae"; ctx.beginPath(); ctx.arc(xx,y,3.7,0,tau); ctx.fill();
      ctx.fillStyle = "#202526"; ctx.beginPath(); ctx.arc(xx,y+1,2.9,0,tau); ctx.fill();
    }
  });
  const meshFace = new THREE.MeshStandardMaterial({map:grille,metalness:.65,roughness:.46});
  for (const x of [-.68,.68]) {
    barrel(group,.493,.46,nickel,x,.10,.31);
    barrel(group,.452,.025,black,x,.10,.549);
    part(group,new THREE.CircleGeometry(.405,64),meshFace,x,.10,.567);
    rim(group,.46,.037,nickel,x,.10,.56);
    rim(group,.408,.016,black,x,.10,.569);
  }
  for (const x of [-1.24,1.24]) for (const y of [-.57,.57]) {
    barrel(group,.065,.015,gold,x,y,.079,20);
    barrel(group,.035,.016,black,x,y,.085,16);
  }
  box(group,.72,.21,.16,.026,black,.06,-.61,.13);
  for (let i = 0; i < 4; i++) box(group,.063,.43,.063,.012,gold,(i-1.5)*.17+.06,-.85,.12);
  box(group,.26,.34,.07,.014,black,0,.13,.118);
  for (const side of [-1,1]) for (let i=0;i<4;i++) {
    box(group,.068,.028,.034,.006,nickel,side*.151,.019+i*.073,.105);
  }
  for (const x of [-.45,.45,.65]) {
    box(group,.108,.052,.047,.005,nickel,x,-.50,.10);
    box(group,.062,.055,.049,.005,surface(0x996b42,.12,.44),x,-.50,.107);
  }
  for (const x of [-1.08,1.08]) box(group,.17,.07,.075,.012,gold,x,-.39,.102);
  const reverse = decal(group,2.64,1.32,0,0,-.074,texture(800,400,ctx => {
    ctx.lineWidth=3; ctx.strokeStyle="#508379";
    for (let i=0; i<12; i++) {
      ctx.beginPath(); ctx.moveTo(46,62+i*12); ctx.lineTo(230+i*9,62+i*12);
      ctx.lineTo(285+i*9,117+i*12); ctx.lineTo(685-i*8,117+i*12); ctx.stroke();
    }
    ctx.fillStyle="#e0dfcd"; ctx.font="24px monospace"; ctx.fillText("BIOPROTECT  /  ARRAY",45,345);
  }));
  reverse.rotation.y = Math.PI;
  for (const x of [-.78,-.58,.58,.78,-.25,-.085,.085,.25]) {
    const y = Math.abs(x) > .3 ? .12 : -.61;
    barrel(group,.068,.025,gold,x,y,-.085,16);
    barrel(group,.043,.043,nickel,x,y,-.102,12);
  }
  return group;
}

function hinge() {
  const group = new THREE.Group();
  const alloy = metal(), rubber = surface(0x303335,.07,.67), dark = surface(0x4c5252,.82,.35);
  const fastener = surface(0xadb4b5,.98,.18);
  function screw(parent, r, x, y, z) {
    barrel(parent,r,.065,fastener,x,y,z);
    barrel(parent,r*.39,.004,dark,x,y,z+.035,6);
  }
  for (const [angle,z] of [[.32,-.095],[2.47,.095]]) {
    const arm = new THREE.Group(); group.add(arm); arm.rotation.z = angle;
    const shape = roundedOutline(.48,1.85,.23);
    const slot = new THREE.Path(); slot.absellipse(0,.05,.091,.43,0,tau,true);
    shape.holes.push(slot);
    const rail = new THREE.ExtrudeGeometry(shape,{depth:.115,bevelThickness:.035,bevelSize:.031,bevelSegments:4,curveSegments:24});
    part(arm,rail,alloy,0,.82,z);
    // Molded open cuff, formed in section and extruded along the arm.
    const cuff = new THREE.Shape();
    cuff.absarc(0,0,.61,-Math.PI*.15,Math.PI*1.15,false);
    cuff.absarc(0,0,.49,Math.PI*1.15,-Math.PI*.15,true); cuff.closePath();
    const band = new THREE.ExtrudeGeometry(cuff,{depth:.40,bevelThickness:.034,bevelSize:.026,bevelSegments:3,curveSegments:30});
    band.scale(1,.66,1); band.rotateX(Math.PI/2);
    part(arm,band,rubber,0,1.73,z-.27);
    for (const offset of [.075,.19,.305]) {
      const ridge = new THREE.CatmullRomCurve3(Array.from({length:25},(_,i) => {
        const a = (-.15 + i/24*1.3)*Math.PI;
        return new THREE.Vector3(.62*Math.cos(a),1.73-offset,z-.27+.415*Math.sin(a));
      }));
      part(arm,new THREE.TubeGeometry(ridge,28,.017,6,false),rubber);
    }
    screw(arm,.105,0,1.38,z+.165);
  }
  barrel(group,.44,.37,dark,0,0,.10);
  barrel(group,.397,.12,alloy,0,0,.329);
  rim(group,.322,.017,dark,0,0,.394);
  screw(group,.17,0,0,.40);
  for (let i=0;i<12;i++) {
    const a=i*tau/12;
    const tick=box(group,.017,.045,.006,.002,dark,Math.sin(a)*.283,Math.cos(a)*.283,.393);
    tick.rotation.z=-a;
  }
  return group;
}

export function createObjects() {
  return {ortho:hinge(), ribbon:keycap(), lyric:record(), sensor:sensor()};
}
