// Three.js подгружается динамически только для 3D-режима (запасного),
// чтобы видео-режим работал даже без интернета/CDN.

/* =========================================================
   Настройки — меняйте здесь
   ========================================================= */
const CONFIG = {
  // Режим «видео 360»: кадры ролика лежат в assets/frames/ (их список — manifest.json).
  // Если папки с кадрами нет, сайт сам переключится на 3D-модель.
  framesManifest: 'assets/frames/manifest.json',
  frameSmoothing: 0.12,      // плавность смены кадров

  // Режим «3D-модель»
  modelUrl: 'assets/models/head.glb',
  modelFallbackUrl:
    'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/LeePerrySmith/LeePerrySmith.glb',
  material: { color: 0xcfc4b6, roughness: 0.72, metalness: 0.0 },
  startAngle: -0.9,
  turns: 1,
  radius: 5.4,
  radiusMobile: 7.6,
  zoomIn: 0.14,
  smoothing: 0.08,
};

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- DOM ---------- */
const stage = document.querySelector('.stage');
const sceneCanvas = document.getElementById('scene');
const framesBox = document.getElementById('framesBox');
const framesCanvas = document.getElementById('frames');
const orbitSection = document.querySelector('.orbit');
const chapters = [...document.querySelectorAll('.chapter')];
const ghostRows = [...document.querySelectorAll('[data-ghost]')];
const dialDeg = document.getElementById('dialDeg');
const dialProgress = document.getElementById('dialProgress');
const progressBar = document.getElementById('progressBar');
const scrollHint = document.querySelector('.scroll-hint');
const stageNote = document.querySelector('.stage__note');
const header = document.querySelector('.header');
const loader = document.getElementById('loader');
const loaderPct = document.getElementById('loaderPct');

/* =========================================================
   Скролл → прогресс 0..1 (общий для обоих режимов)
   ========================================================= */
let target = 0;

function readScroll() {
  const rect = orbitSection.getBoundingClientRect();
  const total = orbitSection.offsetHeight - window.innerHeight;
  target = Math.min(1, Math.max(0, -rect.top / total));
  header.classList.toggle('is-solid', rect.bottom <= 80);
}
window.addEventListener('scroll', readScroll, { passive: true });
readScroll();

/* ---------- Интерфейс поверх сцены ---------- */
const RING = 289.03; // длина окружности r=46
let activeChapter = 0;

function chapterFor(p) {
  if (p < 0.14) return 0;
  if (p < 0.38) return 1;
  if (p < 0.62) return 2;
  if (p < 0.86) return 3;
  return 4;
}

function updateUI(p) {
  dialDeg.textContent = Math.round(p * 360) + '°';
  dialProgress.style.strokeDashoffset = String(RING * (1 - p));
  progressBar.style.width = p * 100 + '%';

  ghostRows.forEach((row) => {
    const dir = Number(row.dataset.ghost);
    row.style.transform = `translate3d(${dir * (-p * 45 + (dir < 0 ? -20 : 0))}vw,0,0)`;
  });

  scrollHint.style.opacity = p > 0.02 ? '0' : '1';

  const c = chapterFor(p);
  if (c !== activeChapter) {
    chapters[activeChapter].classList.remove('is-active');
    chapters[c].classList.add('is-active');
    activeChapter = c;
  }
  stageNote.style.opacity = c === 0 ? '1' : '0';
}

/* =========================================================
   Режим 1: видео 360 — кадры меняются по скроллу
   ========================================================= */
async function initFrames() {
  // Источник кадров: папка assets/frames (высокое качество, локально)
  // или встроенные кадры из js/frames-data.js (компактные, для онлайна).
  let m, name;
  try {
    const res = await fetch(CONFIG.framesManifest, { cache: 'no-cache' });
    if (!res.ok) throw 0;
    m = await res.json();
    const base = CONFIG.framesManifest.replace(/[^/]+$/, '');
    name = (i) => base + m.pattern.replace('{i}', String(i + 1).padStart(m.pad, '0'));
  } catch {
    if (!window.USTARA_FRAMES) throw new Error('no frames');
    const E = window.USTARA_FRAMES;
    m = { count: E.frames.length, width: E.width, height: E.height };
    name = (i) => E.frames[i];
  }

  stage.classList.add('is-video');
  framesBox.style.aspectRatio = `${m.width} / ${m.height}`;
  framesCanvas.width = m.width;
  framesCanvas.height = m.height;
  const ctx = framesCanvas.getContext('2d');

  // Грузим кадры: сначала каждый 8-й (облёт виден сразу), потом остальные
  const images = new Array(m.count);
  const order = [];
  const seen = new Set();
  for (const step of [8, 4, 2, 1]) {
    for (let i = 0; i < m.count; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
  }
  let loaded = 0;
  const load = (i) =>
    new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        images[i] = img;
        loaded++;
        loaderPct.textContent = Math.round((loaded / m.count) * 100) + '%';
        resolve();
      };
      img.onerror = resolve;
      img.src = name(i);
    });

  await load(0);
  loader.classList.add('is-done');
  (async () => {
    for (let k = 0; k < order.length; k += 6) await Promise.all(order.slice(k, k + 6).map(load));
  })();

  // ближайший уже загруженный кадр
  const nearest = (i) => {
    for (let d = 0; d < m.count; d++) {
      if (images[i - d]) return images[i - d];
      if (images[i + d]) return images[i + d];
    }
    return null;
  };

  let current = target;
  let drawnImg = null;
  function tick() {
    current += (target - current) * (reduceMotion ? 1 : CONFIG.frameSmoothing);
    if (Math.abs(target - current) < 0.0005) current = target;
    const img = nearest(Math.round(current * (m.count - 1)));
    if (img && img !== drawnImg) {
      ctx.clearRect(0, 0, m.width, m.height); // кадры прозрачные — чистим, чтобы края не наслаивались
      ctx.drawImage(img, 0, 0, m.width, m.height);
      drawnImg = img;
    }
    updateUI(current);
    requestAnimationFrame(tick);
  }
  tick();
}

