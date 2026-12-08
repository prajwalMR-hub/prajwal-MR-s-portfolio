export default async function run(page) {
  await page.addStyleTag({ content: "html{scroll-behavior:auto !important}" });
  await page.waitForTimeout(1200);
  const sections = ["#about", "#work", "#certificates", ".toolkit-section", "#contact"];
  const style = await page.evaluate(() => {
    const out = {};
    for (const sel of [".portrait-stage", ".portrait-layer--print", ".portrait-layer--glow", ".portrait-layer--shade"]) {
      const el = document.querySelector(sel);
      const cs = getComputedStyle(el);
      out[sel] = { transform: cs.transform, filter: cs.filter, opacity: cs.opacity, bg: cs.backgroundImage.slice(0, 50), willChange: cs.willChange };
    }
    return out;
  });
  const shots = [];
  for (const sel of ["", ...sections]) {
    if (sel) {
      await page.evaluate((s) => {
        const el = document.querySelector(s);
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY);
      }, sel);
    }
    await page.waitForTimeout(1200);
    const p = await page.evaluate(() => {
      const print = document.querySelector(".portrait-layer--print");
      const glow = document.querySelector(".portrait-layer--glow");
      const shade = document.querySelector(".portrait-layer--shade");
      const r = print.getBoundingClientRect();
      return {
        y: Math.round(window.scrollY),
        printT: getComputedStyle(print).transform,
        printO: +(+getComputedStyle(print).opacity).toFixed(2),
        glowO: +(+getComputedStyle(glow).opacity).toFixed(2),
        shadeO: +(+getComputedStyle(shade).opacity).toFixed(2),
        rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      };
    });
    shots.push({ sel: sel || "hero", ...p });
  }
  const errors = [];
  return { style, shots, errors };
}
