# Explainable Satellite Change Detection for Disaster & Infrastructure Monitoring
### Award-Style Immersive Creative WebGL Experience (College Mini Project)

An editorial, interactive website showcasing bi-temporal satellite image change detection powered by deep Siamese neural networks and Grad-CAM interpretability. Inspired by high-end creative studio interaction design (such as *lusion.co*), featuring bespoke GLSL shaders, 3D particle terrain, Lenis smooth scrolling, contextual magnetic cursors, and responsive typography.

---

## ⚡ Quick Start

### Prerequisites
- Node.js (v18+ recommended)
- npm or yarn / pnpm

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Local Development Server
```bash
npm run dev
```
Navigate to `http://localhost:3000` in your browser.

### 3. Production Build
```bash
npm run build
```
Creates an optimized production bundle in the `dist/` folder.

To preview the built production bundle locally:
```bash
npm run preview
```

---

## 📐 Architecture & File Tree

```
Explainable-Satellite-Change-Detection-for-Disaster-Infrastructure-Monitoring/
├── index.html                      # Semantic HTML5 document shell & accessible UI
├── package.json                    # Project dependencies (Three.js, GSAP, Lenis, Vite)
├── vite.config.js                  # Vite configuration & Rollup chunking rules
├── postcss.config.js               # PostCSS isolation configuration
├── README.md                       # Documentation & customization guide
└── src/
    ├── main.js                     # Master entrypoint orchestrating WebGL & DOM
    ├── styles/
    │   ├── variables.css           # Design tokens: #f2f1ee background, #3b4cff electric accent
    │   ├── reset.css               # Modern CSS reset & accessibility rules
    │   ├── typography.css          # Inter Tight & Space Mono editorial typography
    │   ├── components.css          # Preloader, cursor, header, menu, buttons, HUD
    │   ├── sections.css            # Hero, word reveal, pinned stage, pipeline, metrics, footer
    │   └── main.css                # Bundled style imports
    ├── shaders/
    │   ├── terrainShaders.js       # GLSL vertex & fragment shaders for interactive particle terrain
    │   └── changeMaskShaders.js    # GLSL multi-mode shader (Split, Mask, Grad-CAM, Overlay)
    ├── webgl/
    │   ├── SceneManager.js         # Single shared WebGL renderer, RAF loop, camera choreography
    │   ├── TerrainScene.js         # 3D particle grid reacting to mouse coordinates & noise
    │   ├── ChangeScene.js          # Interactive 3D plane displaying satellite detection shaders
    │   └── textures.js             # Client-side synthetic satellite imagery & HUD textures generator
    ├── components/
    │   ├── Preloader.js            # 0-100 counter with clip-path curtain reveal
    │   ├── Cursor.js               # Custom dot + ring cursor with magnetic button physics
    │   ├── Menu.js                 # Fullscreen overlay with circle clip-path & keyboard trap
    │   ├── BeforeAfterSlider.js    # Draggable temporal divider handle with touch/keyboard support
    │   ├── ExplainabilityToggle.js # Mode switcher (Mask, Heatmap, Overlay) & dynamic captions
    │   ├── PipelineList.js         # 5 pipeline rows with cursor-following floating thumbnails
    │   ├── Carousel.js             # Horizontal draggable/swipeable use-cases carousel
    │   └── SoundToggle.js          # UI sound toggle with animated equalizer bars
    └── utils/
        ├── device.js               # WebGL detection, DPR capping, prefers-reduced-motion checks
        └── smoothScroll.js         # Lenis smooth scroll synchronized with GSAP ScrollTrigger
```

---

## 🎨 5 Easiest Things to Customize

1. **Colors & Design Tokens** (`src/styles/variables.css`):
   - Change `--bg-primary` (default `#f2f1ee`) for dark or alternate background.
   - Change `--accent-electric` (default `#3b4cff`) to change the primary signature accent color (e.g., emerald `#00e599` or fiery orange `#ff5500`).

2. **Project Copy & Team Placeholders** (`index.html`):
   - Update the team member names, academic guide, student IDs, and department in the `#team` section and footer.
   - Adjust the hero tagline or intro statement paragraphs.

3. **Metrics & Benchmark Values** (`index.html`):
   - When real experimental test numbers are calculated (e.g. from the LEVIR-CD or WHU-CD benchmark datasets), replace the `--` placeholder values with real scores (e.g. `89.4%`).

4. **WebGL Shader Intensity & Particle Density** (`src/shaders/terrainShaders.js` & `src/webgl/TerrainScene.js`):
   - Modify `resolution = 150` in `TerrainScene.js` to change particle density.
   - Tune `mouseLift` and `mouseWave` multipliers in `terrainVertexShader` to increase or decrease mouse wave responsiveness.

5. **Satellite Scene Imagery & Resolution** (`src/webgl/textures.js`):
   - Adjust canvas resolution (default `1024x1024`) or replace the procedural generation algorithms with real GeoTIFF / PNG satellite tiles when training datasets are imported.

---

## ⚖️ Academic Honesty & Disclaimer
All metrics currently display placeholder `--` tokens until formal model training and evaluation are completed. All satellite imagery, case studies, and team affiliations rendered on this site are procedural demonstration placeholders created specifically for this academic mini-project.
