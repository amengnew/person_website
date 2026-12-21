/* ============================================================
   Neko 3D — Interactive Calico Maneki-neko (招财猫)
   Modeled after Neko (long-haired calico: white face & chest ruff,
   ginger right temple/ear/cheek + flank spot, black left crown/ear/cheek,
   big round amber eyes, pink nose, fluffy ginger-black tail).
   Stylized collectible-figurine aesthetic, zero external assets.
   ============================================================ */
(() => {
  "use strict";

  const stage = document.getElementById("cat3d");
  if (!stage) return;

  const params = new URLSearchParams(window.location.search);
  const SHOT_MODE = params.get("shot") === "1";

  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isReduced = () => !SHOT_MODE && reducedQuery.matches;
  const isDark = () => document.documentElement.getAttribute("data-theme") === "dark";

  const webglOK = (() => {
    try {
      const c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch (_) {
      return false;
    }
  })();
  if (!webglOK || typeof THREE === "undefined") {
    stage.classList.add("is-fallback");
    return;
  }

  /* ==================== Helpers & Noise ==================== */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  function hash3(x, y, z) {
    const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
    return h - Math.floor(h);
  }
  function noise3(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = x - ix, fy = y - iy, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const uz = fz * fz * (3 - 2 * fz);
    const n000 = hash3(ix, iy, iz), n100 = hash3(ix + 1, iy, iz);
    const n010 = hash3(ix, iy + 1, iz), n110 = hash3(ix + 1, iy + 1, iz);
    const n001 = hash3(ix, iy, iz + 1), n101 = hash3(ix + 1, iy, iz + 1);
    const n011 = hash3(ix, iy + 1, iz + 1), n111 = hash3(ix + 1, iy + 1, iz + 1);
    return lerp(
      lerp(lerp(n000, n100, ux), lerp(n010, n110, ux), uy),
      lerp(lerp(n001, n101, ux), lerp(n011, n111, ux), uy),
      uz
    );
  }
  function fbm3(x, y, z) {
    return (
      0.55 * noise3(x, y, z) +
      0.30 * noise3(x * 2.13 + 3.1, y * 2.13 - 1.7, z * 2.13 + 0.9) +
      0.15 * noise3(x * 4.31 - 2.4, y * 4.31 + 5.2, z * 4.31 - 3.3)
    );
  }

  /* ==================== Renderer / Scene / Camera ==================== */
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.90;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearAlpha(0);
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-label", "Neko 3D 招财猫，可拖拽旋转，点击招手撒金币");
  renderer.domElement.tabIndex = 0;
  renderer.domElement.style.cursor = "grab";
  renderer.domElement.style.touchAction = "pan-y";
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  camera.position.set(0, 0.34, 6.05);
  camera.lookAt(0, 0.04, 0);

  /* ==================== Studio Environment Map ==================== */
  (function buildStudioEnv() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const w = 512, h = 256;
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, "#f9f4eb");
    bg.addColorStop(0.35, "#eadfce");
    bg.addColorStop(0.58, "#cfc0ae");
    bg.addColorStop(0.80, "#8d7c6b");
    bg.addColorStop(1.0, "#4e433a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Warm overhead softbox for glossy gold & eye highlights
    const key = ctx.createRadialGradient(w * 0.28, h * 0.20, 8, w * 0.28, h * 0.20, h * 0.45);
    key.addColorStop(0, "rgba(255,252,244,0.95)");
    key.addColorStop(0.5, "rgba(255,244,224,0.35)");
    key.addColorStop(1, "rgba(255,244,224,0)");
    ctx.fillStyle = key;
    ctx.fillRect(0, 0, w, h);

    // Soft secondary fill reflection
    const fill = ctx.createRadialGradient(w * 0.78, h * 0.34, 6, w * 0.78, h * 0.34, h * 0.38);
    fill.addColorStop(0, "rgba(224,242,236,0.55)");
    fill.addColorStop(1, "rgba(224,242,236,0)");
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(cv);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;
    scene.environment = pmrem.fromEquirectangular(tex).texture;
    tex.dispose();
    pmrem.dispose();
  })();

  /* ==================== Lights ==================== */
  const hemiLight = new THREE.HemisphereLight(0xfff9ee, 0xc9b399, 0.56);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4e0, 0.96);
  keyLight.position.set(2.8, 4.6, 4.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 14;
  keyLight.shadow.camera.left = -2.2;
  keyLight.shadow.camera.right = 2.2;
  keyLight.shadow.camera.top = 2.4;
  keyLight.shadow.camera.bottom = -2.0;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.radius = 3.0;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xd9eee7, 0.32);
  fillLight.position.set(-3.4, 1.8, 2.4);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffdca8, 0.56);
  rimLight.position.set(-1.4, 3.4, -4.0);
  scene.add(rimLight);

  function syncThemeLighting() {
    const dark = isDark();
    rimLight.intensity = dark ? 0.92 : 0.56;
    rimLight.color.setHex(dark ? 0xffd594 : 0xffdca8);
    hemiLight.intensity = dark ? 0.64 : 0.56;
    renderer.toneMappingExposure = dark ? 0.96 : 0.90;
  }
  syncThemeLighting();

  /* ==================== Procedural Textures ==================== */
  // 1) Neko Calico Head Texture (evaluated in true 3D unit sphere space -> zero seams)
  function createHeadTexture() {
    const W = 512, H = 256;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    const img = ctx.createImageData(W, H);
    const d = img.data;

    const WHITE    = [250, 245, 236];
    const CREAM    = [238, 228, 212];
    const GINGER   = [206, 114, 34];
    const GINGER_D = [164, 78, 16];
    const GINGER_L = [228, 146, 62];
    const BLACK    = [22, 18, 17];
    const BLACK_W  = [44, 34, 28];
    const BLUSH    = [242, 134, 142];

    for (let y = 0; y < H; y++) {
      const theta = ((y + 0.5) / H) * Math.PI;
      const sinT = Math.sin(theta);
      const ny = Math.cos(theta);
      for (let x = 0; x < W; x++) {
        const u = (x + 0.5) / W;
        const phi = u * Math.PI * 2;
        const nx = -Math.cos(phi) * sinT; // -X = cat's right (viewer left, GINGER)
        const nz =  Math.sin(phi) * sinT; // +Z = front face

        const fNoise = fbm3(nx * 5.2, ny * 5.2, nz * 5.2);
        const streak = noise3(nx * 24, ny * 9, nz * 24) - 0.5;
        const edgeJitter = (fNoise - 0.5) * 0.13 + streak * 0.03;

        // White center blaze widens downward from forehead between the eyes
        const frontMask = smoothstep(-0.22, 0.55, nz);
        const blazeHalfW = lerp(0.04, 0.34, smoothstep(0.68, -0.08, ny));

        // --- Ginger patch on cat's RIGHT (-X, viewer's left) ---
        const gingerSide = smoothstep(-0.01 + edgeJitter * 0.65, -0.15 + edgeJitter * 0.65, nx);
        const gingerFrontCut = smoothstep(-blazeHalfW + 0.02 + edgeJitter, -blazeHalfW - 0.11 + edgeJitter, nx);
        const gingerX = lerp(gingerSide, gingerFrontCut, frontMask);
        const gingerBottomY = lerp(0.10, -0.22, smoothstep(-0.1, 0.72, nz)) - 0.07 * smoothstep(-0.3, -0.85, nx);
        const gingerY = smoothstep(gingerBottomY - 0.08 + edgeJitter, gingerBottomY + 0.08 + edgeJitter, ny);
        const gingerBack = smoothstep(-0.88 + edgeJitter, -0.28 + edgeJitter, nz) * 0.85 + 0.15 * smoothstep(0.28, 0.62, ny);
        const gingerMask = clamp(gingerX * gingerY * gingerBack, 0, 1);

        // --- Deep velvety Black patch on cat's LEFT (+X, viewer's right) ---
        const blackSide = smoothstep(-0.02 + edgeJitter * 0.65, 0.11 + edgeJitter * 0.65, nx);
        const blackFrontCut = smoothstep(blazeHalfW - 0.03 + edgeJitter, blazeHalfW + 0.10 + edgeJitter, nx);
        const blackX = lerp(blackSide, blackFrontCut, frontMask);
        const blackBottomY = lerp(0.06, -0.24, smoothstep(-0.1, 0.72, nz)) - 0.06 * smoothstep(0.3, 0.85, nx);
        const blackY = smoothstep(blackBottomY - 0.07 + edgeJitter, blackBottomY + 0.07 + edgeJitter, ny);
        const blackBack = smoothstep(-0.90 + edgeJitter, -0.26 + edgeJitter, nz) * 0.85 + 0.15 * smoothstep(0.22, 0.60, ny);
        const blackMask = clamp(blackX * blackY * blackBack, 0, 1);

        // Signature Neko detail: subtle warm caramel-ginger kiss right under the black cheek beside left eye
        const kissDist = Math.hypot((nx - 0.56) * 1.4, (ny + 0.15) * 2.1, (nz - 0.74) * 1.6);
        const kissMask = smoothstep(0.40, 0.12, kissDist) * (1 - blackMask * 0.75);

        let r = lerp(WHITE[0], CREAM[0], smoothstep(0.2, -0.8, ny) * 0.52 + streak * 0.10);
        let g = lerp(WHITE[1], CREAM[1], smoothstep(0.2, -0.8, ny) * 0.52 + streak * 0.10);
        let b = lerp(WHITE[2], CREAM[2], smoothstep(0.2, -0.8, ny) * 0.52 + streak * 0.10);

        const gVar = clamp(fNoise * 1.2 + streak * 0.35, 0, 1);
        const gr = lerp(GINGER_D[0], GINGER_L[0], gVar);
        const gg = lerp(GINGER_D[1], GINGER_L[1], gVar);
        const gb = lerp(GINGER_D[2], GINGER_L[2], gVar);
        const gTot = clamp(gingerMask + kissMask * 0.70, 0, 1);
        r = lerp(r, lerp(GINGER[0], gr, 0.55), gTot);
        g = lerp(g, lerp(GINGER[1], gg, 0.55), gTot);
        b = lerp(b, lerp(GINGER[2], gb, 0.55), gTot);

        const br = lerp(BLACK[0], BLACK_W[0], clamp(fNoise * 0.55 + streak * 0.15, 0, 1));
        const bg = lerp(BLACK[1], BLACK_W[1], clamp(fNoise * 0.55 + streak * 0.15, 0, 1));
        const bb = lerp(BLACK[2], BLACK_W[2], clamp(fNoise * 0.55 + streak * 0.15, 0, 1));
        r = lerp(r, br, blackMask);
        g = lerp(g, bg, blackMask);
        b = lerp(b, bb, blackMask);

        // Soft kawaii cheek blush on lower white cheeks
        const blushR = Math.hypot((nx + 0.44) * 2.2, (ny + 0.22) * 3.0, (nz - 0.82) * 2.0);
        const blushL = Math.hypot((nx - 0.44) * 2.2, (ny + 0.22) * 3.0, (nz - 0.82) * 2.0);
        const blush = (smoothstep(0.50, 0.08, blushR) + smoothstep(0.50, 0.08, blushL)) * (1 - blackMask * 0.9) * 0.30;
        r = lerp(r, BLUSH[0], blush);
        g = lerp(g, BLUSH[1], blush);
        b = lerp(b, BLUSH[2], blush);

        const idx = (y * W + x) * 4;
        d[idx] = clamp(Math.round(r), 0, 255);
        d[idx + 1] = clamp(Math.round(g), 0, 255);
        d[idx + 2] = clamp(Math.round(b), 0, 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  // 2) Body Texture (snowy white + Neko's ginger flank spot on right + upper-left back spot)
  function createBodyTexture() {
    const W = 512, H = 256;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    const img = ctx.createImageData(W, H);
    const d = img.data;

    const WHITE = [250, 245, 236];
    const CREAM = [238, 227, 211];
    const GINGER = [204, 114, 34];
    const GINGER_D = [168, 82, 18];

    for (let y = 0; y < H; y++) {
      const v = y / H;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const phi = u * Math.PI * 2;
        const nx = Math.sin(phi);
        const nz = Math.cos(phi);
        const ny = 1 - 2 * v;

        const n = fbm3(nx * 4.5, ny * 4.5, nz * 4.5);
        const jitter = (n - 0.5) * 0.14;

        // Right flank ginger spot (-X, matching photo 1 & 6)
        const dRight = Math.hypot((nx + 0.92) * 1.4, (ny - 0.08) * 1.9, (nz - 0.12) * 1.3);
        const mRight = smoothstep(0.56 + jitter, 0.28 + jitter, dRight);

        // Left upper-back ginger spot (+X, back-side, matching photo 6 & 7)
        const dLeft = Math.hypot((nx - 0.78) * 1.6, (ny - 0.28) * 2.1, (nz + 0.52) * 1.5);
        const mLeft = smoothstep(0.45 + jitter, 0.22 + jitter, dLeft);

        const spot = clamp(mRight + mLeft, 0, 1);
        let r = lerp(WHITE[0], CREAM[0], v * 0.45);
        let g = lerp(WHITE[1], CREAM[1], v * 0.45);
        let b = lerp(WHITE[2], CREAM[2], v * 0.45);

        const gr = lerp(GINGER_D[0], GINGER[0], clamp(n * 1.3, 0, 1));
        const gg = lerp(GINGER_D[1], GINGER[1], clamp(n * 1.3, 0, 1));
        const gb = lerp(GINGER_D[2], GINGER[2], clamp(n * 1.3, 0, 1));

        r = lerp(r, gr, spot);
        g = lerp(g, gg, spot);
        b = lerp(b, gb, spot);

        const idx = (y * W + x) * 4;
        d[idx] = Math.round(r);
        d[idx + 1] = Math.round(g);
        d[idx + 2] = Math.round(b);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  // 3) Subtle Velvet/Ceramic Micro-Grain Bump Texture
  function createCoatBumpTexture() {
    const S = 256;
    const cv = document.createElement("canvas");
    cv.width = S; cv.height = S;
    const ctx = cv.getContext("2d");
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const val = 128 + (noise3(x * 0.35, y * 0.14, 1.3) - 0.5) * 44;
        const i = (y * S + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = clamp(Math.round(val), 0, 255);
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    return tex;
  }

  // 4) Luminous Amber Cat Eye Texture (512x512)
  function createIrisTexture() {
    const S = 512;
    const cv = document.createElement("canvas");
    cv.width = S; cv.height = S;
    const ctx = cv.getContext("2d");
    const cx = S / 2, cy = S / 2, R = S * 0.48;

    ctx.fillStyle = "#180f07";
    ctx.fillRect(0, 0, S, S);

    const grad = ctx.createRadialGradient(cx, cy, R * 0.18, cx, cy, R);
    grad.addColorStop(0.0, "#1d0d02");
    grad.addColorStop(0.36, "#964b08");
    grad.addColorStop(0.62, "#d47f12");
    grad.addColorStop(0.84, "#eba928");
    grad.addColorStop(0.94, "#633006");
    grad.addColorStop(1.0, "#1a0f07");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 140; i++) {
      const a = (i / 140) * Math.PI * 2;
      const r0 = R * (0.34 + 0.08 * Math.sin(i * 7.3));
      const r1 = R * (0.86 + 0.06 * Math.cos(i * 5.1));
      ctx.strokeStyle = i % 2 === 0 ? "rgba(255,220,118,0.20)" : "rgba(88,38,4,0.18)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }

    const glow = ctx.createRadialGradient(0, R * 0.34, R * 0.04, 0, R * 0.34, R * 0.44);
    glow.addColorStop(0, "rgba(255,232,140,0.62)");
    glow.addColorStop(1, "rgba(255,220,112,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.90, 0, Math.PI * 2);
    ctx.fill();

    // Wide curious rounded-oval pupil
    ctx.fillStyle = "#0e0a08";
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.45, R * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp glossy double catchlights
    ctx.fillStyle = "rgba(255,254,250,0.97)";
    ctx.beginPath();
    ctx.ellipse(-R * 0.24, -R * 0.26, R * 0.145, R * 0.115, -0.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,252,240,0.85)";
    ctx.beginPath();
    ctx.arc(R * 0.22, R * 0.24, R * 0.062, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  // 5) Golden Koban Coin Texture ("招财")
  function createKobanTexture() {
    const W = 256, H = 512;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");

    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#ffe482");
    g.addColorStop(0.36, "#f2b82e");
    g.addColorStop(0.68, "#ffd55c");
    g.addColorStop(1, "#c48414");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(148, 88, 10, 0.18)";
    ctx.lineWidth = 2;
    for (let y = 18; y < H - 18; y += 9) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(W - 20, y);
      ctx.stroke();
    }

    ctx.strokeStyle = "#a3630b";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(W / 2, H / 2, W * 0.41, H * 0.44, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#fff1b8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(W / 2, H / 2, W * 0.37, H * 0.405, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#a8670c";
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.145, 13, 0, Math.PI * 2);
    ctx.arc(W / 2, H * 0.855, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '900 108px "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "STKaiti", serif';
    ctx.fillStyle = "rgba(255, 248, 206, 0.72)";
    ctx.fillText("招", W / 2 - 2, H * 0.37 - 2);
    ctx.fillText("财", W / 2 - 2, H * 0.63 - 2);
    ctx.fillStyle = "#853806";
    ctx.fillText("招", W / 2, H * 0.37);
    ctx.fillText("财", W / 2, H * 0.63);

    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  // 6) Rich Crimson Brocade Cushion Texture
  function createCushionTexture() {
    const S = 256;
    const cv = document.createElement("canvas");
    cv.width = S; cv.height = S;
    const ctx = cv.getContext("2d");

    ctx.fillStyle = "#b5201c";
    ctx.fillRect(0, 0, S, S);

    // Traditional golden seigaiha wave brocade
    ctx.strokeStyle = "rgba(248, 198, 92, 0.28)";
    ctx.lineWidth = 1.8;
    const step = 32;
    for (let y = 0; y <= S + step; y += step) {
      for (let x = 0; x <= S + step; x += step) {
        const ox = ((y / step) % 2) * (step / 2);
        ctx.beginPath();
        ctx.arc(x + ox, y, 12, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + ox, y, 7, Math.PI, 0);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  // 7) Fluffy Calico Tail Texture (rich ginger body smoothly transitioning to deep black plume tip)
  function createTailTexture() {
    const W = 128, H = 256;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d");
    const img = ctx.createImageData(W, H);
    const d = img.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = x / W; // 0 = base, 1 = tip
        const v = y / H;
        const n = fbm3(u * 6.0, v * 6.0, 2.5);
        const toGinger = smoothstep(0.03, 0.22, u + (n - 0.5) * 0.12);
        const bandBlack = smoothstep(0.42, 0.78, u + (n - 0.5) * 0.20) * (0.55 + 0.45 * Math.sin(v * Math.PI * 2 + 0.6));
        const tipBlack = smoothstep(0.76, 0.94, u + (n - 0.5) * 0.10);
        const blackAmt = clamp(Math.max(bandBlack, tipBlack), 0, 1);

        let r = lerp(248, 204, toGinger);
        let g = lerp(242, 114, toGinger);
        let b = lerp(232, 34, toGinger);
        r = lerp(r, 24, blackAmt);
        g = lerp(g, 20, blackAmt);
        b = lerp(b, 19, blackAmt);
        const i = (y * W + x) * 4;
        d[i] = Math.round(r); d[i + 1] = Math.round(g); d[i + 2] = Math.round(b); d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // 8) Soft Ground Contact Shadow Texture
  function createShadowTexture() {
    const S = 256;
    const cv = document.createElement("canvas");
    cv.width = S; cv.height = S;
    const ctx = cv.getContext("2d");
    const g = ctx.createRadialGradient(S / 2, S / 2, 12, S / 2, S / 2, S / 2);
    g.addColorStop(0.0, "rgba(68, 42, 24, 0.36)");
    g.addColorStop(0.55, "rgba(68, 42, 24, 0.14)");
    g.addColorStop(1.0, "rgba(68, 42, 24, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    return new THREE.CanvasTexture(cv);
  }

  /* ==================== Shared Materials ==================== */
  const bumpTex = createCoatBumpTexture();

  const matWhiteCoat = new THREE.MeshStandardMaterial({
    color: 0xfaf5ec,
    roughness: 0.68,
    metalness: 0.02,
    bumpMap: bumpTex,
    bumpScale: 0.008,
  });
  const matHead = new THREE.MeshStandardMaterial({
    map: createHeadTexture(),
    roughness: 0.66,
    metalness: 0.02,
    bumpMap: bumpTex,
    bumpScale: 0.008,
  });
  const matBody = new THREE.MeshStandardMaterial({
    map: createBodyTexture(),
    roughness: 0.66,
    metalness: 0.02,
    bumpMap: bumpTex,
    bumpScale: 0.008,
  });
  const matGinger = new THREE.MeshStandardMaterial({
    color: 0xc2681d,
    roughness: 0.68,
    metalness: 0.02,
    bumpMap: bumpTex,
    bumpScale: 0.008,
  });
  const matBlack = new THREE.MeshStandardMaterial({
    color: 0x151110,
    roughness: 0.64,
    metalness: 0.03,
    bumpMap: bumpTex,
    bumpScale: 0.008,
  });
  const matPinkInner = new THREE.MeshStandardMaterial({
    color: 0xeda0aa,
    roughness: 0.60,
    metalness: 0.02,
  });
  const matNose = new THREE.MeshStandardMaterial({
    color: 0xe37080,
    roughness: 0.26,
    metalness: 0.04,
  });
  const matPawPad = new THREE.MeshStandardMaterial({
    color: 0xf092a0,
    roughness: 0.42,
    metalness: 0.02,
  });
  const matDarkLine = new THREE.MeshStandardMaterial({
    color: 0x2f1e17,
    roughness: 0.42,
    metalness: 0.05,
  });
  const matWhisker = new THREE.MeshStandardMaterial({
    color: 0xfffdf8,
    roughness: 0.35,
    metalness: 0.02,
  });
  const matRedSilk = new THREE.MeshStandardMaterial({
    color: 0xa41616,
    roughness: 0.44,
    metalness: 0.06,
  });
  const matCushion = new THREE.MeshStandardMaterial({
    map: createCushionTexture(),
    roughness: 0.72,
    metalness: 0.04,
  });
  const matGold = new THREE.MeshStandardMaterial({
    color: 0xffc636,
    roughness: 0.18,
    metalness: 0.90,
  });
  const matGoldTrim = new THREE.MeshStandardMaterial({
    color: 0xeeb02a,
    roughness: 0.30,
    metalness: 0.74,
  });
  const matKoban = new THREE.MeshStandardMaterial({
    map: createKobanTexture(),
    roughness: 0.20,
    metalness: 0.84,
  });
  const matEye = new THREE.MeshStandardMaterial({
    map: createIrisTexture(),
    roughness: 0.08,
    metalness: 0.04,
  });
  const matTail = new THREE.MeshStandardMaterial({
    map: createTailTexture(),
    roughness: 0.70,
    metalness: 0.02,
    bumpMap: bumpTex,
    bumpScale: 0.012,
  });

  /* ==================== Build Scene Hierarchy ==================== */
  const root = new THREE.Group();
  root.position.set(0, -0.06, 0);
  scene.add(root);

  // Soft contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({
      map: createShadowTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = -1.21;
  root.add(shadowDisc);

  // --- 1. Crimson Silk Cushion (Zabuton 招财坐垫) ---
  const cushionGroup = new THREE.Group();
  cushionGroup.position.set(0, -1.03, 0);
  root.add(cushionGroup);

  function cushionEdgeAt(angle) {
    const cx = Math.cos(angle), cz = Math.sin(angle);
    const sq = Math.pow(Math.pow(Math.abs(cx), 3.2) + Math.pow(Math.abs(cz), 3.2), 1 / 3.2);
    const push = 1 / sq;
    return new THREE.Vector3(
      cx * lerp(1, push, 0.72) * 0.98,
      0.0,
      cz * lerp(1, push, 0.72) * 0.94
    );
  }

  const pillowGeo = new THREE.SphereGeometry(1, 48, 32);
  {
    const pos = pillowGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const ax = Math.abs(v.x), az = Math.abs(v.z);
      const rXZ = Math.hypot(v.x, v.z);
      const sq = rXZ > 1e-4 ? Math.pow(Math.pow(ax, 3.2) + Math.pow(az, 3.2), 1 / 3.2) : 0;
      const push = sq > 1e-4 ? rXZ / sq : 1;
      const sx = v.x * lerp(1, push, 0.72) * 0.98;
      const sz = v.z * lerp(1, push, 0.72) * 0.94;
      const edgePuff = 1 + 0.16 * smoothstep(0.35, 0.95, rXZ);
      const centerDip = -0.06 * smoothstep(0.65, 0.0, rXZ) * smoothstep(-0.2, 0.8, v.y);
      const sy = v.y * 0.175 * edgePuff + centerDip;
      pos.setXYZ(i, sx, sy, sz);
    }
    pillowGeo.computeVertexNormals();
  }
  const cushionMesh = new THREE.Mesh(pillowGeo, matCushion);
  cushionMesh.castShadow = true;
  cushionMesh.receiveShadow = true;
  cushionGroup.add(cushionMesh);

  // Golden piping cord hugging cushion equator
  const cordPts = [];
  for (let i = 0; i < 48; i++) {
    cordPts.push(cushionEdgeAt((i / 48) * Math.PI * 2).multiplyScalar(1.005));
  }
  const cordMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts, true), 64, 0.028, 8, true),
    matGoldTrim
  );
  cushionGroup.add(cordMesh);

  // 4 Golden corner tassels seamlessly attached directly to the cushion corners!
  [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach((ang) => {
    const corner = cushionEdgeAt(ang);
    const dir = corner.clone().normalize();
    const tGroup = new THREE.Group();
    tGroup.position.copy(corner);
    tGroup.rotation.y = Math.atan2(dir.x, dir.z);

    // Short connecting gold knot right on the piping corner
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), matGold);
    knot.position.set(0, -0.01, 0.025);
    tGroup.add(knot);

    // Soft silky tassel skirt + coaxial rounded bottom puff draping directly from the knot
    const drape = new THREE.Group();
    drape.position.set(0, -0.02, 0.032);
    drape.rotation.x = 0.36;
    const skirtGeo = new THREE.ConeGeometry(0.056, 0.135, 16);
    skirtGeo.translate(0, -0.068, 0);
    drape.add(new THREE.Mesh(skirtGeo, matGoldTrim));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 10), matGoldTrim);
    cap.position.set(0, -0.135, 0);
    cap.scale.set(1, 0.42, 1);
    drape.add(cap);
    tGroup.add(drape);

    cushionGroup.add(tGroup);
  });

  // --- 2. Neko Character Group (bounces/breathes on top of cushion) ---
  const nekoGroup = new THREE.Group();
  nekoGroup.position.set(0, -0.89, 0.02);
  root.add(nekoGroup);

  // Plump seated pear-shaped Maneki-neko body
  const bodyProfile = [
    new THREE.Vector2(0.00, 0.00),
    new THREE.Vector2(0.54, 0.01),
    new THREE.Vector2(0.67, 0.10),
    new THREE.Vector2(0.71, 0.28),
    new THREE.Vector2(0.68, 0.48),
    new THREE.Vector2(0.61, 0.68),
    new THREE.Vector2(0.53, 0.86),
    new THREE.Vector2(0.44, 1.01),
    new THREE.Vector2(0.38, 1.12),
    new THREE.Vector2(0.00, 1.16),
  ];
  const bodyGeo = new THREE.LatheGeometry(bodyProfile, 56);
  {
    const pos = bodyGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const hFrac = clamp(v.y / 1.16, 0, 1);
      v.x *= 1.03;
      v.z *= 0.95;
      if (v.z > 0) {
        v.z += 0.065 * Math.sin(hFrac * Math.PI) * (v.z / 0.72);
      }
      const haunch = Math.exp(-Math.pow((hFrac - 0.24) / 0.20, 2));
      v.x += Math.sign(v.x) * 0.045 * haunch * Math.pow(Math.abs(v.x) / 0.72, 1.5);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    bodyGeo.computeVertexNormals();
  }
  const bodyMesh = new THREE.Mesh(bodyGeo, matBody);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  nekoGroup.add(bodyMesh);

  // Fluffy sculpted chest ruff tucked neatly above/behind the red collar (matches Neko's snowy mane!)
  const ruffGroup = new THREE.Group();
  ruffGroup.position.set(0, 1.02, 0.28);
  nekoGroup.add(ruffGroup);
  const puffGeo = new THREE.SphereGeometry(1, 22, 16);
  [
    { x:  0.00, y: 0.01, z:  0.14, sx: 0.26, sy: 0.16, sz: 0.18 },
    { x: -0.22, y: 0.03, z:  0.07, sx: 0.22, sy: 0.16, sz: 0.17 },
    { x:  0.22, y: 0.03, z:  0.07, sx: 0.22, sy: 0.16, sz: 0.17 },
    { x: -0.34, y: 0.06, z: -0.08, sx: 0.19, sy: 0.16, sz: 0.16 },
    { x:  0.34, y: 0.06, z: -0.08, sx: 0.19, sy: 0.16, sz: 0.16 },
  ].forEach((p) => {
    const m = new THREE.Mesh(puffGeo, matWhiteCoat);
    m.position.set(p.x, p.y, p.z);
    m.scale.set(p.sx, p.sy, p.sz);
    m.castShadow = true;
    m.receiveShadow = true;
    ruffGroup.add(m);
  });

  // Two cute tucked hind paws resting on the cushion
  [-1, 1].forEach((side) => {
    const foot = new THREE.Group();
    foot.position.set(side * 0.43, 0.12, 0.48);
    foot.rotation.y = side * 0.34;
    const footMain = new THREE.Mesh(new THREE.SphereGeometry(0.16, 22, 16), matWhiteCoat);
    footMain.scale.set(1.02, 0.72, 1.32);
    footMain.castShadow = true;
    footMain.receiveShadow = true;
    foot.add(footMain);
    [-0.06, 0, 0.06].forEach((tx) => {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.054, 12, 10), matWhiteCoat);
      toe.position.set(tx, -0.02, 0.165);
      toe.scale.set(0.85, 0.75, 1.0);
      foot.add(toe);
    });
    nekoGroup.add(foot);
  });

  // --- 3. Iconic Red Silk Collar & Gleaming Golden Jingle Bell (clearly visible in front!) ---
  const collarGroup = new THREE.Group();
  collarGroup.position.set(0, 0.96, 0.04);
  nekoGroup.add(collarGroup);

  const collarMesh = new THREE.Mesh(new THREE.TorusGeometry(0.515, 0.068, 20, 48), matRedSilk);
  collarMesh.rotation.x = Math.PI / 2 + 0.18;
  collarMesh.castShadow = true;
  collarGroup.add(collarMesh);

  // Subtle gold trim rings accenting the collar front
  const collarGoldTrim = new THREE.Mesh(new THREE.TorusGeometry(0.522, 0.015, 10, 48), matGoldTrim);
  collarGoldTrim.rotation.x = Math.PI / 2 + 0.18;
  collarGoldTrim.position.y = -0.045;
  collarGroup.add(collarGoldTrim);

  // Cute decorative red silk bow knot on the back of the collar
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, 0.09, -0.52);
  collarGroup.add(bowGroup);
  bowGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), matRedSilk));
  [-1, 1].forEach((side) => {
    const loop = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), matRedSilk);
    loop.position.set(side * 0.09, 0.01, -0.01);
    loop.scale.set(1.25, 0.72, 0.62);
    loop.rotation.z = side * 0.25;
    bowGroup.add(loop);
  });

  // Golden jingle bell hanging prominently right at the front center of the collar!
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, -0.03, 0.555);
  collarGroup.add(bellPivot);

  const bellRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.012, 10, 20), matGold);
  bellRing.rotation.y = Math.PI / 2;
  bellRing.position.y = -0.012;
  bellPivot.add(bellRing);

  const bellBall = new THREE.Mesh(new THREE.SphereGeometry(0.118, 28, 22), matGold);
  bellBall.position.y = -0.125;
  bellBall.castShadow = true;
  bellPivot.add(bellBall);

  const bellBand = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.016, 12, 32), matGold);
  bellBand.rotation.x = Math.PI / 2;
  bellBand.position.y = -0.125;
  bellPivot.add(bellBand);

  const bellHole = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 10), matDarkLine);
  bellHole.position.set(0, -0.164, 0.100);
  bellPivot.add(bellHole);
  const bellSlit = new THREE.Mesh(new THREE.BoxGeometry(0.080, 0.015, 0.03), matDarkLine);
  bellSlit.position.set(0, -0.166, 0.102);
  bellPivot.add(bellSlit);

  // --- 4. Raised Waving Right Paw (招财手, -X = cat's right / viewer's left) ---
  const waveArmPivot = new THREE.Group();
  waveArmPivot.position.set(-0.56, 0.74, 0.20);
  nekoGroup.add(waveArmPivot);

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, -0.04, -0.02),
    new THREE.Vector3(-0.18, 0.14, 0.09),
    new THREE.Vector3(-0.24, 0.42, 0.18),
    new THREE.Vector3(-0.20, 0.64, 0.24),
  ]);
  const armGeo = new THREE.TubeGeometry(armCurve, 22, 0.148, 18, false);
  {
    const pos = armGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const t = clamp((v.y + 0.05) / 0.72, 0, 1);
      const center = armCurve.getPoint(t);
      const scale = lerp(1.06, 0.88, t);
      v.sub(center).multiplyScalar(scale).add(center);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    armGeo.computeVertexNormals();
  }
  const armMesh = new THREE.Mesh(armGeo, matWhiteCoat);
  armMesh.castShadow = true;
  armMesh.receiveShadow = true;
  waveArmPivot.add(armMesh);

  const shoulderBlend = new THREE.Mesh(new THREE.SphereGeometry(0.158, 16, 14), matWhiteCoat);
  shoulderBlend.position.set(0.02, -0.03, -0.02);
  waveArmPivot.add(shoulderBlend);

  // Plump rounded beckoning paw with cute pink toe beans
  const pawGroup = new THREE.Group();
  pawGroup.position.set(-0.20, 0.69, 0.26);
  pawGroup.rotation.set(0.20, 0.12, -0.08);
  waveArmPivot.add(pawGroup);

  const pawBall = new THREE.Mesh(new THREE.SphereGeometry(0.168, 24, 20), matWhiteCoat);
  pawBall.scale.set(1.06, 1.02, 0.84);
  pawBall.castShadow = true;
  pawGroup.add(pawBall);

  [-0.075, 0, 0.075].forEach((fx, idx) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), matWhiteCoat);
    f.position.set(fx, 0.105 + (idx === 1 ? 0.015 : 0), 0.045);
    pawGroup.add(f);
  });

  const mainPad = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), matPawPad);
  mainPad.position.set(0, -0.025, 0.120);
  mainPad.scale.set(1.18, 0.92, 0.46);
  pawGroup.add(mainPad);

  [
    [-0.068, 0.055],
    [ 0.000, 0.078],
    [ 0.068, 0.055],
  ].forEach(([bx, by]) => {
    const bean = new THREE.Mesh(new THREE.SphereGeometry(0.029, 12, 10), matPawPad);
    bean.position.set(bx, by, 0.128);
    bean.scale.set(0.95, 1.15, 0.48);
    pawGroup.add(bean);
  });

  // --- 5. Gleaming Golden Koban Coin ("招财" 100% readable) + Left Paw gently cradling its edge ---
  const kobanGroup = new THREE.Group();
  kobanGroup.position.set(0.05, 0.34, 0.77);
  kobanGroup.rotation.set(-0.08, 0.05, -0.08);
  nekoGroup.add(kobanGroup);

  const kobanGeo = new THREE.CylinderGeometry(0.235, 0.235, 0.056, 40);
  kobanGeo.rotateX(Math.PI / 2);
  kobanGeo.scale(0.84, 1.34, 1.0);
  {
    const pos = kobanGeo.attributes.position;
    const uv = kobanGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      uv.setXY(i, px / (0.235 * 0.84 * 2) + 0.5, py / (0.235 * 1.34 * 2) + 0.5);
    }
    uv.needsUpdate = true;
  }
  const kobanMesh = new THREE.Mesh(kobanGeo, [matGold, matKoban, matKoban]);
  kobanMesh.castShadow = true;
  kobanGroup.add(kobanMesh);

  const kobanRimGeo = new THREE.TorusGeometry(0.235, 0.021, 12, 42);
  kobanRimGeo.scale(0.84, 1.34, 1.0);
  const kobanRim = new THREE.Mesh(kobanRimGeo, matGold);
  kobanRim.position.z = 0.024;
  kobanGroup.add(kobanRim);

  // Left arm curving from left shoulder to gently hold the outer right rim of the Koban
  const leftArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.55, 0.68, 0.14),
    new THREE.Vector3(0.66, 0.50, 0.38),
    new THREE.Vector3(0.52, 0.36, 0.65),
    new THREE.Vector3(0.32, 0.33, 0.75),
  ]);
  const leftArmMesh = new THREE.Mesh(new THREE.TubeGeometry(leftArmCurve, 18, 0.130, 16, false), matWhiteCoat);
  leftArmMesh.castShadow = true;
  leftArmMesh.receiveShadow = true;
  nekoGroup.add(leftArmMesh);

  const leftPaw = new THREE.Mesh(new THREE.SphereGeometry(0.128, 20, 16), matWhiteCoat);
  leftPaw.position.set(0.31, 0.33, 0.77);
  leftPaw.scale.set(1.02, 0.92, 0.84);
  leftPaw.castShadow = true;
  nekoGroup.add(leftPaw);

  // --- 6. Fluffy Calico Tail (smooth continuous plume, zero detached tip ball!) ---
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0.06, 0.22, -0.56);
  nekoGroup.add(tailPivot);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.00, 0.00,  0.00),
    new THREE.Vector3(0.40, 0.05, -0.18),
    new THREE.Vector3(0.76, 0.26, -0.04),
    new THREE.Vector3(0.86, 0.58,  0.10),
    new THREE.Vector3(0.74, 0.84,  0.16),
    new THREE.Vector3(0.68, 0.92,  0.17),
  ]);
  const tailGeo = new THREE.TubeGeometry(tailCurve, 40, 0.165, 20, false);
  {
    const pos = tailGeo.attributes.position;
    const uv = tailGeo.attributes.uv;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const t = clamp(uv.getX(i), 0, 1);
      const center = tailCurve.getPoint(t);
      // Smooth plush plume: slim root -> big fluffy curve -> clean rounded closed tip at t=1!
      const swell = lerp(0.55, 1.24, Math.sin(Math.pow(t, 0.65) * Math.PI * 0.86));
      const tipClose = t > 0.82 ? Math.sqrt(Math.max(0.0, 1 - Math.pow((t - 0.82) / 0.18, 2))) : 1.0;
      v.sub(center).multiplyScalar(swell * tipClose).add(center);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    tailGeo.computeVertexNormals();
  }
  const tailMesh = new THREE.Mesh(tailGeo, matTail);
  tailMesh.castShadow = true;
  tailMesh.receiveShadow = true;
  tailPivot.add(tailMesh);

  // --- 7. Head Group ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.57, 0.06);
  nekoGroup.add(headPivot);

  const headGeo = new THREE.SphereGeometry(0.76, 72, 54);
  {
    const pos = headGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const len = v.length() || 1;
      const nx = v.x / len, ny = v.y / len, nz = v.z / len;

      let x = v.x * 1.12;
      let y = v.y * 0.94;
      let z = v.z * 0.97;

      // Smooth fluffy chubby cheeks (softer curve than before so it feels plush & round)
      const cheekFluff = Math.exp(-Math.pow((ny + 0.18) / 0.36, 2)) * smoothstep(0.20, 0.88, Math.abs(nx));
      x += Math.sign(nx) * 0.088 * cheekFluff;
      y -= 0.015 * cheekFluff;

      // Gentle eye sockets
      const eyeSocketR = Math.hypot(nx + 0.39, ny - 0.02, nz - 0.91);
      const eyeSocketL = Math.hypot(nx - 0.39, ny - 0.02, nz - 0.91);
      const socketDip = (smoothstep(0.32, 0.04, eyeSocketR) + smoothstep(0.32, 0.04, eyeSocketL)) * 0.046;
      z -= socketDip;

      // Soft feline muzzle + twin whisker pillows
      const muzzle = Math.exp(-Math.pow(nx / 0.34, 2)) * Math.exp(-Math.pow((ny + 0.21) / 0.22, 2)) * smoothstep(0.45, 0.96, nz);
      z += 0.090 * muzzle;
      const padR = Math.exp(-Math.pow((nx + 0.14) / 0.14, 2)) * Math.exp(-Math.pow((ny + 0.24) / 0.12, 2)) * smoothstep(0.65, 0.98, nz);
      const padL = Math.exp(-Math.pow((nx - 0.14) / 0.14, 2)) * Math.exp(-Math.pow((ny + 0.24) / 0.12, 2)) * smoothstep(0.65, 0.98, nz);
      z += 0.040 * (padR + padL);

      // Gentle crown flattening between ears
      const crownFlat = Math.exp(-Math.pow(nx / 0.35, 2)) * smoothstep(0.65, 1.0, ny);
      y -= 0.028 * crownFlat;

      pos.setXYZ(i, x, y, z);
    }
    headGeo.computeVertexNormals();
  }
  const headMesh = new THREE.Mesh(headGeo, matHead);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);

  // --- 8. Softly Sculpted Organic Plush Ears (zero sharp cone edges!) ---
  const earPivots = [];
  function createEar(side) {
    // side: -1 = cat's right (viewer left, GINGER), +1 = cat's left (viewer right, BLACK)
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.49, 0.50, -0.02);
    pivot.rotation.set(0.10, side * 0.16, side * -0.36);
    headPivot.add(pivot);

    // Sculpt organic rounded triangular cat ear from high-res sphere!
    const earGeo = new THREE.SphereGeometry(0.28, 28, 22);
    {
      const pos = earGeo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        // Normalize y from -0.28..+0.28 -> t in 0..1
        const t = clamp((v.y + 0.28) / 0.56, 0, 1);
        // Wide soft base tapering gracefully to a plump rounded cat-ear tip
        const widthTaper = lerp(1.18, 0.22, Math.pow(t, 1.15));
        const depthTaper = lerp(0.64, 0.20, Math.pow(t, 1.10));
        let x = v.x * widthTaper;
        let y = t * 0.54 - 0.06; // embedded softly into head at bottom
        let z = v.z * depthTaper;
        // Soft concave front face + rounded convex back shell
        if (v.z > 0) {
          z *= 0.60;
        } else {
          z -= 0.03 * Math.sin(t * Math.PI);
        }
        // Subtle outward curve
        x += side * 0.03 * t * t;
        pos.setXYZ(i, x, y, z);
      }
      earGeo.computeVertexNormals();
    }
    const outerMesh = new THREE.Mesh(earGeo, side < 0 ? matGinger : matBlack);
    outerMesh.castShadow = true;
    pivot.add(outerMesh);

    // Matching softly sculpted pink inner ear
    const innerGeo = new THREE.SphereGeometry(0.19, 22, 16);
    {
      const pos = innerGeo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const t = clamp((v.y + 0.19) / 0.38, 0, 1);
        const wT = lerp(1.08, 0.18, Math.pow(t, 1.15));
        pos.setXYZ(i, v.x * wT + side * 0.015 * t, t * 0.36 + 0.02, v.z * 0.22 + 0.072);
      }
      innerGeo.computeVertexNormals();
    }
    pivot.add(new THREE.Mesh(innerGeo, matPinkInner));

    // Soft white ear-tuft wisps tucked at the inner ear base
    const tuft1 = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 10), matWhiteCoat);
    tuft1.position.set(side * -0.055, 0.08, 0.102);
    tuft1.scale.set(1.22, 0.68, 0.45);
    tuft1.rotation.z = side * 0.42;
    pivot.add(tuft1);

    const tuft2 = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), matWhiteCoat);
    tuft2.position.set(side * -0.02, 0.14, 0.095);
    tuft2.scale.set(1.15, 0.62, 0.42);
    tuft2.rotation.z = side * 0.32;
    pivot.add(tuft2);

    // Neko's signature cute tiny white fur edge at the tip of her black left ear
    if (side > 0) {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), matWhiteCoat);
      tip.position.set(0.028, 0.455, 0.008);
      tip.scale.set(0.85, 0.95, 0.55);
      pivot.add(tip);
    }

    earPivots.push({ pivot, side, baseRotZ: side * -0.36 });
  }
  createEar(-1);
  createEar(1);

  // --- 9. Big Soulful Amber Eyes + Smooth Blinking Lids + Joyful "^ ^" Click Smile ---
  const eyeTargets = [];
  const eyeOpenGroups = [];
  const upperLids = [];
  const happyGroups = [];

  function createEye(side) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.31, 0.015, 0.642);
    eyeGroup.rotation.y = side * 0.24;
    headPivot.add(eyeGroup);

    // Open eye assembly (hidden cleanly during joyful "^ ^" smile!)
    const openGrp = new THREE.Group();
    eyeGroup.add(openGrp);
    eyeOpenGroups.push(openGrp);

    // Dark eyeliner rim
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.156, 0.015, 12, 32), matDarkLine);
    rim.position.z = 0.026;
    openGrp.add(rim);

    // Rotating eyeball
    const ballPivot = new THREE.Group();
    openGrp.add(ballPivot);
    ballPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.152, 26, 20), matDarkLine));

    const irisGeo = new THREE.SphereGeometry(0.155, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.46);
    irisGeo.rotateX(Math.PI / 2);
    {
      const pos = irisGeo.attributes.position;
      const uv = irisGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, pos.getX(i) / (0.155 * 2.02) + 0.5, pos.getY(i) / (0.155 * 2.02) + 0.5);
      }
      uv.needsUpdate = true;
    }
    ballPivot.add(new THREE.Mesh(irisGeo, matEye));
    eyeTargets.push(ballPivot);

    // Curved upper eyelid shell for natural blinking (rotates smoothly from -1.48 open -> +0.42 fully closed)
    const lidMat = side < 0 ? matGinger : matBlack;
    const lidGeo = new THREE.SphereGeometry(0.166, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.rotation.x = -1.48;
    openGrp.add(lid);
    upperLids.push(lid);

    // Joyful "^ ^" happy closed-eye smile (shown cleanly on click!)
    const happyGrp = new THREE.Group();
    happyGrp.visible = false;
    eyeGroup.add(happyGrp);
    happyGroups.push(happyGrp);

    // Clean curved happy arc hugging the face surface
    const arcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.125, -0.025, 0.110),
      new THREE.Vector3(-0.065,  0.045, 0.145),
      new THREE.Vector3( 0.000,  0.068, 0.156),
      new THREE.Vector3( 0.065,  0.045, 0.145),
      new THREE.Vector3( 0.125, -0.025, 0.110),
    ]);
    happyGrp.add(new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 18, 0.020, 10, false), matDarkLine));
  }
  createEye(-1);
  createEye(1);

  // --- 10. Pink Nose, Sweet "ω" Cat Smile & Graceful Whiskers ---
  const noseShape = new THREE.Shape();
  noseShape.moveTo(0, -0.042);
  noseShape.quadraticCurveTo(0.068, 0.012, 0.056, 0.042);
  noseShape.quadraticCurveTo(0, 0.058, -0.056, 0.042);
  noseShape.quadraticCurveTo(-0.068, 0.012, 0, -0.042);
  const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 5,
  });
  noseGeo.center();
  const noseMesh = new THREE.Mesh(noseGeo, matNose);
  noseMesh.position.set(0, -0.145, 0.802);
  noseMesh.rotation.x = 0.12;
  headPivot.add(noseMesh);

  const philtrumCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.185, 0.798),
    new THREE.Vector3(0, -0.238, 0.802),
  ]);
  headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(philtrumCurve, 6, 0.009, 6, false), matDarkLine));

  [-1, 1].forEach((side) => {
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.238, 0.802),
      new THREE.Vector3(side * 0.056, -0.274, 0.794),
      new THREE.Vector3(side * 0.124, -0.246, 0.768),
    ]);
    headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 12, 0.010, 8, false), matDarkLine));
  });

  function addWhisker(p0, p1, p2, r = 0.0075) {
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2]);
    const geo = new THREE.TubeGeometry(curve, 12, r, 6, false);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const t = clamp(uv.getX(i), 0, 1);
      const c = curve.getPoint(t);
      v.sub(c).multiplyScalar(lerp(1.0, 0.25, t)).add(c);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    headPivot.add(new THREE.Mesh(geo, matWhisker));
  }

  [-1, 1].forEach((side) => {
    addWhisker(
      new THREE.Vector3(side * 0.24, -0.17, 0.73),
      new THREE.Vector3(side * 0.62, -0.13, 0.68),
      new THREE.Vector3(side * 0.94, -0.17, 0.56),
      0.0078
    );
    addWhisker(
      new THREE.Vector3(side * 0.25, -0.22, 0.72),
      new THREE.Vector3(side * 0.64, -0.23, 0.66),
      new THREE.Vector3(side * 0.98, -0.30, 0.52),
      0.0078
    );
    addWhisker(
      new THREE.Vector3(side * 0.23, -0.26, 0.70),
      new THREE.Vector3(side * 0.58, -0.32, 0.62),
      new THREE.Vector3(side * 0.86, -0.42, 0.46),
      0.0070
    );
    // Cute white eyebrow whiskers
    addWhisker(
      new THREE.Vector3(side * 0.24, 0.23, 0.65),
      new THREE.Vector3(side * 0.36, 0.42, 0.64),
      new THREE.Vector3(side * 0.49, 0.56, 0.55),
      0.0062
    );
    addWhisker(
      new THREE.Vector3(side * 0.31, 0.21, 0.62),
      new THREE.Vector3(side * 0.44, 0.36, 0.58),
      new THREE.Vector3(side * 0.58, 0.48, 0.48),
      0.0058
    );
  });

  /* ==================== Lucky Coin & Sparkle Burst Pool ==================== */
  const particles = [];
  const coinGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.024, 18);
  coinGeo.rotateX(Math.PI / 2);
  const starGeo = new THREE.OctahedronGeometry(0.060, 0);
  const particleGroup = new THREE.Group();
  root.add(particleGroup);

  function spawnLuckyBurst() {
    for (let i = 0; i < 8; i++) {
      const isCoin = i % 3 !== 2;
      const mat = new THREE.MeshStandardMaterial({
        color: isCoin ? 0xffca3a : 0xffec94,
        emissive: isCoin ? 0x704500 : 0x9c6c0e,
        emissiveIntensity: 0.38,
        roughness: 0.18,
        metalness: 0.88,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(isCoin ? coinGeo : starGeo, mat);
      const angle = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const spd = 1.0 + Math.random() * 0.9;
      mesh.position.set(
        -0.72 + (Math.random() - 0.5) * 0.24,
        0.58 + (Math.random() - 0.5) * 0.22,
        0.46 + (Math.random() - 0.5) * 0.16
      );
      particleGroup.add(mesh);
      particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * spd * 0.72 - 0.12,
        vy: 1.55 + Math.random() * 0.95,
        vz: Math.sin(angle) * spd * 0.55 + 0.15,
        rx: (Math.random() - 0.5) * 9,
        ry: (Math.random() - 0.5) * 11,
        life: 0,
        maxLife: 0.95 + Math.random() * 0.4,
      });
    }
  }

  /* ==================== Interaction State ==================== */
  const LUCKY_MEOWS = [
    "喵～祝你发财！✨",
    "招财进宝 🐾",
    "喵呜～好运来！",
    "Neko 送你金币 +1 🪙",
    "呼噜噜…福气满满",
    "Lucky Meow~ =^ｪ^=",
  ];

  let targetYaw = SHOT_MODE ? ((parseFloat(params.get("yaw") || "0") * Math.PI) / 180) : 0.10;
  let targetPitch = SHOT_MODE ? ((parseFloat(params.get("pitch") || "0") * Math.PI) / 180) : 0.04;
  let yaw = targetYaw;
  let pitch = targetPitch;
  let velYaw = 0;
  let velPitch = 0;

  let dragging = false;
  let moved = 0;
  let lastX = 0, lastY = 0;
  let lastInteract = performance.now();

  let pointerX = 0, pointerY = 0;
  let lookX = 0, lookY = 0;

  let wavePhase = 0.65;
  let excite = 0;
  let blinkVal = 0;
  let blinkPhase = 0;
  let nextBlink = 2.4;
  let earTwitch = 0;
  let earTwitchSide = 1;
  let nextEarTwitch = 3.8;

  function triggerHappyWave() {
    excite = 1.0;
    lastInteract = performance.now();
    spawnLuckyBurst();
    const text = LUCKY_MEOWS[Math.floor(Math.random() * LUCKY_MEOWS.length)];
    window.dispatchEvent(new CustomEvent("catmeow", { detail: { text } }));
  }

  const dom = renderer.domElement;

  dom.addEventListener("pointerdown", (e) => {
    dragging = true;
    moved = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    lastInteract = performance.now();
    dom.style.cursor = "grabbing";
    try { dom.setPointerCapture(e.pointerId); } catch (_) {}
  });

  dom.addEventListener("pointermove", (e) => {
    const rect = dom.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerX = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      pointerY = clamp(-(((e.clientY - rect.top) / rect.height) * 2 - 1), -1, 1);
    }
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    moved += Math.hypot(dx, dy);
    velYaw = dx * 0.0095;
    velPitch = dy * 0.0065;
    targetYaw += velYaw;
    targetPitch = clamp(targetPitch + velPitch, -0.45, 0.55);
    lastInteract = performance.now();
  });

  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    dom.style.cursor = "grab";
    try { dom.releasePointerCapture(e.pointerId); } catch (_) {}
    if (moved < 8) {
      triggerHappyWave();
    }
  }
  dom.addEventListener("pointerup", endDrag);
  dom.addEventListener("pointercancel", endDrag);

  window.addEventListener("pointermove", (e) => {
    if (dragging) return;
    const rect = dom.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    pointerX = clamp((e.clientX - cx) / (rect.width * 0.9), -1, 1);
    pointerY = clamp(-(e.clientY - cy) / (rect.height * 0.9), -1, 1);
  }, { passive: true });

  dom.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { targetYaw -= 0.28; lastInteract = performance.now(); e.preventDefault(); }
    else if (e.key === "ArrowRight") { targetYaw += 0.28; lastInteract = performance.now(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { targetPitch = clamp(targetPitch - 0.16, -0.45, 0.55); lastInteract = performance.now(); e.preventDefault(); }
    else if (e.key === "ArrowDown") { targetPitch = clamp(targetPitch + 0.16, -0.45, 0.55); lastInteract = performance.now(); e.preventDefault(); }
    else if (e.key === "r" || e.key === "R" || e.key === "0") { targetYaw = 0.10; targetPitch = 0.04; e.preventDefault(); }
    else if (e.key === "Enter" || e.key === " ") { triggerHappyWave(); e.preventDefault(); }
  });

  /* ==================== Resize & Visibility ==================== */
  let visible = true;
  function resize() {
    const w = stage.clientWidth || 360;
    const h = stage.clientHeight || w;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(resize).observe(stage);
  } else {
    window.addEventListener("resize", resize);
  }

  if (typeof IntersectionObserver !== "undefined" && !SHOT_MODE) {
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
    }, { threshold: 0.05 }).observe(stage);
  }

  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(syncThemeLighting).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
  }

  /* ==================== Animation Loop ==================== */
  let prevTime = performance.now();
  let elapsed = 0;

  function clearParticles() {
    while (particles.length) {
      const p = particles.pop();
      particleGroup.remove(p.mesh);
      p.mat.dispose();
    }
  }

  function stepAnimation(dt) {
    elapsed += dt;
    const reduced = isReduced();

    if (!dragging) {
      targetYaw += velYaw;
      targetPitch = clamp(targetPitch + velPitch, -0.45, 0.55);
      velYaw *= Math.pow(0.88, dt * 60);
      velPitch *= Math.pow(0.88, dt * 60);

      if (!SHOT_MODE && !reduced && performance.now() - lastInteract > 4200) {
        const idleYaw = 0.10 + Math.sin(elapsed * 0.45) * 0.18;
        const idlePitch = 0.04 + Math.cos(elapsed * 0.35) * 0.03;
        targetYaw = lerp(targetYaw, idleYaw, Math.min(1, dt * 1.1));
        targetPitch = lerp(targetPitch, idlePitch, Math.min(1, dt * 1.1));
      }
    }

    yaw = lerp(yaw, targetYaw, SHOT_MODE ? 1 : Math.min(1, dt * 10));
    pitch = lerp(pitch, targetPitch, SHOT_MODE ? 1 : Math.min(1, dt * 10));
    root.rotation.y = yaw;
    root.rotation.x = pitch;

    if (excite > 0) {
      excite = Math.max(0, excite - dt * 0.72);
    }
    const exEase = excite * excite * (3 - 2 * excite);

    // 1. Maneki-neko beckoning paw wave
    const waveSpeed = reduced ? 0 : (3.35 + exEase * 6.5);
    wavePhase += dt * waveSpeed;
    const waveSin = SHOT_MODE ? Math.sin(0.85) : Math.sin(wavePhase);
    const waveAmp = 0.34 + exEase * 0.16;
    waveArmPivot.rotation.x = -0.06 + waveSin * waveAmp;
    waveArmPivot.rotation.z = 0.05 + Math.cos(wavePhase) * (0.06 + exEase * 0.05);

    // 2. Golden bell swing & excited jingle
    bellPivot.rotation.z = Math.sin(wavePhase + 0.5) * (0.08 + exEase * 0.30);
    bellPivot.rotation.x = Math.cos(wavePhase * 2) * (0.04 + exEase * 0.12);

    // 3. Breathing + cheerful hop on click
    const breathe = reduced || SHOT_MODE ? 0 : Math.sin(elapsed * 2.1) * 0.014;
    const hop = Math.sin(excite * Math.PI * 2) * exEase * 0.075;
    nekoGroup.position.y = -0.89 + Math.max(0, hop);
    const squash = 1 + breathe + exEase * Math.sin(excite * Math.PI * 3) * 0.045;
    nekoGroup.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));

    // 4. Tail swish
    const tailSwing = reduced || SHOT_MODE ? 0.05 : Math.sin(elapsed * 2.4 + exEase * 3.0) * (0.14 + exEase * 0.14);
    tailPivot.rotation.y = tailSwing;
    tailPivot.rotation.z = Math.cos(elapsed * 1.6) * 0.05;

    // 5. Cursor eye-tracking & head tilt
    const trackWeight = SHOT_MODE ? 0 : 1;
    lookX = lerp(lookX, pointerX * trackWeight, Math.min(1, dt * 7));
    lookY = lerp(lookY, pointerY * trackWeight, Math.min(1, dt * 7));
    headPivot.rotation.y = lookX * 0.16;
    headPivot.rotation.x = -lookY * 0.10 - exEase * 0.07;
    headPivot.rotation.z = -lookX * 0.06 + Math.sin(wavePhase) * 0.032;

    eyeTargets.forEach((bp) => {
      bp.rotation.y = lookX * 0.20;
      bp.rotation.x = -lookY * 0.14;
    });

    // 6. Natural random blinking & clean joyful "^ ^" smile on click
    if (!SHOT_MODE && !reduced) {
      nextBlink -= dt;
      if (nextBlink <= 0 && blinkPhase === 0) {
        blinkPhase = 0.001;
        nextBlink = 2.6 + Math.random() * 3.4;
      }
      if (blinkPhase > 0) {
        blinkPhase += dt * 8.2;
        if (blinkPhase >= Math.PI) {
          blinkPhase = 0;
          blinkVal = 0;
        } else {
          blinkVal = Math.sin(blinkPhase);
        }
      }
    }
    const happySmile = exEase > 0.30;
    for (let i = 0; i < eyeOpenGroups.length; i++) {
      eyeOpenGroups[i].visible = !happySmile;
      happyGroups[i].visible = happySmile;
      upperLids[i].rotation.x = lerp(-1.48, 0.42, blinkVal);
    }

    // 7. Occasional cute ear twitch
    if (!SHOT_MODE && !reduced) {
      nextEarTwitch -= dt;
      if (nextEarTwitch <= 0 && earTwitch === 0) {
        earTwitch = 0.001;
        earTwitchSide = Math.random() < 0.5 ? -1 : 1;
        nextEarTwitch = 3.2 + Math.random() * 4.5;
      }
      if (earTwitch > 0) {
        earTwitch += dt * 11;
        if (earTwitch >= Math.PI * 2) earTwitch = 0;
      }
    }
    const twitchAngle = earTwitch > 0 ? Math.sin(earTwitch) * 0.16 : 0;
    earPivots.forEach(({ pivot, side, baseRotZ }) => {
      const perk = exEase * 0.10 * side;
      const tw = side === earTwitchSide ? twitchAngle * side : 0;
      pivot.rotation.z = baseRotZ + perk + tw;
    });

    // 8. Update 3D lucky coin & star particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particleGroup.remove(p.mesh);
        p.mat.dispose();
        particles.splice(i, 1);
        continue;
      }
      p.vy -= 3.2 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      const t = p.life / p.maxLife;
      const fade = 1 - smoothstep(0.55, 1.0, t);
      p.mat.opacity = fade;
      const sc = smoothstep(0, 0.14, t) * (0.75 + 0.25 * fade);
      p.mesh.scale.setScalar(sc);
    }
  }

  window.__NEKO_3D__ = {
    setPose(yawDeg, pitchDeg, clicked = false) {
      clearParticles();
      targetYaw = yaw = (yawDeg * Math.PI) / 180;
      targetPitch = pitch = (pitchDeg * Math.PI) / 180;
      if (clicked) {
        excite = 0.85;
        spawnLuckyBurst();
        stepAnimation(0.18);
      } else {
        excite = 0;
        stepAnimation(0.016);
      }
      renderer.render(scene, camera);
    },
    triggerHappyWave,
  };

  if (SHOT_MODE) {
    const clicked = params.get("clicked") === "1";
    if (clicked) {
      excite = 0.85;
      spawnLuckyBurst();
      stepAnimation(0.18);
    } else {
      stepAnimation(0.016);
    }
    renderer.render(scene, camera);
    document.title = "NEKO_READY";
    return;
  }

  function animate(now) {
    requestAnimationFrame(animate);
    if (!visible || document.hidden) {
      prevTime = now;
      return;
    }
    const heroStage = stage.closest(".hero-stage");
    if (heroStage && heroStage.classList.contains("is-photo")) {
      prevTime = now;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
    prevTime = now;
    stepAnimation(dt);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
})();
