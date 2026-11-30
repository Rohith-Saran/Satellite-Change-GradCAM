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
 * Procedural Demo Scenario Scenes
 * - Building Damage (T1 intact baseline vs T2 post-event collapse)
 * - Flood Mapping (river, fields, roads, expanding inundation polygon with shimmer)
 * - Infrastructure Collapse (bridges and transit routes)
 * - Landslide Debris Flow (slope detachment & sediment chute)
 * Strictly procedural Canvas drawing with no external assets.
 */

export function generateBuildingDamageCanvasWithMode(mode = 't2', presetIndex = 0, width = 640, height = 420) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rngSeed = 42 + presetIndex * 53;
  const rng = createPRNG(rngSeed);

  const isT1 = (mode === 't1');
  const isMask = (mode === 'mask');
  const isHeatmap = (mode === 'heatmap');

  // 1. Earth & road base
  ctx.fillStyle = isMask ? '#08080a' : '#1c1e24';
  ctx.fillRect(0, 0, width, height);

  // 2. Street grid network
  ctx.strokeStyle = isMask ? '#14151a' : '#282b35';
  ctx.lineWidth = 18;

  [70, 150, 230, 310, 390].forEach(y => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();

    if (!isMask) {
      ctx.save();
      ctx.strokeStyle = '#e6debd';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
      ctx.restore();
    }
  });

  [80, 170, 260, 350, 440, 530, 620].forEach(x => {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();

    if (!isMask) {
      ctx.save();
      ctx.strokeStyle = '#e6debd';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
      ctx.restore();
    }
  });

  // 3. Buildings
  const buildings = [];
  const xBlocks = [18, 105, 195, 285, 375, 465, 555];
  const yBlocks = [15, 95, 175, 255, 335];

  xBlocks.forEach((bx) => {
    yBlocks.forEach((by) => {
      for (let sub = 0; sub < 2; sub++) {
        const bWidth = 24 + Math.floor(rng() * 12);
        const bHeight = 20 + Math.floor(rng() * 10);
        const offsetX = sub === 0 ? 6 : 38;
        const offsetY = 6 + Math.floor(rng() * 6);
        const bxPos = bx + offsetX;
        const byPos = by + offsetY;

        const inDamageZone = (bxPos > 220 && bxPos < 510 && byPos > 110 && byPos < 340);
        const isDestroyed = inDamageZone && rng() > 0.42;
        const isDamaged = inDamageZone && !isDestroyed && rng() > 0.25;

        buildings.push({
          x: bxPos,
          y: byPos,
          w: bWidth,
          h: bHeight,
          colorIdx: Math.floor(rng() * 5),
          isDestroyed,
          isDamaged
        });
      }
    });
  });

  const roofPalette = ['#9e978a', '#b5ad9e', '#827c71', '#6d685e', '#a36250'];

  if (!isMask) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    buildings.forEach(b => {
      ctx.fillRect(b.x + 4, b.y + 4, b.w, b.h);
    });
  }

  buildings.forEach(b => {
    if (isMask) {
      // AI CHANGE MASK MODE
      if (b.isDestroyed) {
        ctx.fillStyle = '#ff3333';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x, b.y, b.w, b.h);
      } else if (b.isDamaged) {
        ctx.fillStyle = '#ff9500';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = '#ffe082';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(b.x, b.y, b.w, b.h);
      } else {
        ctx.strokeStyle = '#3a3f4d';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(b.x, b.y, b.w, b.h);
      }
    } else if (!isT1 && b.isDestroyed) {
      // T2 or Heatmap: Destroyed
      ctx.fillStyle = '#222328';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      for (let s = 0; s < 12; s++) {
        ctx.fillStyle = rng() > 0.5 ? '#948f83' : '#454341';
        ctx.fillRect(b.x + rng() * b.w, b.y + rng() * b.h, 3, 3);
      }
      ctx.strokeStyle = '#ff3333';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
    } else if (!isT1 && b.isDamaged) {
      // T2 or Heatmap: Damaged
      ctx.fillStyle = roofPalette[b.colorIdx];
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = '#1a1917';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(b.x + 4, b.y + 3);
      ctx.lineTo(b.x + b.w * 0.6, b.y + b.h * 0.7);
      ctx.lineTo(b.x + b.w - 3, b.y + b.h - 4);
      ctx.stroke();
      ctx.strokeStyle = '#ff9500';
      ctx.lineWidth = 2.0;
      ctx.strokeRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
    } else {
      // Intact (or T1 baseline)
      ctx.fillStyle = roofPalette[b.colorIdx];
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(b.x + 4, b.y + 4, b.w * 0.35, b.h * 0.35);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }
  });

  // GRAD-CAM HEATMAP OVERLAY
  if (isHeatmap) {
    ctx.save();
    const cx = 360;
    const cy = 220;
    const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 220);
    grad.addColorStop(0.0, 'rgba(255, 0, 0, 0.85)');
    grad.addColorStop(0.3, 'rgba(255, 140, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(255, 240, 0, 0.55)');
    grad.addColorStop(0.75, 'rgba(0, 220, 100, 0.35)');
    grad.addColorStop(0.90, 'rgba(0, 120, 255, 0.20)');
    grad.addColorStop(1.0, 'rgba(0, 40, 180, 0.0)');

    ctx.fillStyle = grad;
    ctx.globalCompositeOperation = 'screen';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // HUD Top Bar
  ctx.fillStyle = 'rgba(12, 13, 16, 0.88)';
  ctx.fillRect(15, 15, width - 30, 32);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(15, 15, width - 30, 32);

  ctx.font = 'bold 11px monospace';
  if (isT1) {
    ctx.fillStyle = '#30d158';
    ctx.fillText('T1 // PRE-DISASTER BASELINE', 28, 35);
  } else if (isMask) {
    ctx.fillStyle = '#00c8ff';
    ctx.fillText('AI CHANGE MASK // STRUCTURAL POLYGONS', 28, 35);
  } else if (isHeatmap) {
    ctx.fillStyle = '#ffd60a';
    ctx.fillText('GRAD-CAM // NEURAL ATTENTION SALIENCE', 28, 35);
  } else {
    ctx.fillStyle = '#ff453a';
    ctx.fillText('T2 // POST-DISASTER ASSESSMENT', 28, 35);
  }

  ctx.fillStyle = '#a0a3b1';
  ctx.font = '10px monospace';
  ctx.fillText('SENSOR: OPTICAL 0.5M | 34.0522° N, 118.2437° W', 300, 35);

  return canvas;
}

