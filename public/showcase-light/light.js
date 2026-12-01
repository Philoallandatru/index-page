'use strict';
/* ════════════════════════════════════════════════════════════════
   PRISM // AI 浅色高定科技特效样板页 — 交互与 Canvas/WebGL 脚本
   ════════════════════════════════════════════════════════════════ */
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

function onVisible(el) {
  let visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0.01 }).observe(el);
  }
  return () => visible;
}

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

/* ── 【浅色特效 01】光标 + 磁吸 + 进度条 ─────────────────────── */
(function initChrome() {
  const bar = $('#progress');
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.width = `${max > 0 ? Math.min(100, Math.max(0, (scrollY / max) * 100)) : 0}%`;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const dot = $('.cursor-dot'), ring = $('.cursor-ring');
  if (dot && ring && !matchMedia('(pointer: coarse)').matches) {
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      dot.style.left = `${mx}px`; dot.style.top = `${my}px`;
      ring.classList.toggle('hover', Boolean(e.target.closest?.('a, button, .glass-card, #lightGlobeCanvas, #lightFlowCanvas')));
    });
    addEventListener('pointerdown', () => ring.classList.add('down'));
    addEventListener('pointerup', () => ring.classList.remove('down'));
    (function loop() {
      requestAnimationFrame(loop);
      rx += (mx - rx) * 0.2; ry += (my - ry) * 0.2;
      ring.style.left = `${rx}px`; ring.style.top = `${ry}px`;
    })();
  }

  $$('[data-magnetic]').forEach((el) => {
    el.style.transition = 'transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)';
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.transform = `translate(${((e.clientX - (r.left + r.width / 2)) * 0.24).toFixed(1)}px, ${((e.clientY - (r.top + r.height / 2)) * 0.24).toFixed(1)}px)`;
    });
    el.addEventListener('pointerleave', () => (el.style.transform = ''));
  });
})();

/* ── 【浅色特效 02】HUD 读数 & 打字机 ────────────────────────── */
(function initHeroMeta() {
  const clockEl = $('#hudClock'), fpsEl = $('#hudFps'), typedEl = $('#typed');
  if (clockEl) {
    const tick = () => (clockEl.textContent = new Date().toTimeString().slice(0, 8));
    tick();
    if (!reducedMotion) setInterval(tick, 1000);
  }
  if (fpsEl && !reducedMotion) {
    let f = 0, last = performance.now();
    (function count(now) {
      f++;
      if (now - last >= 500) {
        fpsEl.textContent = `FPS ${Math.round((f * 1000) / (now - last))}`;
        f = 0; last = now;
      }
      requestAnimationFrame(count);
    })(last);
  }
  if (typedEl) {
    const lines = [
      '瓷白磨砂玻璃拟态 · 光学棱镜色散与实时遥测',
      'DAYLIGHT HIGH-TECH · PORCELAIN 3D GLOBE · 60 FPS',
      '专为企业级 AI 工作台与内网展示页打造的浅色样板',
    ];
    if (reducedMotion) return (typedEl.textContent = lines[0]);
    let li = 0, ci = 0, del = false;
    (function type() {
      const s = lines[li];
      ci += del ? -1 : 1;
      typedEl.textContent = s.slice(0, ci);
      if (!del && ci >= s.length) { del = true; return setTimeout(type, 2100); }
      if (del && ci <= 0) { del = false; li = (li + 1) % lines.length; return setTimeout(type, 300); }
      setTimeout(type, del ? 24 : 44);
    })();
  }
})();

/* ── 【浅色特效 04】滚动显现 + 环形指标 + Scramble ─────────────── */
function scramble(el) {
  const orig = el.dataset.orig || el.textContent;
  el.dataset.orig = orig;
  if (reducedMotion) return;
  const glyphs = '01◇✦◈PRISMAI';
  let frame = 0;
  clearInterval(el._st);
  el._st = setInterval(() => {
    frame++;
    const prog = (frame / 20) * orig.length;
    el.textContent = [...orig].map((ch, i) => (ch === ' ' ? ' ' : i < prog ? ch : glyphs[(Math.random() * glyphs.length) | 0])).join('');
    if (frame >= 20) { clearInterval(el._st); el.textContent = orig; }
  }, 24);
}

