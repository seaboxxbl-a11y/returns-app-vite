import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { PNG } from "pngjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "..", "public");

const BLUE = { r: 37, g: 99, b: 235, a: 255 };

function writeSolidPng(size, fileName) {
  const png = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (size * y + x) << 2;
      png.data[idx] = BLUE.r;
      png.data[idx + 1] = BLUE.g;
      png.data[idx + 2] = BLUE.b;
      png.data[idx + 3] = BLUE.a;
    }
  }
  const buf = PNG.sync.write(png);
  fs.writeFileSync(path.join(publicDir, fileName), buf);
}

writeSolidPng(180, "icon-180.png");
writeSolidPng(192, "icon-192.png");
writeSolidPng(512, "icon-512.png");
console.log("Wrote icon-180.png, icon-192.png, icon-512.png to public/");