export function generateFloodMappingCanvasWithMode(mode = 't2', presetIndex = 0, width = 640, height = 420) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rngSeed = 88 + presetIndex * 47;
  const rng = createPRNG(rngSeed);

  const isT1 = (mode === 't1');
  const isMask = (mode === 'mask');
  const isHeatmap = (mode === 'heatmap');

  // Dry land patchwork
  ctx.fillStyle = isMask ? '#0a0b0e' : '#414d35';
  ctx.fillRect(0, 0, width, height);

  if (!isMask) {
    const fieldPalette = ['#3d4a34', '#4b5c3e', '#596947', '#6e654b', '#5c543f', '#44543b'];
    for (let x = 0; x < width; x += 65) {
      for (let y = 0; y < height; y += 50) {
        ctx.fillStyle = fieldPalette[Math.floor(rng() * fieldPalette.length)];
        ctx.fillRect(x + 2, y + 2, 61, 46);
      }
    }

    ctx.strokeStyle = '#858074';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 180);
    ctx.lineTo(width, 140);
    ctx.moveTo(220, 0);
    ctx.lineTo(260, height);
    ctx.stroke();
  }

  // Meandering River
  ctx.save();
  ctx.strokeStyle = isMask ? '#003366' : '#0f223d';
  ctx.lineWidth = 42;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.bezierCurveTo(90, 110, 140, 180, 240, 210);
  ctx.bezierCurveTo(340, 240, 420, 200, 520, 290);
  ctx.bezierCurveTo(570, 340, 610, 390, 630, height);
  ctx.stroke();
  ctx.restore();

  // Inundation polygon (only on T2, Mask, or Heatmap)
  if (!isT1) {
    ctx.save();
    if (isMask) {
      ctx.fillStyle = '#00e5ff';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
    } else {
      ctx.fillStyle = 'rgba(0, 175, 245, 0.48)';
      ctx.strokeStyle = 'rgba(140, 235, 255, 0.85)';
      ctx.lineWidth = 2.2;
    }

    ctx.beginPath();
    ctx.moveTo(40, 0);
    ctx.bezierCurveTo(100, 70, 180, 120, 280, 140);
    ctx.bezierCurveTo(390, 160, 480, 130, 560, 190);
    ctx.bezierCurveTo(630, 240, 640, 330, 640, height);
    ctx.lineTo(380, height);
    ctx.bezierCurveTo(310, 360, 220, 340, 150, 380);
    ctx.bezierCurveTo(80, 350, 40, 280, 20, 190);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (!isMask) {
      // Submerged bridge alert
      ctx.strokeStyle = '#ff3333';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(245, 210, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // GRAD-CAM HEATMAP OVERLAY
  if (isHeatmap) {
    ctx.save();
    const cx = 380;
    const cy = 250;
    const grad = ctx.createRadialGradient(cx, cy, 30, cx, cy, 260);
    grad.addColorStop(0.0, 'rgba(255, 0, 0, 0.82)');
    grad.addColorStop(0.35, 'rgba(255, 160, 0, 0.70)');
    grad.addColorStop(0.60, 'rgba(0, 230, 180, 0.55)');
    grad.addColorStop(0.85, 'rgba(0, 100, 255, 0.30)');
    grad.addColorStop(1.0, 'rgba(0, 30, 160, 0.0)');

    ctx.fillStyle = grad;
    ctx.globalCompositeOperation = 'screen';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // HUD Top Bar
  ctx.fillStyle = 'rgba(12, 13, 16, 0.88)';
  ctx.fillRect(15, 15, width - 30, 32);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(15, 15, width - 30, 32);

  ctx.font = 'bold 11px monospace';
  if (isT1) {
    ctx.fillStyle = '#30d158';
    ctx.fillText('T1 // PRE-FLOOD DRY BASELINE', 28, 35);
  } else if (isMask) {
    ctx.fillStyle = '#00e5ff';
    ctx.fillText('AI INUNDATION MASK // HYDROLOGICAL VECTOR', 28, 35);
  } else if (isHeatmap) {
    ctx.fillStyle = '#ffd60a';
    ctx.fillText('GRAD-CAM // SPECTRAL WATER ATTENTION', 28, 35);
  } else {
    ctx.fillStyle = '#00c8ff';
    ctx.fillText('T2 // POST-FLOOD INUNDATION PASS', 28, 35);
  }

  ctx.fillStyle = '#a0a3b1';
  ctx.font = '10px monospace';
  ctx.fillText('VNIR SPECTRAL | 29.9511° N, 90.0715° W', 310, 35);

  return canvas;
}

/**
 * Computes live difference mask and Grad-CAM salience from any two uploaded images
 */
export function generateDiffCanvasFromImages(imgBeforeEl, imgAfterEl, mode = 'mask', width = 640, height = 420) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Draw after image as base
  ctx.drawImage(imgAfterEl, 0, 0, width, height);

  if (mode === 't2') return canvas;
  if (mode === 't1') {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(imgBeforeEl, 0, 0, width, height);
    return canvas;
  }

  // Sample pixel difference
  const c1 = document.createElement('canvas');
  c1.width = width; c1.height = height;
  const ctx1 = c1.getContext('2d');
  ctx1.drawImage(imgBeforeEl, 0, 0, width, height);
  const data1 = ctx1.getImageData(0, 0, width, height).data;

  const c2 = document.createElement('canvas');
  c2.width = width; c2.height = height;
  const ctx2 = c2.getContext('2d');
  ctx2.drawImage(imgAfterEl, 0, 0, width, height);
  const data2 = ctx2.getImageData(0, 0, width, height).data;

  const diffImg = ctx.createImageData(width, height);
  const d = diffImg.data;

  for (let i = 0; i < data1.length; i += 4) {
    const diffR = Math.abs(data1[i] - data2[i]);
    const diffG = Math.abs(data1[i + 1] - data2[i + 1]);
    const diffB = Math.abs(data1[i + 2] - data2[i + 2]);
    const delta = (diffR + diffG + diffB) / 3;

    if (mode === 'mask') {
      if (delta > 35) {
        d[i] = 255;     // Red
        d[i + 1] = 50;  // Green
        d[i + 2] = 50;  // Blue
        d[i + 3] = 210; // Alpha
      } else {
        d[i] = 0;
        d[i + 1] = 0;
        d[i + 2] = 0;
        d[i + 3] = 0;
      }
    } else if (mode === 'heatmap') {
      if (delta > 20) {
        const norm = Math.min(1.0, delta / 120);
        d[i] = Math.floor(255 * norm);
        d[i + 1] = Math.floor(255 * (1.0 - norm * 0.5));
        d[i + 2] = Math.floor(50 * (1.0 - norm));
        d[i + 3] = Math.floor(180 * norm);
      } else {
        d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; d[i + 3] = 0;
      }
    }
  }

  // Draw difference layer
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = width; diffCanvas.height = height;
  diffCanvas.getContext('2d').putImageData(diffImg, 0, 0);

  ctx.drawImage(diffCanvas, 0, 0);

  // HUD
  ctx.fillStyle = 'rgba(12, 13, 16, 0.88)';
  ctx.fillRect(15, 15, width - 30, 32);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.strokeRect(15, 15, width - 30, 32);
  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = mode === 'mask' ? '#ff3333' : '#ffd60a';
  ctx.fillText(mode === 'mask' ? 'USER UPLOAD // REAL-TIME CHANGE MASK' : 'USER UPLOAD // NEURAL SALIENCE HEATMAP', 28, 35);

  return canvas;
}

/**
 * Returns real valid GeoJSON data for client-side download
 */
export function generateDisasterGeoJSON(scenarioId = 'building-damage') {
  if (scenarioId === 'flood-mapping') {
    return {
      type: 'FeatureCollection',
      metadata: {
        event: 'Hydrological Flood Inundation Assessment',
        sensor: 'Optical Multi-Spectral VNIR 0.8M',
        generated_at: new Date().toISOString(),
        crs: 'EPSG:4326',
        inundation_area_km2: 4.82,
        data_tier: 'DEMO_SYNTHETIC'
      },
      features: [
        {
          type: 'Feature',
          id: 'FL-001',
          properties: {
            classification: 'PRIMARY_INUNDATION',
            depth_est_meters: 2.4,
            hazard_level: 'CRITICAL',
            submerged_assets: ['Bridge Span #2', 'County Highway 9']
          },
          geometry: {
            type: 'Polygon',
            coordinates: [[
              [-90.0715, 29.9511],
              [-90.0680, 29.9535],
              [-90.0620, 29.9560],
              [-90.0580, 29.9520],
              [-90.0640, 29.9480],
              [-90.0715, 29.9511]
            ]]
          }
        }
      ]
    };
  }

  // Building Damage
  return {
    type: 'FeatureCollection',
    metadata: {
      event: 'Urban Structural Damage Assessment',
      sensor: 'High-Resolution 0.5M Satellite Telemetry',
      generated_at: new Date().toISOString(),
      crs: 'EPSG:4326',
      total_assessed: 142,
      collapsed_count: 18,
      damaged_count: 24,
      data_tier: 'DEMO_SYNTHETIC'
    },
    features: [
      {
        type: 'Feature',
        id: 'BLD-042',
        properties: {
          damage_grade: 'DESTROYED',
          structural_state: 'PANCAKE_COLLAPSE',
          confidence: 0.964,
          area_m2: 420.5,
          cadastral_block: 'BLK-12'
        },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [-118.2437, 34.0522],
            [-118.2432, 34.0522],
            [-118.2432, 34.0518],
            [-118.2437, 34.0518],
            [-118.2437, 34.0522]
          ]]
        }
      },
      {
        type: 'Feature',
        id: 'BLD-043',
        properties: {
          damage_grade: 'DAMAGED',
          structural_state: 'ROOF_FISSURE_PARTIAL',
          confidence: 0.912,
          area_m2: 380.0,
          cadastral_block: 'BLK-12'
        },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [-118.2428, 34.0522],
            [-118.2423, 34.0522],
            [-118.2423, 34.0518],
            [-118.2428, 34.0518],
            [-118.2428, 34.0522]
          ]]
        }
      }
    ]
  };
}

