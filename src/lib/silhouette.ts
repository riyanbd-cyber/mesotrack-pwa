/** Body outlines to stand inside, drawn in a 300 by 400 box: the same shape as every check-in picture. */
type Point = [x: number, y: number];

/** A smooth closed line through the points. */
function smooth(points: Point[]): string {
  const at = (i: number) => points[(i + points.length) % points.length];
  const n = (v: number) => Math.round(v * 10) / 10;
  const curves = points.map((_, i) => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (d[0] - b[0]) / 6)} ${n(c[1] - (d[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  });
  return `M${points[0].join(" ")}${curves.join("")}Z`;
}

/** Half of the body, from the top of the head to between the legs, as distances from the middle. */
const HALF: Point[] = [
  [8.5, 22.5], [15.5, 33], [16.5, 46], [12, 60], [9, 67], [10, 77], [24, 84], [39, 90], [45, 104], [48, 125], [52, 148], [59, 172],
  [64, 196], [68, 210], [67, 222], [61, 224], [57, 212], [54, 196], [46, 174], [40, 151], [36, 128], [33.5, 118], [32, 135], [28, 160], [31, 182],
  [36, 204], [37, 228], [34, 256], [29, 284], [31, 308], [28, 334], [21, 360], [24, 372], [31, 380], [22, 384], [12, 381], [10, 364],
  [10, 336], [9, 308], [10, 284], [7, 254], [4, 228],
];
const FRONT = smooth([
  [150, 19.5],
  ...HALF.map(([x, y]): Point => [150 + x, y]),
  [150, 214],
  ...[...HALF].reverse().map(([x, y]): Point => [150 - x, y]),
]);

/** Turned so the face looks to the right of the picture. */
const PROFILE: Point[] = [
  [152, 20], [164, 26], [168, 38], [172, 48], [168, 53], [167, 62], [158, 67], [158, 76], [168, 92], [174, 110], [170, 132], [167, 158],
  [167, 184], [169, 212], [170, 240], [166, 268], [163, 288], [160, 314], [156, 342], [156, 362], [166, 371], [182, 377], [182, 384], [158, 384],
  [139, 383], [137, 374], [142, 360], [139, 336], [133, 312], [140, 286], [135, 258], [128, 232], [125, 208], [129, 186], [138, 164], [133, 138],
  [126, 114], [129, 94], [140, 80], [141, 68], [134, 56], [132, 40], [139, 26],
];
const ARM: Point[] = [
  [146, 92], [155, 101], [156, 124], [154, 148], [159, 172], [163, 194], [165, 210], [159, 218], [153, 208], [150, 190], [144, 168], [140, 146], [138, 120], [138, 101],
];

export const SIDES = ["front", "right", "back", "left"] as const;
export type Side = (typeof SIDES)[number];
export const SIDE_NAME: Record<Side, string> = { front: "Front", right: "Right side", back: "Back", left: "Left side" };

/** With their right side to the camera, a person looks towards the right of the picture. */
export const facesLeft = (side: Side) => side === "left";
export const outline = (side: Side) => (side === "front" || side === "back" ? { body: FRONT } : { body: smooth(PROFILE), arm: smooth(ARM) });
