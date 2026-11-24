import{g as u,S as g}from"./gsap-CWHrmnoq.js";import{G as L,V as y,B as W,a as w,S as R,C,N,P as O,b as T,L as B,c as G,d as z,D as q,M as H,e as P,f as _,g as U,h as V,i as F,W as X}from"./three-Dz0WuBqB.js";import{L as Y}from"./lenis-Jda8asus.js";(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const t of document.querySelectorAll('link[rel="modulepreload"]'))i(t);new MutationObserver(t=>{for(const r of t)if(r.type==="childList")for(const n of r.addedNodes)n.tagName==="LINK"&&n.rel==="modulepreload"&&i(n)}).observe(document,{childList:!0,subtree:!0});function s(t){const r={};return t.integrity&&(r.integrity=t.integrity),t.referrerPolicy&&(r.referrerPolicy=t.referrerPolicy),t.crossOrigin==="use-credentials"?r.credentials="include":t.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function i(t){if(t.ep)return;t.ep=!0;const r=s(t);fetch(t.href,r)}})();const $=`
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
`,j=`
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
`;function J(){try{const o=document.createElement("canvas");return!!(window.WebGLRenderingContext&&(o.getContext("webgl")||o.getContext("experimental-webgl")))}catch{return!1}}function b(){return window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches}function A(){return window.innerWidth<=768||/Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent)}function E(){return Math.min(window.devicePixelRatio||1,2)}class K{constructor(){this.group=new L,this.group.name="TerrainGroup",this.mouse=new y(0,0),this.targetMouse=new y(0,0),this.init()}init(){const s=A()?90:150,i=9,t=i/2,r=s*s,n=new Float32Array(r*3),a=new Float32Array(r),l=new Float32Array(r);let h=0;for(let v=0;v<s;v++){const c=v/(s-1)*i-t;for(let m=0;m<s;m++){const f=m/(s-1)*i-t;n[h*3+0]=f,n[h*3+1]=c,n[h*3+2]=0,a[h]=Math.random(),l[h]=0,h++}}const d=new W;d.setAttribute("position",new w(n,3)),d.setAttribute("aRandom",new w(a,1)),d.setAttribute("aElevation",new w(l,1)),this.material=new R({vertexShader:$,fragmentShader:j,transparent:!0,depthWrite:!1,blending:N,uniforms:{uTime:{value:0},uMouse:{value:new y(0,0)},uMouseStrength:{value:1},uScrollProgress:{value:0},uPixelRatio:{value:E()},uBaseColor:{value:new C("#1c1c20")},uAccentColor:{value:new C("#3b4cff")},uPeakColor:{value:new C("#787d94")}}}),this.points=new O(d,this.material),this.points.rotation.x=-Math.PI*.38,this.points.position.set(0,-.6,0),this.group.add(this.points)}setMouse(e,s){this.targetMouse.set(e,s)}setScrollProgress(e){this.material&&(this.material.uniforms.uScrollProgress.value=e)}update(e,s){this.material&&(this.mouse.lerp(this.targetMouse,.06),this.material.uniforms.uMouse.value.copy(this.mouse),this.material.uniforms.uTime.value=e,this.points.rotation.z=Math.sin(e*.15)*.05+this.mouse.x*.08,this.points.rotation.x=-Math.PI*.38+this.mouse.y*.05)}onResize(){this.material&&(this.material.uniforms.uPixelRatio.value=E())}dispose(){this.points&&(this.points.geometry.dispose(),this.points.material.dispose())}}const Z=`
  varying vec2 vUv;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`,Q=`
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
`;function M(o=12345){let e=o;return()=>(e=(e*9301+49297)%233280,e/233280)}function I(o=1024,e=1024){const s=document.createElement("canvas");s.width=o,s.height=e;const i=s.getContext("2d"),t=M(42),r=i.createLinearGradient(0,0,o,e);r.addColorStop(0,"#535d46"),r.addColorStop(.35,"#6a7556"),r.addColorStop(.7,"#7e7861"),r.addColorStop(1,"#5a624d"),i.fillStyle=r,i.fillRect(0,0,o,e);for(let c=0;c<6e3;c++){const m=t()*o,f=t()*e,p=t()*3+1;i.fillStyle=t()>.5?"rgba(70, 78, 58, 0.4)":"rgba(125, 120, 100, 0.35)",i.beginPath(),i.arc(m,f,p,0,Math.PI*2),i.fill()}const n=["#687550","#838e65","#9a9474","#727e5a","#615f48","#8d876d","#586745","#a39c7b","#4e563d"];i.save(),i.translate(o*.1,e*.05),i.rotate(-.15);for(let c=0;c<7;c++)for(let m=0;m<7;m++){const f=45+t()*40,p=35+t()*35,S=m*75+t()*10,x=c*65+t()*10;i.fillStyle=n[Math.floor(t()*n.length)],i.fillRect(S,x,f,p),i.strokeStyle="rgba(210, 205, 185, 0.35)",i.lineWidth=1,i.strokeRect(S,x,f,p)}i.restore(),i.save(),i.beginPath(),i.moveTo(o*.15,0),i.bezierCurveTo(o*.35,e*.25,o*.2,e*.65,o*.55,e*.75),i.bezierCurveTo(o*.75,e*.82,o*.85,e*.92,o,e*.95),i.lineWidth=42,i.strokeStyle="#36484e",i.stroke(),i.lineWidth=32,i.strokeStyle="#273c43",i.stroke(),i.lineWidth=8,i.strokeStyle="#3e5860",i.stroke(),i.restore();const a=o*.48,l=e*.22,h=o*.45,d=e*.45;i.strokeStyle="#cfcbbe",i.lineWidth=5;for(let c=l;c<=l+d;c+=45)i.beginPath(),i.moveTo(a-20,c),i.lineTo(a+h+20,c),i.stroke();for(let c=a;c<=a+h;c+=55)i.beginPath(),i.moveTo(c,l-20),i.lineTo(c,l+d+20),i.stroke();i.save(),i.fillStyle="#dbd7cb",i.fillRect(o*.32,e*.48,48,14),i.strokeStyle="#444",i.lineWidth=1.5,i.strokeRect(o*.32,e*.48,48,14),i.restore();const v=["#e3ded2","#c9c4b7","#afaba1","#d49b74","#b87c5b","#f0ede6"];for(let c=l+8;c<l+d-12;c+=45)for(let m=a+8;m<a+h-12;m+=55)for(let f=0;f<2;f++){const p=16+t()*12,S=14+t()*10,x=m+f*22+t()*4,k=c+t()*12;i.fillStyle="rgba(20, 24, 20, 0.45)",i.fillRect(x+3,k+3,p,S),i.fillStyle=v[Math.floor(t()*v.length)],i.fillRect(x,k,p,S)}i.save(),i.strokeStyle="rgba(165, 155, 130, 0.5)",i.lineWidth=2;for(let c=0;c<8;c++){i.beginPath();const m=40+c*30;i.moveTo(0,m),i.bezierCurveTo(o*.1,m+20,o*.2,m-25,o*.35,m+15),i.stroke()}return i.restore(),D(i,o,e,"T1: 2024-03-12 | SENSOR: OPTICAL-HR | BANDS: RGB-NIR | RES: 0.5m/px"),s}function ee(o=1024,e=1024){const s=I(o,e),i=s.getContext("2d"),t=M(99);i.save(),i.fillStyle="rgba(38, 70, 78, 0.88)",i.beginPath(),i.moveTo(o*.2,e*.35),i.bezierCurveTo(o*.45,e*.4,o*.6,e*.65,o*.72,e*.8),i.bezierCurveTo(o*.55,e*.95,o*.25,e*.75,o*.18,e*.55),i.closePath(),i.fill(),i.lineWidth=6,i.strokeStyle="rgba(120, 110, 80, 0.7)",i.stroke(),i.restore(),i.save(),i.fillStyle="#26464e",i.fillRect(o*.34,e*.47,24,18),i.fillStyle="#655e56";for(let a=0;a<12;a++)i.fillRect(o*.33+t()*30,e*.49+t()*20,4,3);i.restore();const r=o*.48,n=e*.22;for(let a=n+8;a<n+160;a+=45)for(let l=r+8;l<r+160;l+=55){i.fillStyle="rgba(60, 52, 45, 0.92)",i.beginPath(),i.arc(l+18,a+15,20+t()*10,0,Math.PI*2),i.fill(),i.fillStyle="#8f887b";for(let h=0;h<8;h++)i.fillRect(l+t()*35,a+t()*30,3,3)}return i.save(),i.fillStyle="rgba(175, 105, 65, 0.9)",i.beginPath(),i.moveTo(o*.08,e*.05),i.lineTo(o*.25,e*.22),i.lineTo(o*.28,e*.28),i.lineTo(o*.16,e*.26),i.lineTo(o*.04,e*.12),i.closePath(),i.fill(),i.restore(),i.fillStyle="#0d0d0f",i.fillRect(0,e-34,o,34),D(i,o,e,"T2: 2024-03-28 | POST-DISASTER ACQUISITION | RAPID RESPONSE UNIT | RES: 0.5m/px"),s}function te(o=1024,e=1024){const s=document.createElement("canvas");s.width=o,s.height=e;const i=s.getContext("2d"),t=M(99);i.fillStyle="#000000",i.fillRect(0,0,o,e),i.fillStyle="#ffffff",i.beginPath(),i.moveTo(o*.2,e*.35),i.bezierCurveTo(o*.45,e*.4,o*.6,e*.65,o*.72,e*.8),i.bezierCurveTo(o*.55,e*.95,o*.25,e*.75,o*.18,e*.55),i.closePath(),i.fill(),i.fillRect(o*.33,e*.47,26,18);const r=o*.48,n=e*.22;for(let a=n+8;a<n+160;a+=45)for(let l=r+8;l<r+160;l+=55)i.beginPath(),i.arc(l+18,a+15,20+t()*8,0,Math.PI*2),i.fill();return i.beginPath(),i.moveTo(o*.08,e*.05),i.lineTo(o*.25,e*.22),i.lineTo(o*.28,e*.28),i.lineTo(o*.16,e*.26),i.lineTo(o*.04,e*.12),i.closePath(),i.fill(),s}function ie(o=1024,e=1024){const s=document.createElement("canvas");s.width=o,s.height=e;const i=s.getContext("2d");i.fillStyle="#000000",i.fillRect(0,0,o,e);function t(r,n,a,l=1){const h=i.createRadialGradient(r,n,0,r,n,a),d=Math.floor(l*255);h.addColorStop(0,`rgb(${d}, ${d}, ${d})`),h.addColorStop(.35,`rgb(${Math.floor(d*.85)}, ${Math.floor(d*.85)}, ${Math.floor(d*.85)})`),h.addColorStop(.7,`rgb(${Math.floor(d*.35)}, ${Math.floor(d*.35)}, ${Math.floor(d*.35)})`),h.addColorStop(1,"rgb(0, 0, 0)"),i.save(),i.globalCompositeOperation="lighter",i.fillStyle=h,i.beginPath(),i.arc(r,n,a,0,Math.PI*2),i.fill(),i.restore()}return t(o*.35,e*.48,o*.28,1),t(o*.52,e*.7,o*.26,.95),t(o*.65,e*.78,o*.2,.85),t(o*.35,e*.48,o*.14,1),t(o*.58,e*.3,o*.22,.92),t(o*.52,e*.26,o*.18,.88),t(o*.17,e*.16,o*.22,.9),s}function D(o,e,s,i){o.save(),o.fillStyle="rgba(13, 13, 15, 0.88)",o.fillRect(0,s-34,e,34),o.strokeStyle="rgba(255, 255, 255, 0.15)",o.lineWidth=1,o.beginPath(),o.moveTo(0,s-34),o.lineTo(e,s-34),o.stroke(),o.font='11px "Space Mono", "JetBrains Mono", monospace',o.fillStyle="#b8b6af",o.fillText(i,24,s-13),o.strokeStyle="rgba(59, 76, 255, 0.9)",o.lineWidth=1.5;const t=e-40,r=s-17;o.beginPath(),o.arc(t,r,6,0,Math.PI*2),o.moveTo(t-9,r),o.lineTo(t+9,r),o.moveTo(t,r-9),o.lineTo(t,r+9),o.stroke(),o.restore()}function se(){return[{title:"COLLECT",sub:"ORBITAL SENSORS"},{title:"ALIGN",sub:"SUB-PIXEL COREG"},{title:"DETECT",sub:"SIAMESE RESNET"},{title:"EXPLAIN",sub:"GRAD-CAM LAYERS"},{title:"REVIEW",sub:"ANALYST REPORT"}].map((e,s)=>{const i=document.createElement("canvas");i.width=480,i.height=300;const t=i.getContext("2d");t.fillStyle="#111114",t.fillRect(0,0,480,300),t.strokeStyle="rgba(255, 255, 255, 0.06)",t.lineWidth=1;for(let r=0;r<480;r+=40)t.beginPath(),t.moveTo(r,0),t.lineTo(r,300),t.stroke();for(let r=0;r<300;r+=40)t.beginPath(),t.moveTo(0,r),t.lineTo(480,r),t.stroke();if(t.save(),s===0){t.strokeStyle="#3b4cff",t.lineWidth=2,t.beginPath(),t.arc(240,90,40,0,Math.PI*2),t.stroke();const r=t.createLinearGradient(240,130,240,240);r.addColorStop(0,"rgba(59, 76, 255, 0.45)"),r.addColorStop(1,"rgba(59, 76, 255, 0.0)"),t.fillStyle=r,t.beginPath(),t.moveTo(240,130),t.lineTo(120,240),t.lineTo(360,240),t.closePath(),t.fill()}else if(s===1){t.strokeStyle="#3b4cff",t.lineWidth=1.5;for(let r=0;r<4;r++){const n=140+r%2*200,a=80+Math.floor(r/2)*110;t.beginPath(),t.arc(n,a,18,0,Math.PI*2),t.moveTo(n-28,a),t.lineTo(n+28,a),t.moveTo(n,a-28),t.lineTo(n,a+28),t.stroke()}}else if(s===2){t.fillStyle="#3b4cff";for(let r=0;r<3;r++)for(let n=0;n<4;n++){const a=150+r*90,l=60+n*45;t.beginPath(),t.arc(a,l,6,0,Math.PI*2),t.fill()}t.strokeStyle="rgba(59, 76, 255, 0.4)",t.lineWidth=1;for(let r=0;r<4;r++)t.beginPath(),t.moveTo(150,60+r*45),t.lineTo(330,60+(r+1)%4*45),t.stroke()}else s===3?["#ff0055","#ffaa00","#00e5ff","#3b4cff"].forEach((n,a)=>{t.strokeStyle=n,t.lineWidth=2.5,t.beginPath(),t.ellipse(240,140,130-a*28,80-a*18,.2,0,Math.PI*2),t.stroke()}):(t.strokeStyle="#3b4cff",t.lineWidth=2,t.strokeRect(100,60,280,160),t.fillStyle="rgba(59, 76, 255, 0.15)",t.fillRect(100,60,280,160),t.fillStyle="#ffffff",t.font="bold 20px monospace",t.fillText("CONFIDENCE: 94.2%",145,135),t.font="12px monospace",t.fillStyle="#a0a0a8",t.fillText("STATUS: HUMAN VERIFIED",155,165));return t.restore(),t.fillStyle="rgba(255, 255, 255, 0.08)",t.fillRect(0,250,480,50),t.font='12px "Space Mono", monospace',t.fillStyle="#3b4cff",t.fillText(`PHASE 0${s+1} // ${e.title}`,20,280),t.fillStyle="#8f8f99",t.fillText(e.sub,300,280),i.toDataURL("image/png")})}function oe(){return[{name:"BUILDING DAMAGE",tag:"STRUCTURAL ASSESSMENT",color:"#ff4338"},{name:"FLOOD INUNDATION",tag:"HYDROLOGICAL EVENT",color:"#00c8ff"},{name:"INFRASTRUCTURE COLLAPSE",tag:"BRIDGES & TRANSIT",color:"#ffb300"},{name:"LANDSLIDE DEBRIS FLOW",tag:"GEOTECHNICAL HAZARD",color:"#2cd97b"}].map((e,s)=>{const i=document.createElement("canvas");i.width=640,i.height=420;const t=i.getContext("2d"),r=M(100+s*37);t.fillStyle="#141418",t.fillRect(0,0,640,420);for(let n=0;n<400;n++)t.fillStyle=r()>.6?"rgba(255,255,255,0.06)":"rgba(255,255,255,0.02)",t.fillRect(r()*640,r()*420,r()*20+2,r()*20+2);return t.save(),t.fillStyle=e.color,t.globalAlpha=.28,t.beginPath(),t.moveTo(120,100),t.bezierCurveTo(340,70,520,220,440,320),t.bezierCurveTo(320,360,160,320,120,200),t.closePath(),t.fill(),t.globalAlpha=1,t.strokeStyle=e.color,t.lineWidth=2.5,t.stroke(),t.strokeStyle="#ffffff",t.lineWidth=1,t.beginPath(),t.arc(320,210,24,0,Math.PI*2),t.moveTo(280,210),t.lineTo(360,210),t.moveTo(320,170),t.lineTo(320,250),t.stroke(),t.restore(),t.fillStyle="#ffffff",t.font="bold 15px monospace",t.fillText("GEO-LOC: 36.7783° N, 119.4179° W",30,45),t.font="12px monospace",t.fillStyle=e.color,t.fillText("[DEMO CASE STUDY // SATELLITE HR-8]",30,70),i.toDataURL("image/png")})}function re(){const o=I(1024,1024),e=ee(1024,1024),s=te(1024,1024),i=ie(1024,1024),t=new T(o),r=new T(e),n=new T(s),a=new T(i);return[t,r,n,a].forEach(l=>{l.generateMipmaps=!0,l.minFilter=B,l.magFilter=G}),{beforeTexture:t,afterTexture:r,maskTexture:n,heatmapTexture:a}}class ne{constructor(){this.group=new L,this.group.name="ChangeSceneGroup",this.split=.5,this.mode=0,this.transition=1,this.init()}init(){this.textures=re();const e=3.6,s=2.7,i=new z(e,s,32,32);this.material=new R({vertexShader:Z,fragmentShader:Q,side:q,uniforms:{uBefore:{value:this.textures.beforeTexture},uAfter:{value:this.textures.afterTexture},uMask:{value:this.textures.maskTexture},uHeatmap:{value:this.textures.heatmapTexture},uSplit:{value:.5},uMode:{value:0},uTransition:{value:1},uTime:{value:0},uResolution:{value:new y(1024,1024)},uAccentColor:{value:new C("#3b4cff")}}}),this.mesh=new H(i,this.material),this.mesh.position.set(0,0,-2),this.mesh.scale.set(.001,.001,.001),this.group.add(this.mesh)}setSplit(e){this.split=Math.max(0,Math.min(1,e)),this.material&&(this.material.uniforms.uSplit.value=this.split)}setMode(e){this.mode!==e&&(this.mode=e,this.material&&(this.material.uniforms.uTransition.value=0,this.material.uniforms.uMode.value=e,u.to(this.material.uniforms.uTransition,{value:1,duration:.65,ease:"power2.out"})))}reveal(e=1){if(!this.mesh)return;const s=P.lerp(.001,1,e);this.mesh.scale.set(s,s,s),this.mesh.position.z=P.lerp(-2,.2,e),this.mesh.rotation.y=P.lerp(.2,0,e)}update(e){this.material&&(this.material.uniforms.uTime.value=e)}dispose(){this.mesh&&(this.mesh.geometry.dispose(),this.mesh.material.dispose()),Object.values(this.textures).forEach(e=>e.dispose())}}class ae{constructor(e){if(this.container=e,this.isSupported=J(),!this.isSupported){this.initFallback();return}this.clock=new _,this.isRunning=!1,this.mouse=new y(0,0),this.targetMouse=new y(0,0),this.init()}init(){this.scene=new U;const e=window.innerWidth,s=window.innerHeight;this.camera=new V(45,e/s,.1,100),this.camera.position.set(0,0,4.5),this.targetCameraPos=new F(0,0,4.5),this.renderer=new X({powerPreference:"high-performance",antialias:!0,alpha:!0,stencil:!1,depth:!0}),this.renderer.setSize(e,s),this.renderer.setPixelRatio(E()),this.renderer.setClearColor(0,0),this.domElement=this.renderer.domElement,this.domElement.id="webgl-canvas",this.domElement.setAttribute("aria-hidden","true"),this.container.appendChild(this.domElement),this.terrain=new K,this.scene.add(this.terrain.group),this.changeScene=new ne,this.scene.add(this.changeScene.group),this.bindEvents(),this.start()}initFallback(){const e=document.createElement("div");e.id="webgl-fallback",e.className="webgl-fallback",this.container.appendChild(e)}bindEvents(){this.onWindowResize=this.onWindowResize.bind(this),this.onMouseMove=this.onMouseMove.bind(this),this.onVisibilityChange=this.onVisibilityChange.bind(this),window.addEventListener("resize",this.onWindowResize,{passive:!0}),window.addEventListener("mousemove",this.onMouseMove,{passive:!0}),document.addEventListener("visibilitychange",this.onVisibilityChange)}onMouseMove(e){const s=e.clientX/window.innerWidth*2-1,i=-(e.clientY/window.innerHeight)*2+1;this.targetMouse.set(s,i),this.terrain&&this.terrain.setMouse(s,i)}onVisibilityChange(){document.hidden?this.stop():this.start()}onWindowResize(){if(!this.renderer||!this.camera)return;const e=window.innerWidth,s=window.innerHeight;this.camera.aspect=e/s,this.camera.updateProjectionMatrix(),this.renderer.setSize(e,s),this.renderer.setPixelRatio(E()),this.terrain&&this.terrain.onResize()}updateScroll(e,s="hero"){this.camera&&(this.terrain&&this.terrain.setScrollProgress(e),s==="hero"?(this.targetCameraPos.set(0,0,4.5),this.changeScene&&this.changeScene.reveal(0)):s==="intro"?(this.targetCameraPos.set(0,-.4,4.8),this.changeScene&&this.changeScene.reveal(0)):s==="compare"||s==="explain"?(this.targetCameraPos.set(0,0,3.8),this.changeScene&&this.changeScene.reveal(1)):s==="pipeline"?(this.targetCameraPos.set(.6,-.2,5.2),this.changeScene&&this.changeScene.reveal(0)):(this.targetCameraPos.set(0,-.5,5.5),this.changeScene&&this.changeScene.reveal(0)))}setBeforeAfterSplit(e){this.changeScene&&this.changeScene.setSplit(e)}setChangeMode(e){this.changeScene&&this.changeScene.setMode(e)}start(){this.isRunning||(this.isRunning=!0,this.clock.start(),this.tick())}stop(){this.isRunning=!1,this.clock.stop(),this.rafId&&(cancelAnimationFrame(this.rafId),this.rafId=null)}tick(){if(!this.isRunning)return;const e=Math.min(this.clock.getDelta(),.1),s=this.clock.getElapsedTime();this.camera.position.lerp(this.targetCameraPos,.05),b()||(this.mouse.lerp(this.targetMouse,.05),this.camera.position.x+=this.mouse.x*.05,this.camera.position.y+=this.mouse.y*.03,this.camera.lookAt(0,0,0)),this.terrain&&this.terrain.update(s,e),this.changeScene&&this.changeScene.update(s),this.renderer.render(this.scene,this.camera),this.rafId=requestAnimationFrame(()=>this.tick())}dispose(){this.stop(),window.removeEventListener("resize",this.onWindowResize),window.removeEventListener("mousemove",this.onMouseMove),document.removeEventListener("visibilitychange",this.onVisibilityChange),this.terrain&&this.terrain.dispose(),this.changeScene&&this.changeScene.dispose(),this.renderer&&(this.renderer.dispose(),this.domElement&&this.domElement.parentNode&&this.domElement.parentNode.removeChild(this.domElement))}}class le{constructor(e){this.container=document.querySelector(".preloader"),this.counterEl=document.querySelector(".preloader__counter-number"),this.barEl=document.querySelector(".preloader__bar-fill"),this.statusEl=document.querySelector(".preloader__status"),this.onComplete=e,this.init()}init(){if(!this.container){this.onComplete&&this.onComplete();return}const e=["INITIALIZING ORBITAL SENSORS...","CALIBRATING HYPERSPECTRAL ARRAYS...","COMPUTING SIAMESE RESNET WEIGHTS...","GENERATING GRAD-CAM ATTENTION MAPS...","SYSTEM READY"],s={val:0};u.timeline({onComplete:()=>this.revealHero()}).to(s,{val:100,duration:1.8,ease:"power2.inOut",onUpdate:()=>{const t=Math.floor(s.val);if(this.counterEl&&(this.counterEl.textContent=t.toString().padStart(3,"0")),this.barEl&&(this.barEl.style.width=`${t}%`),this.statusEl){const r=Math.min(e.length-1,Math.floor(t/100*e.length));this.statusEl.textContent=e[r]}}})}revealHero(){u.timeline({onComplete:()=>{this.container&&(this.container.style.display="none"),this.onComplete&&this.onComplete()}}).to(this.container,{clipPath:"polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)",duration:1,ease:"power4.inOut"})}}class ce{constructor(){if(this.dot=document.querySelector(".cursor-dot"),this.ring=document.querySelector(".cursor-ring"),this.label=document.querySelector(".cursor-label"),!this.dot||!this.ring||A()||b()){this.dot&&(this.dot.style.display="none"),this.ring&&(this.ring.style.display="none");return}this.mouse={x:-100,y:-100},this.ringPos={x:-100,y:-100},this.isHovered=!1,this.init()}init(){window.addEventListener("mousemove",e=>{this.mouse.x=e.clientX,this.mouse.y=e.clientY,u.set(this.dot,{x:this.mouse.x,y:this.mouse.y})},{passive:!0}),u.ticker.add(()=>{this.ringPos.x+=(this.mouse.x-this.ringPos.x)*.16,this.ringPos.y+=(this.mouse.y-this.ringPos.y)*.16,u.set(this.ring,{x:this.ringPos.x,y:this.ringPos.y})}),this.bindHoverTargets(),this.bindMagneticElements()}bindHoverTargets(){document.querySelectorAll('a, button, [role="button"], input, .pill-btn, .step-item').forEach(i=>{i.addEventListener("mouseenter",()=>{this.setHoverState(!0)}),i.addEventListener("mouseleave",()=>{this.setHoverState(!1)})}),document.querySelectorAll("[data-cursor]").forEach(i=>{const t=i.getAttribute("data-cursor");i.addEventListener("mouseenter",()=>{this.setContextualText(t)}),i.addEventListener("mouseleave",()=>{this.setContextualText("")})})}setHoverState(e){this.isHovered=e,e?(this.ring.classList.add("cursor-ring--hover"),this.dot.classList.add("cursor-dot--hover")):(this.ring.classList.remove("cursor-ring--hover"),this.dot.classList.remove("cursor-dot--hover"))}setContextualText(e){this.label&&(e?(this.label.textContent=e,this.ring.classList.add("cursor-ring--labeled")):(this.label.textContent="",this.ring.classList.remove("cursor-ring--labeled")))}bindMagneticElements(){document.querySelectorAll("[data-magnetic]").forEach(s=>{s.addEventListener("mousemove",i=>{const t=s.getBoundingClientRect(),r=t.left+t.width/2,n=t.top+t.height/2,a=(i.clientX-r)*.28,l=(i.clientY-n)*.28;u.to(s,{x:a,y:l,duration:.3,ease:"power2.out"})}),s.addEventListener("mouseleave",()=>{u.to(s,{x:0,y:0,duration:.5,ease:"elastic.out(1, 0.4)"})})})}}class ue{constructor(e){this.lenis=e,this.menuToggle=document.querySelector(".menu-toggle"),this.overlay=document.querySelector(".menu-overlay"),this.links=document.querySelectorAll(".menu-nav__link"),this.closeBtn=document.querySelector(".menu-overlay__close"),this.isOpen=!1,this.init()}init(){!this.menuToggle||!this.overlay||(this.menuToggle.addEventListener("click",()=>this.toggle()),this.closeBtn&&this.closeBtn.addEventListener("click",()=>this.close()),window.addEventListener("keydown",e=>{e.key==="Escape"&&this.isOpen&&this.close()}),this.links.forEach(e=>{e.addEventListener("click",s=>{s.preventDefault();const i=e.getAttribute("href");this.close(()=>{if(this.lenis&&i&&i!=="#"){const t=document.querySelector(i);t&&this.lenis.scrollTo(t,{offset:0,duration:1.5})}})})}))}toggle(){this.isOpen?this.close():this.open()}open(){if(this.isOpen)return;this.isOpen=!0,this.menuToggle.setAttribute("aria-expanded","true"),this.overlay.setAttribute("aria-hidden","false"),this.overlay.classList.add("menu-overlay--open"),this.lenis&&this.lenis.stop();const e=u.timeline();e.fromTo(this.overlay,{clipPath:"circle(0% at 95% 5%)"},{clipPath:"circle(150% at 95% 5%)",duration:.75,ease:"power3.inOut"}),e.fromTo(this.links,{y:60,opacity:0},{y:0,opacity:1,duration:.55,stagger:.08,ease:"power3.out"},"-=0.3")}close(e){if(!this.isOpen)return;this.isOpen=!1,this.menuToggle.setAttribute("aria-expanded","false"),this.overlay.setAttribute("aria-hidden","true"),this.lenis&&this.lenis.start();const s=u.timeline({onComplete:()=>{this.overlay.classList.remove("menu-overlay--open"),e&&e()}});s.to(this.links,{y:-30,opacity:0,duration:.35,stagger:.04,ease:"power2.in"}),s.to(this.overlay,{clipPath:"circle(0% at 95% 5%)",duration:.6,ease:"power3.inOut"},"-=0.15")}}class he{constructor(e){this.sceneManager=e,this.container=document.querySelector(".compare-slider"),this.handle=document.querySelector(".compare-slider__handle"),this.dividerLine=document.querySelector(".compare-slider__line"),this.beforeLabel=document.querySelector(".compare-label--before"),this.afterLabel=document.querySelector(".compare-label--after"),this.readout=document.querySelector(".compare-readout__value"),this.isDragging=!1,this.split=.5,this.init()}init(){!this.container||!this.handle||(this.setSplit(.5),this.handle.addEventListener("mousedown",e=>{this.startDrag(e)}),this.container.addEventListener("mousedown",e=>{e.target!==this.handle&&(this.onPointerMove(e),this.startDrag(e))}),window.addEventListener("mousemove",e=>{this.isDragging&&this.onPointerMove(e)}),window.addEventListener("mouseup",()=>{this.isDragging=!1,document.body.classList.remove("is-dragging")}),this.handle.addEventListener("touchstart",e=>{this.startDrag(e.touches[0])},{passive:!0}),window.addEventListener("touchmove",e=>{this.isDragging&&this.onPointerMove(e.touches[0])},{passive:!0}),window.addEventListener("touchend",()=>{this.isDragging=!1,document.body.classList.remove("is-dragging")}),this.handle.setAttribute("tabindex","0"),this.handle.setAttribute("role","slider"),this.handle.setAttribute("aria-label","Satellite temporal split slider"),this.handle.setAttribute("aria-valuemin","0"),this.handle.setAttribute("aria-valuemax","100"),this.handle.setAttribute("aria-valuenow","50"),this.handle.addEventListener("keydown",e=>{e.key==="ArrowLeft"?(e.preventDefault(),this.setSplit(this.split-.05)):e.key==="ArrowRight"&&(e.preventDefault(),this.setSplit(this.split+.05))}))}startDrag(e){this.isDragging=!0,document.body.classList.add("is-dragging"),this.onPointerMove(e)}onPointerMove(e){if(!this.container)return;const s=this.container.getBoundingClientRect(),i=e.clientX-s.left,t=Math.max(.02,Math.min(.98,i/s.width));this.setSplit(t)}setSplit(e){this.split=Math.max(0,Math.min(1,e));const s=this.split*100;this.handle&&(this.handle.style.left=`${s}%`,this.handle.setAttribute("aria-valuenow",Math.round(s).toString())),this.dividerLine&&(this.dividerLine.style.left=`${s}%`),this.readout&&(this.readout.textContent=`T1 ${Math.round(s)}% / T2 ${100-Math.round(s)}%`),this.sceneManager&&this.sceneManager.setBeforeAfterSplit(this.split)}}class de{constructor(e){this.sceneManager=e,this.buttons=document.querySelectorAll(".mode-btn"),this.captionText=document.querySelector(".explain-caption__text"),this.legendContainer=document.querySelector(".explain-legend"),this.descriptions={0:"TEMPORAL SPLIT // Drag slider to compare pre-disaster optical baseline with post-event capture.",1:"BINARY CHANGE MASK // Neural segmentation output isolating flooded zones, collapsed structures, and debris flow.",2:"GRAD-CAM HEATMAP // Gradient-weighted class activation map showing neural influence regions. Note: Heatmaps highlight decision salience, not empirical ground proof.",3:"HYBRID HUD OVERLAY // Multi-layer analytical projection combining satellite imagery, Grad-CAM gradients, and detected perimeter vectors."},this.init()}init(){this.buttons.length&&(this.buttons.forEach(e=>{e.addEventListener("click",()=>{const s=parseInt(e.getAttribute("data-mode"),10);this.setMode(s)})}),this.setMode(0))}setMode(e){this.buttons.forEach(s=>{const t=parseInt(s.getAttribute("data-mode"),10)===e;s.classList.toggle("mode-btn--active",t),s.setAttribute("aria-pressed",t?"true":"false")}),this.captionText&&this.descriptions[e]&&(this.captionText.textContent=this.descriptions[e]),this.legendContainer&&this.legendContainer.setAttribute("data-active-mode",e.toString()),this.sceneManager&&this.sceneManager.setChangeMode(e)}}class me{constructor(){this.container=document.querySelector(".pipeline-list"),this.rows=document.querySelectorAll(".pipeline-row"),this.previewContainer=document.querySelector(".pipeline-preview"),this.previewImg=document.querySelector(".pipeline-preview__img"),!(!this.container||!this.rows.length)&&(this.mouse={x:-100,y:-100},this.pos={x:-100,y:-100},this.activeIdx=-1,this.init())}init(){if(this.thumbnails=se(),A()){this.rows.forEach((e,s)=>{const i=this.thumbnails[s],t=document.createElement("img");t.src=i,t.alt=`Pipeline step 0${s+1} preview`,t.className="pipeline-mobile-thumb",t.loading="lazy",e.appendChild(t)});return}window.addEventListener("mousemove",e=>{this.mouse.x=e.clientX,this.mouse.y=e.clientY},{passive:!0}),u.ticker.add(()=>{this.activeIdx===-1||!this.previewContainer||(this.pos.x+=(this.mouse.x-this.pos.x)*.14,this.pos.y+=(this.mouse.y-this.pos.y)*.14,u.set(this.previewContainer,{x:this.pos.x+25,y:this.pos.y-120}))}),this.rows.forEach((e,s)=>{e.addEventListener("mouseenter",()=>{this.activeIdx=s,this.previewImg&&this.thumbnails[s]&&(this.previewImg.src=this.thumbnails[s]),this.previewContainer&&u.to(this.previewContainer,{opacity:1,scale:1,duration:.35,ease:"power3.out"})}),e.addEventListener("mouseleave",()=>{this.activeIdx=-1,this.previewContainer&&u.to(this.previewContainer,{opacity:0,scale:.85,duration:.25,ease:"power2.in"})})})}}class fe{constructor(){this.container=document.querySelector(".carousel-wrapper"),this.track=document.querySelector(".carousel-track"),this.cards=document.querySelectorAll(".carousel-card"),this.prevBtn=document.querySelector(".carousel-nav__btn--prev"),this.nextBtn=document.querySelector(".carousel-nav__btn--next"),!(!this.track||!this.cards.length)&&(this.isDragging=!1,this.startX=0,this.currentTranslate=0,this.prevTranslate=0,this.currentIndex=0,this.init())}init(){const e=oe();this.cards.forEach((s,i)=>{const t=s.querySelector(".carousel-card__img");t&&e[i]&&(t.src=e[i],t.alt=s.querySelector(".carousel-card__title")?.textContent||`Use case 0${i+1}`)}),this.track.addEventListener("touchstart",s=>this.touchStart(s),{passive:!0}),this.track.addEventListener("touchmove",s=>this.touchMove(s),{passive:!0}),this.track.addEventListener("touchend",()=>this.touchEnd()),this.track.addEventListener("mousedown",s=>this.dragStart(s)),window.addEventListener("mousemove",s=>this.dragMove(s)),window.addEventListener("mouseup",()=>this.dragEnd()),this.prevBtn&&this.prevBtn.addEventListener("click",()=>this.slidePrev()),this.nextBtn&&this.nextBtn.addEventListener("click",()=>this.slideNext())}dragStart(e){this.isDragging=!0,this.startX=e.clientX,this.track.classList.add("is-dragging")}dragMove(e){if(!this.isDragging)return;const s=e.clientX-this.startX;this.currentTranslate=this.prevTranslate+s,this.applyTransform()}dragEnd(){this.isDragging&&(this.isDragging=!1,this.track.classList.remove("is-dragging"),this.snapToNearest())}touchStart(e){this.isDragging=!0,this.startX=e.touches[0].clientX}touchMove(e){if(!this.isDragging)return;const s=e.touches[0].clientX-this.startX;this.currentTranslate=this.prevTranslate+s,this.applyTransform()}touchEnd(){this.isDragging=!1,this.snapToNearest()}snapToNearest(){const e=this.cards[0].offsetWidth+24,s=Math.round(-this.currentTranslate/e);this.goToIndex(s)}goToIndex(e){this.currentIndex=Math.max(0,Math.min(this.cards.length-1,e));const s=this.cards[0].offsetWidth+24,i=-this.currentIndex*s;u.to(this,{currentTranslate:i,duration:.55,ease:"power3.out",onUpdate:()=>this.applyTransform(),onComplete:()=>{this.prevTranslate=i}})}slidePrev(){this.goToIndex(this.currentIndex-1)}slideNext(){this.goToIndex(this.currentIndex+1)}applyTransform(){this.track&&(this.track.style.transform=`translateX(${this.currentTranslate}px)`)}}class pe{constructor(){this.button=document.querySelector(".sound-toggle"),this.statusLabel=document.querySelector(".sound-toggle__label"),this.bars=document.querySelectorAll(".sound-bar"),this.isPlaying=!1,this.init()}init(){this.button&&this.button.addEventListener("click",()=>{this.isPlaying=!this.isPlaying,this.button.classList.toggle("sound-toggle--active",this.isPlaying),this.button.setAttribute("aria-pressed",this.isPlaying?"true":"false"),this.statusLabel&&(this.statusLabel.textContent=this.isPlaying?"AUDIO ON":"AUDIO OFF")})}}u.registerPlugin(g);function ve(){if(b())return null;const o=new Y({duration:1.2,easing:e=>Math.min(1,1.001-Math.pow(2,-10*e)),orientation:"vertical",gestureOrientation:"vertical",smoothWheel:!0,wheelMultiplier:1,touchMultiplier:1.5,infinite:!1});return o.on("scroll",g.update),u.ticker.add(e=>{o.raf(e*1e3)}),u.ticker.lagSmoothing(0),o}u.registerPlugin(g);class ge{constructor(){this.init()}init(){const e=document.getElementById("webgl-container");this.sceneManager=new ae(e),this.lenis=ve(),this.cursor=new ce,this.menu=new ue(this.lenis),this.soundToggle=new pe,this.slider=new he(this.sceneManager),this.explainToggle=new de(this.sceneManager),this.pipeline=new me,this.carousel=new fe,this.bindBackToTop(),this.preloader=new le(()=>{this.onPreloaderComplete()})}onPreloaderComplete(){this.animateHeroEntrance(),this.setupScrollTriggers()}animateHeroEntrance(){if(b())return;const e=u.timeline();e.from(".site-header",{y:-40,opacity:0,duration:.8,ease:"power3.out"}),e.from(".hero-meta",{y:20,opacity:0,duration:.7,ease:"power3.out"},"-=0.5"),e.from(".hero-title",{y:50,opacity:0,duration:1,ease:"power4.out"},"-=0.4"),e.from(".hero-bottom",{y:30,opacity:0,duration:.8,ease:"power3.out"},"-=0.6")}setupScrollTriggers(){this.setupWordReveal(),[{id:"hero",name:"hero"},{id:"intro",name:"intro"},{id:"stage",name:"compare"},{id:"pipeline",name:"pipeline"},{id:"metrics",name:"metrics"},{id:"use-cases",name:"use-cases"},{id:"team",name:"team"},{id:"contact",name:"contact"}].forEach(({id:i,name:t})=>{const r=document.getElementById(i);r&&g.create({trigger:r,start:"top 60%",end:"bottom 40%",onEnter:()=>this.sceneManager.updateScroll(.5,t),onEnterBack:()=>this.sceneManager.updateScroll(.5,t)})});const s=document.getElementById("stage");s&&!b()&&g.create({trigger:s,start:"top top",end:"+=800",pin:!1,onUpdate:i=>{this.sceneManager.updateScroll(i.progress,"compare")}}),u.from(".metric-card",{scrollTrigger:{trigger:".metrics-grid",start:"top 80%"},y:40,opacity:0,duration:.8,stagger:.12,ease:"power3.out"}),u.from(".team-card",{scrollTrigger:{trigger:".team-grid",start:"top 85%"},y:30,opacity:0,duration:.7,stagger:.1,ease:"power3.out"})}setupWordReveal(){const e=document.getElementById("reveal-text");if(!e)return;const s=e.textContent.trim().split(/\s+/);e.innerHTML=s.map(t=>`<span class="word">${t}</span>`).join(" ");const i=e.querySelectorAll(".word");if(b()){i.forEach(t=>t.classList.add("is-active"));return}g.create({trigger:"#intro",start:"top 75%",end:"bottom 55%",scrub:.6,onUpdate:t=>{const r=Math.floor(t.progress*i.length);i.forEach((n,a)=>{a<=r?n.classList.add("is-active"):n.classList.remove("is-active")})}})}bindBackToTop(){const e=document.querySelector(".back-to-top");e&&e.addEventListener("click",s=>{s.preventDefault(),this.lenis?this.lenis.scrollTo(0,{duration:1.5}):window.scrollTo({top:0,behavior:"smooth"})})}}window.addEventListener("DOMContentLoaded",()=>{new ge});