/**
 * Returns formatted JSON assessment report for download
 */
export function generateDisasterReportJSON(scenarioId = 'building-damage', stats = {}) {
  return {
    report_header: {
      title: 'Satellite Change Detection & Explainability Report',
      model_backbone: 'Dual-Branch Siamese ResNet-50 + Grad-CAM Engine',
      run_timestamp: new Date().toISOString(),
      license: 'Academic College Mini-Project Demo Showcase'
    },
    scenario: scenarioId,
    analytics_summary: stats,
    disclaimer: 'This assessment is generated for academic research demonstration purposes.'
  };
}

export function generateInfrastructureCanvasWithMode(mode = 't2', presetIndex = 0, width = 640, height = 420) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rngSeed = 55 + presetIndex * 31;
  const rng = createPRNG(rngSeed);

  const isT1 = (mode === 't1');
  const isMask = (mode === 'mask');
  const isHeatmap = (mode === 'heatmap');

  // Rocky gorge / canyon base
  ctx.fillStyle = isMask ? '#0a0b10' : '#32373e';
  ctx.fillRect(0, 0, width, height);

  // Elevation contours in gorge
  if (!isMask) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let c = 30; c < height; c += 40) {
      ctx.beginPath();
      ctx.moveTo(0, c);
      ctx.bezierCurveTo(160, c - 15, 380, c + 15, width, c - 5);
      ctx.stroke();
    }
  }

  // Deep canyon river
  const riverY = 160;
  const riverH = 100;
  ctx.fillStyle = isMask ? '#081220' : '#102233';
  ctx.fillRect(0, riverY, width, riverH);

  // Highway viaduct coordinates
  const deckX = 190;
  const deckW = 80;
  const breakY1 = 180;
  const breakY2 = 240;

  // Pier foundation supports
  [50, 130, 270, 350].forEach(py => {
    ctx.fillStyle = isMask ? '#141720' : '#22252a';
    ctx.fillRect(deckX - 10, py, deckW + 20, 14);
  });

  // Viaduct Approaches: North & South
  const drawDeckSection = (y1, y2) => {
    ctx.fillStyle = isMask ? '#181b24' : '#616570';
    ctx.fillRect(deckX, y1, deckW, y2 - y1);

    if (!isMask) {
      // White dashed center divider
      ctx.save();
      ctx.strokeStyle = '#e6debd';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(deckX + deckW / 2, y1);
      ctx.lineTo(deckX + deckW / 2, y2);
      ctx.stroke();
      ctx.restore();

      // Guard rails
      ctx.strokeStyle = '#3a3d45';
      ctx.lineWidth = 2;
      ctx.strokeRect(deckX, y1, deckW, y2 - y1);
    }
  };

  // North Approach
  drawDeckSection(0, breakY1);
  // South Approach
  drawDeckSection(breakY2, height);

  // Center Span (Crosses River)
  if (isT1) {
    // T1: INTACT bridge continues uninterrupted
    drawDeckSection(breakY1, breakY2);

    // Operational traffic indicators
    ctx.fillStyle = '#4488ff';
    ctx.fillRect(deckX + 18, 195, 12, 20);
    ctx.fillStyle = '#e6debd';
    ctx.fillRect(deckX + 50, 220, 12, 18);
  } else {
    // T2, Mask, or Heatmap: SEVERED center span
    if (isMask) {
      // AI Change Detection Mask: Electric Cyan fill & neon contour over collapsed span
      ctx.save();
      ctx.fillStyle = 'rgba(0, 240, 255, 0.82)';
      ctx.fillRect(deckX - 2, breakY1, deckW + 4, breakY2 - breakY1);

      // Dropped rubble mask in river
      ctx.beginPath();
      ctx.moveTo(deckX + 10, breakY1 + 15);
      ctx.lineTo(deckX + deckW + 15, breakY1 + 35);
      ctx.lineTo(deckX + deckW + 5, breakY2 + 20);
      ctx.lineTo(deckX - 5, breakY2);
      ctx.closePath();
      ctx.fill();

      // Neon glowing border
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(deckX - 2, breakY1, deckW + 4, breakY2 - breakY1);
      ctx.restore();
    } else if (isHeatmap) {
      // Grad-CAM Heatmap: Thermal attention gradient focused on structural shear
      ctx.fillStyle = '#102233';
      ctx.fillRect(deckX, breakY1, deckW, breakY2 - breakY1);

      ctx.save();
      const centerX = deckX + deckW / 2;
      const centerY = (breakY1 + breakY2) / 2;
      const rad = 130;
      const grad = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, rad);
      grad.addColorStop(0.0, 'rgba(255, 20, 20, 0.95)');    // Intense red core at collapse
      grad.addColorStop(0.25, 'rgba(255, 160, 0, 0.85)');   // Orange/yellow
      grad.addColorStop(0.55, 'rgba(0, 220, 255, 0.60)');   // Cyan
      grad.addColorStop(0.85, 'rgba(0, 60, 180, 0.25)');    // Deep blue
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // T2 Post-Disaster: Fractured span fallen into river
      ctx.fillStyle = '#102233';
      ctx.fillRect(deckX, breakY1, deckW, breakY2 - breakY1);

      // Broken concrete slabs tilted in the water
      ctx.fillStyle = '#4e525c';
      ctx.save();
      ctx.translate(deckX + 25, breakY1 + 25);
      ctx.rotate(0.24);
      ctx.fillRect(-15, -10, 48, 28);
      ctx.strokeStyle = '#22252a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-15, -10, 48, 28);
      ctx.restore();

      ctx.save();
      ctx.translate(deckX + 45, breakY2 - 15);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#454952';
      ctx.fillRect(-20, -8, 42, 22);
      ctx.restore();

      // Jagged fracture cracks at shear edges
      ctx.strokeStyle = '#1b1d22';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(deckX, breakY1);
      ctx.lineTo(deckX + 20, breakY1 + 6);
      ctx.lineTo(deckX + 50, breakY1 - 4);
      ctx.lineTo(deckX + deckW, breakY1 + 3);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(deckX, breakY2);
      ctx.lineTo(deckX + 30, breakY2 - 5);
      ctx.lineTo(deckX + 60, breakY2 + 4);
      ctx.lineTo(deckX + deckW, breakY2 - 2);
      ctx.stroke();

      // Amber hazard outline
      ctx.strokeStyle = '#ffb300';
      ctx.lineWidth = 2;
      ctx.strokeRect(deckX - 6, breakY1 - 8, deckW + 12, (breakY2 - breakY1) + 16);

      // Detour warning markers
      ctx.fillStyle = '#ff3333';
      ctx.fillRect(deckX + 10, breakY1 - 32, 60, 14);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8px monospace';
      ctx.fillText('ROAD SEVERED', deckX + 14, breakY1 - 22);
    }
  }

  // HUD Top Bar
  ctx.fillStyle = 'rgba(12, 13, 16, 0.88)';
  ctx.fillRect(15, 15, width - 30, 32);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(15, 15, width - 30, 32);

  ctx.font = 'bold 11px monospace';
  if (isT1) {
    ctx.fillStyle = '#2cd97b';
    ctx.fillText('TRANSIT LIFELINES // INTACT VIADUCT BASELINE (T1)', 28, 35);
  } else if (isMask) {
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('AI CHANGE MASK // SEVERED LIFELINE DETECTION', 28, 35);
  } else if (isHeatmap) {
    ctx.fillStyle = '#ffaa00';
    ctx.fillText('GRAD-CAM ATTENTION // STRUCTURAL BREAK SALIENCE', 28, 35);
  } else {
    ctx.fillStyle = '#ffb300';
    ctx.fillText('TRANSIT LIFELINES // VIADUCT COLLAPSE (T2)', 28, 35);
  }

  ctx.fillStyle = '#a0a3b1';
  ctx.font = '10px monospace';
  ctx.fillText('OPTICAL HR | 37.7749° N, 122.4194° W', 340, 35);

  // Legend
  ctx.fillStyle = 'rgba(12, 13, 16, 0.90)';
  ctx.fillRect(15, height - 42, width - 30, 30);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.strokeRect(15, height - 42, width - 30, 30);

  if (isT1) {
    ctx.fillStyle = '#616570'; ctx.fillRect(30, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.font = '10px monospace';
    ctx.fillText('OPERATIONAL SPAN', 46, height - 23);

    ctx.fillStyle = '#2cd97b'; ctx.fillRect(200, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.fillText('CLEAR LOGISTICS ROUTE', 216, height - 23);
  } else if (isMask) {
    ctx.fillStyle = '#00f0ff'; ctx.fillRect(30, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.font = '10px monospace';
    ctx.fillText('COLLAPSE MASK (ANOMALY)', 46, height - 23);

    ctx.fillStyle = '#181b24'; ctx.fillRect(220, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.fillText('UNCHANGED ROADBED', 236, height - 23);
  } else if (isHeatmap) {
    ctx.fillStyle = '#ff2222'; ctx.fillRect(30, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.font = '10px monospace';
    ctx.fillText('HIGH NEURAL FOCUS', 46, height - 23);

    ctx.fillStyle = '#00ddff'; ctx.fillRect(200, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.fillText('DIFFUSE CONTEXT', 216, height - 23);
  } else {
    ctx.fillStyle = '#616570'; ctx.fillRect(30, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.font = '10px monospace';
    ctx.fillText('OPERATIONAL SPAN', 46, height - 23);

    ctx.fillStyle = '#ffb300'; ctx.fillRect(180, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.fillText('COMPROMISED SECTOR', 196, height - 23);

    ctx.fillStyle = '#ff3333'; ctx.fillRect(350, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.fillText('SEVERED BRIDGE', 366, height - 23);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillText('[SYNTHETIC DEMO]', width - 140, height - 23);

  return canvas;
}

export function generateInfrastructureCanvas(width = 640, height = 420) {
  return generateInfrastructureCanvasWithMode('t2', 0, width, height);
}

export function generateLandslideCanvasWithMode(mode = 't2', presetIndex = 0, width = 640, height = 420) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rngSeed = 15 + presetIndex * 41;
  const rng = createPRNG(rngSeed);

  const isT1 = (mode === 't1');
  const isMask = (mode === 'mask');
  const isHeatmap = (mode === 'heatmap');

  // Mountain forest canopy
  ctx.fillStyle = isMask ? '#080d08' : '#2d3b28';
  ctx.fillRect(0, 0, width, height);

  // Topographical elevation contours
  ctx.strokeStyle = isMask ? 'rgba(255, 255, 255, 0.03)' : 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let c = 40; c < height; c += 35) {
    ctx.beginPath();
    ctx.moveTo(0, c + Math.sin(c) * 15);
    ctx.bezierCurveTo(180, c - 20, 360, c + 25, width, c - 10);
    ctx.stroke();
  }

  // Canopy texture dots if not mask
  if (!isMask) {
    for (let i = 0; i < 350; i++) {
      const cx = rng() * width;
      const cy = rng() * height;
      const cr = 3 + rng() * 6;
      ctx.fillStyle = rng() > 0.5 ? '#263322' : '#34432f';
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Mountain highway in valley
  ctx.strokeStyle = isMask ? '#181e18' : '#5c5a54';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(0, 340);
  ctx.bezierCurveTo(200, 320, 420, 360, width, 330);
  ctx.stroke();

  if (!isMask) {
    ctx.save();
    ctx.strokeStyle = '#e6debd';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 340);
    ctx.bezierCurveTo(200, 320, 420, 360, width, 330);
    ctx.stroke();
    ctx.restore();
  }

  // Landslide Path Definition
  const drawChutePath = () => {
    ctx.beginPath();
    ctx.moveTo(310, 30);
    ctx.bezierCurveTo(280, 90, 240, 160, 250, 230);
    ctx.bezierCurveTo(230, 280, 200, 320, 170, 350); // Deposition fan across highway
    ctx.bezierCurveTo(260, 370, 380, 360, 360, 330);
    ctx.bezierCurveTo(340, 270, 330, 200, 345, 140);
    ctx.bezierCurveTo(350, 90, 340, 50, 310, 30);
    ctx.closePath();
  };

  if (!isT1) {
    if (isMask) {
      // AI Change Mask: Electric Cyan polygon fill & neon glowing perimeter
      ctx.save();
      ctx.fillStyle = 'rgba(0, 240, 255, 0.84)';
      drawChutePath();
      ctx.fill();

      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 15;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    } else if (isHeatmap) {
      // Grad-CAM Heatmap: Thermal salience along the scarp crown and road impact fan
      ctx.save();
      // Crown scarp heat
      const grad1 = ctx.createRadialGradient(310, 70, 0, 310, 70, 110);
      grad1.addColorStop(0.0, 'rgba(255, 20, 20, 0.95)');
      grad1.addColorStop(0.3, 'rgba(255, 170, 0, 0.85)');
      grad1.addColorStop(0.6, 'rgba(0, 220, 255, 0.55)');
      grad1.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
      ctx.fillStyle = grad1;
      ctx.beginPath();
      ctx.arc(310, 70, 110, 0, Math.PI * 2);
      ctx.fill();

      // Road deposition fan heat
      const grad2 = ctx.createRadialGradient(270, 335, 0, 270, 335, 130);
      grad2.addColorStop(0.0, 'rgba(255, 20, 20, 0.95)');
      grad2.addColorStop(0.35, 'rgba(255, 170, 0, 0.85)');
      grad2.addColorStop(0.7, 'rgba(0, 220, 255, 0.55)');
      grad2.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
      ctx.fillStyle = grad2;
      ctx.beginPath();
      ctx.arc(270, 335, 130, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // T2 Post-Disaster: Bare earth scar tearing down mountain
      ctx.save();
      ctx.fillStyle = '#694e36';
      drawChutePath();
      ctx.fill();

      // Internal sediment striations
      ctx.strokeStyle = '#4e3826';
      ctx.lineWidth = 1.5;
      for (let s = 60; s < 320; s += 25) {
        ctx.beginPath();
        ctx.moveTo(270 + Math.sin(s) * 30, s);
        ctx.lineTo(290 + Math.cos(s) * 40, s + 22);
        ctx.stroke();
      }

      // Debris boulders and scree
      for (let b = 0; b < 35; b++) {
        ctx.fillStyle = rng() > 0.5 ? '#8f7760' : '#453526';
        ctx.fillRect(220 + rng() * 120, 120 + rng() * 220, 4 + rng() * 4, 3 + rng() * 3);
      }

      // Geotechnical hazard boundary outline
      ctx.strokeStyle = '#2cd97b';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();

      // Highway blockage alert
      ctx.fillStyle = '#ff3333';
      ctx.fillRect(230, 320, 80, 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8px monospace';
      ctx.fillText('HIGHWAY BURIED', 236, 329);
    }
  }

  // HUD Top Bar
  ctx.fillStyle = 'rgba(12, 13, 16, 0.88)';
  ctx.fillRect(15, 15, width - 30, 32);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(15, 15, width - 30, 32);

  ctx.font = 'bold 11px monospace';
  if (isT1) {
    ctx.fillStyle = '#2cd97b';
    ctx.fillText('GEOTECHNICAL HAZARD // PRE-EVENT STABLE SLOPE (T1)', 28, 35);
  } else if (isMask) {
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('AI CHANGE MASK // LANDSLIDE RUNOUT MASK', 28, 35);
  } else if (isHeatmap) {
    ctx.fillStyle = '#ffaa00';
    ctx.fillText('GRAD-CAM ATTENTION // MASS WASTING SALIENCE', 28, 35);
  } else {
    ctx.fillStyle = '#2cd97b';
    ctx.fillText('GEOTECHNICAL HAZARD // SLOPE DETACHMENT (T2)', 28, 35);
  }

  ctx.fillStyle = '#a0a3b1';
  ctx.font = '10px monospace';
  ctx.fillText('SLOPE STABILITY SENSOR | 46.8523° N, 121.7603° W', 310, 35);

  // Legend
  ctx.fillStyle = 'rgba(12, 13, 16, 0.90)';
  ctx.fillRect(15, height - 42, width - 30, 30);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.strokeRect(15, height - 42, width - 30, 30);

  if (isT1) {
    ctx.fillStyle = '#2d3b28'; ctx.fillRect(30, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.font = '10px monospace';
    ctx.fillText('STABLE CANOPY', 46, height - 23);

    ctx.fillStyle = '#2cd97b'; ctx.fillRect(180, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.fillText('OPEN HIGHWAY CORRIDOR', 196, height - 23);
  } else if (isMask) {
    ctx.fillStyle = '#00f0ff'; ctx.fillRect(30, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.font = '10px monospace';
    ctx.fillText('SLOPE FAILURE MASK', 46, height - 23);

    ctx.fillStyle = '#080d08'; ctx.fillRect(200, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.fillText('STABLE MOUNTAIN FOREST', 216, height - 23);
  } else if (isHeatmap) {
    ctx.fillStyle = '#ff2222'; ctx.fillRect(30, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.font = '10px monospace';
    ctx.fillText('PRIMARY ACTIVATION (SCARP & ROAD)', 46, height - 23);

    ctx.fillStyle = '#00ddff'; ctx.fillRect(280, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.fillText('UNIMPACTED TERRAIN', 296, height - 23);
  } else {
    ctx.fillStyle = '#2d3b28'; ctx.fillRect(30, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.font = '10px monospace';
    ctx.fillText('STABLE CANOPY', 46, height - 23);

    ctx.fillStyle = '#694e36'; ctx.fillRect(180, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.fillText('DEBRIS RUNOUT', 196, height - 23);

    ctx.fillStyle = '#2cd97b'; ctx.fillRect(350, height - 31, 9, 9);
    ctx.fillStyle = '#ffffff'; ctx.fillText('FAILURE SCAR', 366, height - 23);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillText('[SYNTHETIC DEMO]', width - 140, height - 23);

  return canvas;
}

export function generateLandslideCanvas(width = 640, height = 420) {
  return generateLandslideCanvasWithMode('t2', 0, width, height);
}

export function generateBuildingDamageCanvas(isPostEvent = true, width = 640, height = 420) {
  return generateBuildingDamageCanvasWithMode(isPostEvent ? 't2' : 't1', 0, width, height);
}

export function generateFloodMappingCanvas(width = 640, height = 420) {
  return generateFloodMappingCanvasWithMode('t2', 0, width, height);
}

/**
 * Returns scenario data URLs for the 4 carousel cards
 */
export function generateUseCaseImages() {
  const bPost = generateBuildingDamageCanvasWithMode('t2', 0).toDataURL('image/png');
  const flood = generateFloodMappingCanvasWithMode('t2', 0).toDataURL('image/png');
  const infra = generateInfrastructureCanvas().toDataURL('image/png');
  const slide = generateLandslideCanvas().toDataURL('image/png');

  return [bPost, flood, infra, slide];
}

/**
 * Returns comprehensive scenario details for the inspection modal
 */
export function getScenarioModalData() {
  const bT1 = generateBuildingDamageCanvasWithMode('t1', 0).toDataURL('image/png');
  const bT2 = generateBuildingDamageCanvasWithMode('t2', 0).toDataURL('image/png');
  const bMask = generateBuildingDamageCanvasWithMode('mask', 0).toDataURL('image/png');
  const bHeat = generateBuildingDamageCanvasWithMode('heatmap', 0).toDataURL('image/png');

  const fT1 = generateFloodMappingCanvasWithMode('t1', 0).toDataURL('image/png');
  const fT2 = generateFloodMappingCanvasWithMode('t2', 0).toDataURL('image/png');
  const fMask = generateFloodMappingCanvasWithMode('mask', 0).toDataURL('image/png');
  const fHeat = generateFloodMappingCanvasWithMode('heatmap', 0).toDataURL('image/png');

  const iT1 = generateInfrastructureCanvasWithMode('t1', 0).toDataURL('image/png');
  const iT2 = generateInfrastructureCanvasWithMode('t2', 0).toDataURL('image/png');
  const iMask = generateInfrastructureCanvasWithMode('mask', 0).toDataURL('image/png');
  const iHeat = generateInfrastructureCanvasWithMode('heatmap', 0).toDataURL('image/png');

  const lT1 = generateLandslideCanvasWithMode('t1', 0).toDataURL('image/png');
  const lT2 = generateLandslideCanvasWithMode('t2', 0).toDataURL('image/png');
  const lMask = generateLandslideCanvasWithMode('mask', 0).toDataURL('image/png');
  const lHeat = generateLandslideCanvasWithMode('heatmap', 0).toDataURL('image/png');

  return [
    {
      id: 'building-damage',
      title: 'Building Damage Assessment',
      tag: 'STRUCTURAL ASSESSMENT // POST-DISASTER',
      badge: '[SYNTHETIC DEMO // INTERACTIVE PLAYGROUND]',
      img: bT2,
      imgT1: bT1,
      imgT2: bT2,
      imgMask: bMask,
      imgHeatmap: bHeat,
      hasInteractivePlayground: true,
      hasTimeToggle: true,
      desc: 'Automated rapid damage classification across residential and commercial building blocks following catastrophic seismic shocks or hurricane strikes. The Siamese network cross-references pre-disaster building cadastral footprints against high-resolution post-event telemetry to categorize structural collapse levels.',
      helps: [
        'Rapidly scans wide-area satellite swaths within minutes to identify high-density structural collapse clusters for emergency urban search and rescue (USAR) units.',
        'Generates explainable Grad-CAM heatmaps that highlight specific wall and roof failures, differentiating structural pancake collapse from superficial cosmetic damage.',
        'Directly exports georeferenced damage classifications into open GIS formats for immediate FEMA and UN-OCHA disaster coordination pipelines.'
      ],
      limits: [
        'Steep off-nadir satellite look angles and long building shadows can obscure ground-level structural collapse or lower-story pancake failures.',
        'Superficial roof changes (such as tarps, dust accumulation, or solar panel glare) can trigger false-positive anomalies requiring human verification before heavy equipment deployment.'
      ]
    },
    {
      id: 'flood-mapping',
      title: 'Flood Inundation & Hydrological Mapping',
      tag: 'HYDROLOGICAL DISASTER // FLOODPLAIN ANALYSIS',
      badge: '[SYNTHETIC DEMO // INTERACTIVE PLAYGROUND]',
      img: fT2,
      imgT1: fT1,
      imgT2: fT2,
      imgMask: fMask,
      imgHeatmap: fHeat,
      hasInteractivePlayground: true,
      hasTimeToggle: true,
      desc: 'Rapid boundary delineation of sudden inundation fronts across river valleys, agricultural lowlands, and urban drainage corridors. The model isolates water spectral absorption differences to separate standing floodwaters from baseline moisture, mapping submerged road segments and isolated settlements.',
      helps: [
        'Delineates expanding water boundary perimeters across complex mixed agricultural and residential terrain to forecast downstream inundation trajectories.',
        'Identifies submerged transit intersections and severed bridge approaches to safeguard emergency boat evacuation and amphibious rescue logistics.',
        'Employs spectral attention weights to verify genuine standing water depth against baseline seasonal soil moisture variations.'
      ],
      limits: [
        'Optical satellite sensors cannot penetrate dense storm cloud decks or severe rain systems during active landfall (relies on complementary synthetic radar SAR fusion).',
        'Seasonal irrigation regimes, wet agricultural paddies, and tidal estuarine flats can mimic disaster inundation without human hydrological baseline cross-validation.'
      ]
    },
    {
      id: 'infrastructure-collapse',
      title: 'Infrastructure & Transit Route Monitoring',
      tag: 'BRIDGES & TRANSIT // LIFELINE CORRIDORS',
      badge: '[SYNTHETIC DEMO // INTERACTIVE PLAYGROUND]',
      img: iT2,
      imgT1: iT1,
      imgT2: iT2,
      imgMask: iMask,
      imgHeatmap: iHeat,
      hasInteractivePlayground: true,
      hasTimeToggle: true,
      desc: 'Continuous structural monitoring of critical highway viaducts, bridge spans, and primary logistics corridors. Compares optical high-resolution passes to immediately flag structural displacement, broken spans, and debris obstructions along critical supply channels.',
      helps: [
        'Pinpoints compromised bridge spans and severed highway segments before emergency logistics convoys are dispatched into dead-end disaster zones.',
        'Focuses neural attention on bridge expansion joints and foundation abutments to verify structural integrity.',
        'Assists civil engineering assessment teams by ranking transit route repair priorities based on critical population accessibility.'
      ],
      limits: [
        'Sub-surface concrete cracking or internal foundation erosion without visible surface displacement cannot be resolved from optical overhead passes.',
        'Temporary construction works, resurfacing asphalt, or heavy utility vehicle staging can generate localized false-positive change alerts.'
      ]
    },
    {
      id: 'landslide-debris-flow',
      title: 'Landslide Scarp & Debris Flow Tracking',
      tag: 'GEOTECHNICAL HAZARD // SLOPE DETACHMENT',
      badge: '[SYNTHETIC DEMO // INTERACTIVE PLAYGROUND]',
      img: lT2,
      imgT1: lT1,
      imgT2: lT2,
      imgMask: lMask,
      imgHeatmap: lHeat,
      hasInteractivePlayground: true,
      hasTimeToggle: true,
      desc: 'Detection and runout tracking of catastrophic slope detachments, mudflows, and rockslides across mountainous corridors. The model measures vegetation stripping and soil exposure signatures to trace flow chutes down to populated valley basins.',
      helps: [
        'Maps steep-slope detachment scarps and downslope runout tracks threatening mountain villages and transit arteries.',
        'Identifies river damming choke points where debris deposits create temporary lakes that risk secondary catastrophic flash flooding.',
        'Quantifies total displaced sediment footprint to estimate civil clearance timelines and heavy machinery requirements.'
      ],
      limits: [
        'Dense mountain tree canopy can partially conceal initial slow ground creeping and tensile tension cracks until major catastrophic slope detachment occurs.',
        'Deep mountain shadows during low sun elevation angles can degrade optical change detection sensitivity along steep northern aspects.'
      ]
    }
  ];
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
