export default async function run(page, ui) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await page.waitForTimeout(1200);

  const probe = async (label) => {
    return page.evaluate((lbl) => {
      const el = document.querySelector(".portrait-layer--print");
      const stage = document.querySelector(".portrait-stage");
      const cs = getComputedStyle(el);
      const scs = getComputedStyle(stage);
      const r = el.getBoundingClientRect();
      return {
        label: lbl,
        scrollY: Math.round(window.scrollY),
        docHeight: document.documentElement.scrollHeight,
        transform: cs.transform,
        opacity: +(+cs.opacity).toFixed(3),
        filter: cs.filter,
        stageTransform: scs.transform,
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        bgImage: cs.backgroundImage.slice(0, 60),
      };
    }, label);
  };

  const shots = [];
  shots.push(await probe("hero"));

  const sections = ["#about", "#work", "#certificates", ".toolkit-section", "#contact"];
  for (const sel of sections) {
    await page.evaluate((s) => {
      const el = document.querySelector(s);
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + 40, behavior: "instant" });
    }, sel);
    await page.waitForTimeout(900);
    shots.push(await probe(sel));
  }

  // pointer-events check + overlap check on a project link
  const interaction = await page.evaluate(() => {
    const atmos = document.querySelector(".portrait-atmosphere");
    const link = document.querySelector("#work .project-action");
    const r = link.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return {
      atmosPointerEvents: getComputedStyle(atmos).pointerEvents,
      atmosZ: getComputedStyle(atmos).zIndex,
      hitIsLink: !!hit?.closest("a"),
      hitTag: hit?.tagName,
    };
  });

  return { errors, shots, interaction };
}
