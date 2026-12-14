import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { gods, DEFAULT_GOD_INDEX } from "../data/gods.js";
import { playPrayerSound } from "./prayer-sounds.js";
import { updateSettingsLanguage } from "./settings-ui.js";
import { createSongsDrawerController } from "./songs-drawer.js";

const DEFAULT_CAMERA_POS = new THREE.Vector3(0.8, 1.5, 5.5);
const DEFAULT_CAMERA_TARGET = new THREE.Vector3(0.8, 1.55, 0);

// DOM references
const sceneContainer = document.getElementById("scene");
const godTitleEl = document.getElementById("godTitle");
const godNameEl = document.getElementById("godName");
const godDescriptionEl = document.getElementById("godDescription");
const detailsEl = document.getElementById("details");
const godInfoEl = document.getElementById("godInfo");
const godSelectorEl = document.getElementById("godSelector");
const modelLoaderEl = document.getElementById("modelLoader");

const languageButton = document.getElementById("languageButton");
const languageIcon = document.getElementById("languageIcon");
const storySpeechButton = document.getElementById("storySpeechButton");
const settingsButton = document.getElementById("settingsButton");
const settingsPopup = document.getElementById("settingsPopup");
const settingsClose = document.getElementById("settingsClose");
const musicButton = document.getElementById("musicButton");
const musicIcon = document.getElementById("musicIcon");

const autoRotateToggle = document.getElementById("autoRotateToggle");
const fullscreenToggle = document.getElementById("fullscreenToggle");
const arSettingRow = document.getElementById("arSettingRow");
const arPlacementToggle = document.getElementById("arPlacementToggle");
const resetViewButton = document.getElementById("resetViewButton");

const virtualDiyaButton = document.getElementById("virtualDiyaButton");
const flowerOfferingButton = document.getElementById("flowerOfferingButton");
const templeBellButton = document.getElementById("templeBellButton");
const fastBellButton = document.getElementById("fastBellButton");
const shankhButton = document.getElementById("shankhButton");

// State
let currentGodIndex = resolveInitialGodIndex();
let currentLanguage = "en";
let autoRotate = false;
let currentModel = null;
let currentModelBaseScale = 1;
let currentModelBasePosition = { x: 2.05, y: 2, z: 0 };
let currentGodMeta = gods[currentGodIndex];
let loadToken = 0;

// Audio state
let isChantingPlaying = false;
let narrationAudio = null;
let isStoryPlaying = false;
let songsController = null;

// 3D state
let scene;
let camera;
let renderer;
let controls;
let particles;
let virtualDiya = null;
let diyaFlame = null;
let diyaLight = null;
let diyaAnimationFrame = null;
let isDiyaActive = false;

const activeFlowers = [];
const flowerColors = [0xffc107, 0xff9800, 0xff69b4, 0xff4d4d, 0xffffff];
let flowerFrameId = null;

// AR state
let arSession = null;
let arHitTestSource = null;
let arPlacementGroup = null;
let arReticle = null;
let arModelSnapshot = null;

// Loaders
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("/draco/");
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

function normalizeGodKey(value) {
  return String(value || "")
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase();
}

function resolveInitialGodIndex() {
  const param = new URLSearchParams(window.location.search).get("god");
  if (!param) return DEFAULT_GOD_INDEX;
  const target = normalizeGodKey(param);
  const idx = gods.findIndex((g) => normalizeGodKey(g.name) === target);
  return idx >= 0 ? idx : DEFAULT_GOD_INDEX;
}

function initThree() {
  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.copy(DEFAULT_CAMERA_POS);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local");
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sceneContainer.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 3;
  controls.maxDistance = 7;
  controls.target.set(0.8, 1.6, 0);
  controls.update();

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xffdfaa, 1.15);
  keyLight.position.set(4, 6, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xdbe6ff, 0.65);
  fillLight.position.set(-5, 3, 4);
  scene.add(fillLight);

  const rimLight = new THREE.PointLight(0xd49a3a, 3.0, 14, 1);
  rimLight.position.set(2, 3, -3);
  scene.add(rimLight);

  createParticles();
  createVirtualDiya();
  configureARPlacement();

  window.addEventListener("resize", handleResize);
  renderer.setAnimationLoop(renderLoop);
}

function createParticles() {
  const count = 250;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = 1 + (Math.random() - 0.5) * 7;
    positions[i * 3 + 1] = Math.random() * 5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 4;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    color: 0xc99b52,
    size: 0.018,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });

  particles = new THREE.Points(geometry, material);
  scene.add(particles);
}

