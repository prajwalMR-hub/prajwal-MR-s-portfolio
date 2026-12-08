import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import posterUrl from "./assets/portraits/prajwal-portrait.jpeg";

gsap.registerPlugin(ScrollTrigger);

const sheetModules = import.meta.glob("./assets/portraits/frames/sheet_*.webp", {
  eager: true,
  import: "default",
});

const sheetUrls = Object.keys(sheetModules)
  .sort()
  .map((key) => sheetModules[key]);

const COLS = 6;
const ROWS = 4;
const FRAMES_PER_SHEET = COLS * ROWS;
const TILE_W = 640;
const TILE_H = 360;
const TOTAL_FRAMES = sheetUrls.length * FRAMES_PER_SHEET;

const scrollTriggerId = "portrait-video-scrub";
let activeCleanup;

export function initPortraitBackdrop() {
  activeCleanup?.();
  const canvas = document.querySelector("#heroMotionCanvas");
  if (!(canvas instanceof HTMLCanvasElement)) return () => {};

  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return () => {};

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let disposed = false;
  let scrollTriggerInstance;
  let targetProgress = 0;
  let smoothProgress = 0;
  let lastRenderedFrame = -1;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPointerX = 0;
  let smoothPointerY = 0;
  let viewW = 1;
  let viewH = 1;
  let dpr = 1;

  const sheets = new Array(sheetUrls.length).fill(null);
  let posterDrawable = null;

  const drawCoverTile = (source, sx, sy, sw, sh, alpha) => {
    const posY = viewW <= 620 ? 0.48 : viewW <= 850 ? 0.47 : 0.46;
    const scale = Math.max(viewW / sw, viewH / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = (viewW - dw) * 0.5;
    const dy = (viewH - dh) * posY;

    ctx.globalAlpha = alpha;
    ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
  };

  const findNearestLoadedFrame = (targetIdx) => {
    const sIdx = Math.floor(targetIdx / FRAMES_PER_SHEET);
    if (sheets[sIdx]) return targetIdx;
    for (let offset = 1; offset < TOTAL_FRAMES; offset += 1) {
      const prev = targetIdx - offset;
      if (prev >= 0 && sheets[Math.floor(prev / FRAMES_PER_SHEET)]) return prev;
      const next = targetIdx + offset;
      if (next < TOTAL_FRAMES && sheets[Math.floor(next / FRAMES_PER_SHEET)]) return next;
    }
    return -1;
  };

  const drawFrameIndex = (idx, alpha) => {
    const sheetIndex = Math.floor(idx / FRAMES_PER_SHEET);
    const sheet = sheets[sheetIndex];
    if (!sheet) return false;
    const local = idx % FRAMES_PER_SHEET;
    const col = local % COLS;
    const row = Math.floor(local / COLS);
    drawCoverTile(sheet, col * TILE_W, row * TILE_H, TILE_W, TILE_H, alpha);
    return true;
  };

  const renderFrame = (exactFrame, force = false) => {
    if (disposed) return;
    if (!force && Math.abs(exactFrame - lastRenderedFrame) < 0.002) return;

    const clamped = Math.min(Math.max(0, exactFrame), Math.max(0, TOTAL_FRAMES - 1));
    const idxA = Math.floor(clamped);
    const idxB = Math.min(TOTAL_FRAMES - 1, idxA + 1);
    const blend = clamped - idxA;

    const hasA = Boolean(sheets[Math.floor(idxA / FRAMES_PER_SHEET)]);
    const hasB = Boolean(sheets[Math.floor(idxB / FRAMES_PER_SHEET)]);

    ctx.clearRect(0, 0, viewW, viewH);

    if (hasA) {
      drawFrameIndex(idxA, 1);
      if (hasB && blend > 0.01 && idxB !== idxA) {
        drawFrameIndex(idxB, blend);
      }
      lastRenderedFrame = exactFrame;
    } else {
      const fallbackIdx = findNearestLoadedFrame(idxA);
      if (fallbackIdx >= 0) {
        drawFrameIndex(fallbackIdx, 1);
      } else if (posterDrawable) {
        const pw = posterDrawable.naturalWidth || posterDrawable.width;
        const ph = posterDrawable.naturalHeight || posterDrawable.height;
        if (pw > 0 && ph > 0) {
          drawCoverTile(posterDrawable, 0, 0, pw, ph, 1);
        }
      }
    }
    ctx.globalAlpha = 1;
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.max(1, window.innerWidth);
    viewH = Math.max(1, window.innerHeight);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    renderFrame(smoothProgress * Math.max(0, TOTAL_FRAMES - 1), true);
  };

  const syncScrollTarget = () => {
    const maxScroll = Math.max(1, ScrollTrigger.maxScroll(window) || (document.documentElement.scrollHeight - window.innerHeight));
    targetProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  };

  const updatePointer = (event) => {
    if (event.pointerType === "touch") return;
    pointerX = (event.clientX / Math.max(1, viewW) - 0.5) * 2;
    pointerY = (event.clientY / Math.max(1, viewH) - 0.5) * 2;
  };

  const resetPointer = () => {
    pointerX = 0;
    pointerY = 0;
  };

  const tick = (_time, deltaMs) => {
    if (disposed || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0.001, (deltaMs || 8.33) / 1000));

    syncScrollTarget();

    if (reducedMotion) {
      renderFrame(0, false);
      return;
    }

    const scrollEase = 1 - Math.exp(-24 * dt);
    const pointerEase = 1 - Math.exp(-7 * dt);

    smoothProgress += (targetProgress - smoothProgress) * scrollEase;
    smoothPointerX += (pointerX - smoothPointerX) * pointerEase;
    smoothPointerY += (pointerY - smoothPointerY) * pointerEase;

    const exactFrame = smoothProgress * Math.max(0, TOTAL_FRAMES - 1);
    renderFrame(exactFrame, false);

    const t = performance.now() * 0.001;
    const breath = Math.sin(t * 0.45) * 0.01;
    const rx = -smoothPointerY * 2.1 + (smoothProgress - 0.5) * 2.4;
    const ry = smoothPointerX * 2.6 + Math.cos(t * 0.32) * 0.5;
    const tx = -smoothPointerX * 14;
    const ty = -smoothPointerY * 10 - smoothProgress * 22;
    const scale = 1.12 + smoothProgress * 0.055 + breath;

    canvas.style.transform = `perspective(1200px) translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
  };

  const loadImageBitmap = (url) =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = async () => {
        try {
          if ("createImageBitmap" in window) {
            const bitmap = await createImageBitmap(img);
            resolve(bitmap);
            return;
          }
        } catch {
          // Fall back to HTMLImageElement if createImageBitmap fails
        }
        resolve(img);
      };
      img.onerror = reject;
      img.src = url;
    });

  const loadAllSheets = async () => {
    try {
      const poster = await loadImageBitmap(posterUrl);
      if (disposed) return;
      posterDrawable = poster;
      canvas.classList.add("is-ready");
      renderFrame(smoothProgress * Math.max(0, TOTAL_FRAMES - 1), true);
    } catch {
      // Ignore poster error; sprite sheets will still render
    }

    if (reducedMotion) return;

    const batchSize = 4;
    for (let i = 0; i < sheetUrls.length; i += batchSize) {
      if (disposed) return;
      const batch = sheetUrls.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (url, offset) => {
          const sheetIdx = i + offset;
          try {
            const bmp = await loadImageBitmap(url);
            if (disposed) {
              bmp?.close?.();
              return;
            }
            sheets[sheetIdx] = bmp;
            if (sheetIdx === 0) {
              canvas.classList.add("is-ready");
            }
            renderFrame(smoothProgress * Math.max(0, TOTAL_FRAMES - 1), true);
          } catch {
            // Skip failed sheet cleanly
          }
        }),
      );
    }
  };

  resize();
  syncScrollTarget();
  smoothProgress = targetProgress;

  ScrollTrigger.getById(scrollTriggerId)?.kill();
  scrollTriggerInstance = ScrollTrigger.create({
    id: scrollTriggerId,
    trigger: document.documentElement,
    start: "top top",
    end: () => `+=${Math.max(1, ScrollTrigger.maxScroll(window))}`,
    invalidateOnRefresh: true,
    onUpdate: (self) => {
      targetProgress = self.progress;
    },
  });

  const handleLoad = () => {
    ScrollTrigger.refresh();
    syncScrollTarget();
    renderFrame(smoothProgress * Math.max(0, TOTAL_FRAMES - 1), true);
  };

  window.addEventListener("resize", resize);
  window.addEventListener("scroll", syncScrollTarget, { passive: true });
  window.addEventListener("load", handleLoad);

  if (!reducedMotion) {
    window.addEventListener("pointermove", updatePointer, { passive: true });
    document.addEventListener("pointerleave", resetPointer);
  }

  gsap.ticker.add(tick);
  loadAllSheets();

  const cleanup = () => {
    disposed = true;
    gsap.ticker.remove(tick);
    window.removeEventListener("resize", resize);
    window.removeEventListener("scroll", syncScrollTarget);
    window.removeEventListener("load", handleLoad);
    window.removeEventListener("pointermove", updatePointer);
    document.removeEventListener("pointerleave", resetPointer);
    scrollTriggerInstance?.kill();
    sheets.forEach((bmp) => bmp?.close?.());
    posterDrawable?.close?.();
    if (activeCleanup === cleanup) activeCleanup = undefined;
  };
  activeCleanup = cleanup;
  return cleanup;
}
