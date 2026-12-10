import * as THREE from "three";
import { loadCloud } from "./loadCloud";
import { vertexShader, fragmentShader } from "./particles";

const FULL_HEIGHT = 3.46;
const DETAIL_HEIGHT = 1.36;
const FULL_CENTER = -.015;
const DETAIL_CENTER = .93;
const STROKES = 8;

function makeStage() {
  const vertices = [];
  function edge(a, b, radius, y) {
    vertices.push(Math.cos(a)*radius, y+Math.sin(a)*radius*.11, -1,
                  Math.cos(b)*radius, y+Math.sin(b)*radius*.11, -1);
  }
  for (let i = 0; i < 240; i++) {
    const a = i*Math.PI/120;
    edge(a, a+Math.PI/120, .78, -1.50);
    if (i%3 === 0) edge(a, a+.012, .82, -1.50);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: 0x789599, transparent: true, opacity: .30, depthWrite: false,
  }));
}

function makePoints({view, count}, uniforms) {
  const positions = new Float32Array(count*3);
  const normals = new Int8Array(count*3);
  const colors = new Uint8Array(count*3);
  const seeds = new Uint8Array(count*3);
  let random = 98132;
  for (let i = 0; i < count; i++) {
    const start = i*12;
    for (let axis = 0; axis < 3; axis++) {
      const n = i*3+axis;
      positions[n] = view.getInt16(start+axis*2, true) / (16*330);
      normals[n] = view.getInt8(start+6+axis);
      colors[n] = view.getUint8(start+9+axis);
      random = (Math.imul(random, 1664525)+1013904223) >>> 0;
      seeds[n] = random >>> 24;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("grainNormal", new THREE.BufferAttribute(normals, 3, true));
  geometry.setAttribute("pigment", new THREE.BufferAttribute(colors, 3, true));
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 3, true));
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, depthWrite: true, alphaToCoverage: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export function createPortrait(host, { ready, unavailable }) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
  const canvas = renderer.domElement;
  host.appendChild(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,20);
  camera.position.z = 5;
  const model = new THREE.Group();
  model.rotation.y = -.17;
  const stage = makeStage();
  scene.add(stage, model);

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const abort = new AbortController();
  const brushes = Array.from({length: STROKES}, () => new THREE.Vector4());
  const gestures = Array.from({length: STROKES}, () => new THREE.Vector3(0,0,10));
  const uniforms = {
    brushes: { value: brushes }, gestures: { value: gestures },
    grainSize: { value: .0108 }, pixelScale: { value: 240 }, pixelRatio: { value: 1 },
  };
  let count = 0, disposed = false, frameId = 0, previousTime = 0;
  let width = 1, height = 1, viewHeight = FULL_HEIGHT, center = FULL_CENTER;
  let zoomed = false, rotating = !reduced.matches;
  let hand = null, cursor = null, nextStroke = 0, lastStamp = -Infinity;

  function project() {
    const halfHeight = viewHeight/2;
    const halfWidth = halfHeight*width/height;
    Object.assign(camera, { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight });
    camera.position.y = center;
    camera.updateProjectionMatrix();
    uniforms.pixelScale.value = renderer.getPixelRatio()*height/viewHeight;
  }

  function wake() {
    if (disposed || document.hidden || frameId) return;
    previousTime = performance.now();
    frameId = requestAnimationFrame(draw);
  }

  function resize() {
    const bounds = host.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    const ratio = Math.min(window.devicePixelRatio || 1, width < 600 ? 1.6 : 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    uniforms.pixelRatio.value = ratio;
    project();
    wake();
  }

  function stamp(now, dx = 0, dy = 0) {
    if (!cursor || now-lastStamp < 60) return;
    const x = cursor.x*viewHeight/height;
    const y = center+cursor.y*viewHeight/height;
    if (Math.abs(x) > .90 || Math.abs(y) > 1.75) return;
    const speed = Math.hypot(dx,dy);
    const strength = (hand !== null ? 1.5 : .83) + Math.min(.65, speed/40);
    brushes[nextStroke].set(x, y, model.rotation.y, strength*(reduced.matches ? .65 : 1));
    gestures[nextStroke].set(dx/Math.max(speed,10), dy/Math.max(speed,10), 0);
    lastStamp = now;
    nextStroke = (nextStroke+1)%STROKES;
  }

  function draw(now) {
    frameId = 0;
    if (disposed || document.hidden) return;
    const dt = Math.min(.085, Math.max(0,(now-previousTime)/1000));
    previousTime = now;
    if (rotating && hand === null) model.rotation.y += dt*.235;
    if (hand !== null && now-lastStamp >= 135) stamp(now);
    let disturbed = false;
    for (const stroke of gestures) {
      stroke.z += dt;
      disturbed ||= stroke.z < 3.2;
    }
    const targetHeight = zoomed ? DETAIL_HEIGHT : FULL_HEIGHT;
    const targetCenter = zoomed ? DETAIL_CENTER : FULL_CENTER;
    const transitioning = Math.abs(targetHeight-viewHeight) > .001;
    if (transitioning) {
      const t = reduced.matches ? 1 : 1-Math.exp(-dt*7);
      viewHeight = THREE.MathUtils.lerp(viewHeight,targetHeight,t);
      center = THREE.MathUtils.lerp(center,targetCenter,t);
      project();
    }
    renderer.render(scene,camera);
    if ((count && rotating) || transitioning || disturbed || hand !== null) frameId = requestAnimationFrame(draw);
  }

  function updateCursor(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX-rect.left-width/2, y: height/2-(event.clientY-rect.top) };
  }

  function move(event) {
    if (!event.isPrimary || (hand !== null && hand !== event.pointerId)) return;
    const point = updateCursor(event);
    const dx = cursor ? point.x-cursor.x : 0;
    const dy = cursor ? point.y-cursor.y : 0;
    cursor = point;
    if (hand !== null) model.rotation.y += dx*.009;
    stamp(performance.now(), dx, dy);
    wake();
  }

  function down(event) {
    if (!event.isPrimary || event.button !== 0) return;
    hand = event.pointerId;
    cursor = updateCursor(event);
    canvas.setPointerCapture(hand);
    canvas.classList.add("is-turning");
    stamp(performance.now());
    wake();
  }

  function release(event) {
    if (hand === null || event.pointerId !== hand) return;
    const id = hand;
    hand = null;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    canvas.classList.remove("is-turning");
    cursor = null;
  }
  function leave() { if (hand === null) cursor = null; }

  function dispose() {
    if (disposed) return;
    disposed = true;
    abort.abort();
    cancelAnimationFrame(frameId);
    observer.disconnect();
    document.removeEventListener("visibilitychange",wake);
    for (const [type, fn] of Object.entries(events)) canvas.removeEventListener(type,fn);
    scene.traverse(object => {
      object.geometry?.dispose();
      object.material?.dispose();
    });
    renderer.dispose();
    canvas.remove();
  }
  function fail() {
    if (disposed) return;
    dispose();
    unavailable();
  }
  const events = {
    pointermove: move, pointerdown: down, pointerup: release, pointercancel: release,
    lostpointercapture: release, pointerleave: leave, webglcontextlost: fail,
  };
  for (const [type, fn] of Object.entries(events)) canvas.addEventListener(type,fn);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  document.addEventListener("visibilitychange",wake);
  resize();

  async function addLayer(name) {
    const layer = await loadCloud(name,abort.signal);
    if (disposed) return;
    model.add(makePoints(layer,uniforms));
    count += layer.count;
    uniforms.grainSize.value = name === "detail" ? .0092 : .0159;
    renderer.render(scene,camera);
    ready(count);
    wake();
  }
  addLayer("base").then(() => {
    if (!disposed && width >= 600 && !navigator.connection?.saveData) {
      addLayer("detail").catch(() => {}); // The first layer already covers the full figure.
    }
  }).catch(fail);
  return {
    dispose,
    setRotation(value) { rotating = value; wake(); },
    setDetail(value) { zoomed = value; wake(); },
    turn(angle) { model.rotation.y += angle; wake(); },
  };
}
