#!/usr/bin/env node
// @effect-diagnostics nodeBuiltinImport:off globalConsole:off - A one-shot asset export; synchronous Node APIs keep it small.
// Renders the "h3" mark into every tracked icon. `--check` fails when a file has drifted.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { BRAND_ASSET_PATHS, DEVELOPMENT_PUBLIC_ICON_OVERRIDES } from "./lib/brand-assets.ts";
import {
  HYAXE_DARK,
  HYAXE_RED,
  HYAXE_WHITE,
  markPath,
  PALETTES,
  renderIcon,
  renderSilhouette,
} from "./lib/brand-mark.ts";
import { encodePngIco, WINDOWS_ICON_SIZES } from "./lib/icon-export.ts";

const BRANDS = [
  { brand: "production", directory: "prod", suffix: "prod" },
  { brand: "nightly", directory: "nightly", suffix: "nightly" },
  { brand: "development", directory: "dev", suffix: "dev" },
] as const;

/** Corner radius of a rounded tile, as a fraction of its side. */
const CORNER = 0.27;

const hex = (color: ReadonlyArray<number>) =>
  `#${color.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;

/** A vector approximation of the glass icon, for places that need an SVG. */
function vectorTile() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="H3">
  <title>H3</title>
  <defs>
    <radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(64 141) scale(95 100)">
      <stop stop-color="#f0807c"/>
      <stop offset=".32" stop-color="${hex(HYAXE_RED)}"/>
      <stop offset="1" stop-color="${hex(HYAXE_RED)}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">
      <stop offset=".4" stop-color="${hex(HYAXE_WHITE)}"/>
      <stop offset="1" stop-color="#ec9a95"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="${128 * CORNER}" fill="${hex(HYAXE_DARK)}"/>
  <rect width="128" height="128" rx="${128 * CORNER}" fill="url(#glow)"/>
  <path fill="url(#glass)" stroke="#fff" stroke-opacity=".7" stroke-width=".5" d="${markPath(84, 22, 36.08)}"/>
</svg>
`;
}

