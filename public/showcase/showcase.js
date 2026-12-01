'use strict';
/* ════════════════════════════════════════════════════════════════
   NEXUS // AI 黑科技特效样板页 — 2D Canvas & DOM 特效脚本（零外部依赖）
   按【特效编号】分段，可按需直接拷贝任意一段到自己的项目
   ════════════════════════════════════════════════════════════════ */

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/** 公共工具：监听元素是否处于视口，离屏时暂停动画节省性能 */
function onVisible(el, onChange) {
  let visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      onChange?.(visible);
    }, { threshold: 0.01 }).observe(el);
  }
  return () => visible;
}

/** 公共工具：按 DPR 自适应调整 Canvas 尺寸 */
function setupCanvas(canvas, onResize) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  let w = 0, h = 0;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, r.width);
    h = Math.max(1, r.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    onResize?.(w, h, dpr);
  };
  resize();
  addEventListener('resize', resize);
  return { size: () => ({ w, h, dpr }) };
}

/* ── 【特效 01】开机引导动画 ─────────────────────────────────── */
(function initBoot() {
  const boot = $('#boot');
  const logEl = $('#bootLog');
  const barEl = $('#bootBar');
  const pctEl = $('#bootPct');
  if (!boot) return;

  if (reducedMotion) {
    boot.classList.add('done');
    return;
  }

  const lines = [
    '<span class="info">[BIOS]</span> NEXUS-OS KERNEL v9.4.2 INITIALIZING...',
    '<span class="info">[GPU ]</span> WEBGL2 SHADER PIPELINE · BLOOM PASS READY',
    '<span class="info">[MEM ]</span> 128.0 GB TENSOR POOL ALLOCATED (0 ERR)',
    '<span class="warn">[WARN]</span> HIGH-VOLTAGE CYBERNETIC FIELD DETECTED',
    '<span class="info">[SYNC]</span> 1,248 NEURAL NODES LINKED · LATENCY 11ms',
    '<span class="info">[AUTH]</span> CLEARANCE LEVEL: PUBLIC SHOWCASE // OK',
  ];

  let step = 0;
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    barEl.style.width = '100%';
    pctEl.textContent = '100%';
    setTimeout(() => boot.classList.add('done'), 180);
  };

  boot.addEventListener('click', finish, { once: true });

  const timer = setInterval(() => {
    if (finished) return clearInterval(timer);
    if (step < lines.length) {
      logEl.innerHTML += (step ? '\n' : '') + lines[step];
      logEl.scrollTop = logEl.scrollHeight;
    }
    step++;
    const pct = Math.min(100, Math.round((step / (lines.length + 1)) * 100));
    barEl.style.width = `${pct}%`;
    pctEl.textContent = `${String(pct).padStart(3, '0')}%`;
    if (step > lines.length) {
      clearInterval(timer);
      finish();
    }
  }, 190);
})();

/* ── 【特效 02】自定义光标 + 磁吸按钮 + 点击波纹 ───────────────── */
(function initCursorAndMagnet() {
  const dot = $('.cursor-dot');
  const ring = $('.cursor-ring');
  if (!dot || !ring || matchMedia('(pointer: coarse)').matches) return;

  let mx = innerWidth / 2, my = innerHeight / 2;
  let rx = mx, ry = my;

  addEventListener('pointermove', (e) => {
    mx = e.clientX;
    my = e.clientY;
    dot.style.left = `${mx}px`;
    dot.style.top = `${my}px`;
    const interactive = e.target.closest?.('a, button, [data-magnetic], .holo, #globeCanvas');
    ring.classList.toggle('hover', Boolean(interactive));
  });

  addEventListener('pointerdown', (e) => {
    ring.classList.add('down');
    // 点击光环波纹
    if (reducedMotion) return;
    const ripple = document.createElement('span');
    ripple.style.cssText = `
      position:fixed; left:${e.clientX}px; top:${e.clientY}px; width:12px; height:12px;
      border-radius:50%; border:1.5px solid var(--cyan); pointer-events:none; z-index:998;
      transform:translate(-50%,-50%) scale(1); opacity:0.9;
      box-shadow:0 0 12px var(--cyan); transition:transform 0.55s ease-out, opacity 0.55s ease-out;
    `;
    document.body.appendChild(ripple);
    requestAnimationFrame(() => {
      ripple.style.transform = 'translate(-50%,-50%) scale(6)';
      ripple.style.opacity = '0';
    });
    setTimeout(() => ripple.remove(), 580);
  });
  addEventListener('pointerup', () => ring.classList.remove('down'));

  (function loop() {
    requestAnimationFrame(loop);
    rx += (mx - rx) * 0.18;
    ry += (my - ry) * 0.18;
    ring.style.left = `${rx}px`;
    ring.style.top = `${ry}px`;
  })();

  // 磁吸按钮
  $$('[data-magnetic]').forEach((el) => {
    el.style.transition = 'transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1)';
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) * 0.28;
      const dy = (e.clientY - (r.top + r.height / 2)) * 0.28;
      el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    });
    el.addEventListener('pointerleave', () => {
      el.style.transform = '';
    });
  });
})();

/* ── 【特效 03】滚动进度条 ──────────────────────────────────── */
(function initProgress() {
  const bar = $('#progress');
  if (!bar) return;
  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const pct = max > 0 ? Math.min(100, Math.max(0, (scrollY / max) * 100)) : 0;
    bar.style.width = `${pct}%`;
  };
  addEventListener('scroll', update, { passive: true });
  update();
})();

