// Renders Stockpot's own 3D art: an enamel pot with a small face, its lid, and copper coins.
// A tiny signed-distance ray marcher, so the art is original and reproducible with plain Node.
//   node scripts/render-art.mjs        writes PNGs into public/art/
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// ---------- vector helpers ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lin = (hex) =>
  [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));

// ---------- distance functions ----------
const sphere = (p, r) => len(p) - r;
const roundCyl = (p, r, h, e) => {
  const dx = Math.hypot(p[0], p[2]) - r + e;
  const dy = Math.abs(p[1]) - h + e;
  return Math.min(Math.max(dx, dy), 0) + Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) - e;
};
const torus = (p, R, r) => Math.hypot(Math.hypot(p[0], p[2]) - R, p[1]) - r;
const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
};
const seg2 = (x, y, ax, ay, bx, by) => {
  const px = x - ax, py = y - ay, bax = bx - ax, bay = by - ay;
  const h = clamp((px * bax + py * bay) / (bax * bax + bay * bay));
  return Math.hypot(px - bax * h, py - bay * h);
};

// ---------- materials ----------
const COBALT = lin("#1f3fc4");
const COBALT_DEEP = lin("#101f66");
const ENAMEL = lin("#f6f2ea");
const COPPER = lin("#c9662c");
const COPPER_HI = lin("#f0a066");
const INK = lin("#02040f");
const BLUSH = lin("#ff7f86");

const hash = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** White flecks, the way real enamelware is speckled. */
function speckle(p) {
  const s = 17;
  const c = [Math.floor(p[0] * s), Math.floor(p[1] * s), Math.floor(p[2] * s)];
  if (hash(c[0], c[1], c[2]) < 0.9) return 0;
  const centre = [(c[0] + 0.5) / s, (c[1] + 0.5) / s, (c[2] + 0.5) / s];
  const r = 0.012 + hash(c[2], c[0], c[1]) * 0.016;
  return 1 - smooth(r * 0.6, r, len(sub(p, centre)));
}

// ---------- the pot ----------
function potParts(p) {
  const outer = roundCyl(p, 1.0, 0.72, 0.34);
  const inner = roundCyl(sub(p, [0, 0.2, 0]), 0.9, 0.78, 0.26);
  const body = Math.max(outer, -inner);
  const rim = torus(sub(p, [0, 0.71, 0]), 0.945, 0.078);
  // Two loop handles.
  const hp = [Math.abs(p[0]) - 1.04, p[1] - 0.32, p[2]];
  const ring = Math.hypot(Math.hypot(hp[0], hp[2]) - 0.25, hp[1]) - 0.075;
  const handle = Math.max(ring, -(Math.abs(p[0]) - 1.0));
  return { body, rim, handle };
}

function potMaterial(p, n) {
  const { body, rim, handle } = potParts(p);
  const d = Math.min(body, rim, handle);
  if (d === rim || d === handle) return { color: COPPER, gloss: 90, spec: 0.9, refl: 0.42, metal: 1 };
  const radial = Math.hypot(p[0], p[2]);
  if (radial < 0.93 && p[1] > -0.5) return { color: COBALT_DEEP, gloss: 40, spec: 0.35, refl: 0.08, metal: 0 };
  let color = mix(COBALT, ENAMEL, speckle(p) * 0.92);
  // The face sits on the front of the pot.
  if (p[2] > 0.5 && n[2] > 0.2) {
    const x = p[0], y = p[1];
    const eye = (cx) => Math.hypot((x - cx) / 0.082, (y - 0.035) / 0.108) - 1;
    const e = Math.min(eye(-0.27), eye(0.27));
    const smileR = Math.hypot(x, y + 0.04);
    const mouth = Math.max(Math.abs(smileR - 0.15) - 0.027, y + 0.12);
    const cheek = Math.min(Math.hypot((x - 0.46) / 0.15, (y + 0.1) / 0.085), Math.hypot((x + 0.46) / 0.15, (y + 0.1) / 0.085));
    // A pale patch so the face reads against the cobalt.
    const patch = Math.hypot(x / 0.68, (y + 0.04) / 0.4);
    color = mix(color, ENAMEL, 1 - smooth(0.94, 1.0, patch));
    color = mix(color, BLUSH, (1 - smooth(0.55, 1.05, cheek)) * 0.75);
    color = mix(color, INK, 1 - smooth(-0.06, 0.04, e));
    color = mix(color, INK, 1 - smooth(-0.006, 0.006, mouth));
    const glint = Math.min(Math.hypot(x + 0.245, y - 0.08), Math.hypot(x - 0.295, y - 0.08));
    color = mix(color, [1, 1, 1], 1 - smooth(0.022, 0.03, glint));
  }
  return { color, gloss: 140, spec: 0.75, refl: 0.2, metal: 0 };
}

const pot = {
  sdf: (p) => {
    const { body, rim, handle } = potParts(p);
    return Math.min(body, rim, handle);
  },
  material: potMaterial,
};

