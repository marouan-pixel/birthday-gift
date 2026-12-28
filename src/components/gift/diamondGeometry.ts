import * as THREE from "three";

/**
 * Brilliant-cut diamond as a custom faceted buffer geometry:
 * octagonal table → crown facets → girdle band → pavilion tip.
 * Flat-shaded, so each facet catches light like a real gem.
 */
export function createDiamondGeometry(): THREE.BufferGeometry {
  const n = 8;
  const tableR = 0.5;
  const girdleR = 1;
  const tableY = 0.42;
  const girdleTopY = 0.05;
  const girdleBotY = -0.07;
  const tipY = -1.3;
  const offset = Math.PI / n;

  const table: THREE.Vector3[] = [];
  const gTop: THREE.Vector3[] = [];
  const gBot: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const aT = (i / n) * Math.PI * 2 + offset;
    const aG = (i / n) * Math.PI * 2;
    table.push(
      new THREE.Vector3(Math.cos(aT) * tableR, tableY, Math.sin(aT) * tableR),
    );
    gTop.push(
      new THREE.Vector3(Math.cos(aG) * girdleR, girdleTopY, Math.sin(aG) * girdleR),
    );
    gBot.push(
      new THREE.Vector3(Math.cos(aG) * girdleR, girdleBotY, Math.sin(aG) * girdleR),
    );
  }
  const tip = new THREE.Vector3(0, tipY, 0);
  const tableCenter = new THREE.Vector3(0, tableY, 0);

  const pts: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    pts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // table fan (wound so the normal points up)
    tri(tableCenter, table[j], table[i]);
    // crown facets
    tri(table[i], table[j], gTop[j]);
    tri(table[i], gTop[j], gTop[i]);
    // girdle band
    tri(gTop[i], gTop[j], gBot[j]);
    tri(gTop[i], gBot[j], gBot[i]);
    // pavilion to tip
    tri(gBot[i], gBot[j], tip);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