/* ── 【特效 06】打字机副标题 ──────────────────────────────────── */
(function initTyped() {
  const el = $('#typed');
  if (!el) return;
  const phrases = [
    '下一代多智能体协同 · 神经渲染与实时遥测矩阵',
    'NEURAL ORCHESTRATION · ZERO-LATENCY AI INFRASTRUCTURE',
    '二十组硬核视效模块 · 随时复制复用至你的 AI 应用',
    'AUTONOMOUS AGENTS · REALTIME KNOWLEDGE GRAPH · 60 FPS',
  ];
  if (reducedMotion) {
    el.textContent = phrases[0];
    return;
  }
  let pi = 0, ci = 0, deleting = false;
  function tick() {
    const text = phrases[pi];
    if (!deleting) {
      ci++;
      el.textContent = text.slice(0, ci);
      if (ci >= text.length) {
        deleting = true;
        return setTimeout(tick, 2200);
      }
      setTimeout(tick, 46);
    } else {
      ci--;
      el.textContent = text.slice(0, ci);
      if (ci <= 0) {
        deleting = false;
        pi = (pi + 1) % phrases.length;
        return setTimeout(tick, 320);
      }
      setTimeout(tick, 24);
    }
  }
  tick();
})();

/* ── 【特效 07】HUD 四角实时读数 ─────────────────────────────── */
(function initHud() {
  const clockEl = $('#hudClock');
  const tempEl = $('#hudTemp');
  const nodesEl = $('#hudNodes');
  const fpsEl = $('#hudFps');
  const barsEl = $('#hudBars');
  if (!clockEl || !barsEl) return;

  barsEl.innerHTML = '<i></i>'.repeat(12);
  const bars = $$('i', barsEl);

  let frames = 0, lastFpsAt = performance.now();
  function countFps(now) {
    frames++;
    if (now - lastFpsAt >= 500) {
      const fps = Math.round((frames * 1000) / (now - lastFpsAt));
      if (fpsEl) fpsEl.textContent = `FPS ${fps}`;
      frames = 0;
      lastFpsAt = now;
    }
    if (!reducedMotion) requestAnimationFrame(countFps);
  }
  requestAnimationFrame(countFps);

  const updateHud = () => {
    const d = new Date();
    const ms = String(Math.floor(d.getMilliseconds() / 10)).padStart(2, '0');
    clockEl.textContent = `${d.toTimeString().slice(0, 8)}.${ms}`;
    if (tempEl) tempEl.textContent = `${(36.2 + Math.sin(Date.now() * 0.002) * 0.7 + Math.random() * 0.2).toFixed(1)}°C`;
    if (nodesEl) nodesEl.textContent = (1240 + Math.floor(Math.sin(Date.now() * 0.001) * 8 + Math.random() * 6)).toLocaleString();
    bars.forEach((b, i) => {
      const h = 4 + Math.round((Math.sin(Date.now() * 0.008 + i * 0.7) * 0.5 + 0.5) * 20);
      b.style.height = `${h}px`;
    });
  };
  updateHud();
  if (!reducedMotion) setInterval(updateHud, 120);
})();

/* ── 【特效 10 & 18】滚动显现 + 环形进度数字滚动 + 文字解码 ────── */
function scrambleText(el) {
  const final = el.dataset.orig || el.textContent;
  el.dataset.orig = final;
  if (reducedMotion) {
    el.textContent = final;
    return;
  }
  const glyphs = '01<>/{}[]#$%*+=ΣΔλΩ';
  let frame = 0;
  const total = 24;
  clearInterval(el._scrambleTimer);
  el._scrambleTimer = setInterval(() => {
    frame++;
    const progress = (frame / total) * final.length;
    el.textContent = [...final]
      .map((ch, idx) => (ch === ' ' ? ' ' : idx < progress ? ch : glyphs[(Math.random() * glyphs.length) | 0]))
      .join('');
    if (frame >= total) {
      clearInterval(el._scrambleTimer);
      el.textContent = final;
    }
  }, 26);
}

function animateMetric(el) {
  if (el.dataset.animated) return;
  el.dataset.animated = '1';
  const pct = Number(el.dataset.pct || 0.75);
  const val = Number(el.dataset.value || 0);
  const decimals = Number(el.dataset.decimals || 0);
  const suffix = el.dataset.suffix || '';
  const bar = $('.bar', el);
  const numEl = $('.metric-val b', el);

  if (bar) bar.style.strokeDashoffset = (326.7 * (1 - pct)).toFixed(2);
  if (!numEl) return;

  const format = (n) => {
    const fixed = decimals > 0 ? n.toFixed(decimals) : Math.round(n).toLocaleString('en-US');
    return `${fixed}${suffix}`;
  };

  if (reducedMotion) {
    numEl.textContent = format(val);
    return;
  }

  const start = performance.now();
  const dur = 1400;
  const step = (now) => {
    const t = Math.min((now - start) / dur, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    numEl.textContent = format(val * eased);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

(function initRevealAndScramble() {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const target = entry.target;
        target.classList.add('in');
        if (target.classList.contains('metric')) animateMetric(target);
        $$('[data-scramble]', target).forEach(scrambleText);
        if (target.hasAttribute('data-scramble')) scrambleText(target);
        io.unobserve(target);
      }
    },
    { threshold: 0.16 }
  );

  $$('.reveal').forEach((el) => io.observe(el));
  $$('[data-scramble]').forEach((el) => {
    el.dataset.orig = el.textContent;
    el.addEventListener('pointerenter', () => scrambleText(el));
  });
})();

