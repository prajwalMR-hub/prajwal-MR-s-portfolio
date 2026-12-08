export default async function run(page, ctx) {
  await page.waitForTimeout(1000);
  await page.addStyleTag({ content: "html{scroll-behavior:auto !important}" });

  const go = async (sel, extra = 0) => {
    await page.evaluate(({ s, e }) => {
      const el = document.querySelector(s);
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + e);
    }, { s: sel, e: extra });
    await page.waitForTimeout(1200);
  };

  const probe = async () => page.evaluate(() => {
    const g = document.querySelector(".portrait-layer--glow");
    const p = document.querySelector(".portrait-layer--print");
    const cs = g && getComputedStyle(g);
    return {
      glowOpacity: cs ? cs.opacity : null,
      printOpacity: p ? getComputedStyle(p).opacity : null,
      printTransform: p ? getComputedStyle(p).transform : null,
      vw: window.innerWidth,
    };
  });

  const out = { hero: await probe() };
  await page.screenshot({ path: ".qa/m-hero.png" });

  await go("#work", 120);
  out.work = await probe();
  await page.screenshot({ path: ".qa/m-work.png" });

  await go("#contact");
  out.contact = await probe();
  await page.screenshot({ path: ".qa/m-contact.png" });

  return out;
}