// ---------- the lid ----------
const lidParts = (p) => {
  const dome = Math.max(sphere(sub(p, [0, -2.05, 0]), 2.32), -(p[1] - 0.02));
  const brim = torus(sub(p, [0, 0.04, 0]), 1.06, 0.07);
  const stem = roundCyl(sub(p, [0, 0.34, 0]), 0.1, 0.13, 0.04);
  const knob = sphere(sub(p, [0, 0.55, 0]), 0.19);
  return { dome, brim, knob: smin(stem, knob, 0.08) };
};
const lid = {
  sdf: (p) => {
    const { dome, brim, knob } = lidParts(p);
    return Math.min(dome, brim, knob);
  },
  material: (p) => {
    const { dome, brim, knob } = lidParts(p);
    const d = Math.min(dome, brim, knob);
    if (d !== dome) return { color: COPPER, gloss: 90, spec: 0.9, refl: 0.42, metal: 1 };
    return { color: mix(COBALT, ENAMEL, speckle(p) * 0.92), gloss: 140, spec: 0.75, refl: 0.2, metal: 0 };
  },
};

// ---------- a coin ----------
/** A rising line struck into the face of the coin. */
function arrow(x, y) {
  return Math.min(
    seg2(x, y, -0.4, -0.24, -0.12, 0.06),
    seg2(x, y, -0.12, 0.06, 0.07, -0.1),
    seg2(x, y, 0.07, -0.1, 0.37, 0.25),
    seg2(x, y, 0.15, 0.27, 0.38, 0.26),
    seg2(x, y, 0.38, 0.26, 0.37, 0.03),
  );
}
const coin = {
  sdf: (p) => {
    // The coin faces +z before it is turned.
    const q = [p[0], p[2], p[1]];
    const disc = roundCyl(q, 0.9, 0.12, 0.05);
    const rim = torus([q[0], Math.abs(q[1]) - 0.12, q[2]], 0.78, 0.055);
    const mark = Math.max(arrow(p[0], p[1]) - 0.055, Math.abs(p[2]) - 0.17);
    return Math.min(disc, rim, mark);
  },
  material: (p) => {
    const struck = arrow(p[0], p[1]) < 0.07 && Math.abs(p[2]) > 0.121;
    const ring = Math.abs(Math.hypot(p[0], p[1]) - 0.78) < 0.06;
    return { color: struck || ring ? COPPER_HI : COPPER, gloss: 60, spec: 1.0, refl: 0.5, metal: 1 };
  },
};

const rotY = (p, a) => [Math.cos(a) * p[0] + Math.sin(a) * p[2], p[1], -Math.sin(a) * p[0] + Math.cos(a) * p[2]];
const rotX = (p, a) => [p[0], Math.cos(a) * p[1] - Math.sin(a) * p[2], Math.sin(a) * p[1] + Math.cos(a) * p[2]];
const rotZ = (p, a) => [Math.cos(a) * p[0] - Math.sin(a) * p[1], Math.sin(a) * p[0] + Math.cos(a) * p[1], p[2]];
const turned = (obj, ry, rx, rz) => {
  const t = (p) => rotY(rotX(rotZ(p, rz), rx), ry);
  return { sdf: (p) => obj.sdf(t(p)), material: (p, n) => obj.material(t(p), t(n)) };
};

// ---------- scenes ----------
const SCENES = {
  pot: { obj: pot, w: 960, h: 760, elev: 0.36, view: 2.86, target: [0, 0.02, 0] },
  "pot-front": { obj: pot, w: 960, h: 760, elev: 0.36, view: 2.86, target: [0, 0.02, 0], frontOnly: true },
  lid: { obj: lid, w: 720, h: 400, elev: 0.38, view: 2.5, target: [0, 0.2, 0] },
  "coin-a": { obj: turned(coin, 0.45, 0.12, 0.2), w: 320, h: 320, elev: 0, view: 2.05, target: [0, 0, 0] },
  "coin-b": { obj: turned(coin, -0.75, -0.2, -0.35), w: 320, h: 320, elev: 0, view: 2.05, target: [0, 0, 0] },
  "coin-c": { obj: turned(coin, 0.2, 1.05, 0.5), w: 320, h: 320, elev: 0, view: 2.05, target: [0, 0, 0] },
};

// ---------- rendering ----------
const LIGHT = norm([-0.55, 0.8, 0.62]);

/** A soft studio: a pale floor-to-sky gradient and two softboxes, for the glossy highlights. */
function studio(d) {
  const sky = mix([0.16, 0.2, 0.34], [0.85, 0.9, 1.0], smooth(-0.4, 0.9, d[1]));
  const box = smooth(0.86, 0.95, dot(d, norm([-0.7, 0.45, 0.55]))) * 1.9;
  const strip = smooth(0.9, 0.97, dot(d, norm([0.85, 0.2, 0.3]))) * 1.1;
  return [sky[0] + box + strip, sky[1] + box + strip * 0.82, sky[2] + box + strip * 0.7];
}