/* ── 【特效 11】GLSL 极光流体着色器（原生 WebGL，无依赖） ──── */
(function initFlowShader() {
  const canvas = $('#flowCanvas');
  if (!canvas) return;
  const section = canvas.closest('.flow') || canvas.parentElement;
  const isVisible = onVisible(section);

  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return startFlowFallback2D(canvas, section, isVisible);

  const vertSrc = `
    attribute vec2 aPos;
    void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
  `;
  const fragSrc = `
    precision highp float;
    uniform vec2 u_res;
    uniform float u_time;
    uniform vec2 u_mouse;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
      for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p = rot * p * 2.02;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);
      vec2 m = (u_mouse - 0.5) * vec2(u_res.x / max(u_res.y, 1.0), 1.0);
      float dm = length(uv - m);
      uv += normalize(uv - m + 0.0001) * exp(-dm * 3.2) * 0.25 * sin(u_time * 3.0 - dm * 8.0);

      float t = u_time * 0.22;
      vec2 q = vec2(fbm(uv * 2.1 + vec2(0.0, t)), fbm(uv * 2.1 + vec2(5.2, -t * 0.8)));
      vec2 r = vec2(fbm(uv * 2.4 + 3.6 * q + vec2(1.7, 9.2) + t * 0.5),
                    fbm(uv * 2.4 + 3.6 * q + vec2(8.3, 2.8) - t * 0.4));
      float f = fbm(uv * 1.8 + 2.8 * r);

      vec3 col = mix(vec3(0.02, 0.01, 0.08), vec3(0.0, 0.88, 1.0), clamp(f * f * 2.2, 0.0, 1.0));
      col = mix(col, vec3(1.0, 0.17, 0.84), clamp(length(q) * 0.85, 0.0, 1.0));
      col = mix(col, vec3(0.48, 1.0, 0.42), smoothstep(0.65, 1.0, r.x) * 0.45);
      col += vec3(0.25, 0.12, 0.65) * (1.0 - smoothstep(0.0, 1.1, dm)) * 0.4;
      col *= 0.35 + 0.9 * pow(f, 1.2);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vertSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragSrc));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, 'u_res');
  const uTime = gl.getUniformLocation(prog, 'u_time');
  const uMouse = gl.getUniformLocation(prog, 'u_mouse');

  const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  section.addEventListener('pointermove', (e) => {
    const r = section.getBoundingClientRect();
    mouse.tx = (e.clientX - r.left) / r.width;
    mouse.ty = 1 - (e.clientY - r.top) / r.height;
  });

  setupCanvas(canvas, () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
  });

  const start = performance.now();
  (function loop(now) {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    mouse.x += (mouse.tx - mouse.x) * 0.08;
    mouse.y += (mouse.ty - mouse.y) * 0.08;
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, (now - start) * 0.001);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  })(start);
})();

function startFlowFallback2D(canvas, section, isVisible) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { size } = setupCanvas(canvas);
  let t = 0;
  (function draw() {
    if (!reducedMotion) requestAnimationFrame(draw);
    if (!isVisible()) return;
    const { w, h, dpr } = size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    t += 0.02;
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#07051a');
    g.addColorStop(0.5 + 0.2 * Math.sin(t), '#00b7ff');
    g.addColorStop(1, '#ff2bd6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  })();
}

/* ── 【特效 12】3D 点阵地球 + 飞线（支持深色 / 浅色实时切换） ── */
(function initGlobe() {
  const canvas = $('#globeCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const box = canvas.closest('.globe-box');
  const isVisible = onVisible(canvas);
  const { size } = setupCanvas(canvas);
  let globeTheme = 'dark';

  $$('.globe-switch [data-globe-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      globeTheme = btn.dataset.globeTheme;
      $$('.globe-switch [data-globe-theme]').forEach((b) => b.classList.toggle('active', b === btn));
      box?.classList.toggle('light-mode', globeTheme === 'light');
    });
  });

  // 斐波那契球面分布 1,200 个点
  const COUNT = 1200;
  const points = Array.from({ length: COUNT }, (_, i) => {
    const y = 1 - (i / (COUNT - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = i * 2.39996323;
    return {
      x: Math.cos(theta) * r,
      y,
      z: Math.sin(theta) * r,
      hot: i % 19 === 0,
    };
  });

  // 14 条大圆弧飞线
  const randVec = () => {
    const p = points[(Math.random() * points.length) | 0];
    return { x: p.x, y: p.y, z: p.z };
  };
  const arcs = Array.from({ length: 14 }, (_, idx) => ({
    a: randVec(),
    b: randVec(),
    t: Math.random(),
    speed: 0.005 + Math.random() * 0.006,
    slot: idx % 2,
  }));

  let rotY = 0.4, rotX = 0.28, velY = 0.004, velX = 0;
  let dragging = false, lastX = 0, lastY = 0;

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    velY = dx * 0.006;
    velX = dy * 0.006;
    rotY += velY;
    rotX = Math.max(-1.2, Math.min(1.2, rotX + velX));
  });
  const endDrag = () => (dragging = false);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  function project(v, cx, cy, R) {
    const cy1 = Math.cos(rotY), sy1 = Math.sin(rotY);
    const cx1 = Math.cos(rotX), sx1 = Math.sin(rotX);
    const x1 = v.x * cy1 - v.z * sy1;
    const z1 = v.x * sy1 + v.z * cy1;
    const y2 = v.y * cx1 - z1 * sx1;
    const z2 = v.y * sx1 + z1 * cx1;
    const persp = 3.0 / (3.0 - z2);
    return { x: cx + x1 * R * persp, y: cy + y2 * R * persp, z: z2, s: persp };
  }

  function slerp(a, b, t, lift) {
    const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
    const omega = Math.acos(dot);
    let x, y, z;
    if (omega < 0.001) {
      x = a.x + (b.x - a.x) * t;
      y = a.y + (b.y - a.y) * t;
      z = a.z + (b.z - a.z) * t;
    } else {
      const s = Math.sin(omega);
      const w0 = Math.sin((1 - t) * omega) / s;
      const w1 = Math.sin(t * omega) / s;
      x = a.x * w0 + b.x * w1;
      y = a.y * w0 + b.y * w1;
      z = a.z * w0 + b.z * w1;
    }
    const h = 1 + Math.sin(t * Math.PI) * lift;
    return { x: x * h, y: y * h, z: z * h };
  }

  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    const { w, h, dpr } = size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (!dragging) {
      rotY += velY;
      rotX = Math.max(-1.2, Math.min(1.2, rotX + velX));
      velY = velY * 0.94 + 0.0035 * 0.06;
      velX *= 0.92;
    }

    const cx = w / 2, cy = h / 2;
    const R = Math.min(w, h) * 0.34;

    const isLight = globeTheme === 'light';

    // 外层大气光晕 / 瓷白球体底色
    const halo = ctx.createRadialGradient(cx, cy, R * 0.25, cx, cy, R * 1.42);
    if (isLight) {
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      halo.addColorStop(0.68, 'rgba(99, 102, 241, 0.14)');
      halo.addColorStop(1, 'transparent');
    } else {
      halo.addColorStop(0, 'rgba(0, 240, 255, 0.14)');
      halo.addColorStop(0.55, 'rgba(164, 107, 255, 0.07)');
      halo.addColorStop(1, 'transparent');
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.42, 0, Math.PI * 2);
    ctx.fill();

    if (isLight) {
      ctx.strokeStyle = 'rgba(79, 70, 229, 0.18)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 球面点阵
    for (const p of points) {
      const pr = project(p, cx, cy, R);
      const depth = (pr.z + 1) * 0.5;
      if (p.hot) {
        ctx.fillStyle = isLight
          ? `rgba(236, 72, 153, ${0.3 + depth * 0.7})`
          : `rgba(255, 43, 214, ${0.25 + depth * 0.75})`;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, 1.9 * pr.s, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = isLight
          ? `rgba(79, 70, 229, ${0.14 + depth * 0.68})`
          : `rgba(0, 240, 255, ${0.08 + depth * 0.68})`;
        ctx.fillRect(pr.x - 0.8, pr.y - 0.8, 1.6 * pr.s, 1.6 * pr.s);
      }
    }

    // 大圆弧飞线 + 光点拖尾
    for (const arc of arcs) {
      arc.t += arc.speed;
      if (arc.t > 1.25) {
        arc.t = 0;
        arc.a = arc.b;
        arc.b = randVec();
      }
      const [r, g, b] = isLight
        ? (arc.slot === 0 ? [79, 70, 229] : [6, 182, 212])
        : (arc.slot === 0 ? [0, 240, 255] : [255, 43, 214]);
      const head = Math.min(1, arc.t);
      const tail = Math.max(0, arc.t - 0.32);
      const steps = 18;
      ctx.lineWidth = 1.8;
      for (let i = 0; i < steps; i++) {
        const t0 = tail + ((head - tail) * i) / steps;
        const t1 = tail + ((head - tail) * (i + 1)) / steps;
        const p0 = project(slerp(arc.a, arc.b, t0, 0.28), cx, cy, R);
        const p1 = project(slerp(arc.a, arc.b, t1, 0.28), cx, cy, R);
        if (p0.z < -0.25 && p1.z < -0.25) continue;
        const fade = (i / steps) * Math.max(0.15, (p1.z + 1) * 0.5);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${fade})`;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }

      if (arc.t <= 1) {
        const hp = project(slerp(arc.a, arc.b, arc.t, 0.28), cx, cy, R);
        if (hp.z > -0.2) {
          ctx.fillStyle = isLight ? '#4f46e5' : '#fff';
          ctx.beginPath();
          ctx.arc(hp.x, hp.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // 到达目标点脉冲波纹
        const ep = project(arc.b, cx, cy, R);
        const pWave = (arc.t - 1) / 0.25;
        if (ep.z > -0.2) {
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${1 - pWave})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(ep.x, ep.y, 2 + pWave * 14, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  })();
})();

/* ── 【特效 13】全息镭射 3D 倾斜卡片 ──────────────────────────── */
(function initHoloCards() {
  if (reducedMotion) return;
  $$('.holo').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      const rx = ((0.5 - y) * 26).toFixed(2);
      const ry = ((x - 0.5) * 26).toFixed(2);
      card.style.setProperty('--rx', `${rx}deg`);
      card.style.setProperty('--ry', `${ry}deg`);
      card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--mx', '50%');
      card.style.setProperty('--my', '50%');
    });
  });
})();