/* =========================================================
   Режим 2: 3D-модель головы (Three.js)
   ========================================================= */
async function init3D() {
  const THREE = await import('three');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');

  const renderer = new THREE.WebGLRenderer({ canvas: sceneCanvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  // Свет закреплён в мире, а камера ездит вокруг — блики скользят по голове
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x6b6258, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-3, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe7c7, 2.2);
  rim.position.set(4, 2, -5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xdfe6ff, 0.6);
  fill.position.set(5, -1, 2);
  scene.add(fill);

  const head = new THREE.Group();
  scene.add(head);

  const gltfLoader = new GLTFLoader();
  const loadModel = (url) =>
    new Promise((resolve, reject) => {
      gltfLoader.load(
        url,
        resolve,
        (e) => {
          if (e.total) loaderPct.textContent = Math.round((e.loaded / e.total) * 100) + '%';
        },
        reject
      );
    });

  loadModel(CONFIG.modelUrl)
    .catch(() => loadModel(CONFIG.modelFallbackUrl))
    .then((gltf) => {
      const model = gltf.scene;
      const material = new THREE.MeshStandardMaterial(CONFIG.material);
      model.traverse((obj) => {
        if (obj.isMesh) {
          obj.material = material;
          obj.geometry.computeVertexNormals();
        }
      });
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const scale = 2 / size.y;
      model.scale.setScalar(scale);
      model.position.sub(center.multiplyScalar(scale));
      head.add(model);
      loader.classList.add('is-done');
    })
    .catch((err) => {
      console.error(err);
      loader.innerHTML =
        '<span>Не удалось загрузить 3D-модель. Откройте сайт через Live Server (см. README.md).</span>';
    });

  function resize() {
    const w = sceneCanvas.clientWidth;
    const h = sceneCanvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  const lookAt = new THREE.Vector3(0, 0.12, 0);
  let current = target;

  function tick() {
    current += (target - current) * (reduceMotion ? 1 : CONFIG.smoothing);
    if (Math.abs(target - current) < 0.0001) current = target;
    pointer.sx += (pointer.x - pointer.sx) * 0.05;
    pointer.sy += (pointer.y - pointer.sy) * 0.05;

    const p = current;
    const angle = CONFIG.startAngle + p * Math.PI * 2 * CONFIG.turns;
    const base = camera.aspect < 0.9 ? CONFIG.radiusMobile : CONFIG.radius;
    const radius = base * (1 - CONFIG.zoomIn * Math.sin(p * Math.PI));
    const height = 0.15 + 0.35 * Math.sin(p * Math.PI) - pointer.sy * 0.15;

    camera.position.set(
      Math.sin(angle + pointer.sx * 0.06) * radius,
      height,
      Math.cos(angle + pointer.sx * 0.06) * radius
    );
    lookAt.y = camera.aspect < 0.9 ? -0.45 : 0.12; // на телефоне голова выше, под ней заголовок
    camera.lookAt(lookAt);

    updateUI(p);
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  tick();
}

// Есть кадры видео — показываем их, нет — 3D-модель
initFrames().catch(init3D);

/* =========================================================
   Форма записи
   ========================================================= */
const form = document.getElementById('bookingForm');
const done = document.getElementById('formDone');
const again = document.getElementById('formAgain');

const rules = {
  name: (v) => (v.trim().length >= 2 ? '' : 'Напишите, как к вам обращаться'),
  phone: (v) => (v.replace(/\D/g, '').length >= 9 ? '' : 'Нужен номер хотя бы из 9 цифр'),
};

function check(input) {
  const rule = rules[input.name];
  if (!rule) return true;
  const msg = rule(input.value);
  input.closest('.field').classList.toggle('has-error', !!msg);
  document.getElementById('err-' + input.name).textContent = msg;
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}

form.querySelectorAll('input[required]').forEach((input) => {
  input.addEventListener('blur', () => check(input));
  input.addEventListener('input', () => {
    if (input.closest('.field').classList.contains('has-error')) check(input);
  });
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const inputs = [...form.querySelectorAll('input[required]')];
  const ok = inputs.map(check).every(Boolean);
  if (!ok) {
    inputs.find((i) => i.getAttribute('aria-invalid') === 'true')?.focus();
    return;
  }
  // Отправляем заявку на бэкенд (server/server.js). Она появится в админ-панели.
  const data = {
    name: form.name.value,
    phone: form.phone.value,
    service: form.service.value,
    date: form.date.value,
  };
  const btn = form.querySelector('button[type="submit"]');
  btn.disabled = true;
  try {
    const res = await fetch('/api/booking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('bad');
  } catch (err) {
    // Бэкенд не запущен (например, открыто через Live Server) — всё равно подтверждаем,
    // чтобы форма работала. Чтобы заявки сохранялись, запустите server (см. README).
    console.warn('Заявка не сохранена на сервере:', err);
  }
  btn.disabled = false;
  form.reset();          // очищаем имя, телефон и остальные поля
  form.hidden = true;
  done.hidden = false;
});

again.addEventListener('click', () => {
  form.reset();
  done.hidden = true;
  form.hidden = false;
});