function createVirtualDiya() {
  const group = new THREE.Group();
  group.name = "VirtualDiya";
  group.visible = false;

  const diyaMaterial = new THREE.MeshStandardMaterial({
    color: 0x4d2115,
    emissive: 0x160602,
    emissiveIntensity: 0.12,
    roughness: 0.82,
    metalness: 0.05,
  });

  // 1. Terracotta bowl via 22-point LatheGeometry
  const profilePoints = [
    new THREE.Vector2(0.0, -0.1),
    new THREE.Vector2(0.18, -0.1),
    new THREE.Vector2(0.24, -0.08),
    new THREE.Vector2(0.3, -0.04),
    new THREE.Vector2(0.34, 0.01),
    new THREE.Vector2(0.37, 0.07),
    new THREE.Vector2(0.39, 0.13),
    new THREE.Vector2(0.4, 0.19),
    new THREE.Vector2(0.4, 0.23),
    new THREE.Vector2(0.38, 0.245),
    new THREE.Vector2(0.35, 0.24),
    new THREE.Vector2(0.33, 0.215),
    new THREE.Vector2(0.31, 0.175),
    new THREE.Vector2(0.29, 0.135),
    new THREE.Vector2(0.26, 0.1),
    new THREE.Vector2(0.22, 0.07),
    new THREE.Vector2(0.18, 0.045),
    new THREE.Vector2(0.14, 0.025),
    new THREE.Vector2(0.1, 0.01),
    new THREE.Vector2(0.06, 0.002),
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.0, 0.0),
  ];
  const bowlGeo = new THREE.LatheGeometry(profilePoints, 64);
  const bowl = new THREE.Mesh(bowlGeo, diyaMaterial);
  bowl.scale.set(1.22, 1.0, 0.88);
  group.add(bowl);

  // 2. Dark inner cavity
  const cavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.365, 40, 24),
    new THREE.MeshStandardMaterial({ color: 0x3a1b0d, roughness: 0.9 })
  );
  cavity.scale.set(1.02, 0.16, 0.72);
  cavity.position.y = 0.205;
  group.add(cavity);

  // 3. Oil surface
  const oil = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 40, 24),
    new THREE.MeshStandardMaterial({
      color: 0x4b290c,
      roughness: 0.14,
      metalness: 0.02,
    })
  );
  oil.scale.set(1.04, 0.055, 0.67);
  oil.position.y = 0.265;
  group.add(oil);

  // 4. Cotton wick
  const wick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.03, 0.19, 14),
    new THREE.MeshStandardMaterial({ color: 0x2a1b12, roughness: 0.95 })
  );
  wick.position.set(0.25, 0.31, 0);
  wick.rotation.z = -0.24;
  wick.rotation.x = 0.06;
  group.add(wick);

  // 5. Base foot
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.27, 0.055, 32),
    diyaMaterial
  );
  base.scale.set(1.25, 1.0, 0.88);
  base.position.y = -0.13;
  group.add(base);

  // 6-9. Layered additive flame
  const flameAnchor = new THREE.Group();
  flameAnchor.position.set(0.28, 0.43, 0);

  const outerFlame = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 32, 32),
    new THREE.MeshBasicMaterial({
      color: 0xff7a18,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  outerFlame.scale.set(0.62, 1.9, 0.62);
  flameAnchor.add(outerFlame);

  const innerFlame = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 28, 28),
    new THREE.MeshBasicMaterial({
      color: 0xffff9a,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  innerFlame.scale.set(0.58, 1.65, 0.58);
  innerFlame.position.y = -0.02;
  flameAnchor.add(innerFlame);

  const coreFlame = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 24, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffffdf,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  coreFlame.scale.set(0.55, 1.35, 0.55);
  coreFlame.position.y = -0.045;
  flameAnchor.add(coreFlame);

  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 32, 32),
    new THREE.MeshBasicMaterial({
      color: 0xff941f,
      transparent: true,
      opacity: 0.09,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  flameAnchor.add(halo);

  group.add(flameAnchor);
  diyaFlame = flameAnchor;

  // 10. Warm point light
  diyaLight = new THREE.PointLight(0xffa52b, 2.4, 4.5, 1);
  diyaLight.position.set(0.02, 0.48, 0);
  group.add(diyaLight);

  virtualDiya = group;
  scene.add(virtualDiya);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function performVirtualDiya() {
  if (isDiyaActive || !currentModel || !virtualDiya) return;

  isDiyaActive = true;
  virtualDiyaButton.classList.add("active");
  virtualDiyaButton.disabled = true;

  const box = new THREE.Box3().setFromObject(currentModel);
  const modelSize = new THREE.Vector3();
  const modelCenter = new THREE.Vector3();
  box.getSize(modelSize);
  box.getCenter(modelCenter);

  const radiusX = Math.max(modelSize.x * 0.55, 1.25);
  const radiusY = Math.max(modelSize.y * 0.3, 0.75);
  const frontZ = modelCenter.z + 1.15;
  const targetScale = window.innerWidth <= 900 ? 0.18 : 0.25;
  const duration = 2600;
  const startTime = performance.now();

  virtualDiya.visible = true;
  virtualDiya.scale.setScalar(0.01);

  const animateDiya = (now) => {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = easeInOutCubic(progress);

    const angle = -Math.PI / 2 - eased * Math.PI * 2;
    virtualDiya.position.set(
      modelCenter.x + Math.cos(angle) * radiusX,
      modelCenter.y + Math.sin(angle) * radiusY,
      frontZ
    );
    virtualDiya.rotation.y = eased * Math.PI * 2;
    virtualDiya.rotation.z = Math.sin(angle) * 0.12;

    const scaleProgress = progress < 0.12 ? progress / 0.12 : 1;
    virtualDiya.scale.setScalar(0.01 + (targetScale - 0.01) * scaleProgress);

    const timeSec = now * 0.001;
    const flicker =
      Math.sin(timeSec * 19) * 0.07 +
      Math.cos(timeSec * 31) * 0.05 +
      Math.sin(timeSec * 47) * 0.03;

    if (diyaFlame) {
      diyaFlame.scale.set(
        1 + flicker * 0.6,
        1 + flicker * 1.15,
        1 + flicker * 0.6
      );
      diyaFlame.rotation.z = Math.sin(timeSec * 13) * 0.06;
    }

    if (diyaLight) {
      diyaLight.intensity = 2.2 + flicker * 2.8;
    }

    if (progress < 1) {
      diyaAnimationFrame = requestAnimationFrame(animateDiya);
    } else {
      setTimeout(() => fadeOutDiya(targetScale), 350);
    }
  };

  diyaAnimationFrame = requestAnimationFrame(animateDiya);
}

function fadeOutDiya(startScale) {
  const duration = 500;
  const startTime = performance.now();

  const stepFade = (now) => {
    const progress = Math.min((now - startTime) / duration, 1);
    const inv = 1 - progress;
    if (virtualDiya) {
      virtualDiya.scale.setScalar(Math.max(0.001, startScale * inv));
    }
    if (diyaLight) {
      diyaLight.intensity = 2.2 * inv;
    }

    if (progress < 1) {
      diyaAnimationFrame = requestAnimationFrame(stepFade);
    } else {
      if (virtualDiya) virtualDiya.visible = false;
      isDiyaActive = false;
      virtualDiyaButton.classList.remove("active");
      virtualDiyaButton.disabled = false;
    }
  };

  diyaAnimationFrame = requestAnimationFrame(stepFade);
}

// Flower Offering 3D Particles
function createConfettiFlower() {
  const flower = new THREE.Group();
  const petalColor =
    flowerColors[Math.floor(Math.random() * flowerColors.length)];
  const petalMat = new THREE.MeshStandardMaterial({
    color: petalColor,
    roughness: 0.6,
    metalness: 0.05,
    transparent: true,
    opacity: 1,
  });

  const petalGeo = new THREE.SphereGeometry(0.055, 6, 4);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, petalMat);
    petal.scale.set(1.2, 0.25, 0.75);
    petal.position.set(Math.cos(angle) * 0.055, 0, Math.sin(angle) * 0.055);
    petal.rotation.y = -angle;
    flower.add(petal);
  }

  const centerMat = new THREE.MeshStandardMaterial({
    color: 0xffd54f,
    roughness: 0.5,
    transparent: true,
    opacity: 1,
  });
  const center = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 6, 4),
    centerMat
  );
  center.scale.set(1, 0.55, 1);
  flower.add(center);

  const scale = 0.65 + Math.random() * 0.75;
  flower.scale.setScalar(scale);

  return { group: flower, materials: [petalMat, centerMat] };
}

