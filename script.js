import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { initPortraitBackdrop } from "./portrait-backdrop.js";
import { initAmbientDepth } from "./ambient-depth.js";

gsap.registerPlugin(ScrollTrigger);

const menuToggle = document.querySelector(".menu-toggle");
const siteNav = document.querySelector(".site-nav");

menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  siteNav.classList.toggle("is-open", !isOpen);
});

siteNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuToggle.setAttribute("aria-expanded", "false");
    siteNav.classList.remove("is-open");
  });
});

document.querySelector("#year").textContent = new Date().getFullYear();

const revealObserver = new IntersectionObserver(
  (entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const el = entry.target;
        el.classList.add("is-visible");
        if (el.hasAttribute("data-tilt")) {
          const markSettled = () => {
            el.classList.add("is-settled");
            el.style.transitionDelay = "";
          };
          el.addEventListener("transitionend", markSettled, { once: true });
          window.setTimeout(markSettled, 950);
        }
        observer.unobserve(el);
      }
    });
  },
  { threshold: 0.12 },
);

document.querySelectorAll(".reveal").forEach((element, index) => {
  if (element.classList.contains("project-card") || element.classList.contains("certificate-card")) {
    element.style.transitionDelay = `${(index % 3) * 85}ms`;
  }
  revealObserver.observe(element);
});

const disposePortraitBackdrop = initPortraitBackdrop();
const disposeAmbientDepth = initAmbientDepth();
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const cleanups = [];

