// 8×8 Bayer matrix; `bayerThreshold` normalizes it to (0, 1).
const BAYER_8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28,
  52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7,
  39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
];

export interface SourceRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The part of a source image that fills a target of this aspect ratio, cropped from the center. */
export function coverSourceRect(
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): SourceRect {
  const scale = Math.max(targetWidth / sourceWidth, targetHeight / sourceHeight);
  const width = Math.min(sourceWidth, targetWidth / scale);
  const height = Math.min(sourceHeight, targetHeight / scale);
  return { x: (sourceWidth - width) / 2, y: (sourceHeight - height) / 2, width, height };
}

/** Ordered dithering in place: each channel snaps to `levels` steps, the matrix decides which way; output is opaque. */
export function ditherPixels(pixels: Uint8ClampedArray, width: number, levels: number): void {
  const steps = levels - 1;
  const stepSize = 255 / steps;
  for (let index = 0; index < pixels.length; index += 4) {
    const threshold = bayerThreshold(index / 4, width) - 0.5;
    for (let channel = 0; channel < 3; channel += 1) {
      const value = pixels[index + channel]! / stepSize + threshold;
      pixels[index + channel] = Math.min(steps, Math.max(0, Math.round(value))) * stepSize;
    }
    pixels[index + 3] = 255;
  }
}

function bayerThreshold(pixel: number, width: number): number {
  return (BAYER_8[((pixel / width) & 7) * 8 + ((pixel % width) & 7)]! + 0.5) / 64;
}

/**
 * Brightens a soft diagonal band centered at `position` (0 = top-left corner, 1 = bottom-right).
 * Returns false when the band misses the image, so callers can skip repainting.
 */
export function applyLightBand(
  pixels: Uint8ClampedArray,
  width: number,
  position: number,
  amount: number,
): boolean {
  const height = pixels.length / 4 / width;
  const span = width + height;
  const halfWidth = 0.12;
  if (position < -halfWidth * 2 || position > 1 + halfWidth * 2) return false;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const distance = ((x + y) / span - position) / halfWidth;
      if (distance < -2 || distance > 2) continue;
      const lift = amount * Math.exp(-distance * distance);
      const index = (y * width + x) * 4;
      pixels[index] = pixels[index]! + lift;
      pixels[index + 1] = pixels[index + 1]! + lift;
      pixels[index + 2] = pixels[index + 2]! + lift * 0.8;
    }
  }
  return true;
}

/**
 * Hides cells not yet revealed at `progress` (0–1): rows open top to bottom, each one dissolving
 * in Bayer order so the edge is dithered too.
 */
export function revealPixels(pixels: Uint8ClampedArray, width: number, progress: number): void {
  const height = pixels.length / 4 / width;
  const sweep = 0.55;
  for (let index = 0; index < pixels.length; index += 4) {
    const pixel = index / 4;
    const row = Math.floor(pixel / width) / Math.max(1, height - 1);
    const order = row * sweep + bayerThreshold(pixel, width) * (1 - sweep);
    if (order > progress) pixels[index + 3] = 0;
  }
}