function clearFlowers() {
  if (flowerFrameId) {
    cancelAnimationFrame(flowerFrameId);
    flowerFrameId = null;
  }
  while (activeFlowers.length) {
    const f = activeFlowers.pop();
    scene.remove(f.group);
    f.materials.forEach((m) => m.dispose());
  }
  flowerOfferingButton.classList.remove("active");
  flowerOfferingButton.disabled = false;
}

function startFlowerOffering() {
  if (!currentModel) return;
  clearFlowers();

  flowerOfferingButton.classList.add("active");
  flowerOfferingButton.disabled = true;

  const box = new THREE.Box3().setFromObject(currentModel);
  const modelSize = new THREE.Vector3();
  const modelCenter = new THREE.Vector3();
  box.getSize(modelSize);
  box.getCenter(modelCenter);

  const isCompact =
    window.matchMedia("(pointer: coarse)").matches || window.innerWidth <= 900;
  const count = isCompact ? 15 : 50;
  const startY = modelCenter.y + modelSize.y * 0.75 + 1.0;
  const minY = modelCenter.y - modelSize.y * 0.75;
  const frontZ = modelCenter.z + 0.8;
  const spreadX = Math.max(modelSize.x * 0.9, 1.5);

  for (let i = 0; i < count; i++) {
    const { group, materials } = createConfettiFlower();
    group.position.set(
      modelCenter.x + (Math.random() - 0.5) * spreadX * 2,
      startY + Math.random() * 0.8,
      frontZ + (Math.random() - 0.5) * 1.4
    );
    group.visible = false;
    scene.add(group);

    activeFlowers.push({
      group,
      materials,
      startTime: performance.now(),
      delay: Math.random() * 650,
      maxLife: 4000 + Math.random() * 2000,
      velocityX: (Math.random() - 0.5) * 0.4,
      velocityY: -(0.15 + Math.random() * 0.35),
      velocityZ: (Math.random() - 0.5) * 0.3,
      gravity: 0.32 + Math.random() * 0.22,
      rotationX: (Math.random() - 0.5) * 3.5,
      rotationY: (Math.random() - 0.5) * 3.5,
      rotationZ: (Math.random() - 0.5) * 3.5,
      sway: 0.35 + Math.random() * 0.45,
      swaySpeed: 1.8 + Math.random() * 2.0,
      swayOffset: Math.random() * Math.PI * 2,
      minY,
      lastFrame: performance.now(),
    });
  }

  let prevTime = performance.now();
  const animateFlowers = (now) => {
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    for (let i = activeFlowers.length - 1; i >= 0; i--) {
      const f = activeFlowers[i];
      const elapsed = now - f.startTime - f.delay;
      if (elapsed < 0) continue;

      f.group.visible = true;
      const tSec = elapsed / 1000;

      f.velocityY -= f.gravity * dt;
      f.group.position.x +=
        (f.velocityX + Math.sin(tSec * f.swaySpeed + f.swayOffset) * f.sway) *
        dt;
      f.group.position.y += f.velocityY * dt;
      f.group.position.z +=
        (f.velocityZ + Math.cos(tSec * f.swaySpeed + f.swayOffset) * 0.2) * dt;

      f.group.rotation.x += f.rotationX * dt;
      f.group.rotation.y += f.rotationY * dt;
      f.group.rotation.z += f.rotationZ * dt;

      const lifeRatio = elapsed / f.maxLife;
      if (lifeRatio > 0.72) {
        const opacity = Math.max(0, 1 - (lifeRatio - 0.72) / 0.28);
        f.materials.forEach((m) => {
          m.opacity = opacity;
        });
      }

      if (elapsed >= f.maxLife || f.group.position.y < f.minY) {
        scene.remove(f.group);
        f.materials.forEach((m) => m.dispose());
        activeFlowers.splice(i, 1);
      }
    }

    if (activeFlowers.length > 0) {
      flowerFrameId = requestAnimationFrame(animateFlowers);
    } else {
      flowerFrameId = null;
      flowerOfferingButton.classList.remove("active");
      flowerOfferingButton.disabled = false;
    }
  };

  flowerFrameId = requestAnimationFrame(animateFlowers);
}

