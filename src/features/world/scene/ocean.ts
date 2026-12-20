import * as THREE from "three";

const vertexShader = /* glsl */ `
  varying vec2 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Warm tropical water with drifting wave bands, sun glints and a soft fade toward the map edge.
const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uGrid;
  uniform float uNight;
  varying vec2 vWorld;
  void main() {
    float waves = sin(vWorld.x * 0.35 + uTime * 0.6) * sin(vWorld.y * 0.28 - uTime * 0.45);
    waves += 0.5 * sin((vWorld.x + vWorld.y) * 0.9 + uTime * 1.3);
    vec3 color = mix(uDeep, uShallow, 0.18 + 0.08 * waves);
    float glint = smoothstep(0.985, 1.0, sin(vWorld.x * 2.1 + uTime * 1.7) * sin(vWorld.y * 1.7 - uTime * 1.1));
    color = mix(color, uGrid, glint * 0.18);
    float edge = smoothstep(60.0, 140.0, length(vWorld));
    color = mix(color, uDeep * 0.85, edge);
    color *= mix(1.0, 0.55, uNight);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createOcean(): { mesh: THREE.Mesh; update: (time: number, night: number) => void } {
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: {
      uTime: { value: 0 }, uNight: { value: 0 },
      uDeep: { value: new THREE.Color("#2a8aa6") }, uShallow: { value: new THREE.Color("#6fd0cf") }, uGrid: { value: new THREE.Color("#ffffff") },
    },
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(400, 400, 1, 1), material);
  mesh.rotation.x = -Math.PI / 2;
  return {
    mesh,
    update: (time, night) => {
      material.uniforms.uTime!.value = time;
      material.uniforms.uNight!.value = night;
    },
  };
}