function shade(obj, p, rd) {
  const e = 0.0015;
  const f = (x, y, z) => obj.sdf([p[0] + x, p[1] + y, p[2] + z]);
  const n = norm([f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)]);
  const m = obj.material(p, n);
  let ao = 0;
  for (let i = 1; i <= 5; i++) {
    const h = 0.04 * i;
    ao += Math.max(0, h - obj.sdf(add(p, mul(n, h)))) / (i * i * 0.5 + 1);
  }
  ao = clamp(1 - ao * 5.5);
  let sh = 1;
  let t = 0.03;
  for (let i = 0; i < 48 && t < 3; i++) {
    const d = obj.sdf(add(p, mul(LIGHT, t)));
    if (d < 0.001) {
      sh = 0;
      break;
    }
    sh = Math.min(sh, (9 * d) / t);
    t += clamp(d, 0.012, 0.25);
  }
  sh = clamp(sh);
  const diff = clamp((dot(n, LIGHT) + 0.25) / 1.25) * (0.35 + 0.65 * sh);
  const sky = 0.5 + 0.5 * n[1];
  const refl = sub(rd, mul(n, 2 * dot(rd, n)));
  const env = studio(refl);
  const fres = Math.pow(1 - clamp(-dot(rd, n)), 4);
  const half = norm(sub(LIGHT, rd));
  const spec = Math.pow(clamp(dot(n, half)), m.gloss) * m.spec * sh;
  const base = [0, 1, 2].map((i) => m.color[i] * (diff * 1.15 + (0.14 + 0.2 * sky) * ao));
  const kr = clamp(m.refl + fres * (m.metal ? 0.4 : 0.6));
  const tint = m.metal ? m.color.map((c) => c * 1.5) : [1, 1, 1];
  return [0, 1, 2].map((i) => base[i] * (1 - kr * (m.metal ? 0.7 : 0.55)) + env[i] * tint[i] * kr * ao + spec * (m.metal ? tint[i] : 1));
}

function renderRows(name, y0, step) {
  const s = SCENES[name];
  const { w, h, obj } = s;
  const forward = norm([0, -Math.sin(s.elev), -Math.cos(s.elev)]);
  const right = norm(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const dist = 9;
  const eye = sub(s.target, mul(forward, dist));
  const unit = s.view / w;
  const AA = 2;
  const rows = [];
  for (let y = y0; y < h; y += step) {
    const row = new Uint8Array(w * 4);
    for (let x = 0; x < w; x++) {
      const sum = [0, 0, 0];
      let hits = 0;
      for (let ay = 0; ay < AA; ay++) {
        for (let ax = 0; ax < AA; ax++) {
          const sx = (x + (ax + 0.5) / AA - w / 2) * unit;
          const sy = (h / 2 - y - (ay + 0.5) / AA) * unit;
          const aim = add(s.target, add(mul(right, sx), mul(up, sy)));
          const rd = norm(sub(aim, eye));
          let t = dist - 3;
          for (let i = 0; i < 140 && t < dist + 3; i++) {
            const p = add(eye, mul(rd, t));
            const d = obj.sdf(p);
            if (d < 0.0008) {
              if (!s.frontOnly || p[2] > 0.0) {
                const c = shade(obj, p, rd).map((v) => v * 0.62);
                // Filmic roll-off keeps highlights from clipping flat.
                for (let k = 0; k < 3; k++) sum[k] += Math.pow(clamp((c[k] * (2.2 * c[k] + 0.12)) / (c[k] * (1.9 * c[k] + 0.55) + 0.1)), 1 / 2.2);
                hits++;
              }
              break;
            }
            t += d * 0.9;
          }
        }
      }
      if (hits) {
        row[x * 4] = Math.round((sum[0] / hits) * 255);
        row[x * 4 + 1] = Math.round((sum[1] / hits) * 255);
        row[x * 4 + 2] = Math.round((sum[2] / hits) * 255);
        row[x * 4 + 3] = Math.round((hits / (AA * AA)) * 255);
      }
    }
    rows.push([y, row]);
  }
  return rows;
}

// ---------- PNG ----------
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  let c = 0xffffffff;
  for (const byte of body) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE((c ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}
function png(w, h, rgba) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = 6;
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

if (isMainThread) {
  const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "art");
  mkdirSync(dir, { recursive: true });
  const threads = Math.max(1, cpus().length - 2);
  const only = process.argv.slice(2);
  for (const name of Object.keys(SCENES).filter((n) => !only.length || only.includes(n))) {
    const { w, h } = SCENES[name];
    const image = new Uint8Array(w * h * 4);
    await Promise.all(
      Array.from({ length: threads }, (_, i) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { name, y0: i, step: threads } });
          worker.on("message", (rows) => rows.forEach(([y, row]) => image.set(row, y * w * 4)));
          worker.on("error", reject);
          worker.on("exit", resolve);
        }),
      ),
    );
    writeFileSync(join(dir, `${name}.png`), png(w, h, image));
    console.log(`${name}.png ${w}x${h}`);
  }
} else {
  parentPort.postMessage(renderRows(workerData.name, workerData.y0, workerData.step));
}