// Model Loading & Responsive Framing
function centerModelVertically(targetNdcY) {
  if (!currentModel) return;
  currentModel.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(currentModel);
  const center = new THREE.Vector3();
  box.getCenter(center);

  const projected = center.clone().project(camera);
  const dist = camera.position.distanceTo(center);
  const vFovRad = THREE.MathUtils.degToRad(camera.fov);
  const visibleHeight = 2 * Math.tan(vFovRad / 2) * dist;
  const ndcDiff = targetNdcY - projected.y;
  currentModel.position.y += (ndcDiff * visibleHeight) / 2;
}

function getProjectedScreenBounds(object3D) {
  object3D.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object3D);
  const corners = [
    new THREE.Vector3(box.min.x, box.min.y, box.min.z),
    new THREE.Vector3(box.min.x, box.min.y, box.max.z),
    new THREE.Vector3(box.min.x, box.max.y, box.min.z),
    new THREE.Vector3(box.min.x, box.max.y, box.max.z),
    new THREE.Vector3(box.max.x, box.min.y, box.min.z),
    new THREE.Vector3(box.max.x, box.min.y, box.max.z),
    new THREE.Vector3(box.max.x, box.max.y, box.min.z),
    new THREE.Vector3(box.max.x, box.max.y, box.max.z),
  ];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const c of corners) {
    c.project(camera);
    const sx = (c.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-c.y * 0.5 + 0.5) * window.innerHeight;
    minX = Math.min(minX, sx);
    maxX = Math.max(maxX, sx);
    minY = Math.min(minY, sy);
    maxY = Math.max(maxY, sy);
  }

  return { minX, maxX, minY, maxY };
}

