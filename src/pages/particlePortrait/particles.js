// Each stroke stays in the local coordinates of the figure as it turns.
// A damped impulse moves the grains away from the brush, then back to their sampled positions.
export const vertexShader = `
  attribute vec3 grainNormal;
  attribute vec3 pigment;
  attribute vec3 seed;
  uniform vec4 brushes[8];       // horizontal position in the stroke's view, height, yaw, strength
  uniform vec3 gestures[8];      // tangent x, tangent y, elapsed seconds
  uniform float pixelScale;
  uniform float grainSize;
  uniform float pixelRatio;
  uniform float dispersion;
  uniform float clock;
  varying vec3 tint;
  varying float energy;

  void main() {
    vec3 point = position;
    float progress = 0.;
    float traveling = 0.;
    if (dispersion > 0.) {
      // Neighboring grains peel off at similar heights. Their original azimuth keeps
      // cloth and facial detail in continuous ribbons during a reversible transition.
      float latitude = clamp((position.y+1.5)/3.,0.,1.);
      float delay = .25*(1.-latitude)+seed.x*.10;
      progress = smoothstep(delay, delay+.65, dispersion);
      traveling = sin(3.14159*progress);
      float angle = atan(position.x,position.z+.0001)*.55 + latitude*9.8
                  + step(.68,seed.y)*3.14 + clock*.35;
      float envelope = .24+.83*sin(3.14159*latitude);
      float radius = envelope*(.67+.38*seed.z)+.11*sin(3.*angle+latitude*5.);
      float twist = angle + 1.5*traveling + (seed.x-.5)*.42;
      vec3 plume = vec3(cos(twist)*radius,position.y*.83 + .16*sin(twist*2.+latitude*7.),sin(twist)*radius);
      point = mix(position,plume,progress) + traveling*(seed-.5)*.36;
    }
    vec3 offset = vec3(0.);
    float heat = 0.;
    for (int i = 0; i < 8; ++i) {
      vec4 brush = brushes[i];
      float age = gestures[i].z;
      if (age > 3.2 || brush.w < .001) continue;
      vec3 right = vec3(cos(brush.z), 0., sin(brush.z));
      vec3 forward = vec3(-right.z, 0., right.x);
      vec2 delta = vec2(dot(point, right) - brush.x, point.y - brush.y);
      float radius = .26 + .09 * brush.w;
      float d = length(delta) / radius;
      if (d >= 1.7) continue;
      float weight = exp(-2.5*d*d) * brush.w * (.12+1.48*seed.x*seed.x);
      float envelope = (1. - exp(-19.*age)) * exp(-2.55*age);
      float force = weight * envelope;
      vec2 radial = normalize(delta + (seed.xy-.5)*.07 + vec2(.0001));
      vec2 swirl = vec2(-radial.y, radial.x);
      vec2 eddy = vec2(sin(delta.y*12.+position.z*6.+age*4.5),
                       cos(delta.x*16.+delta.y*5.-position.z*7.+age*3.));
      vec2 flow = radial*(.13+.29*seed.y) + swirl*(.22*sin(6.*age+seed.z*2.)+.46*eddy.x)
                  + eddy*(.15+.16*seed.z) + gestures[i].xy*.32 + (seed.yz-.5)*.62;
      flow.y += .16*seed.z;
      offset += (right*flow.x + vec3(0.,flow.y,0.) + forward*(seed.z-.25)*.47)
                * force * cos(3.7*age);
      heat += force * (.55+seed.y*.65);
    }
    offset /= 1.+.55*length(offset);
    vec3 n = normalize(normalMatrix * grainNormal);
    float value = dot(pigment, vec3(.25,.59,.16));
    float diffuse = .79 + .26*max(0.,dot(n,normalize(vec3(-.5,.65,1.))));
    float rim = pow(1.-abs(n.z),2.);
    float grain = .90 + .15*seed.x;
    vec3 silver = mix(vec3(.54,.72,.78),vec3(.98,1.,1.),smoothstep(.08,.75,value));
    tint = silver * (.075+1.12*pow(value,.80))*diffuse*grain;
    tint += (pigment-vec3(value))*.25 + vec3(.08,.16,.19)*rim;
    // The grazing strip light picks out individual grains along the turning silhouette.
    float glint = pow(max(0.,dot(n,normalize(vec3(.83,.39,.39)))),8.);
    tint += vec3(.21,.32,.35)*glint*smoothstep(.55,.98,seed.z);
    tint = mix(tint, mix(vec3(.39,.92,1.),vec3(.90,.97,1.),seed.z),1.-exp(-heat*1.24));
    vec3 ice = mix(vec3(.27,.62,.83),vec3(.77,.96,1.),seed.z);
    tint = mix(tint,ice,progress*(.46+.42*seed.y));
    tint += traveling*vec3(.20,.30,.32);
    energy = clamp(heat*.63+traveling*.60+progress*.18,0.,1.);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(point+offset,1.);
    float head = smoothstep(.99,1.105,position.y);
    gl_PointSize = clamp(pixelScale*grainSize*mix(1.,.59,head)*(.87+.30*seed.y)*(1.+.30*min(1.,heat)),
                         .76*pixelRatio,8.*pixelRatio);
    gl_PointSize *= mix(1.,.67,progress);
    #ifdef HALO
      gl_PointSize = min(18.*pixelRatio,gl_PointSize*(3.+4.*energy));
    #endif
  }
`;

export const fragmentShader = `
  varying vec3 tint;
  varying float energy;
  void main() {
    vec2 p = gl_PointCoord*2.-1.;
    float d = dot(p,p);
    if (d>1.) discard;
    #ifdef HALO
      gl_FragColor = vec4(tint,exp(-4.5*d)*energy*.23);
    #else
    float edge = 1.-smoothstep(.75,1.,d);
    gl_FragColor = vec4(tint*(.95+.09*(1.-d)),edge);
    #endif
  }
`;
