import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
const ORANGE = 15895579;
const OPEN_ANGLE = -0.26;
const CLOSED_ANGLE = Math.PI / 2;
const domCanvas = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
function drawScreen(ctx, w, h) {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#040404");
  bg.addColorStop(1, "#140a03");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.76, h * 0.32, 8, w * 0.76, h * 0.32, w * 0.62);
  glow.addColorStop(0, "rgba(242,140,27,0.6)");
  glow.addColorStop(1, "rgba(242,140,27,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(242,140,27,0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w * 0.76, h * 0.32, h * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.76, h * 0.32, h * 0.5, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.stroke();
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fdf3e6";
  ctx.font = `600 ${Math.round(h * 0.17)}px Georgia, serif`;
  ctx.fillText("LAPZO", w * 0.09, h * 0.46);
  const lw = ctx.measureText("LAPZO").width;
  ctx.fillStyle = "#f28c1b";
  ctx.fillText(".", w * 0.09 + lw, h * 0.46);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(w * 0.09, h * 0.58, w * 0.32, 2);
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.font = `400 ${Math.round(h * 0.042)}px Arial, sans-serif`;
  ctx.fillText("LAPTOPS   |   MOTHERBOARDS   |   SCREENS", w * 0.09, h * 0.67);
}
function drawDisc(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
  g.addColorStop(0, "rgba(242,140,27,0.38)");
  g.addColorStop(0.55, "rgba(242,140,27,0.08)");
  g.addColorStop(1, "rgba(242,140,27,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
function makeTexture(createCanvas, w, h, draw) {
  const c = createCanvas(w, h);
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function buildLaptop({ createCanvas = domCanvas } = {}) {
  const W = 3.4;
  const D = 2.3;
  const BASE_H = 0.1;
  const LID_H = D - 0.08;
  const LID_T = 0.07;
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 1381653, metalness: 0.85, roughness: 0.36 });
  const keyMat = new THREE.MeshStandardMaterial({ color: 723723, metalness: 0.25, roughness: 0.55 });
  const padMat = new THREE.MeshStandardMaterial({ color: 1776411, metalness: 0.7, roughness: 0.3 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(W, BASE_H, D, 5, 0.05), metal);
  base.position.y = BASE_H / 2;
  group.add(base);
  const underGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.95, 1.2),
    new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.22, depthWrite: false })
  );
  underGlow.rotation.x = -Math.PI / 2;
  underGlow.position.set(0, BASE_H + 2e-3, -0.28);
  group.add(underGlow);
  const COLS = 14;
  const ROWS = 5;
  const keyGeo = new RoundedBoxGeometry(0.17, 0.05, 0.17, 2, 0.02);
  const keys = new THREE.InstancedMesh(keyGeo, keyMat, COLS * ROWS);
  const dummy = new THREE.Object3D();
  let i = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      dummy.position.set(-1.3 + c * 0.2, BASE_H + 0.025, -0.78 + r * 0.2);
      dummy.updateMatrix();
      keys.setMatrixAt(i++, dummy.matrix);
    }
  }
  keys.instanceMatrix.needsUpdate = true;
  group.add(keys);
  const space = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.05, 0.17, 2, 0.02), keyMat);
  space.position.set(0, BASE_H + 0.025, 0.24);
  group.add(space);
  const pad = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.014, 0.62, 2, 5e-3), padMat);
  pad.position.set(0, BASE_H + 6e-3, 0.78);
  group.add(pad);
  const hinge = new THREE.Group();
  hinge.position.set(0, BASE_H, -D / 2 + 0.05);
  group.add(hinge);
  const lid = new THREE.Mesh(new RoundedBoxGeometry(W, LID_H, LID_T, 5, 0.035), metal);
  lid.position.y = LID_H / 2;
  hinge.add(lid);
  const screenTex = makeTexture(createCanvas, 1024, 640, drawScreen);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.16, LID_H - 0.16),
    new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })
  );
  screen.position.set(0, LID_H / 2 - 0.02, LID_T / 2 + 2e-3);
  hinge.add(screen);
  const logo = new THREE.Mesh(new THREE.CircleGeometry(0.22, 48), new THREE.MeshBasicMaterial({ color: ORANGE }));
  logo.position.set(0, LID_H / 2, -LID_T / 2 - 2e-3);
  logo.rotation.y = Math.PI;
  hinge.add(logo);
  const discTex = makeTexture(createCanvas, 256, 256, drawDisc);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.6, 64),
    new THREE.MeshBasicMaterial({ map: discTex, transparent: true, depthWrite: false })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.03;
  group.add(floor);
  const ringMat = (o) => new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: o, depthWrite: false });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(3.1, 7e-3, 12, 220), ringMat(0.7));
  ring1.rotation.x = Math.PI / 2.35;
  ring1.position.y = 1;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.7, 5e-3, 12, 220), ringMat(0.28));
  ring2.rotation.x = Math.PI / 1.9;
  ring2.rotation.y = 0.5;
  ring2.position.y = 1;
  group.add(ring1, ring2);
  const model = { group, hinge, screen, keys, rings: [ring1, ring2], baseTop: BASE_H };
  setLidAngle(model, OPEN_ANGLE);
  return model;
}
function setLidAngle(model, angle) {
  const closed = THREE.MathUtils.clamp((angle - OPEN_ANGLE) / (CLOSED_ANGLE - OPEN_ANGLE), 0, 1);
  model.hinge.rotation.x = angle;
  model.hinge.position.y = model.baseTop + 0.1 * closed;
}
function buildParticles(count) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 3 + Math.random() * 3.2;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph) * 0.7 + 1;
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: ORANGE, size: 0.03, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true }));
}
const easeOutCubic = (x) => 1 - (1 - x) ** 3;
function mountLaptop(container, { reducedMotion = false, onFail = () => {
} } = {}) {
  const small = window.innerWidth < 700 || (navigator.hardwareConcurrency || 8) <= 2;
  const renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  container.appendChild(canvas);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.32;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  scene.add(new THREE.AmbientLight(16777215, 0.22));
  const key = new THREE.DirectionalLight(16777215, 2.1);
  key.position.set(3, 5, 4);
  scene.add(key);
  const rim = new THREE.PointLight(ORANGE, 70, 14, 2);
  rim.position.set(-3.6, 1.6, -2.2);
  scene.add(rim);
  const fill = new THREE.PointLight(ORANGE, 38, 12, 2);
  fill.position.set(3.2, 0.6, 3);
  scene.add(fill);
  const laptop = buildLaptop();
  const particles = buildParticles(small ? 90 : 220);
  scene.add(laptop.group, particles);
  let raf = 0;
  let running = true;
  let intro = reducedMotion ? 1 : 0;
  const target = { x: 0, y: 0 };
  const smooth = { x: 0, y: 0 };
  const clock = new THREE.Clock();
  const size = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 1.75, 7.4 * Math.max(1, 1.15 / camera.aspect));
    camera.lookAt(0, 0.6, 0);
    camera.updateProjectionMatrix();
  };
  const scrollProgress = () => {
    const r = container.getBoundingClientRect();
    return THREE.MathUtils.clamp(-r.top / (r.height || 1), 0, 1);
  };
  function draw() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    if (intro < 1) intro = Math.min(1, intro + dt / 2.4);
    const e = easeOutCubic(Math.max(0, (intro - 0.1) / 0.9));
    setLidAngle(laptop, THREE.MathUtils.lerp(CLOSED_ANGLE, OPEN_ANGLE, e));
    const k = Math.min(1, dt * 3);
    smooth.x += (target.x - smooth.x) * k;
    smooth.y += (target.y - smooth.y) * k;
    const s = scrollProgress();
    const drift = reducedMotion ? 0 : 1;
    laptop.group.rotation.y = -0.5 + Math.sin(t * 0.35) * 0.2 * drift + smooth.x * 0.32 + s * 1.1;
    laptop.group.rotation.x = 0.1 + smooth.y * 0.05;
    laptop.group.position.y = -0.55 + Math.sin(t * 0.8) * 0.05 * drift + s * 0.4;
    laptop.rings[0].rotation.z += dt * 0.12 * drift;
    laptop.rings[1].rotation.z -= dt * 0.08 * drift;
    particles.rotation.y += dt * 0.02 * drift;
    renderer.render(scene, camera);
  }
  const loop = () => {
    raf = 0;
    if (!running) return;
    draw();
    raf = requestAnimationFrame(loop);
  };
  const start = () => {
    if (!raf && running && !reducedMotion) {
      clock.getDelta();
      raf = requestAnimationFrame(loop);
    }
  };
  const stop = () => {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
  const onPointer = (e) => {
    target.x = (e.clientX / window.innerWidth - 0.5) * 2;
    target.y = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  const onVis = () => {
    running = !document.hidden && visible;
    running ? start() : stop();
  };
  let visible = true;
  const io = new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    onVis();
  }, { threshold: 0 });
  const ro = new ResizeObserver(() => {
    size();
    if (reducedMotion) draw();
  });
  const onLost = (e) => {
    e.preventDefault();
    stop();
    onFail();
  };
  size();
  io.observe(container);
  ro.observe(container);
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", onVis);
  canvas.addEventListener("webglcontextlost", onLost);
  if (reducedMotion) draw();
  else start();
  return {
    dispose() {
      stop();
      running = false;
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.traverse((o) => {
        var _a;
        (_a = o.geometry) == null ? void 0 : _a.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => {
          var _a2;
          (_a2 = m.map) == null ? void 0 : _a2.dispose();
          m.dispose();
        });
      });
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    }
  };
}
export {
  CLOSED_ANGLE,
  OPEN_ANGLE,
  buildLaptop,
  buildParticles,
  domCanvas,
  drawScreen,
  mountLaptop,
  setLidAngle
};
