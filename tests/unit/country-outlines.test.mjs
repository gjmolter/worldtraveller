import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import countries from "world-countries";

test("local country outlines cover every country ID, including Kosovo and small territories", async () => {
  const data = JSON.parse(await readFile(new URL("../../public/data/country-outlines.geojson", import.meta.url), "utf8"));
  const ids = new Set(data.features.map(feature => feature.properties.iso_a2));
  assert.equal(ids.size, countries.length);
  for (const country of countries) assert.ok(ids.has(country.cca2), `Missing outline: ${country.cca2}`);
  for (const feature of data.features) {
    assert.equal(feature.id, feature.properties.iso_a2);
    assert.equal(feature.properties.level, 0);
    assert.ok(["Polygon", "MultiPolygon"].includes(feature.geometry.type));
    const polygons = feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    assert.ok(polygons.length);
    for (const polygon of polygons) {
      for (const ring of polygon) {
        assert.ok(ring.length >= 4, `${feature.id}: invalid ring`);
        assert.deepEqual(ring[0], ring.at(-1));
        for (const [longitude, latitude] of ring) {
          assert.ok(Number.isFinite(longitude) && longitude >= -180 && longitude <= 180);
          assert.ok(Number.isFinite(latitude) && latitude >= -90 && latitude <= 90);
        }
      }
    }
  }
});
