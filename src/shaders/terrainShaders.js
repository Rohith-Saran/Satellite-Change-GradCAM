/**
 * Hero 3D Terrain & Change-Scanning Shaders
 * - Controlled by uTerrainOpacity per section
 * - Soft, reduced intensity graphite dots with gentle luminance
 * - Smaller, elegant constellation point-size that doesn't overpower headlines
 * - Smooth scroll morphing and depth fog
 */

export const terrainVertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uMouseStrength;
  uniform float uScrollProgress;
  uniform float uMorphProgress;
  uniform float uTerrainOpacity;
  uniform float uPixelRatio;

  attribute float aRandom;
  attribute float aElevation;

  varying vec3 vPosition;
  varying float vElevation;
  varying float vDistanceToMouse;
  varying float vScanIntensity;
  varying float vAlpha;
  varying float vDepth;

  // Simplex noise implementation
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

    // Subtle Earth-curvature dome effect across the hero tile
    float distSq = dot(pos.xy, pos.xy);
    float globeCurvature = -distSq * 0.075;

    // Smooth topographical elevation
    float slowTime = uTime * 0.12;
    float n1 = snoise(pos.xy * 0.28 + vec2(slowTime * 0.08, slowTime * 0.04));
    float n2 = snoise(pos.xy * 0.68 - vec2(slowTime * 0.07, slowTime * 0.10)) * 0.50;
    float n3 = snoise(pos.xy * 1.55 + vec2(0.0, slowTime * 0.14)) * 0.22;
    float elevation = (n1 + n2 + n3);

    // Mouse interaction in world space
    vec2 mouseWorld = uMouse * vec2(4.2, 3.0);
    float distToMouse = length(pos.xy - mouseWorld);
    vDistanceToMouse = distToMouse;

    // Gentle Gaussian mouse elevation lift
    float mouseLift = exp(-distToMouse * 1.1) * 1.2 * uMouseStrength;
    float mouseWave = sin(distToMouse * 4.4 - uTime * 2.6) * exp(-distToMouse * 0.75) * 0.45 * uMouseStrength;

    // Scanning radar laser sweep
    float scanPos = mod(uTime * 0.55, 11.0) - 5.5;
    float distFromScan = pos.x - scanPos;
    float scanLaser = exp(-abs(distFromScan) * 14.0);
    float scanTrail = smoothstep(1.8, 0.0, distFromScan) * step(0.0, distFromScan);
    float scanIntensity = clamp(scanLaser * 1.8 + scanTrail * 0.9, 0.0, 2.0);
    vScanIntensity = scanIntensity;

    // Total displacement height
    float totalDisp = elevation * 1.4 + globeCurvature + mouseLift + mouseWave + scanLaser * 0.25;

    // Morphing on scroll
    float morphFactor = clamp(uMorphProgress, 0.0, 1.0);
    pos.z += mix(totalDisp, 0.0, morphFactor);

    // Subtle gentle organic breathing
    pos.z += sin(uTime * 0.85 + pos.x * 2.0 + pos.y * 1.6) * 0.07 * (1.0 - morphFactor);

    vElevation = pos.z;
    vPosition = pos;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    vDepth = -mvPosition.z;

    // Crisp, elegant particle size for high-density dot cloud across the full website
    float baseSize = 2.0 + aRandom * 1.3 + mouseLift * 1.1 + scanIntensity * 0.7;
    gl_PointSize = baseSize * uPixelRatio * (1.7 / max(vDepth, 0.45));

    // Wide alpha fade to cover entire screen and margins
    float distFromCenter = length(pos.xy);
    vAlpha = smoothstep(11.5, 3.2, distFromCenter);
  }
`;

export const terrainFragmentShader = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uAccentColor;
  uniform vec3 uPeakColor;
  uniform vec3 uFogColor;
  uniform float uMouseStrength;
  uniform float uTerrainOpacity;

  varying vec3 vPosition;
  varying float vElevation;
  varying float vDistanceToMouse;
  varying float vScanIntensity;
  varying float vAlpha;
  varying float vDepth;

  void main() {
    if (uTerrainOpacity < 0.005) discard;

    // Crisp circular particles
    vec2 coord = gl_PointCoord - vec2(0.5);
    float dist = length(coord);
    if (dist > 0.5) discard;

    // Soft antialiased circular edge
    float circleAlpha = smoothstep(0.5, 0.18, dist);

    // Height gradient with soft muted graphite tones
    float normElevation = clamp((vElevation + 0.8) / 2.2, 0.0, 1.0);
    vec3 color = mix(uBaseColor, uPeakColor, smoothstep(0.15, 0.85, normElevation));

    // Soft radar scanning trail in electric blue - subtle accent, not harsh
    vec3 electricBlue = uAccentColor;
    vec3 scanGlowColor = mix(electricBlue, vec3(0.65, 0.8, 1.0), 0.4);
    color = mix(color, scanGlowColor, clamp(vScanIntensity * 0.40 * uTerrainOpacity, 0.0, 0.55));

    // Soft, delicate mouse proximity glow
    float mouseGlow = exp(-vDistanceToMouse * 1.2) * uMouseStrength;
    color = mix(color, electricBlue, clamp(mouseGlow * 0.50 * uTerrainOpacity, 0.0, 0.5));

    // Depth fog: blends distant particles gently into the off-white background (#f2f1ee)
    float fogFactor = smoothstep(1.8, 6.8, vDepth);
    color = mix(color, uFogColor, fogFactor * 0.88);

    // Reduced, gentle alpha so points don't overpower headings and text
    float finalAlpha = circleAlpha * vAlpha * (0.34 + mouseGlow * 0.16) * uTerrainOpacity;

    gl_FragColor = vec4(color, finalAlpha);
  }
`;
