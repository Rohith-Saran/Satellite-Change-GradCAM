# Explainable Satellite Change Detection for Disaster & Infrastructure Monitoring
### AI for Earth Observation // Siamese Neural Networks & Grad-CAM Interpretability

An editorial, interactive WebGL application showcasing bi-temporal satellite image change detection powered by deep Siamese neural networks and Grad-CAM interpretability. Designed for high-stakes disaster response and critical infrastructure monitoring with custom GLSL shaders, 3D particle terrain, Lenis smooth scrolling, contextual magnetic cursors, and responsive typography.

- **Live Frontend**: [https://satellite-change-grad-cam.vercel.app](https://satellite-change-grad-cam.vercel.app)
- **Backend Service**: [https://satellite-change-gradcam.onrender.com](https://satellite-change-gradcam.onrender.com)
- **GitHub Repository**: [https://github.com/Rohith-Saran/Explainable-Satellite-Change-Detection-for-Disaster-Infrastructure-Monitoring](https://github.com/Rohith-Saran/Explainable-Satellite-Change-Detection-for-Disaster-Infrastructure-Monitoring)
- **Direct Inquiries & Contact**: [rohithsaran070@gmail.com](mailto:rohithsaran070@gmail.com)

---

## 🛰️ 4 Fully Interactive Operational Scenarios

Every scenario includes a dedicated interactive playground modal with a bi-temporal comparison wiper slider, 5 analysis view modes (`Split Slider`, `T1 Pre-Disaster`, `T2 Post-Disaster`, `AI Change Mask`, `Grad-CAM Heatmap`), quick test presets, custom satellite raster uploads, and real-time backend pipeline execution:

1. **Building Damage Assessment**:
   - Automated rapid structural damage classification across residential and commercial cadastral blocks following earthquakes or hurricane strikes.
   - Highlights pancake collapses vs. cosmetic roof damage with explainable attention heatmaps.
2. **Flood Inundation & Hydrological Mapping**:
   - Rapid boundary delineation of sudden inundation fronts across river basins, agricultural floodplains, and transit arteries.
   - Separates genuine floodwaters from baseline soil moisture to safeguard emergency amphibious evacuation.
3. **Infrastructure & Transit Route Monitoring**:
   - Continuous structural monitoring of critical highway viaducts, canyon bridges, and primary supply lifelines.
   - Pinpoints collapsed bridge spans, sheared expansion joints, and compromised foundations to prevent dead-end logistics dispatches.
4. **Landslide Scarp & Debris Flow Tracking**:
   - Detection and runout tracking of catastrophic slope detachments, mudflows, and rockslides across mountainous terrain.
   - Identifies highway burial zones and river damming choke points that risk secondary flash floods.

---

## 🔊 Cinematic Audio Engine

- High-fidelity soundtrack featuring **"Judas Kiss - Theme"** from the movie *O.M: Operation Mole* (composed by Sai Abhyankkar), available in high-performance `/audio/ambient.mp3` with WAV fallback.
- Seamless loop with progressive volume fading (600ms easing curve) upon clicking the header audio toggle.
- Built-in Web Audio API synthesizer fallback for full cross-browser compatibility across desktop and mobile devices.

---

## ⚡ Quick Start

### Prerequisites
- Node.js (v18+ recommended)
- Python 3.11+ (for the FastAPI backend)
- npm or yarn / pnpm

### 1. Frontend Setup
```bash
# Copy environment configuration
cp .env.example .env

# Install frontend dependencies
npm install

# Start local Vite development server
npm run dev
```
Navigate to `http://localhost:3000` in your browser.

### 2. Backend Setup (FastAPI Service)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Run pytest unit tests (20 passing tests)
pytest -q

# Start local FastAPI server on port 8000
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Production Build & Deployment

#### Frontend on Vercel
1. Connect this repository to your Vercel project.
2. Under **Project Settings > Environment Variables**, add:
   - `VITE_API_URL`: URL of your deployed FastAPI service (e.g., `https://satellite-change-gradcam.onrender.com` or custom backend URL).
3. Build Command: `npm run build`
4. Output Directory: `dist`

#### Backend on Render
1. Create a **Web Service** on Render pointing to the `backend/` directory or root Dockerfile.
2. Build Command: `pip install -r requirements.txt`
3. Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. *Note on Free Tier*: Free Render web services spin down after inactivity. The frontend client includes an automatic 90s timeout and a "Waking up server..." UI status chip to handle cold boots gracefully.
5. **Important Render DB Warning:** Keep `DB_ENABLED` unset or `false` on Render, and **do NOT add `DATABASE_URL` on Render**.
6. **Privacy Note:** Do not enable `DB_ENABLED` on a public server without telling users, because it stores images.

### 4. Optional Local MySQL Persistence (`backend/.env`)

For local development only, you can optionally save `POST /api/predict` output PNGs (`t2`, `mask`, `heatmap`, `overlay`, or `t1`) into the local MySQL `satellite_change.prediction_images` table after the API response is sent:

```env
DB_ENABLED=true
DATABASE_URL=mysql+pymysql://satellite_app:CHANGE_ME@127.0.0.1:3306/satellite_change
SAVE_KINDS=t2,mask,heatmap,overlay
MAX_IMAGE_MB=5
```

- `DB_ENABLED`: Only the string `"true"` activates persistence (default `"false"`).
- `SAVE_KINDS`: Allowed values `t1,t2,mask,heatmap,overlay`.
- `MAX_IMAGE_MB`: Per-image size cap in MB (default `5`).
- `DB_SSL` / `DB_SSL_CA`: Optional TLS settings (`false` by default).

Run the CLI verification scripts from `backend/`:
```bash
# Verify MySQL connectivity and inspect newest rows
python scripts/check_db.py

# End-to-end test against running local server (http://localhost:8000)
python scripts/smoke_test.py

# Export stored PNGs to disk
python scripts/export_saved_images.py --out ./saved_images
```

---

## 📐 Architecture & File Tree

```
Explainable-Satellite-Change-Detection-for-Disaster-Infrastructure-Monitoring/
├── .env.example                    # Frontend environment configuration template
├── index.html                      # Semantic HTML5 document shell & accessible UI
├── package.json                    # Frontend dependencies (Three.js, GSAP, Lenis, Vite)
├── vite.config.js                  # Vite configuration & Rollup chunking rules
├── postcss.config.js               # PostCSS isolation configuration
├── README.md                       # Documentation & architecture guide
├── public/
│   └── audio/
│       └── ambient.wav             # Bespoke seamless ambient telemetry soundtrack
├── backend/                        # FastAPI python backend service
│   ├── app/
│   │   ├── main.py                 # FastAPI app, CORS, error handlers
│   │   ├── config.py               # Settings & environment variables
│   │   ├── schemas.py              # Pydantic request & response models
│   │   ├── routers/                # health, scenarios, presets, predict, export, metrics
│   │   └── services/               # preprocess, baseline, model, gradcam, render, geo, presets
│   ├── scripts/                    # evaluate.py, train.py, make_presets.py
│   ├── tests/                      # pytest test suite (20 automated tests)
│   ├── requirements.txt            # Python dependencies
│   └── Dockerfile                  # Production container definition
└── src/
    ├── main.js                     # Master entrypoint orchestrating WebGL & DOM
    ├── api.js                      # Backend API client with timeout & error handling
    ├── styles/
    │   ├── variables.css           # Design tokens: #f2f1ee background, #3b4cff electric accent
    │   ├── reset.css               # Modern CSS reset & accessibility rules
    │   ├── typography.css          # Plus Jakarta Sans & Space Mono editorial typography
    │   ├── components.css          # Preloader, cursor, header, menu, buttons, HUD, modal
    │   ├── sections.css            # Hero, word reveal, pinned stage, pipeline, metrics, footer
    │   └── main.css                # Bundled style imports
    ├── shaders/
    │   ├── terrainShaders.js       # GLSL vertex & fragment shaders for interactive particle terrain
    │   └── changeMaskShaders.js    # GLSL multi-mode shader (Split, Mask, Grad-CAM, Overlay)
    ├── webgl/
    │   ├── SceneManager.js         # Single shared WebGL renderer, RAF loop, camera choreography
    │   ├── TerrainScene.js         # 3D particle grid reacting to mouse coordinates & noise
    │   ├── ChangeScene.js          # Interactive 3D plane displaying satellite detection shaders
    │   └── textures.js             # Scenario procedural textures (Building, Flood, Infra, Landslide)
    ├── components/
    │   ├── Preloader.js            # 0-100 counter with clip-path curtain reveal
    │   ├── Cursor.js               # Custom dot + ring cursor with magnetic button physics
    │   ├── Menu.js                 # Fullscreen overlay with circle clip-path & keyboard trap
    │   ├── BeforeAfterSlider.js    # Draggable temporal divider handle with touch/keyboard support
    │   ├── ExplainabilityToggle.js # Mode switcher (Mask, Heatmap, Overlay) & dynamic captions
    │   ├── PipelineList.js         # 5 pipeline rows with cursor-following floating thumbnails
    │   ├── Carousel.js             # 4 disaster scenarios, interactive wiper & pipeline execution
    │   └── SoundToggle.js          # Ambient audio engine with seamless loop & Web Audio fallback
    └── utils/
        ├── device.js               # WebGL detection, DPR capping, prefers-reduced-motion checks
        └── smoothScroll.js         # Lenis smooth scroll synchronized with GSAP ScrollTrigger
```

---

## 🎨 System Customization Guide

1. **Colors & Design Tokens** (`src/styles/variables.css`):
   - Modify `--bg-primary` (default `#f2f1ee`) for alternate page tone.
   - Modify `--accent-electric` (default `#3b4cff`) for brand accent styling.

2. **Metrics & Benchmark Values** (`src/main.js` & `backend/results/metrics.json`):
   - When real experimental test numbers are evaluated via `backend/scripts/evaluate.py`, the backend automatically outputs real scores (Precision, Recall, F1, IoU) which dynamically populate the benchmark cards.

3. **Shader Parameters** (`src/shaders/changeMaskShaders.js` & `src/shaders/terrainShaders.js`):
   - Fine-tune divider line width, pulse glow frequency, and Turbo false-color palette ramps in the GLSL fragment shaders.

---

## ⚖️ License & Contact
- **Author**: Rohith Saran
- **Contact Email**: [rohithsaran070@gmail.com](mailto:rohithsaran070@gmail.com)
- **Repository**: [https://github.com/Rohith-Saran/Explainable-Satellite-Change-Detection-for-Disaster-Infrastructure-Monitoring](https://github.com/Rohith-Saran/Explainable-Satellite-Change-Detection-for-Disaster-Infrastructure-Monitoring)
- **License**: MIT Open Source License. All procedural demo rasters and synthetic telemetry are provided for research and demonstration purposes.