/* ── 【特效 14】终端打字日志 ─────────────────────────────────── */
(function initTerminal() {
  const el = $('#terminal');
  if (!el) return;
  const isVisible = onVisible(el);

  const script = [
    { type: 'cmd', text: 'nexus agent deploy --mesh=prod --replicas=16' },
    { type: 'out', html: '<span class="c">[MESH]</span> Spawning 16 autonomous worker nodes...' },
    { type: 'out', html: '<span class="p">[ OK ]</span> Vector index mounted (2.4M embeddings · 18ms)' },
    { type: 'cmd', text: 'nexus telemetry --stream --filter=latency<50ms' },
    { type: 'out', html: '<span class="m">[FLOW]</span> Router -> Planner -> Critic -> Synthesizer' },
    { type: 'out', html: '<span class="y">[INFO]</span> Batch #4092 completed · speedup 4.6x · 0 retries' },
    { type: 'cmd', text: 'curl -s localhost:3000/api/push/updates | jq .ok' },
    { type: 'out', html: '<span class="p">true</span> <span class="d">// heartbeat synced across 7 teams</span>' },
  ];

  const lines = [];
  let idx = 0;

  function render(typingLine = '') {
    const visibleLines = lines.slice(-10);
    el.innerHTML = visibleLines.join('\n') + (typingLine ? (visibleLines.length ? '\n' : '') + typingLine : '') + '<span class="cur"></span>';
    el.scrollTop = el.scrollHeight;
  }

  if (reducedMotion) {
    script.forEach((s) =>
      lines.push(s.type === 'cmd' ? `<span class="p">$</span> ${s.text}` : s.html)
    );
    render();
    return;
  }

  function nextEntry() {
    if (!isVisible()) return setTimeout(nextEntry, 400);
    const item = script[idx % script.length];
    idx++;
    if (lines.length > 36) lines.splice(0, 12);

    if (item.type === 'cmd') {
      let c = 0;
      const t = setInterval(() => {
        c++;
        render(`<span class="p">$</span> ${item.text.slice(0, c)}`);
        if (c >= item.text.length) {
          clearInterval(t);
          lines.push(`<span class="p">$</span> ${item.text}`);
          setTimeout(nextEntry, 260);
        }
      }, 36);
    } else {
      lines.push(item.html);
      render();
      setTimeout(nextEntry, 680);
    }
  }
  nextEntry();
})();

