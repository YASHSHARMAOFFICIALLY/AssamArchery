// Drives the built site like a visitor.
// Production: npm run build && npm run check
// Preview:    npm run build:preview && npm run check -- --samples
// Live site:  npm run check -- --live
// Needs Google Chrome installed. Add "--shots <folder>" to save screenshots.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";

const PORT = 3199;
const LIVE = "https://assamarchery.com";
const isLive = process.argv.includes("--live");
const BASE = isLive ? LIVE : `http://localhost:${PORT}`;
const WIDTHS = [360, 390, 480, 768, 992, 1200, 1280, 1360, 1366, 1440, 1920];
const MAX_JS_KB = 200;
// Measured with a published photo, which loads after the content. Without the early request it takes about 4000.
const MAX_LCP_MS = 3500;
const PHONE_NUMBER = /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)/;

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");
const hasSamples = process.argv.includes("--samples");
const shotsFlag = process.argv.indexOf("--shots");
const shotsFolder = shotsFlag > 0 ? process.argv[shotsFlag + 1] : null;

let passed = 0;
let failed = 0;

function check(name, isOk, detail = "") {
  if (isOk) {
    passed++;
    return;
  }
  failed++;
  console.log("FAIL", name, detail);
}

async function startServer() {
  const isTaken = await fetch(BASE).then(() => true, () => false);
  if (isTaken) throw new Error(`Port ${PORT} is already in use`);

  const next = require.resolve("next/dist/bin/next");
  const server = spawn(process.execPath, [next, "start", "-p", String(PORT)], { stdio: "ignore" });
  for (let attempt = 0; attempt < 40; attempt++) {
    const isReady = await fetch(BASE).then((r) => r.ok, () => false);
    if (isReady) return server;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  server.kill();
  throw new Error("Server did not start. Run npm run build first.");
}

/** Opens a tab. Locally there is no worker, so its public answers are given here, still empty. */
async function openPage(browser, options) {
  const page = await browser.newPage(options);
  if (!isLive) {
    const answer = { json: {} };
    await page.route(/\/api\/(content|public-members|results)$/, (route) => route.fulfill(answer));
  }
  return page;
}

async function scrollThrough(page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let top = 0; top < height; top += 450) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(650);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
}

const unlinked = ["/right-to-information", "/annual-accounts", "/safeguarding", "/sanction-orders"];

async function findRoutes(browser) {
  const page = await openPage(browser);
  await page.goto(BASE);
  const hrefs = await page.$$eval('a[href^="/"]', (links) => links.map((a) => a.getAttribute("href")));
  await page.close();
  // The home page does not link to these, so they are listed by hand.
  return [...new Set(["/", "/forgot-password", "/reset-password", "/register/archer", "/register/fan", ...unlinked, ...hrefs])].filter((href) => !href.includes("."));
}

/** Gives the fade-ins time to finish, because a busy computer draws them late. Returns what is still not visible. */
async function waitForFades(page) {
  let fadedOut = [];
  for (let attempt = 0; attempt < 20; attempt++) {
    fadedOut = await page.$$eval("main h2, main table", (parts) => {
      const isFading = (part) => {
        for (let box = part; box; box = box.parentElement) {
          if (box.classList.contains("reveal") && Number(getComputedStyle(box).opacity) < 1) return true;
        }
        return !part.checkVisibility({ opacityProperty: true });
      };
      const shown = parts.filter((part) => part.checkVisibility());
      return shown.filter(isFading).map((part) => part.innerText.slice(0, 40));
    });
    if (fadedOut.length === 0) break;
    await page.waitForTimeout(250);
  }
  return fadedOut;
}

