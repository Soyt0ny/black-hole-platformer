import * as THREE from 'three';

const diskVertex = 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';

// Swirling accretion disk: purple inside, orange at the edge, fading out.
const diskFragment = `
  uniform float time; uniform float inner; uniform float outer; uniform float power;
  varying vec2 vP;
  void main(){
    float r = length(vP);
    float rn = clamp((r - inner) / (outer - inner), 0.0, 1.0);
    float a = atan(vP.y, vP.x);
    float swirl = sin(a * 3.0 + rn * 14.0 - time * 5.0) * 0.5 + 0.5;
    float streak = sin(a * 7.0 - rn * 9.0 + time * 3.0) * 0.5 + 0.5;
    vec3 col = mix(vec3(0.55, 0.15, 1.0), vec3(1.0, 0.45, 0.15), rn);
    col *= 0.6 + swirl * 0.7 + streak * 0.25;
    float alpha = smoothstep(1.0, 0.25, rn) * smoothstep(0.0, 0.08, rn) * power;
    col = mix(vec3(0.05, 0.0, 0.1), col, smoothstep(0.0, 0.35, rn));
    gl_FragColor = vec4(col, alpha);
  }`;

export function createBlackHole() {
  const group = new THREE.Group();

  const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  group.add(core);

  const makeDisk = (inner, outer, speed) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, inner: { value: inner }, outer: { value: outer }, power: { value: 1 } },
      vertexShader: diskVertex,
      fragmentShader: diskFragment,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const disk = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 96, 1), mat);
    disk.userData.speed = speed;
    return disk;
  };
  const front = makeDisk(0.55, 1.7, 1);
  const tilted = makeDisk(0.6, 1.3, -1.6);
  tilted.rotation.x = 1.1;
  group.add(front, tilted);

  // A thin bright rim right at the event horizon.
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.58, 0.035, 8, 64),
    new THREE.MeshBasicMaterial({ color: 0xe1bee7, transparent: true, opacity: 0.9, depthWrite: false }),
  );
  group.add(rim);

  const light = new THREE.PointLight(0xb388ff, 6, 7, 1.6);
  group.add(light);

  return {
    group,
    update(t, { scale = 1, power = 1 } = {}) {
      group.scale.setScalar(Math.max(0.0001, scale));
      group.visible = scale > 0.001;
      for (const d of [front, tilted]) {
        d.material.uniforms.time.value = t * d.userData.speed;
        d.material.uniforms.power.value = power;
      }
      front.rotation.z = -t * 0.8;
      tilted.rotation.z = t * 1.3;
      rim.scale.setScalar(1 + Math.sin(t * 6) * 0.04);
      light.intensity = 6 * power * scale;
    },
  };
}
