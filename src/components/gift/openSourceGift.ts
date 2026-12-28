/*
 * Gift box model — adapted from NoelGreetings by Acrelate (MIT License).
 * Copyright (c) 2026 Acrelate
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 *
 * Source: https://github.com/Acrelate/NoelGreetings (src/gift.js, src/lib.js)
 * Adaptations for this site:
 *   - typed in TypeScript
 *   - sheen colors bound to this site's palette instead of their theme module
 *   - bevel/wall thickness scales with box width (their values are exact at w=1)
 *   - floor size derived from wall thickness instead of a hardcoded constant
 *   - no palettes, dissolve shader, or scene timeline (site supplies those)
 */

import * as THREE from "three";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const X = V(1, 0, 0),
  Y = V(0, 1, 0),
  Z = V(0, 0, 1);

type Pt2 = [number, number];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/* ————— geometry helpers (from lib.js) ————— */

// Merge coincident vertices and recompute normals: ExtrudeGeometry ships with
// faceted normals that make the bevels look hard-edged.
function weld(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = geo.getAttribute("position") as THREE.BufferAttribute;
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  const first = new Map<string, number>();
  const index = new Uint32Array(p.count);
  const keep: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const key =
      p.getX(i).toFixed(4) + "|" + p.getY(i).toFixed(4) + "|" + p.getZ(i).toFixed(4);
    if (!first.has(key)) {
      first.set(key, keep.length);
      keep.push(i);
    }
    index[i] = first.get(key)!;
  }
  const flat = new Float32Array(keep.length * 3);
  const flatUv = new Float32Array(keep.length * 2);
  keep.forEach((src, j) => {
    flat[j * 3] = p.getX(src);
    flat[j * 3 + 1] = p.getY(src);
    flat[j * 3 + 2] = p.getZ(src);
    flatUv[j * 2] = uv.getX(src);
    flatUv[j * 2 + 1] = uv.getY(src);
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(flat, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(flatUv, 2));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeVertexNormals();
  return out;
}

function roundedRectShape(hw: number, hh: number, rc: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-hw + rc, -hh);
  s.absarc(hw - rc, -hh + rc, rc, -Math.PI / 2, 0, false);
  s.absarc(hw - rc, hh - rc, rc, 0, Math.PI / 2, false);
  s.absarc(-hw + rc, hh - rc, rc, Math.PI / 2, Math.PI, false);
  s.absarc(-hw + rc, -hh + rc, rc, Math.PI, Math.PI * 1.5, false);
  s.closePath();
  return s;
}

// Rounded box (centered at origin, y up): r = top/bottom edge bevel,
// rc = vertical corner radius; wall > 0 hollows it into an open-top box.
function roundedBox(
  w: number,
  h: number,
  d: number,
  r = 0.04,
  { rc = 0.05, wall = 0, seg = 5 }: { rc?: number; wall?: number; seg?: number } = {},
): THREE.BufferGeometry {
  const shape = roundedRectShape(w / 2 - r, d / 2 - r, rc);
  if (wall > 0)
    shape.holes.push(
      roundedRectShape(w / 2 - r - wall, d / 2 - r - wall, Math.max(rc - wall, 0.004)),
    );
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h - 2 * r,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: seg,
    curveSegments: 5,
    steps: 1,
  });
  geo.translate(0, 0, -(h / 2 - r));
  geo.rotateX(-Math.PI / 2);
  return weld(geo);
}

interface StripOpts {
  cols?: number;
  notch?: number;
  extra?: boolean;
  faceAt?: ((t: number, i: number) => THREE.Vector3) | null;
  curl?: number;
}