async function checkRoute(browser, route, width) {
  const label = `${route} at ${width}`;
  const page = await openPage(browser, { viewport: { width, height: 900 }, reducedMotion: "reduce" });
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
  });

  await page.goto(BASE + route, { waitUntil: "networkidle", timeout: isLive ? 90_000 : 30_000 });
  await scrollThrough(page);
  check(`${label}: no errors`, problems.length === 0, problems.join(" | "));

  const brokenImages = await page.$$eval("img", (images) => {
    return images.filter((image) => image.complete && image.naturalWidth === 0).map((image) => image.src);
  });
  check(`${label}: images load`, brokenImages.length === 0, brokenImages.join());

  // Content that fades in once stayed invisible on some pages, because its animation never ran.
  const fadedOut = await waitForFades(page);
  check(`${label}: nothing stays faded out`, fadedOut.length === 0, fadedOut.join(" | "));

  const html = await page.content();
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "");
  const phone = text.match(PHONE_NUMBER);
  check(`${label}: no private phone numbers`, !phone, phone?.[0]);
  if (!hasSamples) {
    const sample = text.match(/.{0,30}(?:\bsample\b|placeholder for|example\.org).{0,30}/i);
    check(`${label}: no sample content`, !sample, sample?.[0]);
  }

  await page.addScriptTag({ path: axePath });
  const { violations } = await page.evaluate(() => window.axe.run());
  for (const violation of violations) {
    const targets = violation.nodes.slice(0, 3).map((node) => node.target.join(" "));
    check(`${label}: accessibility ${violation.id}`, false, targets.join(" | "));
  }
  check(`${label}: accessibility audit ran`, true);

  if (shotsFolder) {
    const name = route === "/" ? "home" : route.slice(1);
    await page.screenshot({ path: `${shotsFolder}/${name}-${width}.png`, fullPage: true });
  }
  await page.close();
}

async function checkWidths(browser) {
  for (const width of WIDTHS) {
    const page = await openPage(browser, { viewport: { width, height: 844 } });
    await page.goto(BASE);
    const layout = await page.evaluate(() => {
      const logo = document.querySelector('header a[aria-label$="home"]').getBoundingClientRect();
      const firstItem = document.querySelector("header nav li")?.getBoundingClientRect();
      const isMenuShown = Boolean(firstItem?.width);
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        logoGap: isMenuShown ? firstItem.left - logo.right : null,
      };
    });
    check(`no sideways scroll at ${width}`, layout.overflow <= 0, layout.overflow);
    check(`logo clear of menu at ${width}`, layout.logoGap === null || layout.logoGap >= 8, layout.logoGap);
    await page.close();
  }
}

/** Search engines read these two files. Every address in the sitemap must open. */
async function checkSitemap() {
  const robots = await fetch(`${BASE}/robots.txt`).then((r) => r.text());
  check("robots.txt keeps accounts out and names the sitemap", /Disallow: \/account[^]*Sitemap: .*\/sitemap\.xml/.test(robots), robots);
  const isDataOpen = ["content$", "public-members$", "results$", "files/"].every((path) => robots.includes(`Allow: /api/${path}`));
  check("robots.txt lets Google read the published content", isDataOpen, robots);
  const sitemap = await fetch(`${BASE}/sitemap.xml`).then((r) => r.text());
  const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => new URL(address).pathname);
  check("the sitemap lists the public pages", paths.length > 25 && paths.includes("/about"), paths.length);
  for (const path of paths) {
    const response = await fetch(BASE + path);
    check(`${path} in the sitemap opens`, response.status === 200, response.status);
    check(`${path} may be listed by search engines`, !/name="robots" content="noindex/.test(await response.text()));
  }
  const page = await fetch(`${BASE}/terms`).then((r) => r.text());
  check("a shared page shows its own title", /og:title" content="Terms/.test(page));
  const missing = await fetch(`${BASE}/no-such-page`);
  const missingPage = await missing.text();
  check("an unknown address leads back home", missing.status === 404 && missingPage.includes("Go to the home page"));
  const about = await fetch(`${BASE}/about`);
  const aboutPage = await about.text();
  check("Google may list the site", !about.headers.has("x-robots-tag") && !aboutPage.includes("noindex"));
  check("the sitemap lists the legal pages", ["/fees", "/terms", "/privacy-policy", "/refund-policy"].every((path) => paths.includes(path)));
  check("an approved legal text has no draft notice", !page.includes("has not approved this wording"));
  check("a page names its own address", /rel="canonical" href="[^"]*\/about"/.test(aboutPage));
  const article = await fetch(`${BASE}/article`).then((r) => r.text());
  check("articles do not share one address", !/rel="canonical"|og:url/.test(article));
}

async function checkMobileMenu(browser) {
  const page = await openPage(browser, { viewport: { width: 390, height: 844 } });
  await page.goto(BASE);
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator("summary", { hasText: "Organization" }).click();
  await page.locator("#mobile-menu").getByRole("link", { name: "Office Bearers" }).click();
  await page.waitForURL("**/office-bearers");
  check("mobile menu closes after navigation", (await page.locator("#mobile-menu").count()) === 0);
  await page.close();
}

