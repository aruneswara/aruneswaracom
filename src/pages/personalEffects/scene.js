import * as THREE from "three";
import { Body, Box, Cylinder, Plane, PointToPointConstraint, Quaternion, Vec3, World } from "cannon-es";
import { createObjects } from "./objects";
import { accents, makeLightField, makeSignature, makeSparks } from "./optics";

const placements = {
  ortho:     { desktop: [.48,.16], mobile: [.70,.11], rotation: [.61,-.49,-1.04], mass: 2.8, scale: 1.07 },
  ribbon:    { desktop: [.24,.81], mobile: [.23,.69], rotation: [-.28,-.47,-.30], mass: 1.1, scale: 1.04 },
  lyric:     { desktop: [.62,.48], mobile: [.72,.31], rotation: [.80,-.42,-.23], mass: 1.45, scale: 1.03 },
  sensor:    { desktop: [.79,.84], mobile: [.73,.91], rotation: [.49,-.30,.27], mass: 1.85, scale: .99 },
  stopwatch: { desktop: [.86,.46], mobile: [.72,.51], rotation: [.16,-.28,-.25], mass: .86, scale: 1.05 },
  letter:    { desktop: [.21,.19], mobile: [.27,.09], rotation: [.30,.13,.15], mass: .65, scale: 1.02 },
  pen:       { desktop: [.12,.49], mobile: [.73,.71], rotation: [.16,-.15,-.67], mass: .53, scale: 1.04 },
  clipboard: { desktop: [.50,.83], mobile: [.30,.89], rotation: [.24,-.22,-.16], mass: 1.15, scale: .96 },
  die:       { desktop: [.76,.15], mobile: [.24,.30], rotation: [.53,-.62,.12], mass: 1.05, scale: 1.03 },
  motor:     { desktop: [.36,.50], mobile: [.28,.49], rotation: [.48,-.55,-.30], mass: 1.35, scale: 1.03 },
};

function studioReflection(renderer) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x464b54);
  const card = new THREE.PlaneGeometry(1,1);
  const materials = [];
  function softbox(x,y,z,w,h,color,intensity) {
    const material = new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});
    material.color.multiplyScalar(intensity);
    materials.push(material);
    const panel = new THREE.Mesh(card,material);
    panel.position.set(x,y,z); panel.scale.set(w,h,1); panel.lookAt(0,0,0);
    studio.add(panel);
  }
  softbox(-4,3,4,3,7,0xfff6e5,5);
  softbox(5,0,2,.85,8,0xc7ddff,6);
  softbox(0,5,-2,8,3,0xeaf6ff,5);
  softbox(1,-4,3,6,1.4,0xffdab8,2.6);
  softbox(-3,-2,-4,3,6,0xe0eafa,2);
  softbox(3,2,-5,4,.65,0x899fff,5);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const result = pmrem.fromScene(studio,.035);
  pmrem.dispose(); card.dispose(); materials.forEach(material=>material.dispose());
  return result;
}

function addCollider(body, id, scale) {
  function block(w,h,d,x=0,y=0,z=0,angle=0) {
    const rotation = new Quaternion();
    rotation.setFromEuler(0,0,angle);
    body.addShape(new Box(new Vec3(w*scale/2,h*scale/2,d*scale/2)),new Vec3(x*scale,y*scale,z*scale),rotation);
  }
  function cylinder(radius,depth,offsetY=0,alongZ=true) {
    const rotation = new Quaternion();
    if (alongZ) rotation.setFromEuler(Math.PI/2,0,0);
    body.addShape(new Cylinder(radius*scale,radius*scale,depth*scale,32),new Vec3(0,offsetY*scale,0),rotation);
  }
  if (id === "lyric") {
    cylinder(1.75,.10);
  } else if (id === "ortho") {
    for (const angle of [.32,2.47]) {
      block(.50,1.85,.30, .5-Math.sin(angle)*.82, Math.cos(angle)*.82,0,angle);
      block(1.22,.50,.45, .5-Math.sin(angle)*1.56, Math.cos(angle)*1.56,0,angle);
    }
  } else if (id === "sensor") {
    block(2.8,1.47,.16);
    block(2.34,.99,.48,0,.1,.32);
  } else if (id === "ribbon") {
    block(2.25,1.92,.85);
  } else if (id === "stopwatch") {
    cylinder(1.03,.34);
    block(.45,.42,.18,0,1.24);
  } else if (id === "letter") {
    block(2.83,1.79,.15);
  } else if (id === "pen") {
    cylinder(.20,2.86,-.22,false);
    block(.21,.63,.10,0,1.50);
  } else if (id === "clipboard") {
    block(1.94,2.70,.25);
  } else if (id === "die") {
    block(1.58,1.58,1.58);
  } else if (id === "motor") {
    block(1.84,1.32,1.15,-.18);
    block(.72,.30,.30,1.08);
  }
}

