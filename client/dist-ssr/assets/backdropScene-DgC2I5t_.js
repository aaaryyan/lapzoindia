import * as THREE from "three";
const ORANGE = 15895579;
function buildBackdrop({ particleCount = 420 } = {}) {
  const group = new THREE.Group();
  const pos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 30;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 22;
    pos[i * 3 + 2] = -1 - Math.random() * 18;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: ORANGE, size: 0.045, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true }));
  const wire = (geometry, opacity) => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: ORANGE, wireframe: true, transparent: true, opacity, depthWrite: false }));
  const ico = wire(new THREE.IcosahedronGeometry(2.6, 1), 0.13);
  ico.position.set(6.5, 1.2, -7);
  const octa = wire(new THREE.OctahedronGeometry(1.7, 0), 0.16);
  octa.position.set(-6.5, 3.2, -10);
  const torus = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.012, 10, 180), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.32, depthWrite: false }));
  torus.position.set(-5.5, -2.5, -9);
  torus.rotation.set(1.1, 0.4, 0);
  const grid = new THREE.GridHelper(60, 60, ORANGE, ORANGE);
  grid.material.transparent = true;
  grid.material.opacity = 0.09;
  grid.material.depthWrite = false;
  grid.position.set(0, -7, -14);
  group.add(points, ico, octa, torus, grid);
  return { group, points, shapes: [ico, octa, torus], grid };
}
function mountBackdrop(container, { reducedMotion = false, onFail = () => {
} } = {}) {
  const small = window.innerWidth < 700 || (navigator.hardwareConcurrency || 8) <= 2;
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0, 0);
  const canvas = renderer.domElement;
  container.appendChild(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);
  camera.position.set(0, 0, 6);
  const bd = buildBackdrop({ particleCount: small ? 140 : 420 });
  scene.add(bd.group);
  let raf = 0;
  let running = true;
  const clock = new THREE.Clock();
  const target = { x: 0, y: 0 };
  const smooth = { x: 0, y: 0 };
  const size = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  function draw() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const k = Math.min(1, dt * 2);
    smooth.x += (target.x - smooth.x) * k;
    smooth.y += (target.y - smooth.y) * k;
    const depth = window.scrollY * 22e-4;
    camera.position.set(smooth.x * 0.6, -depth * 3.2 - smooth.y * 0.3, 6 - depth * 1.2);
    camera.lookAt(smooth.x * 0.2, -depth * 3.2, 0);
    const d = reducedMotion ? 0 : 1;
    bd.shapes[0].rotation.x += dt * 0.07 * d;
    bd.shapes[0].rotation.y += dt * 0.1 * d;
    bd.shapes[1].rotation.y -= dt * 0.12 * d;
    bd.shapes[1].rotation.z += dt * 0.05 * d;
    bd.shapes[2].rotation.z += dt * 0.08 * d;
    bd.points.rotation.y = t * 0.012 * d;
    bd.points.position.y = Math.sin(t * 0.2) * 0.25 * d;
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
    running = !document.hidden;
    running ? start() : stop();
  };
  const onScroll = () => {
    if (reducedMotion) draw();
  };
  const onResize = () => {
    size();
    if (reducedMotion) draw();
  };
  const onLost = (e) => {
    e.preventDefault();
    stop();
    onFail();
  };
  size();
  window.addEventListener("resize", onResize);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", onVis);
  canvas.addEventListener("webglcontextlost", onLost);
  if (reducedMotion) draw();
  else start();
  return {
    dispose() {
      stop();
      running = false;
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.traverse((o) => {
        var _a;
        (_a = o.geometry) == null ? void 0 : _a.dispose();
        const m = o.material;
        (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => x.dispose());
      });
      renderer.dispose();
      canvas.remove();
    }
  };
}
export {
  buildBackdrop,
  mountBackdrop
};