if (!reducedMotion) {
  const heroCopy = document.querySelector(".hero-copy");
  if (heroCopy) {
    const heroTween = gsap.from(heroCopy.children, {
      opacity: 0,
      y: 24,
      rotationX: -6,
      transformPerspective: 1000,
      duration: 0.9,
      stagger: 0.08,
      ease: "power3.out",
      clearProps: "transform,opacity",
    });

    const heroParallax = gsap.to(heroCopy, {
      y: -36,
      rotationX: 3.5,
      transformPerspective: 1200,
      ease: "none",
      scrollTrigger: {
        trigger: ".hero",
        start: "top top",
        end: "bottom top",
        scrub: 1.2,
      },
    });

    cleanups.push(() => {
      heroTween.kill();
      heroParallax.scrollTrigger?.kill();
      heroParallax.kill();
    });
  }

  const tiltItems = [];

  document.querySelectorAll("[data-tilt]").forEach((card, index) => {
    const isCert = card.classList.contains("certificate-card");
    const isProject = card.classList.contains("project-card");
    const innerWindow = isProject
      ? card.querySelector(".lambo-window, .automata-window, .network-window")
      : null;

    const maxRx = isCert ? 6.5 : 7.5;
    const maxRy = isCert ? 7.5 : 8.5;

    const item = {
      el: card,
      innerWindow,
      isProject,
      phase: index * 1.15,
      targetRx: 0,
      targetRy: 0,
      targetTz: 0,
      targetMx: 50,
      targetMy: 50,
      rx: 0,
      ry: 0,
      tz: 0,
      mx: 50,
      my: 50,
      active: false,
    };

    const onMove = (event) => {
      if (event.pointerType === "touch") return;
      const bounds = card.getBoundingClientRect();
      const nx = (event.clientX - bounds.left) / Math.max(1, bounds.width);
      const ny = (event.clientY - bounds.top) / Math.max(1, bounds.height);
      item.targetRy = (nx - 0.5) * 2 * maxRy;
      item.targetRx = -(ny - 0.5) * 2 * maxRx;
      item.targetTz = isProject ? 20 : 14;
      item.targetMx = nx * 100;
      item.targetMy = ny * 100;
      item.active = true;
    };

    const onLeave = () => {
      item.targetRx = 0;
      item.targetRy = 0;
      item.targetTz = 0;
      item.targetMx = 50;
      item.targetMy = 50;
      item.active = false;
    };

    card.addEventListener("pointermove", onMove);
    card.addEventListener("pointerleave", onLeave);
    tiltItems.push(item);

    cleanups.push(() => {
      card.removeEventListener("pointermove", onMove);
      card.removeEventListener("pointerleave", onLeave);
      card.style.transform = "";
      if (innerWindow) innerWindow.style.transform = "";
    });
  });

  const portrait = document.querySelector("[data-portrait]");
  const portraitDepth = portrait?.querySelector(".portrait-depth");
  let portraitState = null;

  if (portrait && portraitDepth) {
    portraitState = {
      targetRx: 0,
      targetRy: 0,
      targetSx: 30,
      targetSy: 25,
      rx: 0,
      ry: 0,
      sx: 30,
      sy: 25,
    };

    const onPortraitMove = (event) => {
      if (event.pointerType === "touch") return;
      const bounds = portrait.getBoundingClientRect();
      const nx = (event.clientX - bounds.left) / Math.max(1, bounds.width);
      const ny = (event.clientY - bounds.top) / Math.max(1, bounds.height);
      portraitState.targetRx = -(ny - 0.5) * 16;
      portraitState.targetRy = (nx - 0.5) * 18;
      portraitState.targetSx = nx * 100;
      portraitState.targetSy = ny * 100;
    };

    const onPortraitLeave = () => {
      portraitState.targetRx = 0;
      portraitState.targetRy = 0;
      portraitState.targetSx = 30;
      portraitState.targetSy = 25;
    };

    portrait.addEventListener("pointermove", onPortraitMove);
    portrait.addEventListener("pointerleave", onPortraitLeave);

    cleanups.push(() => {
      portrait.removeEventListener("pointermove", onPortraitMove);
      portrait.removeEventListener("pointerleave", onPortraitLeave);
      portraitDepth.style.setProperty("--portrait-x", "0deg");
      portraitDepth.style.setProperty("--portrait-y", "0deg");
    });
  }

  const update3DInteractions = (_time, deltaMs) => {
    const dt = Math.min(0.05, Math.max(0.001, (deltaMs || 16.67) / 1000));
    const ease = 1 - Math.exp(-11 * dt);
    const now = performance.now() * 0.001;

    for (let i = 0; i < tiltItems.length; i += 1) {
      const item = tiltItems[i];
      item.rx += (item.targetRx - item.rx) * ease;
      item.ry += (item.targetRy - item.ry) * ease;
      item.tz += (item.targetTz - item.tz) * ease;
      item.mx += (item.targetMx - item.mx) * ease;
      item.my += (item.targetMy - item.my) * ease;

      if (item.isProject) {
        const idleRx = Math.sin(now * 0.9 + item.phase) * 1.4;
        const idleRy = Math.cos(now * 0.75 + item.phase) * 1.8;
        const idleFloatY = Math.sin(now * 1.1 + item.phase) * 2.5;
        const totalRx = item.rx + (item.active ? 0 : idleRx);
        const totalRy = item.ry + (item.active ? 0 : idleRy);

        if (item.el.classList.contains("is-visible")) {
          item.el.style.transform = `perspective(1000px) translate3d(0, 0, ${item.tz.toFixed(2)}px) rotateX(${totalRx.toFixed(2)}deg) rotateY(${totalRy.toFixed(2)}deg)`;
        }
        item.el.style.setProperty("--mx", `${item.mx.toFixed(1)}%`);
        item.el.style.setProperty("--my", `${item.my.toFixed(1)}%`);

        if (item.innerWindow) {
          const winZ = 24 + (item.tz / 20) * 14;
          const winX = item.ry * 0.65;
          const winY = -item.rx * 0.65 + (item.active ? 0 : idleFloatY);
          item.innerWindow.style.transform = `translate3d(${winX.toFixed(2)}px, ${winY.toFixed(2)}px, ${winZ.toFixed(2)}px)`;
        }
        continue;
      }

      const settled =
        !item.active &&
        Math.abs(item.rx) < 0.02 &&
        Math.abs(item.ry) < 0.02 &&
        Math.abs(item.tz) < 0.05;

      if (settled) {
        if (item.el.style.transform) {
          item.el.style.transform = "";
        }
        continue;
      }

      item.el.style.transform = `perspective(950px) translate3d(0, 0, ${item.tz.toFixed(2)}px) rotateX(${item.rx.toFixed(2)}deg) rotateY(${item.ry.toFixed(2)}deg)`;
      item.el.style.setProperty("--mx", `${item.mx.toFixed(1)}%`);
      item.el.style.setProperty("--my", `${item.my.toFixed(1)}%`);
    }

    if (portraitState && portraitDepth) {
      portraitState.rx += (portraitState.targetRx - portraitState.rx) * ease;
      portraitState.ry += (portraitState.targetRy - portraitState.ry) * ease;
      portraitState.sx += (portraitState.targetSx - portraitState.sx) * ease;
      portraitState.sy += (portraitState.targetSy - portraitState.sy) * ease;

      portraitDepth.style.setProperty("--portrait-x", `${portraitState.rx.toFixed(2)}deg`);
      portraitDepth.style.setProperty("--portrait-y", `${portraitState.ry.toFixed(2)}deg`);
      portraitDepth.style.setProperty("--sheen-x", `${portraitState.sx.toFixed(1)}%`);
      portraitDepth.style.setProperty("--sheen-y", `${portraitState.sy.toFixed(1)}%`);
    }
  };

  gsap.ticker.add(update3DInteractions);
  cleanups.push(() => gsap.ticker.remove(update3DInteractions));
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    disposePortraitBackdrop();
    disposeAmbientDepth();
    cleanups.forEach((fn) => fn());
  });
}