function applyResponsiveModelPosition() {
  if (!currentModel || !currentGodMeta || arSession) return;

  const w = window.innerWidth;
  const rotY =
    w <= 600
      ? currentGodMeta.mobileModelRotationY ?? currentGodMeta.modelRotationY ?? 0
      : currentGodMeta.modelRotationY ?? 0;

  currentModel.rotation.set(0, rotY, 0);

  if (w <= 600) {
    currentModel.scale.setScalar(currentModelBaseScale * 0.72);
    currentModel.position.set(
      DEFAULT_CAMERA_TARGET.x,
      currentModelBasePosition.y,
      currentModelBasePosition.z
    );
    centerModelVertically(1 - 2 * 0.42);
    return;
  }

  if (w <= 900) {
    currentModel.scale.setScalar(currentModelBaseScale * 0.6);
    const x =
      DEFAULT_CAMERA_TARGET.x +
      (currentModelBasePosition.x - DEFAULT_CAMERA_TARGET.x) * 0.55;
    currentModel.position.set(
      x,
      currentModelBasePosition.y,
      currentModelBasePosition.z
    );
    centerModelVertically(0);
    return;
  }

  // Desktop > 900px: start large and shrink until clear of left info panel
  currentModel.scale.setScalar(currentModelBaseScale * 1.05);
  currentModel.position.set(
    currentModelBasePosition.x,
    currentModelBasePosition.y,
    currentModelBasePosition.z
  );

  const infoRect = godInfoEl
    ? godInfoEl.getBoundingClientRect()
    : { right: 420 };
  const safeLeft = infoRect.right + 16;
  const safeRight = window.innerWidth - 20;
  const safeTop = 20;
  const safeBottom = window.innerHeight - 20;

  for (let i = 0; i < 60; i++) {
    const b = getProjectedScreenBounds(currentModel);
    const fits =
      b.minX >= safeLeft &&
      b.maxX <= safeRight &&
      b.minY >= safeTop &&
      b.maxY <= safeBottom;
    if (fits) break;
    currentModel.scale.multiplyScalar(0.98);
  }
}

function disposeModel(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.geometry?.dispose();
      const mats = Array.isArray(child.material)
        ? child.material
        : [child.material];
      mats.forEach((m) => m?.dispose());
    }
  });
}