/** Waits for the result itself, because a busy computer draws animations late. */
function reaches(locator, state) {
  return locator.waitFor({ state, timeout: 5000 }).then(() => true, () => false);
}

async function checkDropdown(page) {
  const button = page.getByRole("button", { name: "Organization" });
  const link = page.getByRole("link", { name: "Coaches", exact: true });

  await button.hover();
  check("dropdown opens on hover", await reaches(link, "visible"));
  // Compares paint order: the ticker's moving text once covered the open menu.
  const layers = await page.evaluate(() => {
    const navbar = document.querySelector("header nav").parentElement.parentElement;
    const ticker = document.querySelector(".marquee-track");
    return { navbar: getComputedStyle(navbar).zIndex, ticker: getComputedStyle(ticker).zIndex };
  });
  check("the menu is painted above the ticker", Number(layers.navbar) > 0 && layers.ticker === "auto", JSON.stringify(layers));
  const ticker = page.getByRole("region", { name: "Latest notices" });
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: "instant" }));
  check("the ticker hides while scrolled", await reaches(ticker, "hidden"));
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  check("the ticker returns at the top", await reaches(ticker, "visible"));
  await page.mouse.move(900, 700);
  check("dropdown closes on leave", await reaches(link, "hidden"));

  await button.focus();
  await page.keyboard.press("Enter");
  check("dropdown opens by keyboard", await reaches(link, "visible"));
  await page.keyboard.press("Escape");
  check("Escape closes dropdown", await reaches(link, "hidden"));
}

async function checkHero(page) {
  const current = page.locator('button[aria-label^="Show slide"][aria-current="true"]');
  const readSlide = async () => Number((await current.getAttribute("aria-label")).replace(/\D/g, ""));
  const slideAfter = (slide) => (slide % 3) + 1;

  // Hovering pauses the slideshow, so the slide cannot change between reading and clicking.
  const nextButton = page.getByRole("button", { name: "Next slide" });
  await nextButton.hover();
  const start = await readSlide();
  await nextButton.click();
  const clicked = await readSlide();
  check("hero next button", clicked === slideAfter(start), `${start} to ${clicked}`);

  await page.mouse.move(5, 5);
  await page.waitForTimeout(7500);
  const advanced = await readSlide();
  check("hero advances alone", advanced === slideAfter(clicked), `${clicked} to ${advanced}`);
}

async function checkFilters(page) {
  await page.getByRole("button", { name: "Forms", exact: true }).click();
  check("document tabs filter", await page.getByText("registration form").first().isVisible());
  await page.getByLabel("Search documents").fill("zzz");
  check("document search empty state", await page.getByText("No documents match").isVisible());

  const rows = page.locator("table tbody tr");
  const before = await rows.first().innerText();
  await page.getByLabel("Division").selectOption("Indian Round");
  check("ranking filter changes rows", (await rows.first().innerText()) !== before);
  const count = await rows.count();
  await page.getByRole("button", { name: /^Points details/ }).first().click();
  check("ranking row expands", (await rows.count()) === count + 1);
}

async function checkColorTokens(page) {
  await page.evaluate(() => {
    const root = document.documentElement.style;
    root.setProperty("--brand-red", "rgb(0, 128, 0)");
    root.setProperty("--primary", "rgb(1, 2, 3)");
    root.setProperty("--navy-900", "rgb(4, 5, 6)");
  });
  await page.waitForTimeout(400);
  const read = (locator, property) => {
    return locator.evaluate((element, name) => getComputedStyle(element)[name], property);
  };
  const button = page.getByRole("link", { name: "Register", exact: true }).first();
  check("red token drives buttons", (await read(button, "backgroundColor")) === "rgb(0, 128, 0)");
  check("primary token drives headings", (await read(page.locator("h2").first(), "color")) === "rgb(1, 2, 3)");
  check("navy token drives footer", (await read(page.locator("footer"), "backgroundColor")) === "rgb(4, 5, 6)");
}

async function checkHomepage(browser) {
  const page = await openPage(browser, { viewport: { width: 1920, height: 960 } });
  await page.goto(BASE, { waitUntil: "networkidle" });
  await checkDropdown(page);
  const isSampleShown = (await page.getByText(/^Sample/).count()) > 0;
  check("build matches the mode being checked", isSampleShown === hasSamples);
  if (hasSamples) {
    await checkHero(page);
    await checkFilters(page);
  }
  await checkColorTokens(page);
  await page.close();
}