(function initReveal() {
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const el = en.target;
      el.classList.add('in');
      if (el.classList.contains('metric') && !el.dataset.done) {
        el.dataset.done = '1';
        const pct = Number(el.dataset.pct || 0.8);
        const val = Number(el.dataset.value || 0);
        const dec = Number(el.dataset.decimals || 0);
        const suf = el.dataset.suffix || '';
        const bar = $('.bar', el), num = $('.metric-val b', el);
        if (bar) bar.style.strokeDashoffset = (326.7 * (1 - pct)).toFixed(2);
        if (num) {
          const fmt = (n) => (dec ? n.toFixed(dec) : Math.round(n).toLocaleString('en-US')) + suf;
          if (reducedMotion) num.textContent = fmt(val);
          else {
            const st = performance.now();
            (function step(now) {
              const t = Math.min((now - st) / 1300, 1);
              num.textContent = fmt(val * (1 - Math.pow(1 - t, 3)));
              if (t < 1) requestAnimationFrame(step);
            })(st);
          }
        }
      }
      $$('[data-scramble]', el).forEach(scramble);
      io.unobserve(el);
    }
  }, { threshold: 0.15 });
  $$('.reveal').forEach((el) => io.observe(el));
  $$('[data-scramble]').forEach((el) => {
    el.dataset.orig = el.textContent;
    el.addEventListener('pointerenter', () => scramble(el));
  });
})();

/* ── 【浅色特效 05】WebGL GLSL 珠光丝绸流场 ──────────────────── */
(function initSilkShader() {
  const canvas = $('#lightSilkCanvas');
  if (!canvas) return;
  const section = canvas.closest('.silk') || canvas.parentElement;
  const isVisible = onVisible(section);
  const gl = canvas.getContext('webgl', { antialias: false });

  if (!gl) {
    const ctx = canvas.getContext('2d');
    const { size } = setupCanvas(canvas);
    let t = 0;
    return (function draw2d() {
      if (!reducedMotion) requestAnimationFrame(draw2d);
      if (!isVisible()) return;
      const { w, h, dpr } = size();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      t += 0.015;
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#eef2ff');
      g.addColorStop(0.5 + 0.2 * Math.sin(t), '#cffafe');
      g.addColorStop(1, '#fce7f3');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    })();
  }

  const vSrc = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fSrc = `
    precision highp float;
    uniform vec2 u_res;
    uniform float u_time;
    uniform vec2 u_mouse;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){
      vec2 i=floor(p), f=fract(p), u=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
    }
    float fbm(vec2 p){
      float v=0., a=.5; mat2 m=mat2(.8,.6,-.6,.8);
      for(int i=0;i<5;i++){v+=a*noise(p); p=m*p*2.02; a*=.5;}
      return v;
    }
    void main(){
      vec2 uv=(gl_FragCoord.xy-.5*u_res)/min(u_res.x,u_res.y);
      vec2 mp=(u_mouse-.5)*vec2(u_res.x/max(u_res.y,1.),1.);
      float dm=length(uv-mp);
      uv+=normalize(uv-mp+.0001)*exp(-dm*3.)*.2*sin(u_time*2.5-dm*7.);
      float t=u_time*.18;
      vec2 q=vec2(fbm(uv*2.+vec2(0.,t)),fbm(uv*2.+vec2(4.1,-t*.7)));
      vec2 r=vec2(fbm(uv*2.2+3.2*q+t*.4),fbm(uv*2.2+3.2*q-t*.3));
      float f=fbm(uv*1.6+2.6*r);
      vec3 base=vec3(.96,.97,1.);
      vec3 sky=vec3(.75,.93,1.);
      vec3 lilac=vec3(.82,.80,1.);
      vec3 rose=vec3(1.,.84,.94);
      vec3 col=mix(base, sky, smoothstep(.2,.85,f));
      col=mix(col, lilac, clamp(length(q)*.75,0.,1.));
      col=mix(col, rose, smoothstep(.55,.95,r.x)*.75);
      gl_FragColor=vec4(col,1.);
    }
  `;
  const sh = (type, s) => { const x = gl.createShader(type); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vSrc));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fSrc));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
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
  setupCanvas(canvas, () => gl.viewport(0, 0, canvas.width, canvas.height));
  const t0 = performance.now();
  (function loop(now) {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    mouse.x += (mouse.tx - mouse.x) * 0.08;
    mouse.y += (mouse.ty - mouse.y) * 0.08;
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, (now - t0) * 0.001);
    gl.uniform2f(uMouse, mouse.x, mouse.y);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  })(t0);
})();

