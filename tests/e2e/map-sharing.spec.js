import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
  test(`map and PNG sharing work at ${viewport.width}px`, async ({ page, context }, testInfo) => {
    await page.setViewportSize(viewport);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const failedMapRequests = [];
    const missingPatternWarnings = [];
    page.on("console", message => {
      if (/visit-pattern-.*could not be loaded/.test(message.text())) missingPatternWarnings.push(message.text());
    });
    page.on("response", response => {
      if (response.status() >= 400 && /country-outlines|maptiler/.test(response.url())) failedMapRequests.push(response.status());
    });
    await page.goto("/");
    await page.waitForFunction(() => {
      const map = window.__CPBR_ATLAS_MAP__;
      return map?.getSource("country-outlines") && map.isSourceLoaded("country-outlines");
    }, null, { timeout: 30000 });
    expect(await page.evaluate(() => window.__CPBR_ATLAS_MAP__.queryRenderedFeatures(
      window.__CPBR_ATLAS_MAP__.project([-53, -11]), { layers: ["country-fill"] },
    ).some(feature => feature.properties.iso_a2 === "BR"))).toBe(true);
    const search = page.getByRole("combobox", { name: "Add place" });
    for (const [visitType, place] of [["Passed through", "United States"], ["Lived", "Canada"]]) {
      await page.getByRole("radio", { name: visitType, exact: true }).click();
      await search.fill(place);
      await page.getByRole("option", { name: place, exact: true }).click();
    }
    await page.getByRole("radio", { name: "Visited", exact: true }).click();
    await search.fill("Brazil");
    await page.getByRole("option", { name: "Brazil", exact: true }).click();
    await page.evaluate(() => window.__CPBR_ATLAS_MAP__.jumpTo({ center: [-50, -15], zoom: 3 }));
    await page.waitForFunction(() => !window.__CPBR_ATLAS_MAP__.isMoving());
    const before = await page.evaluate(() => ({ center: window.__CPBR_ATLAS_MAP__.getCenter().toArray(), zoom: window.__CPBR_ATLAS_MAP__.getZoom() }));
    await page.getByRole("button", { name: "Share your travel map" }).click();
    const dialog = page.getByRole("dialog", { name: "Share your travel map" });
    const image = dialog.getByAltText("Your travel map");
    await expect(image).toBeVisible({ timeout: 30000 });
    await image.evaluate(element => element.decode());
    expect(await page.evaluate(() => ({ center: window.__CPBR_ATLAS_MAP__.getCenter().toArray(), zoom: window.__CPBR_ATLAS_MAP__.getZoom() }))).toEqual(before);
    const bounds = await dialog.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1);
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    expect((await dialog.getByRole("textbox", { name: "Shareable map link" }).boundingBox()).height).toBeLessThan(60);
    await dialog.getByRole("button", { name: "Copy link", exact: true }).click();
    await expect(dialog.getByRole("button", { name: "Copied", exact: true })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await dialog.getByRole("textbox", { name: "Shareable map link" }).inputValue());
    const downloadPromise = page.waitForEvent("download");
    await dialog.getByRole("link", { name: "Download image" }).click();
    const download = await downloadPromise;
    const file = testInfo.outputPath("travel-map.png");
    await download.saveAs(file);
    const png = await readFile(file);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(1600);
    expect(png.readUInt32BE(20)).toBe(1132);
    const greenPixels = await image.evaluate(element => {
      const canvas = document.createElement("canvas");
      canvas.width = element.naturalWidth; canvas.height = element.naturalHeight;
      const context = canvas.getContext("2d"); context.drawImage(element, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 1] > pixels[i] * 1.5 && pixels[i + 1] > pixels[i + 2] * 1.2) count++;
      return count;
    });
    expect(greenPixels).toBeGreaterThan(5000);
    await page.screenshot({ path: testInfo.outputPath("share-dialog.png") });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Share your travel map" })).toBeFocused();
    expect(failedMapRequests).toEqual([]);
    expect(missingPatternWarnings).toEqual([]);
  });
}

test("sharing immediately after reload waits for restored country colors", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("combobox", { name: "Add place" });
  await search.fill("Brazil");
  await page.getByRole("option", { name: "Brazil", exact: true }).click();
  await expect.poll(() => page.evaluate(() =>
    JSON.parse(localStorage.getItem("cpbr-atlas:state"))?.travel?.countries,
  )).toContain("br");
  let resumeStyle;
  const styleGate = new Promise(resolve => { resumeStyle = resolve; });
  await page.route("https://tiles.openfreemap.org/styles/positron", async route => {
    await styleGate;
    await route.continue();
  });
  try {
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Remove Brazil — Visited/ }).waitFor();
    await page.getByRole("button", { name: "Share your travel map" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Preparing your map" })).toBeVisible();
  } finally {
    resumeStyle();
  }
  const image = page.getByAltText("Your travel map");
  await expect(image).toBeVisible({ timeout: 30000 });
  await image.evaluate(element => element.decode());
  const greenPixels = await image.evaluate(element => {
    const canvas = document.createElement("canvas");
    canvas.width = element.naturalWidth; canvas.height = element.naturalHeight;
    const context = canvas.getContext("2d"); context.drawImage(element, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 1] > pixels[i] * 1.5 && pixels[i + 1] > pixels[i + 2] * 1.2) count++;
    return count;
  });
  expect(greenPixels).toBeGreaterThan(5000);
});
