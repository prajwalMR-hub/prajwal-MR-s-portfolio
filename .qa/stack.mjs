export default async function run(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.waitForTimeout(1000);
  await page.addStyleTag({ content: "html{scroll-behavior:auto !important}" });

  const go = async (sel, extra = 0) => {
    await page.evaluate(({ s, e }) => {
      const el = document.querySelector(s);
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + e);
    }, { s: sel, e: extra });
    await page.waitForTimeout(1200);
  };

  const probe = () =>
    page.evaluate(() => {
      const atmos = document.querySelector(".portrait-atmosphere");
      const sels = [
        ["hero", ".hero"],
        ["about", "#about"],
        ["work", "#work .section-wrap .project-card"],
        ["certs", ".certificate-card"],
        ["skills", ".toolkit-list span"],
        ["contact", ".contact-inner h2"],
        ["footer", ".footer-links a"],
      ];
      const samples = sels.map(([name, s]) => {
        const el = document.querySelector(s);
        if (!el) return { name, missing: true };
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(
          Math.min(window.innerWidth - 4, Math.max(2, r.x + r.width / 2)),
          Math.min(window.innerHeight - 4, Math.max(2, r.y + r.height / 2))
        );
        return {
          name,
          inView: r.top >= 0 && r.top < window.innerHeight,
          hitTag: hit?.tagName,
          hitClass: hit?.className?.toString().slice(0, 40),
          insideAtmos: !!hit?.closest?.(".portrait-atmosphere"),
        };
      });
      // find every ancestor from body down that creates a stacking context on top of the portrait
      const walk = (el, depth) => {
        const cs = getComputedStyle(el);
        const creates =
          cs.position !== "static" &&
          (cs.zIndex !== "auto" || cs.isolation === "isolate" || cs.transform !== "none" || cs.opacity !== "1");
        const out = [];
        if (creates) out.push({ tag: el.tagName + "." + (el.className?.toString() || ""), z: cs.zIndex, pos: cs.position, op: cs.opacity, iso: cs.isolation, bg: cs.backgroundColor });
        for (const c of el.children) {
          if (depth > 4) break;
          if (c.classList?.contains("portrait-atmosphere")) continue;
          out.push(...walk(c, depth + 1));
        }
        return out;
      };
      return {
        atmosZ: getComputedStyle(atmos).zIndex,
        scrollY: Math.round(window.scrollY),
        samples,
        stackers: walk(document.body, 0).slice(0, 40),
      };
    });

  const out = { hero: await probe() };
  await go("#work", 120);
  out.work = await probe();
  await go("#certificates");
  out.certs = await probe();
  await go(".toolkit-section");
  out.skills = await probe();
  await go("#contact");
  out.contact = await probe();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(900);
  out.footer = await probe();
  return { errors, out };
}
