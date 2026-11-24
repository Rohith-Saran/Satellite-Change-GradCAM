import * as THREE from 'three';

/**
 * Procedural Satellite Imagery & Analytics Texture Generator
 * Generates photorealistic synthetic satellite imagery entirely client-side
 * using the HTML5 2D Canvas API.
 * Ensures zero external image asset dependencies and instant offline readiness.
 */

// Deterministic pseudo-random generator
function createPRNG(seed = 12345) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/**
 * Generates the T1 (Before) satellite imagery
 */
export function generateBeforeCanvas(width = 1024, height = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rng = createPRNG(42);

  // 1. Base terrain background: natural earthy soil and vegetation
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#535d46'); // olive foliage
  bgGrad.addColorStop(0.35, '#6a7556'); // dry brush
  bgGrad.addColorStop(0.7, '#7e7861'); // loam/soil
  bgGrad.addColorStop(1, '#5a624d');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Micro-texture / terrain noise
  for (let i = 0; i < 6000; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const r = rng() * 3 + 1;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(70, 78, 58, 0.4)' : 'rgba(125, 120, 100, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Agricultural field patchwork (rectangular / polygonal plots)
  const fieldColors = [
    '#687550', '#838e65', '#9a9474', '#727e5a', '#615f48',
    '#8d876d', '#586745', '#a39c7b', '#4e563d'
  ];

  ctx.save();
  ctx.translate(width * 0.1, height * 0.05);
  ctx.rotate(-0.15);
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const fw = 45 + rng() * 40;
      const fh = 35 + rng() * 35;
      const fx = c * 75 + rng() * 10;
      const fy = r * 65 + rng() * 10;
      ctx.fillStyle = fieldColors[Math.floor(rng() * fieldColors.length)];
      ctx.fillRect(fx, fy, fw, fh);
      ctx.strokeStyle = 'rgba(210, 205, 185, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(fx, fy, fw, fh);
    }
  }
  ctx.restore();

  // 3. Meandering river system with smooth curves
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(width * 0.15, 0);
  ctx.bezierCurveTo(
    width * 0.35, height * 0.25,
    width * 0.2, height * 0.65,
    width * 0.55, height * 0.75
  );
  ctx.bezierCurveTo(
    width * 0.75, height * 0.82,
    width * 0.85, height * 0.92,
    width, height * 0.95
  );

  // Riverbed sediment
  ctx.lineWidth = 42;
  ctx.strokeStyle = '#36484e';
  ctx.stroke();

  // River water depth
  ctx.lineWidth = 32;
  ctx.strokeStyle = '#273c43';
  ctx.stroke();

  // Water specular/reflection highlights
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#3e5860';
  ctx.stroke();
  ctx.restore();

  // 4. Urban settlement / building footprint grid (SE sector)
  const urbanX = width * 0.48;
  const urbanY = height * 0.22;
  const urbanW = width * 0.45;
  const urbanH = height * 0.45;

  // Road grid
  ctx.strokeStyle = '#cfcbbe';
  ctx.lineWidth = 5;
  for (let y = urbanY; y <= urbanY + urbanH; y += 45) {
    ctx.beginPath();
    ctx.moveTo(urbanX - 20, y);
    ctx.lineTo(urbanX + urbanW + 20, y);
    ctx.stroke();
  }
  for (let x = urbanX; x <= urbanX + urbanW; x += 55) {
    ctx.beginPath();
    ctx.moveTo(x, urbanY - 20);
    ctx.lineTo(x, urbanY + urbanH + 20);
    ctx.stroke();
  }

  // Bridges over river
  // Bridge 1 (mid river cross)
  ctx.save();
  ctx.fillStyle = '#dbd7cb';
  ctx.fillRect(width * 0.32, height * 0.48, 48, 14);
  ctx.strokeStyle = '#444';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(width * 0.32, height * 0.48, 48, 14);
  ctx.restore();

  // Buildings in city grid
  const buildingColors = ['#e3ded2', '#c9c4b7', '#afaba1', '#d49b74', '#b87c5b', '#f0ede6'];
  for (let gy = urbanY + 8; gy < urbanY + urbanH - 12; gy += 45) {
    for (let gx = urbanX + 8; gx < urbanX + urbanW - 12; gx += 55) {
      // 2-3 buildings per block
      for (let b = 0; b < 2; b++) {
        const bw = 16 + rng() * 12;
        const bh = 14 + rng() * 10;
        const bx = gx + b * 22 + rng() * 4;
        const by = gy + rng() * 12;

        // Shadow
        ctx.fillStyle = 'rgba(20, 24, 20, 0.45)';
        ctx.fillRect(bx + 3, by + 3, bw, bh);

        // Building roof
        ctx.fillStyle = buildingColors[Math.floor(rng() * buildingColors.length)];
        ctx.fillRect(bx, by, bw, bh);
      }
    }
  }

  // 5. Mountainous / hillside topography with ridge lines (NW sector)
  ctx.save();
  ctx.strokeStyle = 'rgba(165, 155, 130, 0.5)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 8; r++) {
    ctx.beginPath();
    const startY = 40 + r * 30;
    ctx.moveTo(0, startY);
    ctx.bezierCurveTo(
      width * 0.1, startY + 20,
      width * 0.2, startY - 25,
      width * 0.35, startY + 15
    );
    ctx.stroke();
  }
  ctx.restore();

  // Telemetry HUD overlay in subtle off-white
  addTelemetryHUD(ctx, width, height, 'T1: 2024-03-12 | SENSOR: OPTICAL-HR | BANDS: RGB-NIR | RES: 0.5m/px');

  return canvas;
}

