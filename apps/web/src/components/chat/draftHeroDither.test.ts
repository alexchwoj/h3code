import { describe, expect, it } from "vite-plus/test";

import { applyLightBand, coverSourceRect, ditherPixels, revealPixels } from "./draftHeroDither";

describe("coverSourceRect", () => {
  it("crops the sides of a wide source for a tall target, centered", () => {
    expect(coverSourceRect(1920, 1080, 300, 600)).toEqual({
      x: 690,
      y: 0,
      width: 540,
      height: 1080,
    });
  });

  it("crops the top and bottom for a wider target, centered", () => {
    const rect = coverSourceRect(1920, 1080, 1000, 200);
    expect(rect.width).toBeCloseTo(1920);
    expect(rect.height).toBeCloseTo(384);
    expect(rect.y).toBeCloseTo(348);
  });
});

describe("ditherPixels", () => {
  it("snaps every channel to a level and makes every pixel opaque", () => {
    const pixels = new Uint8ClampedArray(16 * 16 * 4);
    for (let index = 0; index < pixels.length; index += 1) pixels[index] = (index * 37) % 256;
    ditherPixels(pixels, 16, 4);
    for (let index = 0; index < pixels.length; index += 4) {
      for (const value of pixels.subarray(index, index + 3))
        expect([0, 85, 170, 255]).toContain(value);
      expect(pixels[index + 3]).toBe(255);
    }
  });

  it("keeps a flat mid-gray's average while mixing neighbouring levels", () => {
    const size = 8;
    const pixels = new Uint8ClampedArray(size * size * 4).fill(128);
    ditherPixels(pixels, size, 2);
    const reds = Array.from({ length: size * size }, (_, pixel) => pixels[pixel * 4]!);
    expect(new Set(reds)).toEqual(new Set([0, 255]));
    const average = reds.reduce((sum, value) => sum + value, 0) / reds.length;
    expect(average).toBeGreaterThan(110);
    expect(average).toBeLessThan(146);
  });
});

describe("applyLightBand", () => {
  it("lifts pixels on the band and leaves the far corner alone", () => {
    const size = 32;
    const pixels = new Uint8ClampedArray(size * size * 4).fill(100);
    expect(applyLightBand(pixels, size, 0, 40)).toBe(true);
    expect(pixels[0]).toBeGreaterThan(130);
    expect(pixels[(size * size - 1) * 4]).toBe(100);
  });

  it("reports a band past the image so the frame can be skipped", () => {
    const pixels = new Uint8ClampedArray(8 * 8 * 4).fill(100);
    expect(applyLightBand(pixels, 8, 2, 40)).toBe(false);
    expect(pixels.every((value) => value === 100)).toBe(true);
  });
});

describe("revealPixels", () => {
  const visible = (progress: number) => {
    const pixels = new Uint8ClampedArray(16 * 16 * 4).fill(255);
    revealPixels(pixels, 16, progress);
    return Array.from({ length: 256 }, (_, pixel) => pixels[pixel * 4 + 3] === 255);
  };

  it("hides everything before it starts and nothing once it ends", () => {
    expect(visible(0).some(Boolean)).toBe(false);
    expect(visible(1.01).every(Boolean)).toBe(true);
  });

  it("opens the top rows before the bottom ones", () => {
    const halfway = visible(0.5);
    const top = halfway.slice(0, 64).filter(Boolean).length;
    const bottom = halfway.slice(192).filter(Boolean).length;
    expect(top).toBeGreaterThan(bottom);
  });
});
