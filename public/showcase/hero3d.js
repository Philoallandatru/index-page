// ── 【特效 04】WebGL 3D AI 神经核心（Three.js + UnrealBloom + 2D 降级方案） ──
const canvas = document.getElementById('hero3d');
const hero = canvas?.closest('.hero');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (canvas && hero) {
  initHero().catch((err) => {
    console.warn('[hero3d] WebGL/Three 初始化失败，切换至 2D 能量核心:', err?.message || err);
    startFallback2D();
  });
}

async function initHero() {
  const THREE = await import('three');
  const { EffectComposer } = await import('three/addons/postprocessing/EffectComposer.js');
  const { RenderPass } = await import('three/addons/postprocessing/RenderPass.js');
  const { UnrealBloomPass } = await import('three/addons/postprocessing/UnrealBloomPass.js');

  const dpr = Math.min(devicePixelRatio || 1, 2);
  let width = hero.clientWidth || innerWidth;
  let height = hero.clientHeight || innerHeight;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x04030b, 0.045);

  const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
  camera.position.set(0, 0.25, 9.2);

  // 后处理辉光（UnrealBloom）
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 1.05, 0.55, 0.18);
  composer.addPass(bloom);

  const root = new THREE.Group();
  scene.add(root);

  // 1) 等离子核心：自定义 GLSL 顶点扭曲 + Fresnel 边缘辉光 + 冲击波
  const coreUniforms = {
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uColorA: { value: new THREE.Color(0x00f0ff) },
    uColorB: { value: new THREE.Color(0xff2bd6) },
    uColorC: { value: new THREE.Color(0xa46bff) },
  };
  const plasmaMat = new THREE.ShaderMaterial({
    uniforms: coreUniforms,
    vertexShader: `
      uniform float uTime;
      uniform float uPulse;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vWave;

      float gyroid(vec3 p) {
        return dot(sin(p), cos(p.yzx));
      }

      void main() {
        vec3 p = position;
        float t = uTime * 1.15;
        float n = gyroid(p * 1.85 + vec3(t, -t * 0.8, t * 0.6)) * 0.28
                + gyroid(p * 3.8 - vec3(t * 1.3)) * 0.11;
        float disp = n * (0.22 + uPulse * 0.45);
        vec3 displaced = position + normal * disp;
        vWave = n;
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPulse;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorC;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying float vWave;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);
        float band = 0.5 + 0.5 * sin(vWave * 8.0 - uTime * 2.5);
        vec3 base = mix(uColorC * 0.25, uColorA, smoothstep(-0.3, 0.45, vWave));
        vec3 col = mix(base, uColorB, band * 0.65);
        col += mix(uColorA, uColorB, fresnel) * fresnel * (1.7 + uPulse * 1.6);
        col += vec3(0.75, 0.98, 1.0) * uPulse * 0.55;
        gl_FragColor = vec4(col, 0.95);
      }
    `,
    transparent: true,
  });
  const plasmaCore = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 5), plasmaMat);
  root.add(plasmaCore);

  // 2) 外层测地线能量笼 + 发光顶点
  const cageGeo = new THREE.IcosahedronGeometry(2.3, 1);
  const cageWire = new THREE.LineSegments(
    new THREE.WireframeGeometry(cageGeo),
    new THREE.LineBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
    })
  );
  const cageNodes = new THREE.Points(
    cageGeo,
    new THREE.PointsMaterial({
      color: 0xff2bd6,
      size: 0.09,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    })
  );
  const cageGroup = new THREE.Group();
  cageGroup.add(cageWire, cageNodes);
  root.add(cageGroup);

  // 3) 3 个倾斜陀螺仪轨道环 + 环上卫星节点
  const ringSpecs = [
    { r: 3.0, tube: 0.018, color: 0x00f0ff, rx: 0.55, ry: 0.2, speed: [0.22, 0.35, 0.12] },
    { r: 3.65, tube: 0.015, color: 0xff2bd6, rx: -0.8, ry: 0.65, speed: [-0.18, 0.26, -0.21] },
    { r: 4.35, tube: 0.012, color: 0x7cff6b, rx: 1.15, ry: -0.45, speed: [0.14, -0.22, 0.19] },
  ];
  const gyroRings = ringSpecs.map((spec) => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(spec.r, spec.tube, 12, 128),
      new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
      })
    );
    g.add(ring);
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const sat = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.085, 0),
        new THREE.MeshBasicMaterial({ color: i === 0 ? 0xffffff : spec.color })
      );
      sat.position.set(Math.cos(ang) * spec.r, Math.sin(ang) * spec.r, 0);
      g.add(sat);
    }
    g.rotation.set(spec.rx, spec.ry, 0);
    g.userData.speed = spec.speed;
    root.add(g);
    return g;
  });

  // 4) 神经粒子星系（~2,800 粒子 + 发光突触连线）
  const PARTICLE_COUNT = 2800;
  const pPos = new Float32Array(PARTICLE_COUNT * 3);
  const pCol = new Float32Array(PARTICLE_COUNT * 3);
  const pSeed = new Float32Array(PARTICLE_COUNT);
  const palette = [
    new THREE.Color(0x00f0ff),
    new THREE.Color(0xff2bd6),
    new THREE.Color(0xa46bff),
    new THREE.Color(0x7cff6b),
  ];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const isHalo = i < 2000;
    const radius = isHalo ? 2.6 + Math.pow(Math.random(), 1.5) * 6.5 : 4.0 + Math.random() * 14.0;
    const theta = Math.random() * Math.PI * 2;
    const phi = isHalo ? Math.acos(2 * Math.random() - 1) * 0.75 + Math.PI * 0.125 : Math.acos(2 * Math.random() - 1);
    pPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    pPos[i * 3 + 1] = radius * Math.cos(phi) * (isHalo ? 0.62 : 1.0);
    pPos[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    const c = palette[i % palette.length];
    pCol[i * 3] = c.r;
    pCol[i * 3 + 1] = c.g;
    pCol[i * 3 + 2] = c.b;
    pSeed[i] = Math.random() * Math.PI * 2;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  particleGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));

  const particleUniforms = { uTime: { value: 0 }, uPixelRatio: { value: dpr }, uPulse: { value: 0 } };
  const particleMat = new THREE.ShaderMaterial({
    uniforms: particleUniforms,
    vertexShader: `
      attribute float aSeed;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uPulse;

      void main() {
        vColor = color;
        vec3 p = position;
        float dist = length(p);
        float orbit = uTime * (0.14 / (1.0 + dist * 0.12));
        float s = sin(orbit);
        float c = cos(orbit);
        p.xz = mat2(c, -s, s, c) * p.xz;
        p.y += sin(uTime * 1.2 + aSeed) * 0.14;
        p += normalize(p) * uPulse * 0.45;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (18.0 + 14.0 * sin(aSeed + uTime * 2.0)) * uPixelRatio / max(-mvPos.z, 1.0);
        vAlpha = smoothstep(22.0, 4.0, -mvPos.z);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(vColor, glow * vAlpha * 0.9);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  });
  const galaxy = new THREE.Points(particleGeo, particleMat);
  scene.add(galaxy);

  // 动态突触连线：在核心外围取 36 个节点，连接较近节点形成神经网络
  const synNodes = [];
  for (let i = 0; i < 36; i++) {
    const r = 2.6 + (i % 3) * 0.55;
    const t = i * 2.399963;
    const y = 1 - (i / 35) * 2;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    synNodes.push(new THREE.Vector3(Math.cos(t) * rad * r, y * r, Math.sin(t) * rad * r));
  }
  const synPairs = [];
  for (let i = 0; i < synNodes.length; i++) {
    for (let j = i + 1; j < synNodes.length; j++) {
      if (synNodes[i].distanceTo(synNodes[j]) < 2.25) synPairs.push(synNodes[i], synNodes[j]);
    }
  }
  const synapseGeo = new THREE.BufferGeometry().setFromPoints(synPairs);
  const synapses = new THREE.LineSegments(
    synapseGeo,
    new THREE.LineBasicMaterial({ color: 0xa46bff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending })
  );
  root.add(synapses);

  // 点击时扩展的冲击波光环
  const shockRing = new THREE.Mesh(
    new THREE.RingGeometry(1.6, 1.78, 64),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide, transparent: true, opacity: 0, blending: THREE.AdditiveBlending })
  );
  root.add(shockRing);

  // 鼠标视差 & 点击冲击波
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let shockProgress = 0;
  let pulseEnergy = 0;

  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    pointer.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
  });
  hero.addEventListener('pointerleave', () => {
    pointer.tx = 0;
    pointer.ty = 0;
  });
  hero.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    pulseEnergy = 1;
    shockProgress = 0.001;
  });

  // Resize + 视口可见性暂停
  const onResize = () => {
    width = hero.clientWidth || innerWidth;
    height = hero.clientHeight || innerHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloom.setSize(width, height);
  };
  addEventListener('resize', onResize);

  let visible = true;
  new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0.01 }).observe(hero);

  const clock = new THREE.Clock();
  let elapsed = 0;

  const renderFrame = () => {
    if (!reducedMotion) requestAnimationFrame(renderFrame);
    if (!visible) {
      clock.getDelta();
      return;
    }
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;

    pulseEnergy *= 0.92;
    if (shockProgress > 0) {
      shockProgress += dt * 1.9;
      const scale = 1 + shockProgress * 3.8;
      shockRing.scale.setScalar(scale);
      shockRing.material.opacity = Math.max(0, (1 - shockProgress) * 0.9);
      shockRing.lookAt(camera.position);
      if (shockProgress >= 1) shockProgress = 0;
    }

    coreUniforms.uTime.value = elapsed;
    coreUniforms.uPulse.value = pulseEnergy;
    particleUniforms.uTime.value = elapsed;
    particleUniforms.uPulse.value = pulseEnergy;
    bloom.strength = 1.05 + pulseEnergy * 0.9;

    plasmaCore.rotation.y = elapsed * 0.22;
    plasmaCore.rotation.x = Math.sin(elapsed * 0.3) * 0.18;
    cageGroup.rotation.y = -elapsed * 0.18;
    cageGroup.rotation.z = elapsed * 0.11;
    synapses.rotation.y = elapsed * 0.09;
    synapses.rotation.x = Math.cos(elapsed * 0.2) * 0.1;

    for (const g of gyroRings) {
      const [sx, sy, sz] = g.userData.speed;
      g.rotation.x += sx * dt;
      g.rotation.y += sy * dt;
      g.rotation.z += sz * dt;
    }

    root.rotation.y = pointer.x * 0.35;
    root.rotation.x = -pointer.y * 0.22;
    camera.position.x = pointer.x * 0.85;
    camera.position.y = 0.25 - pointer.y * 0.55;
    camera.lookAt(0, 0, 0);

    composer.render();
  };

  renderFrame();
}

// ── 离线或 WebGL 不可用时的 2D 3D透视降级核心 ──
function startFallback2D() {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let w = 0, h = 0;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const resize = () => {
    w = hero.clientWidth || innerWidth;
    h = hero.clientHeight || innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  addEventListener('resize', resize);

  // 黄金螺旋球面点 + 星空穿梭粒子
  const N = 320;
  const pts = Array.from({ length: N }, (_, i) => {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const t = i * 2.399963;
    return { x: Math.cos(t) * r, y, z: Math.sin(t) * r };
  });
  const stars = Array.from({ length: 180 }, () => ({
    x: (Math.random() - 0.5) * 2,
    y: (Math.random() - 0.5) * 2,
    z: Math.random(),
  }));

  let mouseX = 0, mouseY = 0, visible = true, t = 0;
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width - 0.5) * 1.4;
    mouseY = ((e.clientY - r.top) / r.height - 0.5) * 1.4;
  });
  new IntersectionObserver(([en]) => (visible = en.isIntersecting)).observe(hero);

  const draw = () => {
    if (!reducedMotion) requestAnimationFrame(draw);
    if (!visible) return;
    t += 0.014;
    ctx.fillStyle = 'rgba(4, 3, 11, 0.28)';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2, cy = h / 2;
    // 星空穿梭
    for (const s of stars) {
      s.z -= 0.004;
      if (s.z <= 0.02) { s.x = (Math.random() - 0.5) * 2; s.y = (Math.random() - 0.5) * 2; s.z = 1; }
      const sx = cx + (s.x / s.z) * w * 0.45;
      const sy = cy + (s.y / s.z) * h * 0.45;
      ctx.fillStyle = `rgba(0, 240, 255, ${(1 - s.z) * 0.7})`;
      ctx.fillRect(sx, sy, 2, 2);
    }

    // 旋转球面与能量环
    const radius = Math.min(w, h) * 0.25;
    const ay = t + mouseX;
    const ax = 0.4 + mouseY * 0.6;
    const ca = Math.cos(ay), sa = Math.sin(ay);
    const cb = Math.cos(ax), sb = Math.sin(ax);

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.35);
    grad.addColorStop(0, 'rgba(0, 240, 255, 0.25)');
    grad.addColorStop(0.5, 'rgba(255, 43, 214, 0.12)');
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy, radius * 1.35, 0, Math.PI * 2); ctx.fill();

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const x1 = p.x * ca - p.z * sa;
      const z1 = p.x * sa + p.z * ca;
      const y2 = p.y * cb - z1 * sb;
      const z2 = p.y * sb + z1 * cb;
      const scale = 3.2 / (3.2 - z2);
      const px = cx + x1 * radius * scale;
      const py = cy + y2 * radius * scale;
      const alpha = Math.max(0.1, (z2 + 1) * 0.5);
      ctx.fillStyle = i % 3 === 0 ? `rgba(255,43,214,${alpha})` : `rgba(0,240,255,${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, 1.3 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  draw();
}
