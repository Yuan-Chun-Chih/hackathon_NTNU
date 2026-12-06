import * as THREE from './vendor/three.module.js';

const roomColors = { bells: 0xd6a16a, flood: 0x68bfae, mirror: 0x929bc4, archive: 0xa9ccb9, surety: 0x87c2d4 };

function stoneTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  let seed = 31;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  ctx.fillStyle = '#282621';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 4; col++) {
      const x = col * 64 + row % 2 * 32;
      const level = 56 + Math.floor(random() * 27);
      ctx.fillStyle = `rgb(${level + 5} ${level + 2} ${level})`;
      ctx.fillRect(x + 1, row * 32 + 1, 61, 29);
      ctx.fillStyle = '#b0a89530';
      ctx.fillRect(x + 3, row * 32 + 2, 57, 2);
    }
  }
  for (let index = 0; index < 3500; index++) {
    ctx.fillStyle = random() > .5 ? '#c3b39d19' : '#100d0a2d';
    ctx.fillRect(random() * 256, random() * 256, 1 + random() * 6, 1 + random() * 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

export function createCorridor3D(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x11181a);
  scene.fog = new THREE.FogExp2(0x11181a, .074);
  const camera = new THREE.PerspectiveCamera(65, 1, .07, 36);
  const texture = stoneTexture();
  const wall = new THREE.MeshStandardMaterial({ map: texture, roughness: .96 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x625e50, map: texture, roughness: .89 });
  const floor = new THREE.MeshStandardMaterial({ color: 0x9a948a, map: texture, roughness: .63 });
  const timber = new THREE.MeshStandardMaterial({ color: 0x3c3024, roughness: .91 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x3b4240, metalness: .55, roughness: .57 });
  const flame = new THREE.MeshBasicMaterial({ color: 0xffc37c });
  function box(parent, material, width, height, depth, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  for (const side of [-1, 1]) box(scene, wall, .32, 4.8, 22, side * 2.45, 2.4, -4);
  box(scene, wall, 5, .25, 22, 0, 4.65, -4);
  box(scene, floor, 5, .22, 22, 0, -.12, -4);
  for (let step = 0; step < 6; step++) {
    const top = .15 * (step + 1);
    box(scene, floor, 4.5, top, .55, 0, top / 2, -4.1 - .55 * step);
  }
  box(scene, floor, 4.5, .9, 7.3, 0, .45, -10.55);
  for (const z of [3.5, .5, -2.5, -5.5, -7.65]) {
    const gate = z === -7.65;
    const radius = gate ? 1.52 : 2.12;
    const spring = gate ? 2.65 : 2.08;
    for (const side of [-1, 1]) {
      const x = side * radius;
      box(scene, trim, .4, spring, .48, x, spring / 2, z);
      box(scene, trim, .58, .21, .59, x, spring, z);
    }
    for (let index = 0; index <= 12; index++) {
      const theta = Math.PI * index / 12;
      const block = box(scene, trim, gate ? .46 : .58, .35, gate ? .59 : .43,
        Math.cos(theta) * radius, spring + Math.sin(theta) * radius, z);
      block.rotation.z = theta - Math.PI / 2;
    }
  }
  const doors = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.38, .9, -7.63);
    scene.add(pivot);
    for (let slat = 0; slat < 6; slat++) box(pivot, timber, .218, 2.52, .15, -side * (.116 + slat * .224), 1.26, 0);
    for (const y of [.38, 2.08]) box(pivot, iron, 1.36, .13, .13, -side * .685, y, .095);
    return pivot;
  });
  scene.add(new THREE.HemisphereLight(0xd1e3e9, 0x413025, 2.25));
  for (const [x, z] of [[-2.14, 1.9], [2.14, -2.4]]) {
    box(scene, iron, .21, .45, .19, x, 2.17, z);
    box(scene, flame, .13, .23, .16, x - Math.sign(x) * .11, 2.17, z);
    const lamp = new THREE.PointLight(0xffad5b, 28, 7, 2);
    lamp.position.set(x * .84, 2.2, z);
    scene.add(lamp);
  }
  const destination = new THREE.PointLight(0x9ecad3, 30, 11, 2);
  destination.position.set(0, 2.7, -9.0);
  scene.add(destination);
  let width = 0;
  let height = 0;
  return {
    setChapter(chapter) { destination.color.setHex(roomColors[chapter] ?? 0xccb582); },
    draw(pose, reduceMotion) {
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      if (width !== canvas.clientWidth || height !== canvas.clientHeight) {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
      const open = THREE.MathUtils.smoothstep(pose.progress, .61, .91) * 1.33;
      doors[0].rotation.y = open;
      doors[1].rotation.y = -open;
      const z = 4.4 - 12.7 * pose.progress;
      const stairs = THREE.MathUtils.clamp((-z - 3.9) / 3.4, 0, 1) * .9;
      camera.position.set(reduceMotion ? 0 : pose.x * .007, 1.63 + stairs + (reduceMotion ? 0 : -pose.y * .006), z);
      camera.rotation.set(-.018, 0, reduceMotion ? 0 : THREE.MathUtils.degToRad(pose.roll));
      renderer.render(scene, camera);
    },
  };
}