function loadGod(index) {
  const god = gods[index];
  if (!god) return;

  currentGodIndex = index;
  currentGodMeta = god;
  const thisToken = ++loadToken;

  // Update URL query param
  const url = new URL(window.location.href);
  url.searchParams.set("god", god.id);
  window.history.replaceState({}, "", url);

  // Update carousel active state
  const cards = godSelectorEl.querySelectorAll(".god-card");
  cards.forEach((card, i) => {
    card.classList.toggle("active", i === index);
    if (i === index) {
      card.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  });

  // Stop active story/rituals when switching deity
  stopStoryNarration();
  clearFlowers();

  updateGodInfo(god);
  songsController?.onGodChanged(god);

  modelLoaderEl.classList.add("show");

  gltfLoader.load(
    god.model,
    (gltf) => {
      if (thisToken !== loadToken) {
        disposeModel(gltf.scene);
        return;
      }

      if (currentModel) {
        scene.remove(currentModel);
        disposeModel(currentModel);
        currentModel = null;
      }

      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxSize = Math.max(size.x, size.y, size.z) || 1;
      currentModelBaseScale = 3.2 / maxSize;

      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material) {
            const mats = Array.isArray(child.material)
              ? child.material
              : [child.material];
            mats.forEach((m) => {
              if (typeof m.roughness === "number") {
                m.roughness = Math.max(m.roughness, 0.4);
              }
              if (typeof m.metalness === "number") {
                m.metalness = Math.min(m.metalness, 0.25);
              }
            });
          }
        }
      });

      // Center X/Z at origin and normalize bottom-ish offset via god.modelPosition
      model.position.set(0, 0, 0);
      const wrapper = new THREE.Group();
      model.position.set(-center.x, -center.y, -center.z);
      wrapper.add(model);

      currentModelBasePosition = {
        x: god.modelPosition.x,
        y: god.modelPosition.y,
        z: god.modelPosition.z,
      };

      currentModel = wrapper;
      scene.add(currentModel);

      camera.position.copy(DEFAULT_CAMERA_POS);
      controls.target.copy(DEFAULT_CAMERA_TARGET);
      controls.update();

      applyResponsiveModelPosition();
      modelLoaderEl.classList.remove("show");
    },
    undefined,
    (err) => {
      console.error("Error loading 3D model:", err);
      if (thisToken === loadToken) {
        modelLoaderEl.classList.remove("show");
      }
    }
  );
}

// Info & Language Rendering
function updateGodInfo(god) {
  const isHi = currentLanguage === "hi";
  document.documentElement.lang = isHi ? "hi" : "en";

  godTitleEl.textContent = isHi ? god.titleHi : god.title;
  godNameEl.textContent = isHi ? god.nameHi : god.name;
  godDescriptionEl.textContent = isHi ? god.descriptionHi : god.description;

  godTitleEl.classList.toggle("hindi-display", isHi);
  godNameEl.classList.toggle("hindi-display", isHi);
  godDescriptionEl.classList.toggle("hindi-display", isHi);

  const detailEntries = Object.entries(isHi ? god.detailsHi : god.details);
  detailsEl.innerHTML = "";
  for (const [label, value] of detailEntries) {
    const row = document.createElement("div");
    row.className = "detail-row";

    const labelEl = document.createElement("div");
    labelEl.className = `detail-label${isHi ? " hindi-display" : ""}`;
    labelEl.textContent = label;

    const valueEl = document.createElement("div");
    valueEl.className = `detail-value${isHi ? " hindi-display" : ""}`;
    valueEl.textContent = value;

    row.appendChild(labelEl);
    row.appendChild(valueEl);
    detailsEl.appendChild(row);
  }

  // Update carousel card labels
  const cards = godSelectorEl.querySelectorAll(".god-card");
  cards.forEach((card, idx) => {
    const g = gods[idx];
    const nameSpan = card.querySelector(".card-name");
    if (nameSpan && g) {
      nameSpan.textContent = isHi ? g.nameHi : g.name;
    }
  });

  updateSettingsLanguage(isStoryPlaying);
}

function buildGodSelector() {
  godSelectorEl.innerHTML = "";
  gods.forEach((god, idx) => {
    const card = document.createElement("div");
    card.className = `god-card${idx === currentGodIndex ? " active" : ""}`;
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-label", `Select ${god.name}`);

    const img = document.createElement("img");
    img.src = god.image;
    img.alt = god.name;
    img.loading = "lazy";

    const label = document.createElement("div");
    label.className = "card-name";
    label.textContent = currentLanguage === "hi" ? god.nameHi : god.name;

    card.appendChild(img);
    card.appendChild(label);

    const handleSelect = () => {
      if (idx !== currentGodIndex) {
        loadGod(idx);
      }
    };

    card.addEventListener("click", handleSelect);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleSelect();
      }
    });

    godSelectorEl.appendChild(card);
  });
}

function syncMusicButtonUI() {
  musicButton.classList.toggle("active", isChantingPlaying);
  musicIcon.src = isChantingPlaying
    ? "/assets/icons/pause.webp"
    : "/assets/icons/play.webp";
  musicIcon.alt = isChantingPlaying ? "Pause chanting" : "Play chanting";
}

