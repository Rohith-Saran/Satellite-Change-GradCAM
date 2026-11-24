/**
 * Terrain Vertex & Fragment Shaders
 * Displaced 3D particle grid reacting to mouse parallax, elevation noise,
 * and radial cursor glow with electric blue (#3b4cff) accent.
 */

export const terrainVertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uMouseStrength;
  uniform float uScrollProgress;
  uniform float uPixelRatio;

  attribute float aRandom;
  attribute float aElevation;

  varying vec3 vPosition;
  varying float vElevation;
  varying float vDistanceToMouse;
  varying float vAlpha;

  // Simplex-style 2D noise
  vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
  float snoise(vec2 v){
    const vec4 C = vec4(0.211324865405187, 0.366025403784439,
             -0.577350269189626, 0.024390243902439);
    vec2 i  = floor(v + dot(v, C.yy) );
    vec2 x0 = v -   i + dot(i, C.xx);
    vec2 i1;
    i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod(i, 289.0);
    vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 ))
      + i.x + vec3(0.0, i1.x, 1.0 ));
    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy),
      dot(x12.zw,x12.zw)), 0.0);
    m = m*m ;
    m = m*m ;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
    vec3 g;
    g.x  = a0.x  * x0.x  + h.x  * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  void main() {
    vec3 pos = position;

    // Multi-octave natural terrain displacement
    float slowTime = uTime * 0.12;
    float n1 = snoise(pos.xy * 0.35 + vec2(slowTime * 0.1, slowTime * 0.05));
    float n2 = snoise(pos.xy * 0.8 - vec2(slowTime * 0.08, slowTime * 0.12)) * 0.5;
    float n3 = snoise(pos.xy * 1.8 + vec2(0.0, slowTime * 0.15)) * 0.25;
    float elevation = (n1 + n2 + n3);

    // Mouse interaction in world space
    vec2 mouseWorld = uMouse * vec2(4.5, 3.0);
    float distToMouse = length(pos.xy - mouseWorld);
    vDistanceToMouse = distToMouse;

    // Smooth Gaussian lift and wave around cursor
    float mouseLift = exp(-distToMouse * 1.2) * 0.9 * uMouseStrength;
    float mouseWave = sin(distToMouse * 5.0 - uTime * 2.5) * exp(-distToMouse * 0.8) * 0.35 * uMouseStrength;

    // Scroll morphing: flattens slightly and tilts with scroll
    pos.z += (elevation * 0.75 + mouseLift + mouseWave) * (1.0 - uScrollProgress * 0.4);

    // Subtle breathing displacement
    pos.z += sin(uTime * 0.8 + pos.x * 2.0 + pos.y) * 0.08;

    vElevation = pos.z;
    vPosition = pos;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Distance attenuation for particle size
    float size = (3.5 + aRandom * 2.2 + mouseLift * 3.0) * uPixelRatio;
    gl_PointSize = size * (1.0 / -mvPosition.z);

    // Fade particles far from center and camera
    float distFromCenter = length(pos.xy);
    vAlpha = smoothstep(5.0, 1.2, distFromCenter);
  }
`;

export const terrainFragmentShader = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uAccentColor;
  uniform vec3 uPeakColor;
  uniform float uMouseStrength;

  varying vec3 vPosition;
  varying float vElevation;
  varying float vDistanceToMouse;
  varying float vAlpha;

  void main() {
    // Render soft circular particles
    vec2 coord = gl_PointCoord - vec2(0.5);
    float dist = length(coord);
    if (dist > 0.5) discard;

    // Soft antialiased point circle
    float circleAlpha = smoothstep(0.5, 0.15, dist);

    // Height gradient: dark base -> soft slate -> electric blue peaks
    float normElevation = clamp((vElevation + 0.6) / 1.6, 0.0, 1.0);
    vec3 color = mix(uBaseColor, uPeakColor, smoothstep(0.2, 0.8, normElevation));

    // Mouse proximity electric glow (#3b4cff)
    float mouseGlow = exp(-vDistanceToMouse * 1.5) * uMouseStrength;
    color = mix(color, uAccentColor, clamp(mouseGlow * 1.2, 0.0, 1.0));

    // Subtle edge highlight
    float finalAlpha = circleAlpha * vAlpha * (0.45 + mouseGlow * 0.55 + normElevation * 0.35);

    gl_FragColor = vec4(color, finalAlpha);
  }
`;
