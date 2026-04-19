/**
 * Build PWA icons from public/icons/seaboxx-logo-source.png (Seaboxx branded logo).
 * - Trims outer uniform border (thick black frame) when possible.
 * - White #ffffff canvas (no generic shapes; real logo only).
 * - Launcher icons: tighter padding so logo reads well on home screen.
 * - Maskable: ~23% padding for Android safe area (logo never touches edges).
 *
 * Run: npm run generate:pwa-icons
 */
const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const sourcePath = path.join(root, "public", "icons", "seaboxx-logo-source.png");
const outDir = path.join(root, "public", "icons");

/** RGBA white — matches brand-friendly light background (option a). */
const BG = { r: 255, g: 255, b: 255, alpha: 1 };

/**
 * Trim same-colored edge pixels (removes heavy outer frame when it matches corners).
 * Falls back to original if trim shrinks too aggressively.
 */
async function prepareLogoBuffer() {
  const original = await sharp(sourcePath).ensureAlpha().toBuffer();
  const om = await sharp(original).metadata();
  const trimmed = await sharp(original)
    .trim({ threshold: 30 })
    .png()
    .toBuffer();
  const tm = await sharp(trimmed).metadata();
  if (
    !tm.width ||
    !om.width ||
    tm.width < om.width * 0.45 ||
    tm.height < om.height * 0.45
  ) {
    return original;
  }
  return trimmed;
}

async function writeIcon(sourceBuf, size, paddingFraction, filename) {
  const pad = Math.round(size * paddingFraction);
  const inner = Math.max(1, size - 2 * pad);

  const resized = await sharp(sourceBuf)
    .resize(inner, inner, { fit: "inside", withoutEnlargement: false })
    .ensureAlpha()
    .toBuffer();

  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: BG,
    },
  })
    .composite([{ input: resized, gravity: "center" }])
    .png()
    .toFile(path.join(outDir, filename));
}

async function main() {
  if (!fs.existsSync(sourcePath)) {
    console.error("Missing:", sourcePath);
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });

  const prepared = await prepareLogoBuffer();

  // Slightly larger mark on launcher: ~8% inset (was 6%); still clear margin.
  await writeIcon(prepared, 192, 0.08, "icon-192.png");
  await writeIcon(prepared, 512, 0.08, "icon-512.png");
  // Maskable: ~23% padding each side → logo in central ~54% (safe for crops)
  await writeIcon(prepared, 512, 0.23, "icon-512-maskable.png");

  console.log(
    "Wrote icon-192.png, icon-512.png, icon-512-maskable.png (branded Seaboxx, white bg)"
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