/* ── 【特效 15】雷达扫描 ─────────────────────────────────────── */
(function initRadar() {
  const canvas = $('#radarCanvas');
  const countEl = $('#radarCount');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const isVisible = onVisible(canvas);
  const { size } = setupCanvas(canvas);

  const targets = Array.from({ length: 8 }, (_, i) => ({
    angle: (i / 8) * Math.PI * 2 + Math.random() * 0.4,
    dist: 0.22 + Math.random() * 0.68,
    label: `TGT-0${i + 1}`,
    glow: 0,
    drift: (Math.random() - 0.5) * 0.002,
  }));
  if (countEl) countEl.textContent = `${targets.length} TARGETS`;

  let sweep = 0;
  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    const { w, h, dpr } = size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2, cy = h / 2;
    const R = Math.min(w, h) * 0.43;

    // 同心圆与十字准星
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.16)';
    ctx.lineWidth = 1;
    for (let k = 1; k <= 4; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (R * k) / 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy);
    ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R);
    ctx.stroke();

    // 旋转扫描扇区
    sweep = (sweep + 0.032) % (Math.PI * 2);
    const slices = 22;
    for (let i = 0; i < slices; i++) {
      const a0 = sweep - (i * 0.045);
      const a1 = a0 - 0.05;
      ctx.fillStyle = `rgba(0, 240, 255, ${(1 - i / slices) * 0.24})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, a1, a0);
      ctx.closePath();
      ctx.fill();
    }

    // 扫描前缘亮线
    ctx.strokeStyle = 'rgba(124, 255, 107, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R);
    ctx.stroke();

    // 目标点脉冲
    ctx.font = '10px "JetBrains Mono", monospace';
    for (const t of targets) {
      t.angle = (t.angle + t.drift + Math.PI * 2) % (Math.PI * 2);
      const diff = Math.abs(((sweep - t.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (diff < 0.06) t.glow = 1;
      else t.glow *= 0.975;

      const x = cx + Math.cos(t.angle) * R * t.dist;
      const y = cy + Math.sin(t.angle) * R * t.dist;
      if (t.glow > 0.06) {
        ctx.strokeStyle = `rgba(255, 43, 214, ${t.glow * 0.85})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, 4 + (1 - t.glow) * 14, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(230, 241, 255, ${t.glow})`;
        ctx.fillText(t.label, x + 8, y - 6);
      }
      ctx.fillStyle = `rgba(124, 255, 107, ${0.2 + t.glow * 0.8})`;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  })();
})();

/* ── 【特效 16】音频频谱可视化 ──────────────────────────────── */
(function initSpectrum() {
  const canvas = $('#spectrumCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const isVisible = onVisible(canvas);
  const { size } = setupCanvas(canvas);

  const BARS = 44;
  const peaks = new Float32Array(BARS);
  let hoverX = -1, t = 0;

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    hoverX = (e.clientX - r.left) / r.width;
  });
  canvas.addEventListener('pointerleave', () => (hoverX = -1));

  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    const { w, h, dpr } = size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    t += 0.065;
    const step = w / BARS;
    const barW = Math.max(2, step * 0.64);
    const grad = ctx.createLinearGradient(0, h, 0, 12);
    grad.addColorStop(0, '#00f0ff');
    grad.addColorStop(0.55, '#a46bff');
    grad.addColorStop(1, '#ff2bd6');

    ctx.beginPath();
    for (let i = 0; i < BARS; i++) {
      const nx = i / BARS;
      const wave =
        Math.sin(nx * 9 + t) * 0.25 +
        Math.sin(nx * 21 - t * 1.7) * 0.2 +
        Math.cos(nx * 5 + t * 0.8) * 0.18 +
        0.42;
      const boost = hoverX >= 0 ? Math.exp(-Math.pow((nx - hoverX) * 7, 2)) * 0.38 : 0;
      const amp = Math.min(0.95, Math.max(0.08, wave + boost));
      const bh = amp * (h - 24);
      const x = i * step + (step - barW) / 2;
      const y = h - bh - 6;

      ctx.fillStyle = grad;
      ctx.fillRect(x, y, barW, bh);

      peaks[i] = Math.max(peaks[i] - 0.8, bh);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, h - peaks[i] - 10, barW, 2);

      const wx = x + barW / 2;
      const wy = Math.max(10, y - 8);
      if (i === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  })();
})();

/* ── 【特效 17】矩阵代码雨 ───────────────────────────────────── */
(function initMatrix() {
  const canvas = $('#matrixCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const isVisible = onVisible(canvas);

  const chars = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ0123456789ABCDEF#$%ΣΔλ';
  const fontSize = 14;
  let drops = [];

  const { size } = setupCanvas(canvas, (w) => {
    const cols = Math.max(1, Math.floor(w / fontSize));
    drops = Array.from({ length: cols }, () => Math.floor(Math.random() * -20));
  });

  let frame = 0;
  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    if (++frame % 2 !== 0) return;

    const { w, h, dpr } = size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = 'rgba(8, 10, 24, 0.14)';
    ctx.fillRect(0, 0, w, h);

    ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
    for (let i = 0; i < drops.length; i++) {
      const ch = chars[(Math.random() * chars.length) | 0];
      const x = i * fontSize;
      const y = drops[i] * fontSize;

      ctx.fillStyle = Math.random() > 0.88 ? '#ffffff' : i % 5 === 0 ? '#00f0ff' : '#7cff6b';
      ctx.fillText(ch, x, y);

      if (y > h && Math.random() > 0.96) drops[i] = 0;
      drops[i]++;
    }
  })();
})();

/* ── 【特效 21】AI 神经拓扑推理流 ────────────────────────────── */
(function initNeuralGraph() {
  const canvas = $('#neuralCanvas');
  const statEl = $('#neuralStat');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const isVisible = onVisible(canvas);
  const { size } = setupCanvas(canvas);

  const layers = [
    ['Query', 'Audio', 'Image'],
    ['Router', 'Guardrail', 'Embedder'],
    ['Planner', 'Retriever', 'ToolUse', 'Coder'],
    ['Critic', 'Verifier', 'Ranker'],
    ['Synthesizer', 'StreamOut'],
  ];
  const nodes = [];
  const edges = [];
  layers.forEach((names, li) => {
    names.forEach((label, ni) => {
      nodes.push({
        id: nodes.length,
        layer: li,
        nx: (li + 0.65) / (layers.length + 0.3),
        ny: (ni + 1) / (names.length + 1),
        label,
        pulse: 0,
        x: 0,
        y: 0,
      });
    });
  });
  for (let i = 0; i < nodes.length; i++) {
    for (let j = 0; j < nodes.length; j++) {
      if (nodes[j].layer === nodes[i].layer + 1) {
        edges.push({ from: nodes[i], to: nodes[j], glow: 0 });
      }
    }
  }

  const packets = [];
  let firedCount = 0;
  function fireFrom(node) {
    node.pulse = 1;
    firedCount++;
    for (const e of edges) {
      if (e.from === node) {
        packets.push({ edge: e, t: 0, speed: 0.02 + Math.random() * 0.015 });
      }
    }
    if (statEl) statEl.textContent = `ACTIVE PACKETS ${packets.length} · TRIGGERS ${firedCount}`;
  }

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    let best = nodes[0], minD = 1e9;
    for (const n of nodes) {
      const d = Math.hypot(n.x - mx, n.y - my);
      if (d < minD) { minD = d; best = n; }
    }
    fireFrom(best);
  });

  setInterval(() => {
    if (!isVisible() || reducedMotion) return;
    const starters = nodes.filter((n) => n.layer === 0);
    fireFrom(starters[(Math.random() * starters.length) | 0]);
  }, 1500);

  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    const { w, h, dpr } = size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    for (const n of nodes) {
      n.x = n.nx * w;
      n.y = n.ny * h;
      n.pulse *= 0.93;
    }

    for (const e of edges) {
      e.glow *= 0.94;
      const cx1 = (e.from.x + e.to.x) / 2;
      ctx.strokeStyle = e.glow > 0.05
        ? `rgba(0, 240, 255, ${0.18 + e.glow * 0.65})`
        : 'rgba(125, 139, 176, 0.16)';
      ctx.lineWidth = 1 + e.glow * 1.5;
      ctx.beginPath();
      ctx.moveTo(e.from.x, e.from.y);
      ctx.bezierCurveTo(cx1, e.from.y, cx1, e.to.y, e.to.x, e.to.y);
      ctx.stroke();
    }

    for (let i = packets.length - 1; i >= 0; i--) {
      const p = packets[i];
      p.t += p.speed;
      p.edge.glow = 1;
      if (p.t >= 1) {
        if (p.edge.to.layer < layers.length - 1 && Math.random() < 0.78) {
          fireFrom(p.edge.to);
        } else {
          p.edge.to.pulse = 1;
        }
        packets.splice(i, 1);
        continue;
      }
      const u = 1 - p.t;
      const cx1 = (p.edge.from.x + p.edge.to.x) / 2;
      const px = u * u * u * p.edge.from.x + 3 * u * u * p.t * cx1 + 3 * u * p.t * p.t * cx1 + p.t * p.t * p.t * p.edge.to.x;
      const py = u * u * u * p.edge.from.y + 3 * u * u * p.t * p.edge.from.y + 3 * u * p.t * p.t * p.edge.to.y + p.t * p.t * p.t * p.edge.to.y;
      ctx.fillStyle = '#ff2bd6';
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const n of nodes) {
      const r = 11 + n.pulse * 6;
      if (n.pulse > 0.08) {
        ctx.strokeStyle = `rgba(0, 240, 255, ${n.pulse * 0.7})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r + (1 - n.pulse) * 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#0a0e24';
      ctx.strokeStyle = n.pulse > 0.2 ? '#ff2bd6' : '#00f0ff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#cde2ff';
      ctx.fillText(n.label, n.x, n.y + 24);
    }
  })();
})();