async function checkHttps(browser) {
  // Locally, 127.0.0.1 stands in for a public address. Only "localhost" may stay on http.
  const address = isLive ? BASE.replace("https:", "http:") : `http://127.0.0.1:${PORT}`;
  const page = await openPage(browser);
  const encrypted = page.waitForRequest((request) => request.url().startsWith("https:"), { timeout: 10_000 });
  await page.goto(address).catch(() => null);
  check("http visitors are moved to https", await encrypted.then(() => true, () => false));
  await page.close();
}

const SPEED_PHOTO = "/images/hero/login-bg.webp";

/** The largest thing on the live home page is a published photo, so the speed is measured with one. */
async function publishOnePhoto(page) {
  const slide = { id: "1", headline: "A published slide", image: SPEED_PHOTO };
  await page.route("**/api/content", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.fulfill({ json: { slide: [slide] }, headers: { "Cache-Control": "public, max-age=60" } });
  });
}

// A mid-range phone on slow 4G: 1.6 Mbps, 150 ms delay, 4x slower processor.
async function checkSpeed(browser) {
  const page = await openPage(browser, { viewport: { width: 390, height: 844 } });
  if (!hasSamples) await publishOnePhoto(page);
  const devtools = await page.context().newCDPSession(page);
  let jsBytes = 0;
  const scripts = new Set();
  devtools.on("Network.responseReceived", (event) => {
    if (event.type === "Script") scripts.add(event.requestId);
  });
  devtools.on("Network.loadingFinished", (event) => {
    if (scripts.has(event.requestId)) jsBytes += event.encodedDataLength;
  });
  await devtools.send("Network.enable");
  await devtools.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: 200_000,
    // No limit: with one, Chrome sometimes never finishes loading the page.
    uploadThroughput: -1,
  });
  await devtools.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript(() => {
    window.vitals = { lcp: 0, cls: 0 };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.vitals.lcp = entry.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.vitals.cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForTimeout(3000);

  const { lcp, cls } = await page.evaluate(() => window.vitals);
  if (!hasSamples) {
    const isPhotoEarly = await page.evaluate((path) => {
      const [photo] = performance.getEntriesByType("resource").filter(({ name }) => name.endsWith(path));
      const [{ domInteractive }] = performance.getEntriesByType("navigation");
      return Boolean(photo) && photo.startTime < domInteractive + 600;
    }, SPEED_PHOTO);
    check("the first photo does not wait for the page's code", isPhotoEarly);
  }
  const jsKb = Math.round(jsBytes / 1024);
  console.log(`Speed: main content ${Math.round(lcp)} ms, layout shift ${cls.toFixed(3)}, JavaScript ${jsKb} KB`);
  check(`main content under ${MAX_LCP_MS} ms`, lcp > 0 && lcp <= MAX_LCP_MS, lcp);
  check("layout is stable", cls <= 0.1, cls);
  check(`JavaScript under ${MAX_JS_KB} KB`, jsKb > 0 && jsKb < MAX_JS_KB, jsKb);
  await page.close();
}

const server = isLive ? null : await startServer();
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  // Speed runs alone, so other tabs do not distort the numbers. Not measured on the live
  // site, where it would show the speed of this computer's internet.
  if (!isLive) await checkSpeed(browser);
  const routes = await findRoutes(browser);
  console.log(`Checking ${routes.length} pages`);
  const missing = await fetch(`${BASE}/no-such-page`);
  check("unknown address is 404", missing.status === 404, missing.status);

  const jobs = routes.flatMap((route) => [390, 1440].map((width) => () => checkRoute(browser, route, width)));
  jobs.push(checkSitemap, () => checkWidths(browser), () => checkMobileMenu(browser), () => checkHomepage(browser), () => checkHttps(browser));
  async function worker() {
    while (jobs.length > 0) await jobs.pop()();
  }
  // Fewer tabs on the live site, so a slow connection does not cause timeouts.
  const tabs = isLive ? [1, 2] : [1, 2, 3, 4, 5];
  await Promise.all(tabs.map(worker));
} catch (error) {
  check("script finished", false, error.message);
} finally {
  await browser.close();
  server?.kill();
}
console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed > 0 ? 1 : 0;