function toggleMusic() {
  songsController?.togglePlayPause();
}

// Story Narration
function stopStoryNarration() {
  if (narrationAudio) {
    narrationAudio.pause();
    narrationAudio.currentTime = 0;
    narrationAudio = null;
  }
  isStoryPlaying = false;
  storySpeechButton.classList.remove("active");
  updateSettingsLanguage(false);
}

function toggleStoryNarration() {
  if (isStoryPlaying) {
    stopStoryNarration();
    return;
  }

  const god = gods[currentGodIndex];
  if (!god) return;

  const langFile = currentLanguage === "hi" ? "hi" : "en";
  const src = `/assets/narrations/${encodeURIComponent(
    god.narrationFolderName
  )}/${langFile}.mp3`;

  const audio = new Audio(src);
  audio.preload = "auto";
  audio.volume = 0.85;
  narrationAudio = audio;

  const onUnavailable = () => {
    isStoryPlaying = false;
    storySpeechButton.classList.remove("active");
    storySpeechButton.title =
      currentLanguage === "hi"
        ? "इस देवता के लिए कथा ऑडियो उपलब्ध नहीं है"
        : "Narration audio is unavailable for this deity";
  };

  audio.addEventListener("ended", () => {
    stopStoryNarration();
  });

  audio.addEventListener("error", onUnavailable);

  audio
    .play()
    .then(() => {
      isStoryPlaying = true;
      storySpeechButton.classList.add("active");
      updateSettingsLanguage(true);
    })
    .catch(onUnavailable);
}

// Language Toggle
function toggleLanguage() {
  currentLanguage = currentLanguage === "en" ? "hi" : "en";
  languageIcon.src =
    currentLanguage === "hi" ? "/assets/icons/hi.webp" : "/assets/icons/en.webp";
  languageIcon.alt = currentLanguage === "hi" ? "Hindi" : "English";

  if (isStoryPlaying) {
    stopStoryNarration();
  }

  updateGodInfo(gods[currentGodIndex]);
  songsController?.onLanguageChanged();
}

// Settings Popup & Actions
function toggleSettingsPopup(forceState) {
  const next =
    typeof forceState === "boolean"
      ? forceState
      : !settingsPopup.classList.contains("show");
  settingsPopup.classList.toggle("show", next);
  settingsButton.classList.toggle("active", next);
  settingsButton.setAttribute("aria-expanded", String(next));
}

function resetView() {
  camera.position.copy(DEFAULT_CAMERA_POS);
  controls.target.copy(DEFAULT_CAMERA_TARGET);
  controls.update();
  clearFlowers();
  applyResponsiveModelPosition();
}

// WebXR AR Placement
async function configureARPlacement() {
  const isCoarse = window.matchMedia("(pointer: coarse)").matches;
  const ua = navigator.userAgent || "";
  const isMobileUa =
    /Android|iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (!isCoarse || !isMobileUa || !navigator.xr) return;

  try {
    const supported = await navigator.xr.isSessionSupported("immersive-ar");
    if (supported && arSettingRow) {
      arSettingRow.hidden = false;
    }
  } catch {
    // WebXR AR unsupported
  }
}

async function startARSession() {
  if (!navigator.xr || !currentModel) return;
  try {
    const session = await navigator.xr.requestSession("immersive-ar", {
      requiredFeatures: ["hit-test"],
    });
    arSession = session;
    document.body.classList.add("ar-active");

    arModelSnapshot = {
      position: currentModel.position.clone(),
      rotation: currentModel.rotation.clone(),
      scale: currentModel.scale.clone(),
    };

    if (!arPlacementGroup) {
      arPlacementGroup = new THREE.Group();
      scene.add(arPlacementGroup);
    }
    if (!arReticle) {
      arReticle = new THREE.Mesh(
        new THREE.RingGeometry(0.12, 0.16, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffd27a })
      );
      arReticle.matrixAutoUpdate = false;
      arReticle.visible = false;
      scene.add(arReticle);
    }

    arPlacementGroup.add(currentModel);
    currentModel.position.set(0, 0, 0);
    currentModel.scale.setScalar(currentModelBaseScale * 0.45);
    if (particles) particles.visible = false;
    controls.enabled = false;

    await renderer.xr.setSession(session);
    const viewerSpace = await session.requestReferenceSpace("viewer");
    arHitTestSource = await session.requestHitTestSource({ space: viewerSpace });

    const controller = renderer.xr.getController(0);
    controller.addEventListener("select", () => {
      if (arReticle && arReticle.visible && arPlacementGroup) {
        arPlacementGroup.position.setFromMatrixPosition(arReticle.matrix);
      }
    });

    session.addEventListener("end", finishARSession);
  } catch {
    if (arPlacementToggle) arPlacementToggle.checked = false;
  }
}