/* ── 【特效 22】3D 粒子形态变换 ──────────────────────────────── */
(function initParticleMorph() {
  const canvas = $('#morphCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const isVisible = onVisible(canvas);
  const { size } = setupCanvas(canvas);

  const N = 1350;
  const palette = ['#00f0ff', '#ff2bd6', '#a46bff', '#7cff6b'];
  const particles = Array.from({ length: N }, (_, i) => ({
    x: (Math.random() - 0.5) * 2,
    y: (Math.random() - 0.5) * 2,
    z: (Math.random() - 0.5) * 2,
    tx: 0, ty: 0, tz: 0,
    vx: 0, vy: 0,
    color: palette[i % palette.length],
  }));

  function sampleTextPoints() {
    const off = document.createElement('canvas');
    off.width = 480;
    off.height = 140;
    const octx = off.getContext('2d');
    octx.fillStyle = '#fff';
    octx.font = '900 96px "Orbitron", "Inter", sans-serif';
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillText('NEXUS', 240, 72);
    const data = octx.getImageData(0, 0, 480, 140).data;
    const hits = [];
    for (let y = 0; y < 140; y += 3) {
      for (let x = 0; x < 480; x += 3) {
        if (data[(y * 480 + x) * 4 + 3] > 128) {
          hits.push({ x: (x - 240) / 145, y: (y - 70) / 145 });
        }
      }
    }
    return hits;
  }
  const textHits = sampleTextPoints();

  let currentShape = 'nexus';
  function setShape(shape) {
    currentShape = shape;
    $$('.morph-controls button').forEach((b) => b.classList.toggle('active', b.dataset.shape === shape));
    particles.forEach((p, i) => {
      if (shape === 'nexus' && textHits.length) {
        const pt = textHits[(i * 7) % textHits.length];
        p.tx = pt.x;
        p.ty = pt.y;
        p.tz = ((i % 7) - 3) * 0.04;
      } else if (shape === 'sphere') {
        const y = 1 - (i / (N - 1)) * 2;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const th = i * 2.399963;
        p.tx = Math.cos(th) * r * 0.85;
        p.ty = y * 0.85;
        p.tz = Math.sin(th) * r * 0.85;
      } else if (shape === 'helix') {
        const t = (i / N) * Math.PI * 10 - Math.PI * 5;
        const strand = i % 2 === 0 ? 0 : Math.PI;
        p.tx = (t / (Math.PI * 5)) * 1.15;
        p.ty = Math.sin(t + strand) * 0.48;
        p.tz = Math.cos(t + strand) * 0.48;
      } else {
        const u = (i / N) * Math.PI * 2;
        const v = ((i * 19) % N) / N * Math.PI * 2;
        const R = 0.72, r = 0.28;
        p.tx = (R + r * Math.cos(v)) * Math.cos(u);
        p.ty = (R + r * Math.cos(v)) * Math.sin(u) * 0.85;
        p.tz = r * Math.sin(v);
      }
    });
  }
  setShape('nexus');

  $$('.morph-controls button').forEach((btn) => {
    btn.addEventListener('click', () => setShape(btn.dataset.shape));
  });

  const mouse = { x: -1e4, y: -1e4 };
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('pointerleave', () => (mouse.x = mouse.y = -1e4));

  let angle = 0;
  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    const { w, h, dpr } = size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = 'rgba(4, 3, 11, 0.28)';
    ctx.fillRect(0, 0, w, h);

    angle += currentShape === 'nexus' ? 0.004 : 0.011;
    const ry = currentShape === 'nexus' ? Math.sin(angle) * 0.35 : angle;
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const scale = Math.min(w, h) * 0.42;
    const cx = w / 2, cy0 = h / 2 - 14;

    for (const p of particles) {
      p.x += (p.tx - p.x) * 0.075;
      p.y += (p.ty - p.y) * 0.075;
      p.z += (p.tz - p.z) * 0.075;

      const x1 = p.x * cy - p.z * sy;
      const z1 = p.x * sy + p.z * cy;
      const persp = 3.2 / (3.2 - z1);
      let sx = cx + x1 * scale * persp;
      let sy0 = cy0 + p.y * scale * persp;

      const dx = sx - mouse.x;
      const dy = sy0 - mouse.y;
      const d = Math.hypot(dx, dy);
      if (d < 85 && d > 0.1) {
        const f = ((85 - d) / 85) * 18;
        p.vx += (dx / d) * f * 0.12;
        p.vy += (dy / d) * f * 0.12;
      }
      p.vx *= 0.88;
      p.vy *= 0.88;
      sx += p.vx;
      sy0 += p.vy;

      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0.25, Math.min(1, (z1 + 1.2) * 0.55));
      ctx.fillRect(sx, sy0, 2.2 * persp, 2.2 * persp);
    }
    ctx.globalAlpha = 1;
  })();
})();

