import sharp from "sharp";

const SCAN_MARGIN = { background: "#ffffff", threshold: 40 };
const MAT_SIZE = { width: 1800, height: 1174 };
const DENOISE_WINDOW = 3;
const SHARPEN = { sigma: 1.2, m1: 0.5, m2: 2 };
const JPEG_QUALITY = 92;

async function croppedToMat(scan) {
  return sharp(scan).rotate().trim(SCAN_MARGIN).toBuffer();
}

export async function cleanedMat(scan) {
  return sharp(await croppedToMat(scan))
    .resize(MAT_SIZE.width, MAT_SIZE.height, { fit: "fill", kernel: "lanczos3" })
    .median(DENOISE_WINDOW)
    .sharpen(SHARPEN)
    .jpeg({ quality: JPEG_QUALITY })
    .toBuffer();
}
