export default async function run(page) {
  await page.waitForTimeout(1000);
  // Disable smooth scrolling so we can place the page exactly.
  await page.addStyleTag({ content: "html{scroll-behavior:auto !important}" });

  const go = async (sel, extra = 0) => {
    await page.evaluate(({ s, e }) => {
      const el = document.querySelector(s);
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + e);
    }, { s: sel, e: extra });
    await page.waitForTimeout(1500);
  };

  await page.screenshot({ path: ".qa/shot-hero.png" });
  await go("#about", -240);
  await page.screenshot({ path: ".qa/shot-about.png" });
  await go("#work", -60);
  await page.screenshot({ path: ".qa/shot-work.png" });
  await go("#certificates", -200);
  await page.screenshot({ path: ".qa/shot-certificates.png" });
  await go(".toolkit-section", -220);
  await page.screenshot({ path: ".qa/shot-skills.png" });
  await go("#contact", -200);
  await page.screenshot({ path: ".qa/shot-contact.png" });
  return "ok";
}