/* ── 【特效 23】赛博交互实验室 Bento ─────────────────────────── */
// 23-A 磁力蜂窝阵列
(function initHexGrid() {
  const canvas = $('#hexCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const isVisible = onVisible(canvas);
  const { size } = setupCanvas(canvas);
  const mouse = { x: -1e4, y: -1e4 };
  let ripple = { x: -1e4, y: -1e4, r: 9999 };

  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('pointerleave', () => (mouse.x = mouse.y = -1e4));
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    ripple = { x: e.clientX - r.left, y: e.clientY - r.top, r: 0 };
  });

  function drawHex(cx, cy, rad) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  let t = 0;
  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    const { w, h, dpr } = size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    t += 0.04;
    if (ripple.r < 600) ripple.r += 7;

    const r = 18;
    const dx = r * Math.sqrt(3);
    const dy = r * 1.5;
    for (let row = 0; row * dy < h + r; row++) {
      for (let col = 0; col * dx < w + r; col++) {
        const cx = col * dx + (row % 2 ? dx / 2 : 0);
        const cy = row * dy;
        const dm = Math.hypot(cx - mouse.x, cy - mouse.y);
        const dr = Math.abs(Math.hypot(cx - ripple.x, cy - ripple.y) - ripple.r);
        const wave = 0.18 + 0.14 * Math.sin(t + col * 0.4 + row * 0.5);
        const energy = Math.min(1, wave + (dm < 90 ? (1 - dm / 90) * 0.85 : 0) + (dr < 26 ? (1 - dr / 26) * 0.9 : 0));
        drawHex(cx, cy, r * (0.72 + energy * 0.22));
        ctx.strokeStyle = energy > 0.55 ? `rgba(255, 43, 214, ${energy})` : `rgba(0, 240, 255, ${0.14 + energy * 0.55})`;
        ctx.lineWidth = 1 + energy * 1.2;
        ctx.stroke();
        if (energy > 0.45) {
          ctx.fillStyle = `rgba(0, 240, 255, ${(energy - 0.45) * 0.3})`;
          ctx.fill();
        }
      }
    }
  })();
})();

