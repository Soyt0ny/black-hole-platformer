import * as THREE from 'three';
import { ZONE_LAVA_X, ZONE_SUNSET_X } from '../config.js';

// Meadow -> sunset (the eureka) -> lava cave (the final test).
export const ZONES = [
  {
    from: -Infinity,
    skyTop: 0x3d8fe8, skyBottom: 0xcdeeff, fog: 0xbfe3ff,
    hemiSky: 0xd6ecff, hemiGround: 0x4a6a32, hemiI: 1.15, sun: 0xfff0d0, sunI: 2.2,
    hills: [0x5fb35d, 0x4f9a93, 0x7fa6d0], grass: 0x57c043, dirt: 0x8d5a34,
    foliage: [0x4caf50, 0x66bb6a, 0x2e7d32], mote: 0xfff59d, rise: 0.15,
  },
  {
    from: ZONE_SUNSET_X,
    skyTop: 0x4b3a8f, skyBottom: 0xffb36b, fog: 0xffc7a3,
    hemiSky: 0xffd8b8, hemiGround: 0x6a4a5a, hemiI: 1.4, sun: 0xffb070, sunI: 2.2,
    hills: [0xc07a9a, 0x8a6bb0, 0x5a5694], grass: 0xa8c850, dirt: 0x8a5034,
    foliage: [0xff8a65, 0xffb74d, 0xe57373], mote: 0xffe0b2, rise: 0.25,
  },
  {
    from: ZONE_LAVA_X,
    skyTop: 0x12060c, skyBottom: 0x7a2410, fog: 0x3a120c,
    hemiSky: 0xffab91, hemiGround: 0x220c0c, hemiI: 0.9, sun: 0xffa080, sunI: 1.2,
    hills: [0x3b2a2f, 0x2c1f26, 0x22171d], grass: 0x5d4a44, dirt: 0x3a2622,
    foliage: [0x4e342e, 0x3e2723, 0x5d4037], mote: 0xff7a1a, rise: 1.6,
  },
];

export function zoneAt(x) {
  let z = ZONES[0];
  for (const zone of ZONES) if (x >= zone.from) z = zone;
  return z;
}

const BLEND = 8;

// Blended zone values for a camera position; smooth across zone borders.
export function blendedZone(x) {
  const out = { ...ZONES[0] };
  const colors = ['skyTop', 'skyBottom', 'fog', 'hemiSky', 'hemiGround', 'sun', 'mote'];
  const c = {};
  for (const k of colors) c[k] = new THREE.Color(ZONES[0][k]);
  let hemiI = ZONES[0].hemiI;
  let sunI = ZONES[0].sunI;
  let rise = ZONES[0].rise;
  for (const zone of ZONES.slice(1)) {
    const t = THREE.MathUtils.smoothstep(x, zone.from - BLEND, zone.from + BLEND);
    if (t <= 0) continue;
    for (const k of colors) c[k].lerp(new THREE.Color(zone[k]), t);
    hemiI += (zone.hemiI - hemiI) * t;
    sunI += (zone.sunI - sunI) * t;
    rise += (zone.rise - rise) * t;
  }
  return Object.assign(out, c, { hemiI, sunI, rise });
}