// Sweep a ribbon surface along a dense polyline. Two orientation modes:
//   sideAt(t, i)  gives the "width direction" (ribbon wrapping the box)
//   faceAt(t, i)  gives the facing normal (bow loops / tails lying flat)
function stripGeo(
  pts: THREE.Vector3[],
  halfW: number | ((t: number) => number),
  sideAt: ((t: number, i: number) => THREE.Vector3) | null,
  { cols = 2, notch = 0, extra = false, faceAt = null, curl = 0 }: StripOpts = {},
): THREE.BufferGeometry {
  const n = pts.length;
  const pos: number[] = [],
    nor: number[] = [],
    uv: number[] = [],
    tan: number[] = [],
    side: number[] = [],
    u: number[] = [],
    idx: number[] = [];
  const T = new THREE.Vector3(),
    S = new THREE.Vector3(),
    N = new THREE.Vector3(),
    A = new THREE.Vector3(),
    B = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    T.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize();
    A.copy(faceAt ? faceAt(t, i) : sideAt!(t, i));
    if (faceAt) {
      S.crossVectors(A, T);
      N.copy(A);
    } else {
      S.copy(A);
    }
    S.addScaledVector(T, -S.dot(T));
    if (S.lengthSq() < 1e-10)
      S.copy(B.set(T.y, T.z, T.x)).addScaledVector(T, -T.dot(B));
    S.normalize();
    if (faceAt) N.addScaledVector(T, -N.dot(T));
    else N.crossVectors(T, S);
    if (N.lengthSq() < 1e-10) N.crossVectors(T, S);
    N.normalize();
    const w = typeof halfW === "function" ? halfW(t) : halfW;
    for (let c = 0; c < cols; c++) {
      const v = (cols > 1 ? (c / (cols - 1)) * 2 - 1 : 0);
      const cut = notch > 0 && i === n - 1 ? notch * (1 - Math.abs(v)) : 0;
      const bump = curl * w * (1 - v * v);
      pos.push(
        pts[i].x + S.x * w * v + N.x * bump - T.x * cut,
        pts[i].y + S.y * w * v + N.y * bump - T.y * cut,
        pts[i].z + S.z * w * v + N.z * bump - T.z * cut,
      );
      B.copy(N).addScaledVector(S, 2 * curl * v).normalize();
      nor.push(B.x, B.y, B.z);
      uv.push(t, v * 0.5 + 0.5);
      if (extra) {
        tan.push(T.x, T.y, T.z);
        side.push(S.x, S.y, S.z);
        u.push(t);
      }
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let c = 0; c < cols - 1; c++) {
      const a = i * cols + c,
        b = a + cols;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  if (extra) {
    geo.setAttribute("aTan", new THREE.Float32BufferAttribute(tan, 3));
    geo.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 3));
    geo.setAttribute("aU", new THREE.Float32BufferAttribute(u, 1));
  }
  geo.setIndex(idx);
  return geo;
}

