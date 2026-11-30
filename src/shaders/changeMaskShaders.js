/**
 * Change Detection & Grad-CAM Shaders
 * Interactive multi-mode shader:
 * Mode 0: Interactive Before / After Split with glowing laser divider
 * Mode 1: Binary Change Mask with pulsing neon boundary glow & translucent fill
 * Mode 2: Grad-CAM Heatmap overlay showing neural network activation gradient
 * Mode 3: Composite Overlay (Satellite + Heatmap + Mask Contours)
 */

export const changeMaskVertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

export const changeMaskFragmentShader = /* glsl */ `
  uniform sampler2D uBefore;
  uniform sampler2D uAfter;
  uniform sampler2D uMask;
  uniform sampler2D uHeatmap;

  uniform float uSplit;           // 0.0 to 1.0 divider line
  uniform float uMode;            // 0: Split, 1: Mask, 2: Heatmap, 3: Overlay
  uniform float uPrevMode;        // Previous mode for smooth crossfade
  uniform float uTransition;      // 0.0 to 1.0 transition blend
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec3 uAccentColor;      // #3b4cff

  varying vec2 vUv;

  // Edge detection approximation for mask contours
  float getMaskEdge(vec2 uv, float offset) {
    float center = texture2D(uMask, uv).r;
    float l = texture2D(uMask, uv - vec2(offset, 0.0)).r;
    float r = texture2D(uMask, uv + vec2(offset, 0.0)).r;
    float u = texture2D(uMask, uv - vec2(0.0, offset)).r;
    float d = texture2D(uMask, uv + vec2(0.0, offset)).r;
    float diff = abs(center - l) + abs(center - r) + abs(center - u) + abs(center - d);
    return clamp(diff * 3.0, 0.0, 1.0);
  }

  // Turbo / Jet false-color heatmap colormap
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

    // Sample satellite textures
    vec4 colBefore = texture2D(uBefore, uv);
    vec4 colAfter = texture2D(uAfter, uv);
    float maskVal = texture2D(uMask, uv).r;
    float heatVal = texture2D(uHeatmap, uv).r;

    // ==========================================
    // Mode 0: Temporal Split Base
    // ==========================================
    vec3 mode0Color = colAfter.rgb;

    // ==========================================
    // Mode 1: Binary Change Mask Highlight
    // ==========================================
    float maskEdge = getMaskEdge(uv, 0.003);
    float pulse = 0.85 + 0.15 * sin(uTime * 4.5 + uv.y * 25.0);

    // Subtle darkened monochrome background of After raster for dramatic contrast
    vec3 greyscaleAfter = vec3(dot(colAfter.rgb, vec3(0.299, 0.587, 0.114)));
    vec3 subduedBg = mix(colAfter.rgb, greyscaleAfter, 0.55) * 0.75;

    vec3 maskFill = vec3(0.0, 0.94, 1.0); // electric cyan
    vec3 maskEdgeNeon = vec3(1.0, 1.0, 1.0); // white core edge
    float scanline = sin(uv.y * 320.0 - uTime * 6.0) * 0.08 * maskVal;

    vec3 mode1Color = subduedBg;
    mode1Color = mix(mode1Color, maskFill + scanline, maskVal * 0.65);
    mode1Color += mix(uAccentColor, maskEdgeNeon, 0.5) * maskEdge * pulse * 1.8;

    // ==========================================
    // Mode 2: Grad-CAM Neural Attention Heatmap
    // ==========================================
    vec3 heatColorRamp = turboColormap(heatVal);
    vec3 heatBase = colAfter.rgb * 0.65;
    vec3 mode2Color = mix(heatBase, heatColorRamp, smoothstep(0.06, 0.65, heatVal) * 0.82);
    if (heatVal > 0.7) {
      mode2Color += vec3(0.35, 0.15, 0.05) * (heatVal - 0.7) * 2.5;
    }

    // ==========================================
    // Mode 3: Composite Hybrid Overlay
    // ==========================================
    vec3 mode3Color = mix(colAfter.rgb, heatColorRamp, smoothstep(0.08, 0.75, heatVal) * 0.42);
    mode3Color += mix(uAccentColor, vec3(0.0, 0.94, 1.0), 0.5) * maskEdge * 1.6;
    mode3Color = mix(mode3Color, maskFill, maskVal * 0.28);

    // ==========================================
    // Interactive Temporal Split Wiper & Glowing Laser Divider
    // Applies across ALL modes (Split, Change Mask, Heatmap, Hybrid Overlay)
    // Left of uSplit reveals clean pre-disaster T1 baseline
    // Right of uSplit reveals the active analysis mode
    // ==========================================
    float dividerDist = abs(uv.x - uSplit);
    float dividerLineWidth = 0.0025;
    float isAfter = smoothstep(uSplit - dividerLineWidth, uSplit + dividerLineWidth, uv.x);

    // Glowing laser divider line
    float dividerCore = 1.0 - smoothstep(0.0, dividerLineWidth, dividerDist);
    float dividerGlow = exp(-dividerDist * 160.0) * (0.7 + 0.3 * sin(uTime * 3.5));
    vec3 dividerColor = vec3(1.0) * dividerCore + uAccentColor * dividerGlow;
    float dividerAlpha = clamp(dividerCore + dividerGlow * 0.85, 0.0, 1.0);

    vec3 mode0Final = mix(mix(colBefore.rgb, mode0Color, isAfter), dividerColor, dividerAlpha);
    vec3 mode1Final = mix(mix(colBefore.rgb, mode1Color, isAfter), dividerColor, dividerAlpha);
    vec3 mode2Final = mix(mix(colBefore.rgb, mode2Color, isAfter), dividerColor, dividerAlpha);
    vec3 mode3Final = mix(mix(colBefore.rgb, mode3Color, isAfter), dividerColor, dividerAlpha);

    // ==========================================
    // Smooth Mode Crossfade
    // ==========================================
    vec3 targetCol = mode0Final;
    if (uMode > 0.5 && uMode < 1.5) targetCol = mode1Final;
    else if (uMode >= 1.5 && uMode < 2.5) targetCol = mode2Final;
    else if (uMode >= 2.5) targetCol = mode3Final;

    vec3 prevCol = mode0Final;
    if (uPrevMode > 0.5 && uPrevMode < 1.5) prevCol = mode1Final;
    else if (uPrevMode >= 1.5 && uPrevMode < 2.5) prevCol = mode2Final;
    else if (uPrevMode >= 2.5) prevCol = mode3Final;

    vec3 finalColor = mix(prevCol, targetCol, clamp(uTransition, 0.0, 1.0));

    // Subtle edge vignette
    vec2 vigUV = uv * (1.0 - uv.yx);
    float vignette = vigUV.x * vigUV.y * 15.0;
    vignette = clamp(pow(vignette, 0.12), 0.0, 1.0);
    finalColor *= mix(0.94, 1.0, vignette);

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;