/* ── 【浅色特效 06】瓷白 3D 点阵地球 + 飞线 ──────────────────── */
(function initLightGlobe() {
  const canvas = $('#lightGlobeCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const isVisible = onVisible(canvas);
  const { size } = setupCanvas(canvas);

  const COUNT = 1200;
  const points = Array.from({ length: COUNT }, (_, i) => {
    const y = 1 - (i / (COUNT - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = i * 2.39996323;
    return { x: Math.cos(th) * r, y, z: Math.sin(th) * r, hot: i % 17 === 0 };
  });
  const randVec = () => {
    const p = points[(Math.random() * points.length) | 0];
    return { x: p.x, y: p.y, z: p.z };
  };
  const arcs = Array.from({ length: 16 }, (_, i) => ({
    a: randVec(), b: randVec(), t: Math.random(), speed: 0.005 + Math.random() * 0.006,
    color: i % 3 === 0 ? [236, 72, 153] : i % 2 === 0 ? [79, 70, 229] : [8, 145, 178],
  }));

  let rotY = 0.5, rotX = 0.25, velY = 0.0038, velX = 0, dragging = false, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    velY = (e.clientX - lx) * 0.006; velX = (e.clientY - ly) * 0.006;
    lx = e.clientX; ly = e.clientY;
    rotY += velY; rotX = Math.max(-1.2, Math.min(1.2, rotX + velX));
  });
  const end = () => (dragging = false);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  function project(v, cx, cy, R) {
    const cy1 = Math.cos(rotY), sy1 = Math.sin(rotY), cx1 = Math.cos(rotX), sx1 = Math.sin(rotX);
    const x1 = v.x * cy1 - v.z * sy1, z1 = v.x * sy1 + v.z * cy1;
    const y2 = v.y * cx1 - z1 * sx1, z2 = v.y * sx1 + z1 * cx1;
    const s = 3.0 / (3.0 - z2);
    return { x: cx + x1 * R * s, y: cy + y2 * R * s, z: z2, s };
  }
  function slerp(a, b, t, lift) {
    const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
    const om = Math.acos(dot);
    let x, y, z;
    if (om < 0.001) { x = a.x + (b.x - a.x) * t; y = a.y + (b.y - a.y) * t; z = a.z + (b.z - a.z) * t; }
    else {
      const s = Math.sin(om), w0 = Math.sin((1 - t) * om) / s, w1 = Math.sin(t * om) / s;
      x = a.x * w0 + b.x * w1; y = a.y * w0 + b.y * w1; z = a.z * w0 + b.z * w1;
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
      rotY += velY; rotX = Math.max(-1.2, Math.min(1.2, rotX + velX));
      velY = velY * 0.94 + 0.0038 * 0.06; velX *= 0.92;
    }
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.34;
    const sphere = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.25, R * 0.1, cx, cy, R * 1.15);
    sphere.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    sphere.addColorStop(0.7, 'rgba(224, 231, 255, 0.55)');
    sphere.addColorStop(1, 'rgba(199, 210, 254, 0.15)');
    ctx.fillStyle = sphere;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(79, 70, 229, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    for (const p of points) {
      const pr = project(p, cx, cy, R);
      const d = (pr.z + 1) * 0.5;
      if (p.hot) {
        ctx.fillStyle = `rgba(236, 72, 153, ${0.28 + d * 0.72})`;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, 2 * pr.s, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = `rgba(79, 70, 229, ${0.14 + d * 0.65})`;
        ctx.fillRect(pr.x - 0.8, pr.y - 0.8, 1.6 * pr.s, 1.6 * pr.s);
      }
    }

    for (const arc of arcs) {
      arc.t += arc.speed;
      if (arc.t > 1.25) { arc.t = 0; arc.a = arc.b; arc.b = randVec(); }
      const [r, g, b] = arc.color;
      const head = Math.min(1, arc.t), tail = Math.max(0, arc.t - 0.32), steps = 16;
      ctx.lineWidth = 1.8;
      for (let i = 0; i < steps; i++) {
        const p0 = project(slerp(arc.a, arc.b, tail + ((head - tail) * i) / steps, 0.28), cx, cy, R);
        const p1 = project(slerp(arc.a, arc.b, tail + ((head - tail) * (i + 1)) / steps, 0.28), cx, cy, R);
        if (p0.z < -0.2 && p1.z < -0.2) continue;
        ctx.strokeStyle = `rgba(${r},${g},${b},${(i / steps) * Math.max(0.2, (p1.z + 1) * 0.5)})`;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      if (arc.t <= 1) {
        const hp = project(slerp(arc.a, arc.b, arc.t, 0.28), cx, cy, R);
        if (hp.z > -0.2) {
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.beginPath(); ctx.arc(hp.x, hp.y, 2.8, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        const ep = project(arc.b, cx, cy, R), pw = (arc.t - 1) / 0.25;
        if (ep.z > -0.2) {
          ctx.strokeStyle = `rgba(${r},${g},${b},${1 - pw})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(ep.x, ep.y, 2 + pw * 14, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }
  })();
})();

/* ── 【浅色特效 07】VisionOS 镜面倾斜卡片 ────────────────────── */
(function initGlassTilt() {
  if (reducedMotion) return;
  $$('.glass-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--rx', `${((0.5 - y) * 18).toFixed(2)}deg`);
      card.style.setProperty('--ry', `${((x - 0.5) * 18).toFixed(2)}deg`);
      card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });
})();

/* ── 【浅色特效 08】浅色 3D 粒子形态变换 ─────────────────────── */
(function initLightMorph() {
  const canvas = $('#lightMorphCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const isVisible = onVisible(canvas);
  const { size } = setupCanvas(canvas);
  const N = 1300;
  const palette = ['#4f46e5', '#0891b2', '#ec4899', '#7c3aed'];
  const pts = Array.from({ length: N }, (_, i) => ({
    x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0, vx: 0, vy: 0, c: palette[i % palette.length],
  }));

  const off = document.createElement('canvas');
  off.width = 460; off.height = 140;
  const octx = off.getContext('2d');
  octx.fillStyle = '#000';
  octx.font = '700 94px "Space Grotesk", "Inter", sans-serif';
  octx.textAlign = 'center'; octx.textBaseline = 'middle';
  octx.fillText('PRISM', 230, 72);
  const img = octx.getImageData(0, 0, 460, 140).data;
  const textHits = [];
  for (let y = 0; y < 140; y += 3) for (let x = 0; x < 460; x += 3) {
    if (img[(y * 460 + x) * 4 + 3] > 128) textHits.push({ x: (x - 230) / 140, y: (y - 70) / 140 });
  }

  let shape = 'prism';
  function setShape(s) {
    shape = s;
    $$('.morph-controls button').forEach((b) => b.classList.toggle('active', b.dataset.shape === s));
    pts.forEach((p, i) => {
      if (s === 'prism' && textHits.length) {
        const h = textHits[(i * 7) % textHits.length];
        p.tx = h.x; p.ty = h.y; p.tz = ((i % 7) - 3) * 0.03;
      } else if (s === 'sphere') {
        const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(Math.max(0, 1 - y * y)), th = i * 2.399963;
        p.tx = Math.cos(th) * r * 0.82; p.ty = y * 0.82; p.tz = Math.sin(th) * r * 0.82;
      } else if (s === 'wave') {
        const col = i % 40, row = (i / 40) | 0;
        const gx = (col / 39 - 0.5) * 2.1, gz = (row / (N / 40) - 0.5) * 1.6;
        p.tx = gx; p.tz = gz; p.ty = Math.sin(gx * 4) * Math.cos(gz * 4) * 0.35;
      } else {
        const u = (i / N) * Math.PI * 2, v = ((i * 19) % N) / N * Math.PI * 2;
        p.tx = (0.72 + 0.24 * Math.cos(v)) * Math.cos(u);
        p.ty = (0.72 + 0.24 * Math.cos(v)) * Math.sin(u) * 0.85;
        p.tz = 0.24 * Math.sin(v);
      }
    });
  }
  setShape('prism');
  $$('.morph-controls button').forEach((b) => b.addEventListener('click', () => setShape(b.dataset.shape)));

  const mouse = { x: -1e4, y: -1e4 };
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
  });
  canvas.addEventListener('pointerleave', () => (mouse.x = mouse.y = -1e4));

  let angle = 0;
  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    const { w, h, dpr } = size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    angle += shape === 'prism' ? 0.004 : 0.01;
    const ry = shape === 'prism' ? Math.sin(angle) * 0.32 : angle;
    const cy = Math.cos(ry), sy = Math.sin(ry), scale = Math.min(w, h) * 0.42, cx = w / 2, cy0 = h / 2 - 12;

    for (const p of pts) {
      p.x += (p.tx - p.x) * 0.08; p.y += (p.ty - p.y) * 0.08; p.z += (p.tz - p.z) * 0.08;
      const x1 = p.x * cy - p.z * sy, z1 = p.x * sy + p.z * cy, persp = 3.2 / (3.2 - z1);
      let sx = cx + x1 * scale * persp, sy0 = cy0 + p.y * scale * persp;
      const dx = sx - mouse.x, dy = sy0 - mouse.y, d = Math.hypot(dx, dy);
      if (d < 85 && d > 0.1) { const f = ((85 - d) / 85) * 16; p.vx += (dx / d) * f * 0.12; p.vy += (dy / d) * f * 0.12; }
      p.vx *= 0.88; p.vy *= 0.88;
      ctx.fillStyle = p.c;
      ctx.globalAlpha = Math.max(0.28, Math.min(0.95, (z1 + 1.2) * 0.55));
      ctx.beginPath(); ctx.arc(sx + p.vx, sy0 + p.vy, 1.6 * persp, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  })();
})();

/* ── 【浅色特效 09】浅色交互实验室 Bento ─────────────────────── */
// 9-A 磁力波点矩阵
(function initDotGrid() {
  const canvas = $('#dotGridCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const isVisible = onVisible(canvas);
  const { size } = setupCanvas(canvas);
  const mouse = { x: -1e4, y: -1e4 };
  let ripple = { x: -1e4, y: -1e4, r: 9999 };
  canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
  canvas.addEventListener('pointerleave', () => (mouse.x = mouse.y = -1e4));
  canvas.addEventListener('click', (e) => { const r = canvas.getBoundingClientRect(); ripple = { x: e.clientX - r.left, y: e.clientY - r.top, r: 0 }; });

  let t = 0;
  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    const { w, h, dpr } = size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    t += 0.05;
    if (ripple.r < 500) ripple.r += 7;
    const gap = 22;
    for (let y = gap / 2; y < h; y += gap) {
      for (let x = gap / 2; x < w; x += gap) {
        const dm = Math.hypot(x - mouse.x, y - mouse.y);
        const dr = Math.abs(Math.hypot(x - ripple.x, y - ripple.y) - ripple.r);
        const wave = 0.25 + 0.2 * Math.sin(t + x * 0.04 + y * 0.04);
        const boost = (dm < 90 ? (1 - dm / 90) * 0.8 : 0) + (dr < 24 ? (1 - dr / 24) * 0.9 : 0);
        const e = Math.min(1, wave + boost);
        const ox = dm < 90 && dm > 1 ? ((x - mouse.x) / dm) * (1 - dm / 90) * 7 : 0;
        const oy = dm < 90 && dm > 1 ? ((y - mouse.y) / dm) * (1 - dm / 90) * 7 : 0;
        ctx.fillStyle = e > 0.6 ? `rgba(236, 72, 153, ${e})` : `rgba(79, 70, 229, ${0.18 + e * 0.65})`;
        ctx.beginPath(); ctx.arc(x + ox, y + oy, 1.8 + e * 2.8, 0, Math.PI * 2); ctx.fill();
      }
    }
  })();
})();

// 9-B 浅色智能体推理流
(function initLightFlow() {
  const canvas = $('#lightFlowCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const isVisible = onVisible(canvas);
  const { size } = setupCanvas(canvas);

  const layers = [['Input', 'Doc'], ['Router', 'RAG'], ['Agent', 'Verify'], ['Output']];
  const nodes = [], edges = [], packets = [];
  layers.forEach((names, li) => names.forEach((label, ni) => {
    nodes.push({ layer: li, nx: (li + 0.6) / (layers.length + 0.2), ny: (ni + 1) / (names.length + 1), label, pulse: 0, x: 0, y: 0 });
  }));
  nodes.forEach((a) => nodes.forEach((b) => { if (b.layer === a.layer + 1) edges.push({ a, b, glow: 0 }); }));
  const fire = (n) => { n.pulse = 1; edges.forEach((e) => { if (e.a === n) packets.push({ e, t: 0, s: 0.025 }); }); };
  canvas.addEventListener('click', (ev) => {
    const r = canvas.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top;
    let best = nodes[0], min = 1e9;
    nodes.forEach((n) => { const d = Math.hypot(n.x - mx, n.y - my); if (d < min) { min = d; best = n; } });
    fire(best);
  });
  setInterval(() => { if (isVisible() && !reducedMotion) fire(nodes[Math.random() < 0.5 ? 0 : 1]); }, 1400);

  (function loop() {
    if (!reducedMotion) requestAnimationFrame(loop);
    if (!isVisible()) return;
    const { w, h, dpr } = size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    nodes.forEach((n) => { n.x = n.nx * w; n.y = n.ny * h; n.pulse *= 0.92; });
    edges.forEach((e) => {
      e.glow *= 0.94;
      const cx1 = (e.a.x + e.b.x) / 2;
      ctx.strokeStyle = e.glow > 0.06 ? `rgba(79,70,229,${0.25 + e.glow * 0.65})` : 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 1.2 + e.glow * 1.4;
      ctx.beginPath(); ctx.moveTo(e.a.x, e.a.y); ctx.bezierCurveTo(cx1, e.a.y, cx1, e.b.y, e.b.x, e.b.y); ctx.stroke();
    });
    for (let i = packets.length - 1; i >= 0; i--) {
      const p = packets[i]; p.t += p.s; p.e.glow = 1;
      if (p.t >= 1) { if (p.e.b.layer < layers.length - 1) fire(p.e.b); else p.e.b.pulse = 1; packets.splice(i, 1); continue; }
      const u = 1 - p.t, cx1 = (p.e.a.x + p.e.b.x) / 2;
      const px = u*u*u*p.e.a.x + 3*u*u*p.t*cx1 + 3*u*p.t*p.t*cx1 + p.t*p.t*p.t*p.e.b.x;
      const py = u*u*u*p.e.a.y + 3*u*u*p.t*p.e.a.y + 3*u*p.t*p.t*p.e.b.y + p.t*p.t*p.t*p.e.b.y;
      ctx.fillStyle = '#ec4899'; ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.font = '600 10px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
    nodes.forEach((n) => {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = n.pulse > 0.2 ? '#ec4899' : '#4f46e5'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(n.x, n.y, 9 + n.pulse * 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#334155'; ctx.fillText(n.label, n.x, n.y + 21);
    });
  })();
})();

// 9-C 实时吞吐曲线 + 浅色终端
(function initTelemetry() {
  const canvas = $('#sparkCanvas'), valEl = $('#sparkVal'), term = $('#lightTerm');
  if (canvas) {
    const ctx = canvas.getContext('2d'), isVisible = onVisible(canvas), { size } = setupCanvas(canvas);
    const data = Array.from({ length: 36 }, (_, i) => 150 + Math.sin(i * 0.4) * 28);
    let tick = 0;
    (function loop() {
      if (!reducedMotion) requestAnimationFrame(loop);
      if (!isVisible()) return;
      if (++tick % 8 === 0) {
        const next = 160 + Math.sin(tick * 0.12) * 26 + (Math.random() - 0.5) * 22;
        data.push(next); data.shift();
        if (valEl) valEl.textContent = `${Math.round(next)} tok/s`;
      }
      const { w, h, dpr } = size();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(79, 70, 229, 0.25)');
      grad.addColorStop(1, 'rgba(79, 70, 229, 0.0)');
      ctx.beginPath();
      data.forEach((v, i) => {
        const x = (i / (data.length - 1)) * w;
        const y = h - ((v - 100) / 110) * (h - 20) - 8;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 2; ctx.stroke();
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
      ctx.fillStyle = grad; ctx.fill();
    })();
  }
  if (term) {
    const logs = [
      '✓ [ROUTER] 命中知识库索引 (12ms)',
      '✓ [AGENT ] 并发调用 3 个子工具完成',
      '✓ [GUARD ] 合规脱敏校验通过 (0 风险)',
      '✓ [SYNC  ] 已推送更新至项目滚动看板',
    ];
    let i = 0;
    const render = () => {
      term.textContent = logs.slice(0, (i % logs.length) + 1).join('\n');
      i++;
    };
    render();
    if (!reducedMotion) setInterval(render, 1400);
  }
})();