// Merge indexed geometries that share an attribute layout (fewer draw calls)
function mergeGeos(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const names = Object.keys(list[0].attributes);
  const attrs: Record<string, THREE.Float32BufferAttribute> = {};
  const index: number[] = [];
  for (const name of names) {
    const itemSize = (list[0].getAttribute(name) as THREE.BufferAttribute).itemSize;
    const array: number[] = [];
    for (const g of list) {
      const arr = (g.getAttribute(name) as THREE.BufferAttribute).array;
      for (let i = 0; i < arr.length; i++) array.push(arr[i]);
    }
    attrs[name] = new THREE.Float32BufferAttribute(array, itemSize);
  }
  let offset = 0;
  for (const g of list) {
    const gi = g.index;
    if (!gi) throw new Error("mergeGeos: geometry must be indexed");
    for (let k = 0; k < gi.count; k++) index.push(gi.getX(k) + offset);
    offset += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  for (const name of names) out.setAttribute(name, attrs[name]);
  out.setIndex(index);
  return out;
}

/* ————— gift box (from gift.js) ————— */

export interface GiftMats {
  box: THREE.MeshPhysicalMaterial;
  ribbon: THREE.MeshPhysicalMaterial;
}

// Pearlescent lacquer box (clearcoat + grazing-angle iridescence) and a
// satin ribbon (sheen + slight clearcoat, double-sided).
export function giftMaterials({
  box,
  ribbon,
  metal = 0,
}: {
  box: THREE.ColorRepresentation;
  ribbon: THREE.ColorRepresentation;
  metal?: number;
}): GiftMats {
  return {
    box: new THREE.MeshPhysicalMaterial({
      color: box,
      roughness: 0.24,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.3,
      sheen: 0.5,
      sheenColor: "#FFF7F0",
      sheenRoughness: 0.7,
      iridescence: 0.38,
      iridescenceIOR: 1.3,
      iridescenceThicknessRange: [120, 400],
    }),
    ribbon: new THREE.MeshPhysicalMaterial({
      color: ribbon,
      roughness: 0.42,
      metalness: metal,
      sheen: 1,
      sheenColor: "#FFD9DE",
      sheenRoughness: 0.32,
      clearcoat: 0.3,
      clearcoatRoughness: 0.35,
      side: THREE.DoubleSide,
    }),
  };
}

// Rounded-rectangle vertical cross-section outline (offset outward by the
// ribbon thickness), segments joined head to tail.
function section(hw: number, y0: number, y1: number, r: number, off: number, seg = 10) {
  const rr = r + off;
  const arc = (cx: number, cy: number, a0: number, a1: number): Pt2[] => {
    const o: Pt2[] = [];
    for (let i = 0; i <= seg; i++) {
      const a = a0 + ((a1 - a0) * i) / seg;
      o.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    return o;
  };
  return {
    tr: arc(hw - r, y1 - r, Math.PI / 2, 0),
    right: [[hw + off, y0 + r]] as Pt2[],
    br: arc(hw - r, y0 + r, 0, -Math.PI / 2),
    bottom: [[0, y0 - off]] as Pt2[],
    bl: arc(-(hw - r), y0 + r, -Math.PI / 2, -Math.PI),
    left: [[-(hw + off), y1 - r]] as Pt2[],
    tl: arc(-(hw - r), y1 - r, Math.PI, Math.PI / 2),
    top: [[0, y1 + off]] as Pt2[],
  };
}

// Put [s, y] cross-section points into the x-y ("x") or z-y ("z") vertical
// plane; the ribbon width runs along the other horizontal axis.
const wrap = (prof: Pt2[], axis: "x" | "z", band: number) =>
  stripGeo(
    prof.map(([s, y]) => (axis === "x" ? V(s, y, 0) : V(0, y, s))),
    band / 2,
    () => (axis === "x" ? Z : X),
  );

// One bow loop: a teardrop path with a slight bulge, ribbon lying flat in the
// loop plane, then scaled, raised, turned and leaned back.
function earGeometry(
  band: number,
  { az, scale, up, tilt }: { az: number; scale: number; up: number; tilt: number },
) {
  const P: [number, number, number][] = [
    [0.035, 0.03, 0],
    [0.13, 0.2, 0.035],
    [0.3, 0.27, 0.03],
    [0.43, 0.15, 0],
    [0.36, 0.03, -0.025],
    [0.18, -0.01, -0.02],
    [0.035, 0, 0],
  ];
  const pts = new THREE.CatmullRomCurve3(P.map((p) => V(...p))).getSpacedPoints(64);
  const geo = stripGeo(pts, band * 0.5, null, { faceAt: () => Z, cols: 5, curl: 0.35 });
  geo.applyMatrix4(
    new THREE.Matrix4()
      .makeRotationX(tilt)
      .multiply(new THREE.Matrix4().makeRotationY(az))
      .multiply(new THREE.Matrix4().makeRotationZ(up))
      .multiply(new THREE.Matrix4().makeScale(scale, scale, scale)),
  );
  return geo;
}

// A hanging tail: lies flat on the lid top, rolls over the front edge
// (facing turns from up to forward), dovetail notch at the tip. s = ±1 side.
function tailGeometry(band: number, s: number, lidHalf: number, lidH: number) {
  const L = lidHalf,
    H = lidH;
  const P: [number, number, number][] = (
    [
      [0.06, 0.02, 0.09],
      [0.2, 0.045, 0.3],
      [0.43, 0.035, 0.68],
      [0.61, 0.012, 0.9],
      [0.73, -0.05, 1.05],
      [0.79, -0.15, 1.08],
      [0.835, -0.27, 1.06],
    ] as [number, number, number][]
  ).map(([x, y, z]) => V(x * L * s, (y * H) / 0.21, z * L));
  const pts = new THREE.CatmullRomCurve3(P).getSpacedPoints(70);
  return stripGeo(pts, band * 0.46, null, {
    faceAt: (t) => Y.clone().lerp(Z, smoothstep(0.46, 0.62, t)),
    cols: 5,
    curl: 0.14,
    notch: band * 0.3,
  });
}

export interface CreatedGift {
  group: THREE.Group;
  lid: THREE.Group;
  h: number;
  lidH: number;
  mats: GiftMats;
}

// One gift box (origin at the bottom-face center). Returns { group, lid, ... }:
// lid is the separately drivable lid group (resting at y = h when closed).
export function createGift({
  w = 1,
  h = 0.72,
  lidH = 0.21,
  over = 0.055,
  band = 0.13,
  mats,
}: {
  w?: number;
  h?: number;
  lidH?: number;
  over?: number;
  band?: number;
  mats: GiftMats;
}): CreatedGift {
  const group = new THREE.Group(),
    lid = new THREE.Group();
  const half = w / 2,
    lidHalf = half + over;
  // Their bevel/wall constants are authored for w = 1; scale them for larger
  // boxes so the rim thickness and edge softness keep the same proportions.
  const s = w > 1 ? w : 1;
  const r = 0.035 * s,
    rc = 0.06 * s,
    wall = 0.045 * s,
    off = 0.012;

  const body = new THREE.Mesh(roundedBox(w, h, w, r, { rc, wall }), mats.box);
  body.position.y = h / 2;
  group.add(body);
  const floorW = w - 2 * wall + 0.002;
  const floor = new THREE.Mesh(
    roundedBox(floorW, 0.05, floorW, 0.012, { rc: 0.012 }),
    mats.box,
  );
  floor.position.y = 0.025;
  group.add(floor);

  // Ribbon: body wraps down both sides (stopping at the rim) + a full loop on
  // the lid — together they read as one cross wrapping the whole box.
  const bodySec = section(half, 0, h, r, off),
    lidSec = section(lidHalf, 0, lidH, r, off);
  const bodyLoop = [
    ...bodySec.tr,
    ...bodySec.right,
    ...bodySec.br,
    ...bodySec.bottom,
    ...bodySec.bl,
    ...bodySec.left,
    ...bodySec.tl,
  ];
  const lidLoop = [
    ...lidSec.tl,
    ...lidSec.top,
    ...lidSec.tr,
    ...lidSec.right,
    ...lidSec.br,
    ...lidSec.bottom,
    ...lidSec.bl,
    ...lidSec.left,
  ];
  const planes: ("x" | "z")[] = ["x", "z"];
  const bodyRibbon = new THREE.Mesh(
    mergeGeos(planes.map((a) => wrap(bodyLoop, a, band))),
    mats.ribbon,
  );
  group.add(bodyRibbon);

  const lidMesh = new THREE.Mesh(
    roundedBox(w + over * 2, lidH, w + over * 2, r, { rc }),
    mats.box,
  );
  lidMesh.position.y = lidH / 2;
  lid.add(lidMesh);

  // Bow: two main loops + two smaller front loops + center knot + two tails,
  // all merged into a single draw call.
  const k = w,
    bowY = lidH;
  const knot = roundedBox(0.13 * k, 0.11 * k, 0.15 * k, 0.035 * k, { rc: 0.04 * k });
  knot.applyMatrix4(new THREE.Matrix4().makeTranslation(0, bowY + 0.05 * k, 0));
  const bow = [
    earGeometry(band, { az: 0, scale: k, up: 0.5, tilt: -0.22 }),
    earGeometry(band, { az: Math.PI, scale: k, up: 0.5, tilt: -0.22 }),
    earGeometry(band, { az: 0.62, scale: k * 0.74, up: 0.95, tilt: -0.5 }),
    earGeometry(band, { az: Math.PI - 0.62, scale: k * 0.74, up: 0.95, tilt: -0.5 }),
    tailGeometry(band, 1, lidHalf, lidH),
    tailGeometry(band, -1, lidHalf, lidH),
  ].map((g) => {
    g.translate(0, bowY, 0);
    return g;
  });
  const lidRibbon = new THREE.Mesh(
    mergeGeos([...planes.map((a) => wrap(lidLoop, a, band)), ...bow, knot]),
    mats.ribbon,
  );
  lid.add(lidRibbon);

  lid.position.y = h;
  group.add(lid);
  return { group, lid, h, lidH, mats };
}
