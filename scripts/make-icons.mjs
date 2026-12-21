// Generates the app icons (a ₵ on cedi green) into public/. Run: node scripts/make-icons.mjs
import sharp from "sharp";

const GREEN = "#116149";
const GOLD = "#e0a526";

// The ₵ is drawn as shapes (an open C plus a vertical bar) so no system font is needed.
// Everything sits inside the central 80% so the icon also works as a maskable icon.
function svg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${GREEN}"/>
  <g transform="translate(14 0)">
  <path d="M 333.1 164.1 A 120 120 0 1 0 333.1 347.9" fill="none" stroke="${GOLD}" stroke-width="46" stroke-linecap="round"/>
  <line x1="256" y1="108" x2="256" y2="404" stroke="#ffffff" stroke-width="26" stroke-linecap="round"/>
  </g>
</svg>`;
}

const out = [
  ["public/icon-192.png", 192],
  ["public/icon-512.png", 512],
  ["public/apple-touch-icon.png", 180],
];
for (const [file, size] of out) {
  await sharp(Buffer.from(svg(size))).png().toFile(file);
  console.log("wrote", file);
}