/**
 * Generates the T2 (After disaster) satellite imagery
 */
export function generateAfterCanvas(width = 1024, height = 1024) {
  // First generate the identical baseline
  const canvas = generateBeforeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const rng = createPRNG(99);

  // Overlay Disaster Impacts:
  // 1. Massive River Inundation & Flooding
  ctx.save();
  ctx.fillStyle = 'rgba(38, 70, 78, 0.88)'; // muddy flood water
  ctx.beginPath();
  ctx.moveTo(width * 0.2, height * 0.35);
  ctx.bezierCurveTo(
    width * 0.45, height * 0.4,
    width * 0.6, height * 0.65,
    width * 0.72, height * 0.8
  );
  ctx.bezierCurveTo(
    width * 0.55, height * 0.95,
    width * 0.25, height * 0.75,
    width * 0.18, height * 0.55
  );
  ctx.closePath();
  ctx.fill();

  // Flood edge silt & mud
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(120, 110, 80, 0.7)';
  ctx.stroke();
  ctx.restore();

  // 2. Destroyed / Washed-out Bridge
  ctx.save();
  ctx.fillStyle = '#26464e'; // water cutting through
  ctx.fillRect(width * 0.34, height * 0.47, 24, 18);
  // Debris scattered
  ctx.fillStyle = '#655e56';
  for (let i = 0; i < 12; i++) {
    ctx.fillRect(width * 0.33 + rng() * 30, height * 0.49 + rng() * 20, 4, 3);
  }
  ctx.restore();

  // 3. Collapsed Urban Buildings (Central sector)
  const urbanX = width * 0.48;
  const urbanY = height * 0.22;
  for (let gy = urbanY + 8; gy < urbanY + 160; gy += 45) {
    for (let gx = urbanX + 8; gx < urbanX + 160; gx += 55) {
      // Rubble debris and charred collapsed structures
      ctx.fillStyle = 'rgba(60, 52, 45, 0.92)';
      ctx.beginPath();
      ctx.arc(gx + 18, gy + 15, 20 + rng() * 10, 0, Math.PI * 2);
      ctx.fill();

      // Scattered debris particles
      ctx.fillStyle = '#8f887b';
      for (let p = 0; p < 8; p++) {
        ctx.fillRect(gx + rng() * 35, gy + rng() * 30, 3, 3);
      }
    }
  }

  // 4. Landslide scar (NW hillside)
  ctx.save();
  ctx.fillStyle = 'rgba(175, 105, 65, 0.9)'; // exposed ochre subsoil
  ctx.beginPath();
  ctx.moveTo(width * 0.08, height * 0.05);
  ctx.lineTo(width * 0.25, height * 0.22);
  ctx.lineTo(width * 0.28, height * 0.28);
  ctx.lineTo(width * 0.16, height * 0.26);
  ctx.lineTo(width * 0.04, height * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Clear bottom telemetry banner and write T2
  ctx.fillStyle = '#0d0d0f';
  ctx.fillRect(0, height - 34, width, 34);
  addTelemetryHUD(ctx, width, height, 'T2: 2024-03-28 | POST-DISASTER ACQUISITION | RAPID RESPONSE UNIT | RES: 0.5m/px');

  return canvas;
}

/**
 * Generates the Ground-Truth / Predicted Change Binary Mask
 */
export function generateMaskCanvas(width = 1024, height = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rng = createPRNG(99);

  // Black background
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  // Pure white/cyan change regions:
  // 1. Flood zone polygon
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(width * 0.2, height * 0.35);
  ctx.bezierCurveTo(
    width * 0.45, height * 0.4,
    width * 0.6, height * 0.65,
    width * 0.72, height * 0.8
  );
  ctx.bezierCurveTo(
    width * 0.55, height * 0.95,
    width * 0.25, height * 0.75,
    width * 0.18, height * 0.55
  );
  ctx.closePath();
  ctx.fill();

  // 2. Washed out bridge section
  ctx.fillRect(width * 0.33, height * 0.47, 26, 18);

  // 3. Collapsed urban buildings
  const urbanX = width * 0.48;
  const urbanY = height * 0.22;
  for (let gy = urbanY + 8; gy < urbanY + 160; gy += 45) {
    for (let gx = urbanX + 8; gx < urbanX + 160; gx += 55) {
      ctx.beginPath();
      ctx.arc(gx + 18, gy + 15, 20 + rng() * 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Landslide scar
  ctx.beginPath();
  ctx.moveTo(width * 0.08, height * 0.05);
  ctx.lineTo(width * 0.25, height * 0.22);
  ctx.lineTo(width * 0.28, height * 0.28);
  ctx.lineTo(width * 0.16, height * 0.26);
  ctx.lineTo(width * 0.04, height * 0.12);
  ctx.closePath();
  ctx.fill();

  return canvas;
}

/**
 * Generates the Grad-CAM Neural Attention Heatmap
 */
export function generateHeatmapCanvas(width = 1024, height = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  // Helper to draw soft Gaussian attention hotspot
  function drawHotspot(cx, cy, radius, maxVal = 1.0) {
    const radGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    const byteVal = Math.floor(maxVal * 255);
    radGrad.addColorStop(0, `rgb(${byteVal}, ${byteVal}, ${byteVal})`);
    radGrad.addColorStop(0.35, `rgb(${Math.floor(byteVal * 0.85)}, ${Math.floor(byteVal * 0.85)}, ${Math.floor(byteVal * 0.85)})`);
    radGrad.addColorStop(0.7, `rgb(${Math.floor(byteVal * 0.35)}, ${Math.floor(byteVal * 0.35)}, ${Math.floor(byteVal * 0.35)})`);
    radGrad.addColorStop(1, 'rgb(0, 0, 0)');

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = radGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Intense attention around the flood boundary contours (the model focuses heavily on water-soil threshold)
  drawHotspot(width * 0.35, height * 0.48, width * 0.28, 1.0);
  drawHotspot(width * 0.52, height * 0.70, width * 0.26, 0.95);
  drawHotspot(width * 0.65, height * 0.78, width * 0.20, 0.85);

  // Intense hotspot at bridge collapse
  drawHotspot(width * 0.35, height * 0.48, width * 0.14, 1.0);

  // Hotspots over damaged urban building blocks
  drawHotspot(width * 0.58, height * 0.30, width * 0.22, 0.92);
  drawHotspot(width * 0.52, height * 0.26, width * 0.18, 0.88);

  // Hotspot over landslide scar
  drawHotspot(width * 0.17, height * 0.16, width * 0.22, 0.90);

  return canvas;
}

/**
 * Adds an editorial satellite telemetry HUD bar
 */
function addTelemetryHUD(ctx, width, height, text) {
  ctx.save();
  ctx.fillStyle = 'rgba(13, 13, 15, 0.88)';
  ctx.fillRect(0, height - 34, width, 34);

  // 1px top border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, height - 34);
  ctx.lineTo(width, height - 34);
  ctx.stroke();

  // Mono text
  ctx.font = '11px "Space Mono", "JetBrains Mono", monospace';
  ctx.fillStyle = '#b8b6af';
  ctx.fillText(text, 24, height - 13);

  // Reticle crosshair on top right
  ctx.strokeStyle = 'rgba(59, 76, 255, 0.9)'; // electric blue
  ctx.lineWidth = 1.5;
  const rx = width - 40;
  const ry = height - 17;
  ctx.beginPath();
  ctx.arc(rx, ry, 6, 0, Math.PI * 2);
  ctx.moveTo(rx - 9, ry); ctx.lineTo(rx + 9, ry);
  ctx.moveTo(rx, ry - 9); ctx.lineTo(rx, ry + 9);
  ctx.stroke();
  ctx.restore();
}

/**
 * Generates thumbnails for the 5 pipeline steps
 */
export function generatePipelineThumbnails() {
  const steps = [
    { title: 'COLLECT', sub: 'ORBITAL SENSORS' },
    { title: 'ALIGN', sub: 'SUB-PIXEL COREG' },
    { title: 'DETECT', sub: 'SIAMESE RESNET' },
    { title: 'EXPLAIN', sub: 'GRAD-CAM LAYERS' },
    { title: 'REVIEW', sub: 'ANALYST REPORT' }
  ];

  return steps.map((step, idx) => {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');

    // Editorial dark slate card background
    ctx.fillStyle = '#111114';
    ctx.fillRect(0, 0, 480, 300);

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 480; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 300); ctx.stroke();
    }
    for (let y = 0; y < 300; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(480, y); ctx.stroke();
    }

    // Step-specific visual graphic
    ctx.save();
    if (idx === 0) {
      // Step 1: Satellite Orbit & Sensor Cone
      ctx.strokeStyle = '#3b4cff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(240, 90, 40, 0, Math.PI * 2);
      ctx.stroke();

      // Sensor cone projection
      const grad = ctx.createLinearGradient(240, 130, 240, 240);
      grad.addColorStop(0, 'rgba(59, 76, 255, 0.45)');
      grad.addColorStop(1, 'rgba(59, 76, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(240, 130);
      ctx.lineTo(120, 240);
      ctx.lineTo(360, 240);
      ctx.closePath();
      ctx.fill();
    } else if (idx === 1) {
      // Step 2: Alignment Crosshairs & Warp Vectors
      ctx.strokeStyle = '#3b4cff';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        const cx = 140 + (i % 2) * 200;
        const cy = 80 + Math.floor(i / 2) * 110;
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.moveTo(cx - 28, cy); ctx.lineTo(cx + 28, cy);
        ctx.moveTo(cx, cy - 28); ctx.lineTo(cx, cy + 28);
        ctx.stroke();
      }
    } else if (idx === 2) {
      // Step 3: Siamese Network Feature Nodes
      ctx.fillStyle = '#3b4cff';
      for (let col = 0; col < 3; col++) {
        for (let row = 0; row < 4; row++) {
          const nx = 150 + col * 90;
          const ny = 60 + row * 45;
          ctx.beginPath();
          ctx.arc(nx, ny, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = 'rgba(59, 76, 255, 0.4)';
      ctx.lineWidth = 1;
      for (let r = 0; r < 4; r++) {
        ctx.beginPath();
        ctx.moveTo(150, 60 + r * 45);
        ctx.lineTo(330, 60 + ((r + 1) % 4) * 45);
        ctx.stroke();
      }
    } else if (idx === 3) {
      // Step 4: Grad-CAM Thermal Contour Rings
      const heatColors = ['#ff0055', '#ffaa00', '#00e5ff', '#3b4cff'];
      heatColors.forEach((color, i) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(240, 140, 130 - i * 28, 80 - i * 18, 0.2, 0, Math.PI * 2);
        ctx.stroke();
      });
    } else {
      // Step 5: Review & Confidence Metric
      ctx.strokeStyle = '#3b4cff';
      ctx.lineWidth = 2;
      ctx.strokeRect(100, 60, 280, 160);
      ctx.fillStyle = 'rgba(59, 76, 255, 0.15)';
      ctx.fillRect(100, 60, 280, 160);

      // Checkmark & Confidence
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px monospace';
      ctx.fillText('CONFIDENCE: 94.2%', 145, 135);
      ctx.font = '12px monospace';
      ctx.fillStyle = '#a0a0a8';
      ctx.fillText('STATUS: HUMAN VERIFIED', 155, 165);
    }
    ctx.restore();

    // Bottom info band
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, 250, 480, 50);
    ctx.font = '12px "Space Mono", monospace';
    ctx.fillStyle = '#3b4cff';
    ctx.fillText(`PHASE 0${idx + 1} // ${step.title}`, 20, 280);
    ctx.fillStyle = '#8f8f99';
    ctx.fillText(step.sub, 300, 280);

    return canvas.toDataURL('image/png');
  });
}

/**
 * Generates images for the 4 Use Cases Carousel
 */
export function generateUseCaseImages() {
  const cases = [
    { name: 'BUILDING DAMAGE', tag: 'STRUCTURAL ASSESSMENT', color: '#ff4338' },
    { name: 'FLOOD INUNDATION', tag: 'HYDROLOGICAL EVENT', color: '#00c8ff' },
    { name: 'INFRASTRUCTURE COLLAPSE', tag: 'BRIDGES & TRANSIT', color: '#ffb300' },
    { name: 'LANDSLIDE DEBRIS FLOW', tag: 'GEOTECHNICAL HAZARD', color: '#2cd97b' }
  ];

  return cases.map((item, idx) => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    const rng = createPRNG(100 + idx * 37);

    // Dark sleek background
    ctx.fillStyle = '#141418';
    ctx.fillRect(0, 0, 640, 420);

    // Satellite pattern
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = rng() > 0.6 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)';
      ctx.fillRect(rng() * 640, rng() * 420, rng() * 20 + 2, rng() * 20 + 2);
    }

    // Hazard zone polygon
    ctx.save();
    ctx.fillStyle = item.color;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(120, 100);
    ctx.bezierCurveTo(340, 70, 520, 220, 440, 320);
    ctx.bezierCurveTo(320, 360, 160, 320, 120, 200);
    ctx.closePath();
    ctx.fill();

    // High-visibility glowing outline
    ctx.globalAlpha = 1.0;
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Crosshairs
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(320, 210, 24, 0, Math.PI * 2);
    ctx.moveTo(280, 210); ctx.lineTo(360, 210);
    ctx.moveTo(320, 170); ctx.lineTo(320, 250);
    ctx.stroke();
    ctx.restore();

    // Data readouts
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`GEO-LOC: 36.7783° N, 119.4179° W`, 30, 45);
    ctx.font = '12px monospace';
    ctx.fillStyle = item.color;
    ctx.fillText(`[DEMO CASE STUDY // SATELLITE HR-8]`, 30, 70);

    return canvas.toDataURL('image/png');
  });
}

/**
 * Creates Three.js Texture objects from the procedural canvases
 */
export function createThreeSatelliteTextures() {
  const beforeCanvas = generateBeforeCanvas(1024, 1024);
  const afterCanvas = generateAfterCanvas(1024, 1024);
  const maskCanvas = generateMaskCanvas(1024, 1024);
  const heatmapCanvas = generateHeatmapCanvas(1024, 1024);

  const beforeTex = new THREE.CanvasTexture(beforeCanvas);
  const afterTex = new THREE.CanvasTexture(afterCanvas);
  const maskTex = new THREE.CanvasTexture(maskCanvas);
  const heatmapTex = new THREE.CanvasTexture(heatmapCanvas);

  [beforeTex, afterTex, maskTex, heatmapTex].forEach(tex => {
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
  });

  return {
    beforeTexture: beforeTex,
    afterTexture: afterTex,
    maskTexture: maskTex,
    heatmapTexture: heatmapTex
  };
}