function outputs(): ReadonlyMap<string, string | Buffer> {
  const files = new Map<string, string | Buffer>();
  const paths = BRAND_ASSET_PATHS;
  const android = "apps/mobile/assets";

  for (const { brand, directory, suffix } of BRANDS) {
    const palette = PALETTES[brand];
    const tile = (size: number) => renderIcon({ size, palette, radius: Math.round(size * CORNER) });
    const ico = () =>
      Buffer.from(encodePngIco(WINDOWS_ICON_SIZES.map((size) => ({ size, contents: tile(size) }))));

    const square = renderIcon({ size: 1024, palette });
    files.set(paths[`${brand}IosIconPng`], square);
    files.set(
      brand === "development" ? paths.developmentUniversalIconPng : paths[`${brand}LinuxIconPng`],
      tile(1024),
    );
    // macOS keeps a 100 px transparent margin around an 824 px tile.
    files.set(
      brand === "development" ? paths.developmentDesktopIconPng : paths[`${brand}MacIconPng`],
      renderIcon({ size: 1024, palette, inset: 100, radius: Math.round(824 * CORNER) }),
    );
    files.set(paths[`${brand}WebAppleTouchIconPng`], tile(180));
    files.set(paths[`${brand}WebIcon192Png`], tile(192));
    files.set(paths[`${brand}WebIcon512Png`], tile(512));
    files.set(paths[`${brand}WebFavicon16Png`], tile(16));
    files.set(paths[`${brand}WebFavicon32Png`], tile(32));
    const icon = ico();
    files.set(paths[`${brand}WebFaviconIco`], icon);
    files.set(paths[`${brand}WindowsIconIco`], icon);

    // Icon Composer adds its own glass to the mark over the rendered backdrop on iOS.
    const project = `assets/${directory}/app-icon.icon`;
    files.set(
      `${project}/Assets/backdrop.png`,
      renderIcon({ size: 1024, palette, layers: "backdrop" }),
    );
    files.set(
      `${project}/Assets/text.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <path fill="${hex(palette.ink)}" d="${markPath(84, 22, 36.08)}"/>
</svg>
`,
    );
    files.set(
      `${project}/icon.json`,
      `{
  "fill": {
    "solid": "srgb:${palette.base.map((value) => (value / 255).toFixed(5)).join(",")},1.00000"
  },
  "groups": [
    {
      "layers": [
        {
          "glass": true,
          "image-name": "text.svg",
          "name": "Text",
          "position": {
            "scale": 8,
            "translation-in-points": [0, 0]
          }
        }
      ],
      "shadow": {
        "kind": "neutral",
        "opacity": 0.5
      },
      "translucency": {
        "enabled": true,
        "value": 0.4
      }
    },
    {
      "layers": [
        {
          "glass": false,
          "image-name": "backdrop.png",
          "name": "Backdrop",
          "position": {
            "scale": 1,
            "translation-in-points": [0, 0]
          }
        }
      ]
    }
  ],
  "supported-platforms": {
    "circles": ["watchOS"],
    "squares": "shared"
  }
}
`,
    );

    // Android shows the middle 72 of a 108 dp canvas, so the icon's square is that region.
    const adaptive = { size: 432, palette, inset: 72 } as const;
    files.set(
      `${android}/android-icon-foreground-${suffix}.png`,
      renderIcon({ ...adaptive, layers: "mark" }),
    );
    files.set(
      `${android}/android-icon-background-${suffix}.png`,
      renderIcon({ ...adaptive, layers: "backdrop", bleed: true }),
    );
    // A disc inside the splash mask, so the mark shows on light and dark splash screens.
    files.set(
      `${android}/android-splash-icon-${suffix}.png`,
      renderIcon({ size: 1152, palette, inset: 192, radius: 384, scale: 0.62 }),
    );
  }

  const production = new Map(
    [
      ["favicon.ico", paths.productionWebFaviconIco],
      ["favicon-16x16.png", paths.productionWebFavicon16Png],
      ["favicon-32x32.png", paths.productionWebFavicon32Png],
      ["apple-touch-icon.png", paths.productionWebAppleTouchIconPng],
    ].map(([name, source]) => [name!, files.get(source!)!]),
  );
  for (const [name, contents] of production) files.set(`apps/marketing/public/${name}`, contents);
  for (const { sourceRelativePath, targetRelativePath } of DEVELOPMENT_PUBLIC_ICON_OVERRIDES) {
    files.set(targetRelativePath, files.get(sourceRelativePath)!);
  }

  files.set(`${android}/android-icon-mark.png`, renderSilhouette(432, 0.42, [255, 255, 255]));
  files.set(
    `${android}/android-notification-icon.png`,
    renderSilhouette(96, 0.84, [255, 255, 255]),
  );

  files.set(
    "assets/brand/h3.svg",
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1074 714" role="img" aria-label="H3">
  <title>H3</title>
  <path fill="${hex(HYAXE_WHITE)}" d="${markPath(1074, 0, 0)}"/>
</svg>
`,
  );
  files.set("assets/brand/h3-icon.svg", vectorTile());
  files.set("assets/prod/logo.svg", vectorTile());
  return files;
}

const root = NodePath.resolve(import.meta.dirname, "..");
// oxlint-disable-next-line h3code/no-global-process-runtime -- standalone script with one flag.
const check = process.argv.includes("--check");
const drifted: Array<string> = [];

for (const [path, contents] of outputs()) {
  const target = NodePath.join(root, path);
  const next = Buffer.from(contents);
  if (NodeFS.existsSync(target) && NodeFS.readFileSync(target).equals(next)) continue;
  drifted.push(path);
  if (!check) {
    NodeFS.mkdirSync(NodePath.dirname(target), { recursive: true });
    NodeFS.writeFileSync(target, next);
  }
}

if (check && drifted.length > 0) {
  console.error(
    `Icons differ from their source. Run \`vp run icons:export\`:\n${drifted.join("\n")}`,
  );
  process.exitCode = 1;
} else {
  console.log(check ? "Icons match their source." : `Wrote ${drifted.length} files.`);
}