function finishARSession() {
  document.body.classList.remove("ar-active");
  arSession = null;
  arHitTestSource = null;
  if (arReticle) arReticle.visible = false;
  if (particles) particles.visible = true;
  controls.enabled = true;

  if (currentModel && arModelSnapshot) {
    scene.add(currentModel);
    currentModel.position.copy(arModelSnapshot.position);
    currentModel.rotation.copy(arModelSnapshot.rotation);
    currentModel.scale.copy(arModelSnapshot.scale);
    arModelSnapshot = null;
    applyResponsiveModelPosition();
  }
  if (arPlacementToggle) arPlacementToggle.checked = false;
}

function handleResize() {
  if (!renderer || !camera) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyResponsiveModelPosition();
}

function renderLoop(_timestamp, frame) {
  if (arSession && frame && arHitTestSource && arReticle) {
    const refSpace = renderer.xr.getReferenceSpace();
    const hits = frame.getHitTestResults(arHitTestSource);
    if (hits.length > 0 && refSpace) {
      const pose = hits[0].getPose(refSpace);
      if (pose) {
        arReticle.visible = true;
        arReticle.matrix.fromArray(pose.transform.matrix);
      }
    } else {
      arReticle.visible = false;
    }
  }

  if (particles) {
    particles.rotation.y += 0.00015;
  }
  if (autoRotate && currentModel && !arSession) {
    currentModel.rotation.y += 0.0012;
  }
  controls.update();
  renderer.render(scene, camera);
}

// Event Wiring
function bindEvents() {
  languageButton.addEventListener("click", toggleLanguage);
  storySpeechButton.addEventListener("click", toggleStoryNarration);
  musicButton.addEventListener("click", toggleMusic);

  settingsButton.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleSettingsPopup();
  });
  settingsClose.addEventListener("click", () => toggleSettingsPopup(false));
  document.addEventListener("click", (e) => {
    if (
      settingsPopup.classList.contains("show") &&
      !settingsPopup.contains(e.target) &&
      !settingsButton.contains(e.target)
    ) {
      toggleSettingsPopup(false);
    }
  });

  autoRotateToggle.addEventListener("change", (e) => {
    autoRotate = e.target.checked;
  });

  fullscreenToggle.addEventListener("change", async (e) => {
    try {
      if (e.target.checked) {
        await document.documentElement.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      fullscreenToggle.checked = Boolean(document.fullscreenElement);
    }
  });

  document.addEventListener("fullscreenchange", () => {
    fullscreenToggle.checked = Boolean(document.fullscreenElement);
  });

  if (arPlacementToggle) {
    arPlacementToggle.addEventListener("change", (e) => {
      if (e.target.checked) {
        startARSession();
      } else if (arSession) {
        arSession.end();
      }
    });
  }

  resetViewButton.addEventListener("click", resetView);

  virtualDiyaButton.addEventListener("click", () => {
    performVirtualDiya();
    songsController?.logOffering("diyas");
  });
  flowerOfferingButton.addEventListener("click", () => {
    startFlowerOffering();
    songsController?.logOffering("flowers");
  });
  templeBellButton.addEventListener("click", () => {
    playPrayerSound("bell", templeBellButton);
    songsController?.logOffering("bells");
  });
  fastBellButton.addEventListener("click", () => {
    playPrayerSound("fastBell", fastBellButton);
    songsController?.logOffering("bells");
  });
  shankhButton.addEventListener("click", () => {
    playPrayerSound("shankh", shankhButton);
    songsController?.logOffering("shankh");
  });
}

// Boot
buildGodSelector();
initThree();
songsController = createSongsDrawerController({
  getCurrentGod: () => gods[currentGodIndex],
  getCurrentLanguage: () => currentLanguage,
  onPlaybackChange: (playing) => {
    isChantingPlaying = playing;
    syncMusicButtonUI();
  },
});
bindEvents();
loadGod(currentGodIndex);