function objectDiameter(model) {
  const vertex = new THREE.Vector3();
  let radiusSquared = 0;
  model.updateMatrixWorld(true);
  model.traverse(part => {
    const positions = part.geometry?.attributes.position;
    if (!positions) return;
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions,i).applyMatrix4(part.matrixWorld);
      radiusSquared = Math.max(radiusSquared,vertex.lengthSq());
    }
  });
  return 2*Math.sqrt(radiusSquared);
}

export function createScene(host, callbacks) {
  const renderer = new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:"high-performance"});
  renderer.setClearColor(0x000000,0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const canvas = renderer.domElement;
  host.appendChild(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34,1,.1,100);

  const reflection = studioReflection(renderer);
  scene.environment = reflection.texture;
  scene.environmentRotation.y = -.17;
  scene.environmentIntensity = 1.12;

  const key = new THREE.DirectionalLight(0xfff1de,2.1);
  key.position.set(-3.5,6.5,12);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.2,far:32});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.radius = 6;
  key.shadow.blurSamples = 6;
  key.shadow.bias = -.0002;
  key.shadow.normalBias = .022;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xd8e7ff,.78);
  fill.position.set(5,-2,4);
  scene.add(fill);
  const inspectionLight = new THREE.PointLight(0xffefe0,0,6);
  scene.add(inspectionLight);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(150,150),new THREE.ShadowMaterial({opacity:.22}));
  floor.position.z = -1.86;
  floor.receiveShadow = true;
  scene.add(floor);
  const field = makeLightField();
  const sparks = makeSparks();
  scene.add(field.mesh,sparks.mesh);

  const world = new World();
  world.defaultContactMaterial.restitution = .48;
  world.defaultContactMaterial.friction = .25;
  const models = createObjects();
  const objects = Object.entries(models).map(([id, model]) => {
    const {scale,mass} = placements[id];
    const mesh = new THREE.Group();
    mesh.userData.id = id;
    if (id === "ortho") model.position.x = .5;
    const diameter = objectDiameter(model);
    const signature = makeSignature(id);
    if (signature) model.add(signature);
    mesh.add(model);
    mesh.scale.setScalar(scale);
    scene.add(mesh);
    const body = new Body({mass,linearDamping:.55,angularDamping:.52});
    addCollider(body,id,scale);
    world.addBody(body);
    return {id,mesh,model,body,diameter,signature,cuff:model.getObjectByName("moving-cuff"),
      energy:0,strength:0,home:new Vec3(),detail:0,visibility:1,orientation:new THREE.Quaternion()};
  });
  const walls = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].map(normal => {
    const wall = new Body({mass:0,shape:new Plane()});
    wall.quaternion.setFromVectors(new Vec3(0,0,1), new Vec3(...normal));
    world.addBody(wall);
    return wall;
  });
  const handle = new Body({mass:0,collisionFilterMask:0});
  world.addBody(handle);
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const roots = objects.map(entry=>entry.mesh);
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width, height, w, h, portrait, topInset, usableHeight;
  let raf = 0, lastTime = 0, disposed = false;
  let drag = null, previous = null, hover = null;
  let moving = false;
  let inspected = null;
  let turning = null;
  let lastPush = 0;
  let elapsed = 0, lastTrail = 0, lastImpact = -10;
  const bodies = new Map(objects.map(entry=>[entry.body,entry]));
  const turn = new THREE.Quaternion();
  const turnEuler = new THREE.Euler(0, 0, 0, "YXZ");
  const lightAim = new THREE.Vector2();
  const warmWhite = new THREE.Color(0xfff4e5);
  function impact(event) {
    if (motion.matches || inspected || elapsed-lastImpact < .12) return;
    const speed = Math.abs(event.contact.getImpactVelocityAlongNormal());
    if (speed < 1.7) return;
    const entry = bodies.get(event.target);
    const offset = event.contact.bi === entry.body ? event.contact.ri : event.contact.rj;
    const point = entry.body.position.vadd(offset);
    entry.energy = Math.min(1.4,speed*.17);
    sparks.emit(point,accents[entry.id],20,Math.min(5,speed));
    field.pulse(point,entry.energy);
    lastImpact=elapsed;
  }
  for (const {body} of objects) body.addEventListener("collide",impact);

  function place() {
    release();
    elapsed=0; lastImpact=-10; lastTrail=0;
    field.reset(); sparks.reset();
    ndc.set(0,0); lightAim.set(0,0);
    objects.forEach(entry => {
      const {id,body,mesh,home,model,cuff} = entry;
      entry.energy=0; entry.strength=0;
      model.rotation.set(0,0,0); model.position.z=0;
      if (cuff) cuff.rotation.z=2.47;
      const config = placements[id];
      const [x,y] = config[portrait ? "mobile" : "desktop"];
      // Distribute the objects within the space between the icon controls.
      const screenY = (topInset+y*usableHeight)/height;
      body.position.set((x-.5)*w,(.5-screenY)*h,0);
      home.copy(body.position);
      body.quaternion.setFromEuler(...config.rotation);
      body.velocity.setZero(); body.angularVelocity.setZero();
      if (!motion.matches) body.angularVelocity.set(.035,-.06,.025);
      body.force.setZero(); body.torque.setZero();
      body.wakeUp(); body.aabbNeedsUpdate = true;
      mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion);
    });
    scene.updateMatrixWorld(true);
    previous = null;
    setHover(null);
    wake();
  }

  function resize() {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height || (width === rect.width && height === rect.height)) return;
    width = rect.width; height = rect.height;
    portrait = window.matchMedia("(max-aspect-ratio: 4/5)").matches;
    const aspect = width/height;
    topInset = width <= 610 ? 62 : 18;
    const bottomInset = width <= 610 ? 120 : 66;
    usableHeight = Math.max(1,height-topInset-bottomInset);
    const rowsHeight = portrait ? 14.8 : 8.7;
    h = Math.max((portrait ? 8.6 : 18.4)/aspect,rowsHeight*height/usableHeight);
    w = h*aspect;
    camera.aspect = aspect;
    camera.position.z = .5*h/Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, portrait ? 1.65 : 2));
    renderer.setSize(width,height,false);
    field.resize(w,h);
    walls[0].position.x = -.50*w;
    walls[1].position.x = .50*w;
    walls[2].position.y = -.50*h;
    walls[3].position.y = .50*h;
    walls[4].position.z = -1.86;
    walls[5].position.z = 2.95;
    walls.forEach(wall=>{wall.aabbNeedsUpdate = true;});
    place();
  }

  function wake() {
    if (!raf && !disposed && !document.hidden) {
      lastTime = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  function frame(now) {
    raf = 0;
    if (disposed || document.hidden) return;
    if (!moving && !drag && now-lastTime < 1000/30 && !motion.matches) {
      raf = requestAnimationFrame(frame);
      return;
    }
    const dt = Math.max(1/120,Math.min((now-lastTime)/1000,1/24));
    lastTime = now;
    const animationTime = motion.matches ? 0 : dt;
    elapsed += animationTime;
    for (const [index,{body,home,id}] of objects.entries()) {
      // A soft depth spring keeps released pieces suspended over the shadow plane.
      const phase = elapsed*.57+index*1.8;
      const drift = motion.matches || inspected || drag?.id === id ? 0 : .13;
      body.force.z += ((drift*Math.sin(phase)-body.position.z)*7-body.velocity.z*3)*body.mass;
      if (!motion.matches && !inspected && drag?.id !== id && now-lastPush > 1500) {
        body.force.x += (home.x+drift*Math.cos(phase)-body.position.x)*body.mass*.76;
        body.force.y += (home.y+drift*Math.sin(phase)-body.position.y)*body.mass*.76;
      }
    }
    world.step(1/90,dt,5);
    moving = false;
    const blend = motion.matches ? 1 : 1-Math.exp(-dt*9);
    for (const [index,entry] of objects.entries()) {
      const {id,body,mesh,model} = entry;
      const selected = entry === inspected;
      const visibility = inspected && !selected ? 0 : 1;
      entry.detail = THREE.MathUtils.lerp(entry.detail,Number(selected),blend);
      entry.visibility = THREE.MathUtils.lerp(entry.visibility,visibility,blend);
      mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion);
      const detailZ = 1.3;
      const depthScale = 1-detailZ/camera.position.z;
      mesh.position.x *= 1-entry.detail;
      mesh.position.y *= 1-entry.detail;
      mesh.position.z += (detailZ-mesh.position.z)*entry.detail;
      mesh.quaternion.slerp(entry.orientation,entry.detail);
      const extent = Math.min(w*(portrait ? .73 : .64), h*.72)*depthScale;
      const scale = THREE.MathUtils.lerp(placements[id].scale, extent/entry.diameter, entry.detail);
      mesh.scale.setScalar(scale * entry.visibility);
      mesh.visible = entry.visibility > .009;
      const phase = motion.matches ? 0 : Math.sin(elapsed*.63 + index*1.7);
      model.rotation.x = .05*phase; model.rotation.y = .074*phase;
      const held = drag?.id === id;
      const engaged = selected || held || hover === id;
      entry.energy *= Math.exp(-dt*2.3);
      const power = Math.min(1.5,(engaged ? .72 : .08)+(motion.matches ? 0 : entry.energy));
      entry.strength = THREE.MathUtils.lerp(entry.strength,power,blend);
      if (entry.signature) {
        entry.signature.material.uniforms.time.value = elapsed;
        entry.signature.material.uniforms.power.value = entry.strength;
      }
      if (!motion.matches) {
        if (id === "lyric") model.rotation.z += dt*(.17+entry.strength*.70);
        if (id === "ribbon") model.position.z = held ? -.15 : -.085*entry.energy;
        if (entry.cuff) entry.cuff.rotation.z = 2.47+Math.sin(elapsed*2.2)*(.05+.24*entry.strength);
      }
      moving ||= body.velocity.lengthSquared()+body.angularVelocity.lengthSquared() > .0008;
    }
    lightAim.lerp(ndc,blend);
    field.update(animationTime,lightAim);
    sparks.update(animationTime,renderer.getPixelRatio(),motion.matches);
    scene.environmentRotation.y = -.17 + lightAim.x*.32;
    scene.environmentRotation.x = lightAim.y*.10;
    const lit = inspected || objects.find(entry => entry.id === (drag?.id || hover));
    inspectionLight.intensity = lit ? 5+lit.strength*4 : 0;
    if (lit) {
      const {x,y,z} = lit.mesh.position;
      inspectionLight.color.setHex(accents[lit.id]).lerp(warmWhite,.63);
      inspectionLight.position.set(x-1.4+lightAim.x,y+1.5+lightAim.y,z+2.9);
    }
    renderer.render(scene,camera);
    if (drag || moving || !motion.matches) raf = requestAnimationFrame(frame);
  }

  function pointer(event) {
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX-bounds.left)/width, y = (event.clientY-bounds.top)/height;
    ndc.set(x*2-1,1-y*2);
    return new Vec3((x-.5)*w,(.5-y)*h,0);
  }
  function pick() {
    ray.setFromCamera(ndc,camera);
    const hit = ray.intersectObjects(roots,true)[0];
    if (!hit) return null;
    let root = hit.object;
    while (!root.userData.id && root.parent) root = root.parent;
    return {entry:objects.find(entry=>entry.mesh===root),point:new Vec3(hit.point.x,hit.point.y,hit.point.z)};
  }
  function setHover(id) {
    if (hover === id) return;
    hover = id;
    canvas.style.cursor = id ? "grab" : "auto";
    wake();
  }
  function move(event) {
    if (!event.isPrimary || (drag && event.pointerId !== drag.pointerId)) return;
    const point = pointer(event);
    if (previous && !motion.matches && elapsed-lastTrail > .042) {
      const dx=point.x-previous.x, dy=point.y-previous.y;
      if (dx*dx+dy*dy > .004) {
        const id=inspected?.id || drag?.id || hover;
        sparks.emit(point,accents[id] ?? 0x85dee7,id ? 8 : 4,id ? 1.3 : .55,-dx*.9,-dy*.9);
        lastTrail=elapsed;
      }
    }
    if (inspected) {
      if (turning && turning.id === event.pointerId) {
        rotate((event.clientX-turning.x)*.011,(event.clientY-turning.y)*.011);
        turning.x = event.clientX;
        turning.y = event.clientY;
      }
      previous=point;
      wake();
      return;
    }
    if (drag) {
      if (Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>4) drag.moved = true;
      if (drag.moved) {
        const z = drag.z+.65;
        const depthScale = 1-z/camera.position.z;
        handle.position.set(point.x*depthScale,point.y*depthScale,z);
      }
      wake();
    } else {
      setHover(pick()?.entry.id ?? null);
      if (previous && event.pointerType !== "touch") {
        const dx = point.x-previous.x, dy = point.y-previous.y, length = dx*dx+dy*dy;
        if (length > .0001) {
          for (const entry of objects) {
            const {body} = entry;
            const t = THREE.MathUtils.clamp(((body.position.x-previous.x)*dx+(body.position.y-previous.y)*dy)/length,0,1);
            const rx = previous.x+t*dx-body.position.x, ry = previous.y+t*dy-body.position.y;
            const reach = body.boundingRadius*.86;
            const amount = Math.max(0,1-Math.hypot(rx,ry)/reach);
            if (amount === 0) continue;
            const gain = Math.min(2.9,3.1/Math.sqrt(length))*amount*(motion.matches ? .55 : 1);
            body.applyImpulse(new Vec3(dx*gain,dy*gain,.06*amount),new Vec3(rx,ry,.38));
            entry.energy=Math.min(1.35,entry.energy+Math.sqrt(length)*amount);
            lastPush = performance.now();
            wake();
          }
        }
      }
    }
    previous = point;
  }
  function down(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const point = pointer(event);
    if (inspected) {
      inspected.energy=1;
      if (!motion.matches) field.pulse(point,.8);
      turning = {id:event.pointerId,x:event.clientX,y:event.clientY};
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = "grabbing";
      return;
    }
    const hit = pick();
    if (!motion.matches) {
      field.pulse(point,hit ? 1.1 : 1.5);
      sparks.emit(hit?.point || point,hit ? accents[hit.entry.id] : 0x93ede6,hit ? 26 : 38,hit ? 2.6 : 3.6);
    }
    if (!hit) {
      // A tap in the water sends a radial impulse through the floating pieces.
      for (const entry of objects) {
        const delta = entry.body.position.vsub(point);
        const distance = Math.max(.3,delta.length());
        const strength = Math.max(0,1-distance/6)*(motion.matches ? .5 : 2.4);
        entry.body.applyImpulse(new Vec3(delta.x/distance*strength,delta.y/distance*strength,.15*strength));
        entry.energy=Math.max(entry.energy,strength*.65);
      }
      lastPush=performance.now();
      wake();
      return;
    }
    hit.entry.energy=1;
    const {body} = hit.entry;
    handle.position.copy(hit.point);
    const joint = new PointToPointConstraint(body,body.pointToLocalFrame(hit.point),handle,new Vec3(),70*body.mass);
    world.addConstraint(joint);
    drag = {joint,id:hit.entry.id,x:event.clientX,y:event.clientY,z:hit.point.z,pointerId:event.pointerId,moved:false};
    canvas.setPointerCapture(event.pointerId);
    host.dataset.dragging = "";
    canvas.style.cursor = "grabbing";
    wake();
  }
  function release(event) {
    if (turning && (!event || event.pointerId === turning.id)) {
      const {id} = turning;
      turning = null;
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
      canvas.style.cursor = inspected ? "grab" : "auto";
    }
    if (!drag || (event?.pointerId != null && event.pointerId !== drag.pointerId)) return;
    const {joint,id,moved,pointerId} = drag;
    drag = null;
    delete host.dataset.dragging;
    world.removeConstraint(joint);
    lastPush = performance.now();
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    canvas.style.cursor = hover ? "grab" : "auto";
    if (moved && event?.type === "pointerup" && !motion.matches) {
      const entry=objects.find(object=>object.id===id);
      entry.energy=1.3;
      field.pulse(entry.body.position,1.15);
      sparks.emit(entry.body.position,accents[id],28,3.1);
    }
    if (event?.type === "pointerup" && !moved) callbacks.inspect(id);
    previous = null;
    wake();
  }
  function leave() { if (!drag && !inspected) { previous = null; setHover(null); } }
  function rotate(yaw,pitch) {
    if (!inspected) return;
    turnEuler.set(pitch,yaw,0);
    inspected.orientation.premultiply(turn.setFromEuler(turnEuler)).normalize();
    wake();
  }
  function focus(id) {
    release();
    inspected = objects.find(entry=>entry.id===id);
    if (inspected) {
      inspected.orientation.setFromEuler(new THREE.Euler(...placements[id].rotation));
      inspected.energy=1;
      if (!motion.matches) field.pulse(inspected.body.position,.9);
    }
    setHover(null);
    canvas.style.cursor = inspected ? "grab" : "auto";
    previous = null;
    wake();
  }
  function contextLost(event) {
    event.preventDefault();
    dispose();
    callbacks.unavailable();
  }
  const observer = new ResizeObserver(resize);
  const listeners = {pointermove:move,pointerdown:down,pointerup:release,pointercancel:release,lostpointercapture:release,pointerleave:leave,webglcontextlost:contextLost};
  for (const [name,fn] of Object.entries(listeners)) canvas.addEventListener(name,fn);
  observer.observe(host);
  document.addEventListener("visibilitychange",wake);
  motion.addEventListener("change",wake);
  resize();

  function dispose() {
    if (disposed) return;
    disposed = true;
    release();
    cancelAnimationFrame(raf); observer.disconnect();
    document.removeEventListener("visibilitychange",wake);
    motion.removeEventListener("change",wake);
    for (const {body} of objects) body.removeEventListener("collide",impact);
    for (const [name,fn] of Object.entries(listeners)) canvas.removeEventListener(name,fn);
    const resources = new Set();
    scene.traverse(node => {
      if (!node.isMesh && !node.isPoints) return;
      resources.add(node.geometry);
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const mat of materials) {
        resources.add(mat);
        for (const value of Object.values(mat)) if (value?.isTexture) resources.add(value);
      }
    });
    resources.forEach(resource=>resource.dispose());
    reflection.dispose(); key.shadow.dispose(); renderer.dispose();
    canvas.remove();
  }
  return {reset:place,focus,rotate,dispose};
}
