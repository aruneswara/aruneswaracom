import * as THREE from "three";

// A shallow turned rim gives the scan a ground plane at the same scale as its shoes.
export function makeStage() {
  const stage = new THREE.Group();
  const section = [[0,-.075],[.89,-.075],[.995,-.047],[1,-.019],[.98,.002],[.92,.018],[0,.018]];
  const geometry = new THREE.LatheGeometry(section.map(([r,y]) => new THREE.Vector2(r,y)),160);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 surface;
      void main() {
        surface = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 surface;
      float ring(float r,float target,float width) {
        return 1.-smoothstep(width,width+fwidth(r),abs(r-target));
      }
      void main() {
        float r = length(surface.xz);
        float a = atan(surface.x,surface.z);
        float reflection = .5+.5*cos(a-.85);
        vec3 color = mix(vec3(.042,.073,.088),vec3(.16,.24,.27),r*r);
        if (surface.y < .002) {
          color = mix(vec3(.043,.065,.077),vec3(.48,.64,.66),pow(reflection,5.));
          color *= .45+.55*smoothstep(-.07,-.018,surface.y);
        } else {
          float ticks = smoothstep(.81,.98,cos(a*96.)) * smoothstep(.82,.84,r) * (1.-smoothstep(.88,.90,r));
          color += vec3(.24,.40,.43)*(ticks*.82 + ring(r,.916,.004)*.9 + ring(r,.81,.002)*.5);
          color *= .72+.28*smoothstep(.16,.56,length(surface.xz*vec2(1.,1.6)));
        }
        color += vec3(.17,.32,.34) * ring(r,.981,.004);
        gl_FragColor = vec4(color,1.);
      }`,
  });
  const disc = new THREE.Mesh(geometry,material);
  disc.rotation.x = .205;
  stage.position.y = -1.515;
  stage.add(disc);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.6,.61),new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st; void main(){vec2 p=(st-.5)*2.;float glow=max(0.,exp(-3.5*dot(p,p))-.03);gl_FragColor=vec4(.25,.54,.60,.27*glow);}`,
  }));
  pool.position.set(0,-.055,-1.9);
  pool.renderOrder = -1;
  stage.add(pool);
  return stage;
}

export function makeAir(time) {
  const count = 540;
  const positions = new Float32Array(count*3);
  for (let i=0;i<count;i++) {
    const u = (i*.618033989)%1, v = (i*.754877666)%1, w = (i*.569840291)%1;
    positions.set([(u-.5)*4.7, v*3.65-1.58, (w-.5)*2.1],i*3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{clock:time},
    vertexShader:`
      uniform float clock;
      varying float visibility;
      void main() {
        vec3 p=position;
        p.x+=.065*sin(clock*.22+position.y*4.);
        p.y+=.035*cos(clock*.31+position.z*7.);
        visibility=.09+.18*pow(.5+.5*sin(position.x*16.+position.z*24.),5.);
        gl_PointSize=1.+1.4*visibility;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying float visibility;
      void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.70,.86,.90,visibility*(1.-smoothstep(.2,1.,r)));}`,
  });
  return new THREE.Points(geometry,material);
}
