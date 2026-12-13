import { chromium } from "playwright";

export const viewports = [
  { name: "phone", width: 390, height: 844, hasTouch: true },
  { name: "desktop", width: 1440, height: 1000, hasTouch: false },
];

export function launchBrowser(options = {}) {
  const executablePath = process.env.BAKEHOUSE_CHROMIUM;
  return chromium.launch({ ...options, ...(executablePath ? { executablePath } : {}) });
}

export async function openPage(browser, { width, height, hasTouch }) {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch,
    reducedMotion: "reduce",
    timezoneId: "Pacific/Auckland",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);

  await page.clock.setFixedTime(new Date("2026-12-12T22:00:00Z"));
  return page;
}