// 23-B 引力井激光轨道
(function initGravitySandbox() {
  const canvas = $('#gravityCanvas');
  const resetBtn = $('#resetGravity');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const isVisible = onVisible(canvas);
  const { size } = setupCanvas(canvas);

  let wells = [
    { nx: 0.35, ny: 0.5, m: 42 },
    { nx: 0.68, ny: 0.48, m: 34 },
  ];
  const palette = ['#00f0ff', '#ff2bd6', '#7cff6b', '#a46bff'];
  const pts = Array.from({ length: 55 }, (_, i) => ({
    x: 40 + Math.random() * 240,
    y: 40 + Math.random() * 180,
    vx: (Math.random() - 0.5) * 2.2,
    vy: (Math.random() - 0.5) * 2.2,
    c: palette[i % palette.length],
  }));

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    wells.push({ nx: (e.clientX - r.left) / r.width, ny: (e.clientY - r.top) / r.height, m: 46 });
    if (wells.length > 5) wells.shift();
  });
  resetBtn?.addEventListener('click', () => {
    wells = [{ nx: 0.35, ny: 0.5, m: 42 }, { nx: 0.68, ny: 0.48, m: 34 }];
  });

  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    const { w, h, dpr } = size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = 'rgba(8, 10, 24, 0.16)';
    ctx.fillRect(0, 0, w, h);

    for (const well of wells) {
      const wx = well.nx * w, wy = well.ny * h;
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(wx, wy, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff2bd6';
      ctx.beginPath(); ctx.arc(wx, wy, 3.5, 0, Math.PI * 2); ctx.fill();
    }

    for (const p of pts) {
      for (const well of wells) {
        const dx = well.nx * w - p.x;
        const dy = well.ny * h - p.y;
        const d2 = Math.max(220, dx * dx + dy * dy);
        const f = well.m / d2;
        p.vx += dx * f;
        p.vy += dy * f;
      }
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > 4.2) { p.vx *= 4.2 / sp; p.vy *= 4.2 / sp; }
      const ox = p.x, oy = p.y;
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      ctx.strokeStyle = p.c;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
  })();
})();

// 23-C AI Token 流式测速
(function initTokenBench() {
  const out = $('#tokenStream');
  const speedEl = $('#tokSpeed');
  if (!out) return;
  const isVisible = onVisible(out);
  const SAMPLES = {
    flash: {
      speed: '164 tok/s',
      text: '[Flash-1.5] 分析 GitLab MR #842...\n✓ 检测到 2 处空指针隐患 (src/auth.js:88)\n✓ 已自动生成 4 条单元测试与修复补丁\n→ 推荐采纳：合并耗时预计缩短 62%',
    },
    reason: {
      speed: '92 tok/s',
      text: '[Reason-R2] <thinking> 拆解跨库血缘依赖...\n1. 定位慢查询节点: orders_agg_daily\n2. 建议新增联合索引 (tenant_id, dt)\n→ 预期 P99 查询延迟从 1.8s 降至 74ms',
    },
    code: {
      speed: '136 tok/s',
      text: '[Coder-Pro] 正在生成 WebGL 着色器管线...\nuniform float uTime;\nvec3 neon = mix(vec3(0,0.94,1), vec3(1,0.17,0.84), f);\n✓ 编译通过 · 60 FPS 渲染就绪',
    },
  };
  let model = 'flash', idx = 0;
  $$('.tok-tabs button').forEach((b) => {
    b.addEventListener('click', () => {
      model = b.dataset.tokModel;
      idx = 0;
      $$('.tok-tabs button').forEach((x) => x.classList.toggle('active', x === b));
      if (speedEl) speedEl.textContent = SAMPLES[model].speed;
    });
  });

  if (reducedMotion) {
    out.textContent = SAMPLES[model].text;
    return;
  }
  setInterval(() => {
    if (!isVisible()) return;
    const s = SAMPLES[model].text;
    idx = (idx + 2) % (s.length + 28);
    out.textContent = s.slice(0, Math.min(idx, s.length)) + (idx < s.length ? '▌' : '');
  }, 45);
})();
