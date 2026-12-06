import * as THREE from './vendor/three.module.js';

const ROOM_THEMES = {
  bells: { fog: 0x16121c, doorGlow: 0xf4a8c8, light: 0xfbe0ec, accent: 0xf2c27a },
  flood: { fog: 0x0b151a, doorGlow: 0x5cc4d8, light: 0xd6f1f8, accent: 0x74d8e2 },
  mirror: { fog: 0x0e111a, doorGlow: 0xa6b9ec, light: 0xdbe6ff, accent: 0xf29cb8 },
  archive: { fog: 0x0a1310, doorGlow: 0x8ad4b0, light: 0xcbe8d6, accent: 0xd96658 },
  surety: { fog: 0x130d15, doorGlow: 0xffb3d4, light: 0xf2d8ec, accent: 0xd95674 },
};

function wallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  // Upper matte campus plaster
  ctx.fillStyle = '#aeb6bd';
  ctx.fillRect(0, 0, 256, 152);
  // Subtle paint grain
  let seed = 41;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#ffffff10' : '#0b101614';
    ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 6, 1 + rand() * 3);
  }
  // Campus wainscoting stripe + lower teal-slate paint
  ctx.fillStyle = '#606d73';
  ctx.fillRect(0, 148, 256, 10);
  ctx.fillStyle = '#2d4045';
  ctx.fillRect(0, 158, 256, 98);
  ctx.fillStyle = '#1a2326';
  ctx.fillRect(0, 240, 256, 16);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 1);
  return texture;
}

function terrazzoTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#5f6870';
  ctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#68717a' : '#565f67';
      ctx.fillRect(c * 64 + 1, r * 64 + 1, 62, 62);
    }
  }
  let seed = 73;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#dce4ec26' : '#1b20252b';
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 12);
  return texture;
}

function exitSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c3a27';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#6cf0aa';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 86);
  ctx.fillStyle = '#a8ffd0';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT 逃生門', 128, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCorridor3D(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(ROOM_THEMES.bells.fog);
  scene.fog = new THREE.FogExp2(ROOM_THEMES.bells.fog, .068);
  const camera = new THREE.PerspectiveCamera(64, 1, .07, 36);

  const wallMat = new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: .88 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x4b555c, roughness: .75 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: .92 });
  const floorMat = new THREE.MeshStandardMaterial({ map: terrazzoTexture(), roughness: .32, metalness: .08 });
  const nosingMat = new THREE.MeshStandardMaterial({ color: 0xd0b26c, roughness: .42, metalness: .35 });
  const woodFrameMat = new THREE.MeshStandardMaterial({ color: 0x4b382c, roughness: .72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0x8b959e, metalness: .65, roughness: .35 });
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff });
  const doorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xcbe5ec,
    emissive: 0xf4a8c8,
    emissiveIntensity: .38,
    roughness: .28,
    metalness: .1,
  });

  function box(parent, material, width, height, depth, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  // Hallway shell: walls, acoustic ceiling, polished terrazzo floor
  for (const side of [-1, 1]) box(scene, wallMat, .28, 4.6, 22, side * 2.52, 2.3, -4);
  box(scene, ceilingMat, 5.1, .24, 22, 0, 4.55, -4);
  box(scene, floorMat, 5.1, .22, 22, 0, -.12, -4);

  // School corridor stairs up to classroom/registrar threshold + brass anti-slip nosing
  for (let step = 0; step < 6; step++) {
    const top = .15 * (step + 1);
    const z = -4.1 - .55 * step;
    box(scene, floorMat, 4.65, top, .55, 0, top / 2, z);
    box(scene, nosingMat, 4.65, .025, .05, 0, top + .01, z + .26);
  }
  box(scene, floorMat, 4.65, .9, 7.3, 0, .45, -10.55);

  // Sleek rectangular school corridor beams + columns
  for (const z of [3.5, .5, -2.5, -5.5, -7.65]) {
    const gate = z === -7.65;
    const xPos = gate ? 1.56 : 2.24;
    const h = gate ? 3.58 : 4.42;
    for (const side of [-1, 1]) {
      box(scene, pillarMat, .36, h, .42, side * xPos, h / 2, z);
    }
    box(scene, pillarMat, xPos * 2 + .36, .34, .44, 0, h, z);
  }

  // Overhead fluorescent light fixtures + glowing tubes
  const fixtures = [];
  for (const z of [2.1, -1.0, -4.1, -6.6]) {
    box(scene, chromeMat, 1.5, .07, .24, 0, 4.41, z);
    const tube = box(scene, tubeMat.clone(), 1.38, .05, .14, 0, 4.37, z);
    const light = new THREE.PointLight(0xdef2ff, 18, 7.5, 1.8);
    light.position.set(0, 4.08, z);
    scene.add(light);
    fixtures.push({ tube, light, z });
  }

  // Green glowing EXIT sign above the threshold gate
  const exitBoard = new THREE.Mesh(
    new THREE.BoxGeometry(.96, .36, .08),
    new THREE.MeshBasicMaterial({ map: exitSignTexture() }),
  );
  exitBoard.position.set(0, 3.84, -7.38);
  scene.add(exitBoard);

  // Campus frosted-glass classroom double doors
  const doors = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.38, .9, -7.63);
    scene.add(pivot);
    const centerX = -side * .69;
    // Outer wood stiles & rails
    box(pivot, woodFrameMat, .13, 2.52, .12, -side * .065, 1.26, 0);
    box(pivot, woodFrameMat, .13, 2.52, .12, -side * 1.315, 1.26, 0);
    box(pivot, woodFrameMat, 1.38, .18, .12, centerX, 2.43, 0);
    box(pivot, woodFrameMat, 1.38, .82, .12, centerX, .41, 0);
    // Frosted glass upper pane + metal push handle
    box(pivot, doorGlassMat, 1.12, 1.52, .05, centerX, 1.58, 0);
    box(pivot, chromeMat, .06, .32, .07, -side * 1.21, 1.08, .08);
    return pivot;
  });

  // Chapter-specific corridor storytelling groups
  const flyerGroup = new THREE.Group();
  const flyerMat = new THREE.MeshBasicMaterial({ color: 0xffe4f0, side: THREE.DoubleSide, transparent: true, opacity: .82 });
  const flyers = [];
  for (let i = 0; i < 14; i++) {
    const page = new THREE.Mesh(new THREE.PlaneGeometry(.24, .32), flyerMat);
    const baseY = .5 + (i % 5) * .68;
    const x = (i % 2 === 0 ? -1 : 1) * (.7 + (i % 4) * .36);
    const z = 2.6 - i * .72;
    page.position.set(x, baseY, z);
    page.rotation.set((i % 3) * .35, i * .7, (i % 4) * .28);
    flyerGroup.add(page);
    flyers.push({ page, baseY, phase: i * .9 });
  }
  scene.add(flyerGroup);

  const puddleGroup = new THREE.Group();
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x3b8ea5,
    emissive: 0x164452,
    emissiveIntensity: .35,
    roughness: .06,
    metalness: .55,
    transparent: true,
    opacity: .68,
  });
  for (const [x, z, w, d] of [[-.7, 1.6, 1.6, 2.1], [.65, -.6, 1.8, 2.4], [-.3, -2.8, 2.1, 1.8], [.2, -9.2, 3.2, 2.6]]) {
    const puddle = new THREE.Mesh(new THREE.BoxGeometry(w, .02, d), puddleMat);
    puddle.position.set(x, z < -8 ? .91 : .01, z);
    puddleGroup.add(puddle);
  }
  puddleGroup.visible = false;
  scene.add(puddleGroup);

  const mirrorGroup = new THREE.Group();
  const mirrorGlassMat = new THREE.MeshStandardMaterial({ color: 0xb7d4ec, emissive: 0x263852, emissiveIntensity: .42, roughness: .05, metalness: .88 });
  const crackMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff });
  for (const z of [2.0, -1.0, -4.0]) {
    for (const side of [-1, 1]) {
      box(mirrorGroup, chromeMat, .06, 2.35, 1.25, side * 2.36, 2.05, z);
      box(mirrorGroup, mirrorGlassMat, .03, 2.2, 1.12, side * 2.34, 2.05, z);
      const crack = box(mirrorGroup, crackMat, .02, 1.2, .025, side * 2.32, 2.1, z);
      crack.rotation.x = side * .45;
    }
  }
  mirrorGroup.visible = false;
  scene.add(mirrorGroup);

  const lockerGroup = new THREE.Group();
  const lockerMat = new THREE.MeshStandardMaterial({ color: 0x2f3b3a, roughness: .58, metalness: .35 });
  for (const z of [2.0, -1.0, -3.2]) {
    for (const side of [-1, 1]) {
      box(lockerGroup, lockerMat, .62, 2.4, .82, side * 2.05, 1.2, z);
      box(lockerGroup, chromeMat, .04, .18, .08, side * 1.72, 1.45, z);
    }
  }
  lockerGroup.visible = false;
  scene.add(lockerGroup);

  scene.add(new THREE.HemisphereLight(0xc8deee, 0x222630, 1.75));
  const destination = new THREE.PointLight(ROOM_THEMES.bells.doorGlow, 34, 12, 1.8);
  destination.position.set(0, 2.65, -9.1);
  scene.add(destination);

  let width = 0;
  let height = 0;
  let activeChapter = 'bells';

  return {
    setChapter(chapter) {
      activeChapter = chapter || 'bells';
      const theme = ROOM_THEMES[activeChapter] || ROOM_THEMES.bells;
      scene.background.setHex(theme.fog);
      scene.fog.color.setHex(theme.fog);
      destination.color.setHex(theme.doorGlow);
      doorGlassMat.emissive.setHex(theme.doorGlow);
      flyerMat.color.setHex(activeChapter === 'archive' ? 0xd9e8dc : 0xffe4f0);
      for (const { light, tube } of fixtures) {
        light.color.setHex(theme.light);
        tube.material.color.setHex(theme.light);
      }
      puddleGroup.visible = activeChapter === 'flood';
      mirrorGroup.visible = activeChapter === 'mirror';
      lockerGroup.visible = activeChapter === 'archive';
      flyerGroup.visible = activeChapter === 'bells' || activeChapter === 'archive' || activeChapter === 'flood';
    },
    draw(pose, reduceMotion) {
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      if (width !== canvas.clientWidth || height !== canvas.clientHeight) {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
      const clock = performance.now() * 0.001;
      const eerieChapters = activeChapter === 'mirror' || activeChapter === 'archive';
      fixtures.forEach(({ light, tube }, idx) => {
        let power = eerieChapters ? 12 : 17;
        if (!reduceMotion && (idx === 1 || (eerieChapters && idx === 2))) {
          const wave = Math.sin(clock * (idx === 1 ? 17 : 23) + idx * 2.1) * Math.sin(clock * 4.3);
          if (wave > 0.62) power = 2.5;
        }
        light.intensity = power;
        tube.material.color.setScalar(power < 5 ? 0.35 : 0.96);
      });
      if (!reduceMotion && flyerGroup.visible) {
        for (const f of flyers) {
          f.page.position.y = f.baseY + Math.sin(clock * 1.4 + f.phase) * .12;
          f.page.rotation.z += .004;
        }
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
