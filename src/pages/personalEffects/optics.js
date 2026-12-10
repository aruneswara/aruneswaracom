import * as THREE from "three";

export const accents = {
  ortho:0xffba69, ribbon:0xff7141, lyric:0xadadff, sensor:0x75ffe2,
  stopwatch:0xf1d398, letter:0xef9c91, pen:0x84d7b6, clipboard:0xa9dfd0, die:0xb4c2ff, motor:0xf3c876,
};
const tau = Math.PI*2;

// A sheet behind the shadow catcher catches ripples in the light. Pointer impulses
// use the same world coordinates as the rigid bodies, including after a resize.
export function makeLightField() {
  const waves = Array.from({length:6},() => new THREE.Vector4(0,0,-20,0));
  const uniforms = {
    time:{value:0}, span:{value:new THREE.Vector2(15,9)}, aim:{value:new THREE.Vector2()}, waves:{value:waves},
  };
  const material = new THREE.ShaderMaterial({
    uniforms, depthWrite:false,
    vertexShader:`
      varying vec2 pos;
      void main() {
        vec4 world = modelMatrix * vec4(position,1.);
        pos = world.xy;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader:`
      uniform float time;
      uniform vec2 span, aim;
      uniform vec4 waves[6];
      varying vec2 pos;
      void main() {
        vec2 st = pos/span;
        vec2 p = pos - aim*.22;
        float t=time*.17;
        vec3 dark=vec3(.017,.028,.045);
        vec3 color=dark+vec3(.036,.082,.095)*exp(-3.*length(st-vec2(-.18,.20)));
        color+=vec3(.076,.034,.026)*exp(-4.2*length(st-vec2(-.23,-.28)));
        // Fold the illuminated bands around an asymmetric, slowly shifting trough.
        float trough=p.y+.36*p.x+.95*sin(.55*p.x+t)+.31*sin(.96*p.x-.7*t);
        float phase=3.1*trough+.63*sin(p.x*.62-p.y*.48);
        float crest=.5+.5*cos(phase);
        float envelope=exp(-.105*trough*trough)*(.60+.40*sin(p.x*.48+t));
        vec3 silk=mix(vec3(.22,.43,.53),vec3(.34,.29,.46),smoothstep(-2.,5.,p.x));
        color+=silk*envelope*(.064+.14*pow(crest,5.)+.19*pow(crest,75.));
        float energy=0.;
        for(int i=0;i<6;i++) {
          float age=time-waves[i].z;
          float radius=length(pos-waves[i].xy);
          float d=radius-age*3.4;
          float packet=exp(-3.*d*d)*clamp(1.-age/2.2,0.,1.)*waves[i].w;
          energy+=packet*(.18+.82*pow(.5+.5*cos(d*14.),4.));
        }
        color+=energy*vec3(.16,.52,.59);
        color*=1.-.41*smoothstep(.19,.83,length(st*vec2(1.,.87)));
        float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
        gl_FragColor=vec4(color+(grain-.5)*.012,1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1,1),material);
  mesh.position.z = -1.92;
  mesh.renderOrder = -2;
  let cursor = 0;
  return {
    mesh,
    reset() {
      uniforms.time.value=0;
      for (const wave of waves) wave.set(0,0,-20,0);
    },
    resize(w,h) { mesh.scale.set(w*1.65,h*1.65,1); uniforms.span.value.set(w,h); },
    pulse(point,strength) {
      waves[cursor].set(point.x,point.y,uniforms.time.value,strength);
      cursor=(cursor+1)%waves.length;
    },
    update(dt,aim) { uniforms.time.value+=dt; uniforms.aim.value.copy(aim); },
  };
}

// Each strip is built in the object's local frame. Its light can pass behind the
// solid and come back into view as the viewer turns the object over.
export function makeSignature(id) {
  const bands = {ortho:5,ribbon:5,lyric:7,sensor:10}[id];
  if (!bands) return null;
  const steps=180, positions=[], indices=[];
  for (let band=0;band<bands;band++) {
    const start=positions.length/3;
    for (let i=0;i<=steps;i++) {
      positions.push(i/steps,-1,band, i/steps,1,band);
      if (i<steps) {
        const a=start+i*2;
        indices.push(a,a+2,a+1,a+1,a+2,a+3);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    defines:{[id.toUpperCase()]:1}, uniforms:{time:{value:0},power:{value:0},color:{value:new THREE.Color(accents[id])}},
    side:THREE.DoubleSide, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float time, power;
      varying float light, edge, hue;
      const float tau=6.2831853;
      void main() {
        float u=position.x, side=position.y, band=position.z;
        float a=u*tau;
        vec2 axis=vec2(cos(a),sin(a));
        float width=.014+power*.008;
        edge=side; hue=0.; vec3 p=vec3(0.);
        #ifdef ORTHO
          float start=band*1.83+time*.38;
          float ang=start+u*(1.75+.30*band);
          float r=.66+.20*band+side*width;
          p=vec3(vec2(cos(ang),sin(ang))*r,.06+band*.04);
          light=sin(u*3.14159)*(.60+.39*pow(.5+.5*cos(u*113.),6.));
        #endif
        #ifdef RIBBON
          float travel=fract(band/5.+time*.32);
          vec2 rounded=axis/pow(pow(abs(axis.x),6.)+pow(abs(axis.y),6.),1./6.);
          p=vec3(rounded*vec2(1.23,1.06)*(1.+travel*(.30+.22*power)+side*width),-.37-travel*.75);
          light=sin(travel*3.14159)*(.53+.38*cos(a-time));
        #endif
        #ifdef LYRIC
          float beat=sin(a*9.+time*2.1)+.55*sin(a*16.-time*1.6)+.32*cos(a*29.+time);
          float amplitude=.044+.080*power;
          float r=1.80+.046*band+beat*amplitude*(.4+.10*band)+side*width*.64;
          p=vec3(axis*r,.04+.043*band*sin(a*3.+time));
          light=(.33+.67*pow(.5+.5*cos(a*2.+band*.36-time*.6),3.));
          hue=.55+.43*cos(a+time*.35);
        #endif
        #ifdef SENSOR
          float travel=fract(floor(band*.5)/5.+time*.34);
          float origin=mod(band,2.)*1.36-.68;
          float r=.43+travel*(.34+.40*power)+side*width;
          p=vec3(origin+axis.x*r,.10+axis.y*r,.62+travel*(1.05+.70*power));
          light=sin(travel*3.14159)*(.67+.32*sin(a));
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform vec3 color;
      uniform float power;
      varying float light, edge, hue;
      void main() {
        float core=1.-smoothstep(.28,1.,abs(edge));
        vec3 tint=mix(color,vec3(.30,.90,.97),hue*.65);
        gl_FragColor=vec4(tint,light*(.38+.55*power)*(.25+.75*core));
      }`,
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.frustumCulled=false;
  mesh.raycast=() => {};
  return mesh;
}

// Small, short-lived streaks follow a fast hand or break off at a physical impact.
// The vertex shader advances the pooled particles without per-frame buffer uploads.
export function makeSparks() {
  const count=480;
  const origins=new Float32Array(count*3), velocities=new Float32Array(count*3);
  const colors=new Float32Array(count*3), births=new Float32Array(count).fill(-10);
  const geometry=new THREE.BufferGeometry();
  for (const [name,data,n] of [["position",origins,3],["velocity",velocities,3],["tint",colors,3],["birth",births,1]]) {
    geometry.setAttribute(name,new THREE.BufferAttribute(data,n).setUsage(THREE.DynamicDrawUsage));
  }
  const material=new THREE.ShaderMaterial({
    uniforms:{time:{value:0},pixels:{value:1}}, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec3 velocity,tint;
      attribute float birth;
      uniform float time,pixels;
      varying vec3 ink;
      varying float fade;
      void main(){
        float age=max(0.,time-birth);
        fade=max(0.,1.-age/.92);
        vec3 p=position+velocity*(1.-exp(-3.*age))*.53;
        p.y-=.36*age*age;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=max(1.,(2.+length(velocity)*.84)*pixels*fade);
        ink=tint;
      }`,
    fragmentShader:`
      varying vec3 ink; varying float fade;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(mix(ink,vec3(1.),.30*(1.-r)),fade*(1.-smoothstep(.12,1.,r)));
      }`,
  });
  const mesh=new THREE.Points(geometry,material);
  mesh.frustumCulled=false;
  mesh.renderOrder=2;
  let cursor=0, last=-10;
  const tint=new THREE.Color();
  return {
    mesh,
    reset() {
      last=-10;
      material.uniforms.time.value=0;
      births.fill(-10);
      geometry.attributes.birth.needsUpdate=true;
    },
    emit(point,color,amount,speed,dx=0,dy=0) {
      last=material.uniforms.time.value;
      tint.setHex(color);
      for(let i=0;i<amount;i++) {
        const angle=Math.random()*tau, v=speed*(.25+Math.random());
        const j=3*cursor;
        origins[j]=point.x; origins[j+1]=point.y; origins[j+2]=point.z+.08;
        velocities[j]=Math.cos(angle)*v+dx; velocities[j+1]=Math.sin(angle)*v+dy; velocities[j+2]=Math.random()*v*.45;
        tint.toArray(colors,j);
        births[cursor]=last;
        cursor=(cursor+1)%count;
      }
      for (const attribute of Object.values(geometry.attributes)) attribute.needsUpdate=true;
    },
    update(dt,pixels,reduced) {
      material.uniforms.time.value+=dt;
      material.uniforms.pixels.value=pixels;
      mesh.visible=!reduced && material.uniforms.time.value-last<.92;
    },
  };
}
