/**
 * Change Detection & Grad-CAM Shaders
 * Interactive multi-mode shader:
 * Mode 0: Interactive Before / After Split with glowing divider
 * Mode 1: Binary Change Mask with pulsing neon boundary glow
 * Mode 2: Grad-CAM Heatmap overlay showing neural network influence
 * Mode 3: Composite Overlay (Satellite + Heatmap + Mask Contours)
 */

export const changeMaskVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const changeMaskFragmentShader = /* glsl */ `
  uniform sampler2D uBefore;
  uniform sampler2D uAfter;
  uniform sampler2D uMask;
  uniform sampler2D uHeatmap;

  uniform float uSplit;           // 0.0 to 1.0 divider line
  uniform float uMode;            // 0: Split, 1: Mask, 2: Heatmap, 3: Overlay
  uniform float uTransition;      // 0.0 to 1.0 transition blend
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec3 uAccentColor;      // #3b4cff

  varying vec2 vUv;
  varying vec3 vWorldPosition;

  // Edge detection approximation for mask contours
  float getMaskEdge(vec2 uv, float offset) {
    float center = texture2D(uMask, uv).r;
    float l = texture2D(uMask, uv - vec2(offset, 0.0)).r;
    float r = texture2D(uMask, uv + vec2(offset, 0.0)).r;
    float u = texture2D(uMask, uv - vec2(0.0, offset)).r;
    float d = texture2D(uMask, uv + vec2(0.0, offset)).r;
    float diff = abs(center - l) + abs(center - r) + abs(center - u) + abs(center - d);
    return clamp(diff * 2.5, 0.0, 1.0);
  }

  // Turbo / Jet false-color heatmap mapper
  vec3 turboColormap(float x) {
    x = clamp(x, 0.0, 1.0);
    vec3 c0 = vec3(0.114, 0.125, 0.400); // deep blue
    vec3 c1 = vec3(0.000, 0.700, 0.900); // cyan
    vec3 c2 = vec3(0.100, 0.850, 0.300); // lime
    vec3 c3 = vec3(0.980, 0.750, 0.100); // amber
    vec3 c4 = vec3(0.950, 0.100, 0.200); // crimson red

    if (x < 0.25) return mix(c0, c1, x * 4.0);
    if (x < 0.50) return mix(c1, c2, (x - 0.25) * 4.0);
    if (x < 0.75) return mix(c2, c3, (x - 0.50) * 4.0);
    return mix(c3, c4, (x - 0.75) * 4.0);
  }

  void main() {
    vec2 uv = vUv;

    // Sample textures
    vec4 colBefore = texture2D(uBefore, uv);
    vec4 colAfter = texture2D(uAfter, uv);
    float maskVal = texture2D(uMask, uv).r;
    float heatVal = texture2D(uHeatmap, uv).r;

    // Mode 0: Split Slider
    vec3 splitColor;
    float dividerDist = abs(uv.x - uSplit);
    float dividerLineWidth = 0.002;
    float dividerGlowWidth = 0.015;

    // Soft antialiased split
    float isAfter = smoothstep(uSplit - dividerLineWidth, uSplit + dividerLineWidth, uv.x);
    vec3 baseSplit = mix(colBefore.rgb, colAfter.rgb, isAfter);

    // Glowing laser divider line
    float dividerCore = 1.0 - smoothstep(0.0, dividerLineWidth, dividerDist);
    float dividerGlow = exp(-dividerDist * 180.0) * (0.6 + 0.4 * sin(uTime * 3.0));
    vec3 dividerLine = vec3(1.0) * dividerCore + uAccentColor * dividerGlow;

    splitColor = mix(baseSplit, dividerLine, clamp(dividerCore + dividerGlow * 0.8, 0.0, 1.0));

    // Mode 1: Change Mask View (Glowing electric boundary + translucent cyan fill)
    float maskEdge = getMaskEdge(uv, 0.0025);
    float pulse = 0.85 + 0.15 * sin(uTime * 4.0 + uv.y * 30.0);

    // Subdued background satellite imagery
    vec3 subduedAfter = mix(colAfter.rgb, vec3(dot(colAfter.rgb, vec3(0.299, 0.587, 0.114))), 0.45) * 0.8;
    vec3 maskFillColor = vec3(0.0, 0.94, 1.0); // electric cyan
    vec3 maskEdgeColor = mix(uAccentColor, vec3(1.0, 1.0, 1.0), 0.4);

    // Subtle animated scanning grid line over mask
    float scanline = sin(uv.y * 400.0 - uTime * 6.0) * 0.08 * maskVal;

    vec3 maskColor = subduedAfter;
    maskColor = mix(maskColor, maskFillColor + scanline, maskVal * 0.5);
    maskColor += maskEdgeColor * maskEdge * pulse * 1.5;

    // Mode 2: Grad-CAM Heatmap View
    vec3 heatColorRamp = turboColormap(heatVal);
    // Darken satellite slightly under heatmap for contrast
    vec3 heatBaseSat = colAfter.rgb * 0.75;
    vec3 heatmapColor = mix(heatBaseSat, heatColorRamp, smoothstep(0.08, 0.7, heatVal) * 0.78);
    // Highlight peaks with intense warm glow
    if (heatVal > 0.75) {
      heatmapColor += vec3(0.4, 0.1, 0.1) * (heatVal - 0.75) * 2.0;
    }

    // Mode 3: Composite Overlay (Satellite + Heatmap + Mask contours)
    vec3 overlayColor = mix(colAfter.rgb, heatColorRamp, smoothstep(0.12, 0.8, heatVal) * 0.45);
    overlayColor += maskEdgeColor * maskEdge * 1.3;
    overlayColor = mix(overlayColor, maskFillColor, maskVal * 0.25);

    // Mode selection & blending
    vec3 activeColor = splitColor;
    if (uMode < 0.5) {
      activeColor = splitColor;
    } else if (uMode < 1.5) {
      activeColor = mix(splitColor, maskColor, uTransition);
    } else if (uMode < 2.5) {
      activeColor = mix(maskColor, heatmapColor, uTransition);
    } else {
      activeColor = mix(heatmapColor, overlayColor, uTransition);
    }

    // Vignette and subtle edge shadow for editorial presentation
    vec2 vigUV = uv * (1.0 - uv.yx);
    float vignette = vigUV.x * vigUV.y * 15.0;
    vignette = clamp(pow(vignette, 0.15), 0.0, 1.0);
    activeColor *= mix(0.92, 1.0, vignette);

    gl_FragColor = vec4(activeColor, 1.0);
  }
`;
