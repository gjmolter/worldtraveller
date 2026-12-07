import { readFile, writeFile, copyFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import countries from "world-countries";
import simplify from "@turf/simplify";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "node_modules/world-countries");
const features = [];
const supplements = JSON.parse(await readFile(resolve(root, "data/country-outline-supplements.json"), "utf8"));

function roundCoordinates(coordinates) {
  return typeof coordinates[0] === "number"
    ? coordinates.map(value => Math.round(value * 100000) / 100000)
    : coordinates.map(roundCoordinates);
}

for (const country of countries) {
  const data = JSON.parse(await readFile(resolve(source, `data/${country.cca3.toLowerCase()}.geo.json`), "utf8"));
  for (const feature of data.features) {
    const id = country.cca2.toUpperCase();
    const outline = feature.geometry ? feature : supplements.features[id];
    if (!outline?.geometry) throw new Error(`Missing country outline: ${id}`);
    const geometry = simplify(outline, { tolerance: 0.005, highQuality: true }).geometry;
    features.push({
      type: "Feature",
      id,
      properties: { iso_a2: id, level: 0, name: country.name.common },
      geometry: { ...geometry, coordinates: roundCoordinates(geometry.coordinates) },
    });
  }
}

await writeFile(resolve(root, "public/data/country-outlines.geojson"), JSON.stringify({ type: "FeatureCollection", features }) + "\n");
await copyFile(resolve(source, "LICENSE"), resolve(root, "public/data/country-outlines.LICENSE.txt"));
await writeFile(resolve(root, "public/data/country-outlines.NOTICE.txt"), "Country outlines derived from world-countries 5.1.0 (mledoze/countries), licensed under ODbL 1.0.\nSource: https://github.com/mledoze/countries/tree/v5.1.0/data\nKosovo's missing outline is supplemented with Natural Earth public-domain data; source URL and hash are recorded in data/country-outline-supplements.json.\nThe derived GeoJSON is distributed under ODbL 1.0. Rebuild with npm run build:countries.\n");
console.log(`Wrote ${features.length} country outlines from the installed world-countries dataset.`);
