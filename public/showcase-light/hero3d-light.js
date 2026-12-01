// ── 【浅色特效 02】WebGL 3D 棱镜水晶核心（Three.js + 2D 降级） ──
const canvas = document.getElementById('lightHero3d');
const hero = canvas?.closest('.hero');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (canvas && hero) {
  initLightHero().catch((err) => {
    console.warn('[hero3d-light] WebGL 降级为 2D 棱镜核心:', err?.message || err);
    startLightFallback2D();
  });
}

async function initLightHero() {
  const THREE = await import('three');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  let width = hero.clientWidth || innerWidth;
  let height = hero.clientHeight || innerHeight;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
  camera.position.set(0, 0.15, 8.6);

  const root = new THREE.Group();
  scene.add(root);

  // 珠光棱镜结核心（ShaderMaterial）
  const uniforms = { uTime: { value: 0 }, uPulse: { value: 0 } };
  const crystalMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime;
      uniform float uPulse;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vShift;
      void main() {
        float w = sin(position.x * 3.0 + uTime * 1.4) * cos(position.y * 3.0 - uTime);
        vec3 pos = position + normal * (w * 0.06 + uPulse * 0.22);
        vShift = w;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPulse;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vShift;
      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.1);
        vec3 pearl = vec3(0.95, 0.97, 1.0);
        vec3 indigo = vec3(0.31, 0.27, 0.90);
        vec3 cyan = vec3(0.03, 0.71, 0.83);
        vec3 rose = vec3(0.93, 0.28, 0.60);
        float band = 0.5 + 0.5 * sin(vShift * 5.0 + uTime * 1.5);
        vec3 irid = mix(indigo, cyan, band);
        irid = mix(irid, rose, fresnel * 0.85);
        vec3 col = mix(pearl, irid, 0.28 + fresnel * 0.72);
        col += vec3(0.4, 0.55, 1.0) * uPulse * 0.35;
        gl_FragColor = vec4(col, 0.92);
      }
    `,
    transparent: true,
  });
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.35, 0.42, 160, 28), crystalMat);
  root.add(knot);

  // 线框折射外笼
  const cage = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(2.55, 1)),
    new THREE.LineBasicMaterial({ color: 0x4f46e5, transparent: true, opacity: 0.22 })
  );
  root.add(cage);

  // 三道柔和渐变轨道环
  const rings = [
    { r: 3.1, c: 0x4f46e5, rx: 0.6, ry: 0.2, s: 0.25 },
    { r: 3.65, c: 0x06b6d4, rx: -0.7, ry: 0.5, s: -0.2 },
    { r: 4.15, c: 0xec4899, rx: 1.05, ry: -0.4, s: 0.16 },
  ].map((sp) => {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(sp.r, 0.015, 12, 120),
      new THREE.MeshBasicMaterial({ color: sp.c, transparent: true, opacity: 0.38 })
    );
    m.rotation.set(sp.rx, sp.ry, 0);
    m.userData.s = sp.s;
    root.add(m);
    return m;
  });

  // 轻盈悬浮棱镜微粒
  const N = 420;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const palette = [new THREE.Color(0x4f46e5), new THREE.Color(0x06b6d4), new THREE.Color(0xec4899)];
  for (let i = 0; i < N; i++) {
    const r = 2.6 + Math.random() * 5.2;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph) * 0.7;
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    const c = palette[i % palette.length];
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({ size: 0.065, vertexColors: true, transparent: true, opacity: 0.65 })
  );
  root.add(pts);

  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  let pulse = 0;
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    ptr.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    ptr.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  });
  hero.addEventListener('click', (e) => {
    if (!e.target.closest('a, button')) pulse = 1;
  });

  addEventListener('resize', () => {
    width = hero.clientWidth || innerWidth;
    height = hero.clientHeight || innerHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  });

  let visible = true;
  new IntersectionObserver(([en]) => (visible = en.isIntersecting), { threshold: 0.01 }).observe(hero);

  const clock = new THREE.Clock();
  let t = 0;
  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!visible) { clock.getDelta(); return; }
    const dt = Math.min(clock.getDelta(), 0.05);
    t += dt;
    pulse *= 0.92;
    uniforms.uTime.value = t;
    uniforms.uPulse.value = pulse;

    ptr.x += (ptr.tx - ptr.x) * 0.06;
    ptr.y += (ptr.ty - ptr.y) * 0.06;

    knot.rotation.y = t * 0.25;
    knot.rotation.x = Math.sin(t * 0.35) * 0.25;
    cage.rotation.y = -t * 0.14;
    pts.rotation.y = t * 0.08;
    for (const r of rings) r.rotation.z += r.userData.s * dt;

    root.rotation.y = ptr.x * 0.32;
    root.rotation.x = -ptr.y * 0.22;
    renderer.render(scene, camera);
  })();
}

function startLightFallback2D() {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  let w = 0, h = 0;
  const resize = () => {
    w = hero.clientWidth || innerWidth;
    h = hero.clientHeight || innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  addEventListener('resize', resize);
  let t = 0, visible = true;
  new IntersectionObserver(([en]) => (visible = en.isIntersecting)).observe(hero);
  (function draw() {
    if (!reducedMotion) requestAnimationFrame(draw);
    if (!visible) return;
    t += 0.015;
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.26;
    for (let k = 0; k < 3; k++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (k % 2 ? -0.5 : 0.6) + k);
      ctx.strokeStyle = ['rgba(79,70,229,0.28)', 'rgba(6,182,212,0.28)', 'rgba(236,72,153,0.24)'][k];
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, R * (1 + k * 0.18), R * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  })();
}
