export const SHARE_ATTRIBUTION = "world-countries (ODbL 1.0) · Natural Earth · OpenFreeMap · OpenMapTiles · OpenStreetMap · Marine Regions (CC BY 4.0)";

function linesFor(context, text, width) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  return [...lines, line];
}

export async function createShareImage(mapImageUrl, summary) {
  const image = new Image();
  image.src = mapImageUrl;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  const mapHeight = Math.round(canvas.width * image.naturalHeight / image.naturalWidth);
  const headerHeight = 120;
  canvas.height = headerHeight + mapHeight + 112;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image export is unavailable in this browser.");
  context.fillStyle = "#f8f4e8";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#363533";
  context.font = "600 30px system-ui, sans-serif";
  linesFor(context, summary, canvas.width - 96).forEach((line, index) => context.fillText(line, 48, 48 + index * 36));
  context.drawImage(image, 0, headerHeight, canvas.width, mapHeight);
  context.font = "800 30px system-ui, sans-serif";
  context.fillStyle = "#276944";
  context.fillText("CPBR", 40, canvas.height - 66);
  context.fillStyle = "#363533";
  context.fillText("ATLAS", 132, canvas.height - 66);
  context.font = "16px system-ui, sans-serif";
  context.fillStyle = "#56554e";
  linesFor(context, SHARE_ATTRIBUTION, canvas.width - 80).forEach((line, index) => context.fillText(line, 40, canvas.height - 32 + index * 20));
  return canvas.toDataURL("image/png");
}
