import { gsap } from "gsap";

export function initAmbientDepth() {
  const canvas = document.querySelector("#ambientDepthCanvas");
  if (!(canvas instanceof HTMLCanvasElement)) return () => {};

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) {
    canvas.style.display = "none";
    return () => {};
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  let width = 0;
  let height = 0;
  let dpr = 1;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPointerX = 0;
  let smoothPointerY = 0;
  let smoothScroll = window.scrollY || 0;

  const particleCount = 46;
  const focalLength = 420;
  const maxDepth = 900;

  const particles = Array.from({ length: particleCount }, (_, i) => {
    const warm = i % 5 === 0;
    return {
      x: (Math.random() - 0.5) * 1800,
      y: (Math.random() - 0.5) * 1400,
      z: Math.random() * maxDepth + 80,
      vx: (Math.random() - 0.5) * 8,
      vy: -(4 + Math.random() * 10),
      vz: -(8 + Math.random() * 14),
      radius: 1.2 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
      hue: warm ? "227, 194, 114" : "200, 215, 159",
      baseAlpha: warm ? 0.32 : 0.26,
    };
  });

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const handlePointerMove = (event) => {
    pointerX = (event.clientX / Math.max(1, width) - 0.5) * 2;
    pointerY = (event.clientY / Math.max(1, height) - 0.5) * 2;
  };

  const handlePointerLeave = () => {
    pointerX = 0;
    pointerY = 0;
  };

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", handlePointerMove, { passive: true });
  document.addEventListener("pointerleave", handlePointerLeave);

  let lastTime = performance.now();

  const render = () => {
    if (document.hidden) {
      lastTime = performance.now();
      return;
    }

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    const ease = 1 - Math.exp(-5 * dt);
    smoothPointerX += (pointerX - smoothPointerX) * ease;
    smoothPointerY += (pointerY - smoothPointerY) * ease;
    smoothScroll += ((window.scrollY || 0) - smoothScroll) * (1 - Math.exp(-8 * dt));

    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.5;
    const camX = smoothPointerX * 75;
    const camY = smoothPointerY * 55 + smoothScroll * 0.12;
    const t = now * 0.001;

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      p.x += (p.vx + Math.sin(t * 0.6 + p.phase) * 5) * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      if (p.z < 50) {
        p.z = maxDepth;
        p.x = (Math.random() - 0.5) * 1800;
        p.y = (Math.random() - 0.5) * 1400;
      }
      if (p.y < -750) p.y = 750;
      if (p.x < -950) p.x = 950;
      if (p.x > 950) p.x = -950;

      const relX = p.x - camX;
      const relY = ((p.y - camY + 1400) % 1400) - 700;
      const scale = focalLength / (focalLength + p.z);
      const sx = cx + relX * scale;
      const sy = cy + relY * scale;

      if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;

      const depthFactor = 1 - p.z / (maxDepth + 80);
      const twinkle = 0.72 + 0.28 * Math.sin(t * 1.4 + p.phase);
      const alpha = Math.max(0, Math.min(0.65, p.baseAlpha * depthFactor * twinkle));
      const r = Math.max(0.7, p.radius * scale * 2.1);

      const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3.2);
      glow.addColorStop(0, `rgba(${p.hue}, ${alpha.toFixed(3)})`);
      glow.addColorStop(0.45, `rgba(${p.hue}, ${(alpha * 0.35).toFixed(3)})`);
      glow.addColorStop(1, `rgba(${p.hue}, 0)`);

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  gsap.ticker.add(render);

  return () => {
    gsap.ticker.remove(render);
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", handlePointerMove);
    document.removeEventListener("pointerleave", handlePointerLeave);
  };
}
