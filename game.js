/**
 * Meccha Chameleon 3D Multiplayer Client - Stylized 3D Spaceship Interior
 */

// Core Networking
let socket = null;
let myId = null;
let myRole = 'LOBBY'; 
let gameState = 'LOBBY';
let isDead = false;
let myNickname = 'Astronaut';
let preferredRole = 'CHAMELEON'; 
let isGameFrozen = false; 
let scoreboardTimerVal = 5;
let scoreboardInterval = null; 
const touchTauntBtn = document.getElementById('touch-taunt-btn');
const pcControlsGuide = document.getElementById('pc-controls-guide');
let audioListener = null; 

// Game configuration
const GRID_SIZE = 18;
const TILE_SIZE = 4;
const MAP_BOUNDS = (GRID_SIZE * TILE_SIZE) / 2;

// Three.js Core
let scene, camera, renderer;
let propsList = []; 
let remotePlayers = {}; 
let localPlayer = null; 
let physicsPos = new THREE.Vector3(0, 0, 0);
let physicsAccumulator = 0;
let collidableObjects = [];
let collidersList = [];
let collisionGroup = null;
let localPlayerModel = null; 
let localGun = null; 

// First-Person Control Objects
let pitchObject = new THREE.Object3D(); 
pitchObject.rotation.order = 'YXZ'; // Yaw-Pitch rotation order to prevent diagonal rolling
let isPointerLocked = false;
let isDragRotating = false; // Drag to rotate screen flag
let isTouchDevice = false;

// Gravity direction
let gravityDir = 1; 
let cameraRoll = 0; 
let gravityPads = []; 
let exposedWires = []; 
let vents = []; 

// All Jump Pad (Bounce Pad) locations across Central Lobby, Rooms, and Corner High-Structure Zones
const bouncePadLocations = [
  { x: 0, z: -7.2 },       // Central Lobby South
  { x: 0, z: 7.2 },        // Central Lobby North
  { x: -13.0, z: -23.0 },  // Giant Donut Center Hole Jump Pad (Escape Launch Pad)
  { x: -24.0, z: 24.0 },   // Room A (NW Bed/Desk Room)
  { x: 24.0, z: -24.0 },   // Room B (NE Lab Specimen Room)
  { x: 24.0, z: 24.0 },    // Room C (SE Lounge Rest Room)
  { x: -16.0, z: -20.0 },  // NW Zone (Giant Donut / Hydroponic area)
  { x: 18.0, z: -12.0 },   // NE Zone (Lego Castle / Platform area)
  { x: 16.0, z: 14.0 },    // SE Zone (Ice Cream Tower / Platform area)
  { x: -16.0, z: 10.0 }    // SW Zone (Giant Duck / Platform area)
];

// Interactive landmark items for animations
let reactorCoreMesh;
let hologramScreenMesh;
let saturnPlanet;
let spaceNebulaMesh;
let spaceParticles = null;
let particleCount = 200;
let velocities = [];

// Stylized textures
let texFloorColor;
let texWallColor;
let texSpace;

// Touch Control variables
let joyStartPos = { x: 0, y: 0 };
let joyMoveVector = { x: 0, y: 0 }; 
let isJoyActive = false;
let lastTouchPos = { x: 0, y: 0 };
let isTouchDragging = false;
let joystickTouchId = null;
let dragTouchId = null;
let roundStartTime = null;
let isTeacherPlayer = false;

// Player Keyboard inputs
let keysPressed = {};
let isCrouched = false;
let isLyingDown = false; // Lying Down state
let isClimbing = false;
let isFlying = false;
let isMouseDown = false;
let lastMousePos = { x: 0, y: 0 };
let isEyedropperActive = false;
let isBrushActive = false; // Brush Mode state
let activeBrushSize = 'medium'; // 'small', 'medium', 'large'
const BRUSH_SIZES = { small: 12, medium: 26, large: 52 };
let lastPaintUV = null; // Track coordinates for brush path interpolation
let myPaintStrokes = []; // Track local player's custom painting strokes
let isDescending = false; // Descending flight state
let lastRemotePaintUV = {}; // Track coordinates for remote player brush interpolation
let isLockedInPlace = false; // Stick/Anchor status
let isFreeCam = false; // Free spec camera mode state
let isInputLockedByFreeCam = false; // Temporary input lock when exiting Free Cam
let baseRadius = 0.47;
let charHeight = 1.4;
let lastPointerLockTime = 0; // Guard variable to prevent initial jump after pointer lock
const PC_MOUSE_SENSITIVITY = 0.0022; // Ultra smooth and responsive PC first person look sensitivity
const DRAG_LOOK_SENSITIVITY = 0.0035; // Custom third person canvas mouse/touch drag sensitivity
let accumulatedMouseX = 0; // Accumulated mouse delta-x for frame-synchronized rendering
let accumulatedMouseY = 0; // Accumulated mouse delta-y for frame-synchronized rendering

// BGM variables for Gourmet Race BGM (Internet Archive stream)
const BGM_URL = 'https://archive.org/download/kirby-super-star-1996-ost/Kirby%20Super%20Star%20-%2027.%20Gourmet%20Race%20-%20Pumpkin%20Grand%20%28Run%2C%20Kirby%2C%20Run%21%29.mp3';
let bgmAudio = new Audio(BGM_URL);
bgmAudio.loop = true;
bgmAudio.volume = 0.22; // Moderate, enjoyable background level
let bgmEnabled = false; // Starts disabled/stopped as requested
let currentRemainingTime = 120; // Timer tracking for low-time tension SFX
let lastHeartbeatTime = 0; // Timestamp tracking for heartbeat pace acceleration

function startBGM() {
  if (isTouchDevice) return;
  if (bgmEnabled && bgmAudio && bgmAudio.paused) {
    bgmAudio.play().catch(e => console.log("BGM play blocked:", e));
  }
}

function toggleBGM() {
  if (isTouchDevice) return;
  bgmEnabled = !bgmEnabled;
  const lobbyBtn = document.getElementById('bgm-toggle-btn');
  const hudBtn = document.getElementById('hud-bgm-toggle-btn');
  
  if (bgmEnabled) {
    if (bgmAudio) {
      bgmAudio.play().catch(e => console.log("BGM play failed:", e));
    }
    if (lobbyBtn) {
      lobbyBtn.textContent = '🎵 재생 중';
      lobbyBtn.style.color = '#00f0ff';
      lobbyBtn.style.borderColor = '#00f0ff';
    }
    if (hudBtn) {
      hudBtn.textContent = '🎵 BGM ON';
      hudBtn.style.color = '#00f0ff';
      hudBtn.style.borderColor = '#00f0ff';
    }
  } else {
    if (bgmAudio) {
      bgmAudio.pause();
    }
    if (lobbyBtn) {
      lobbyBtn.textContent = '🎵 재생하기';
      lobbyBtn.style.color = '#8e9bb0';
      lobbyBtn.style.borderColor = '#8e9bb0';
    }
    if (hudBtn) {
      hudBtn.textContent = '🎵 BGM OFF';
      hudBtn.style.color = '#8e9bb0';
      hudBtn.style.borderColor = '#8e9bb0';
    }
  }
}
let bodyColors = {
  head: '#ffffff',
  torso: '#ffffff',
  arms: '#ffffff',
  legs: '#ffffff'
};

// Seamless Repeating Flower Pattern Floor globals and texture builder
const TILE_COLORS = [
  '#ff3131', // Red
  '#00f0ff', // Cyan
  '#39ff14', // Green
  '#ffaa00', // Orange
  '#ff00ff', // Magenta
  '#7c4dff', // Purple
  '#ffff00', // Yellow
  '#ff66b2', // Pink
  '#00e676'  // Bright green
];

// 9 flower nodes in a 512x512 canvas layout for dense seamless overlapping flowerbed (sizes scaled up 1.6x for maximum overlap)
const flowerNodes = [
  { x: 100/512, y: 100/512, size: 368/512, colorOffset: 0.1 },
  { x: 350/512, y: 120/512, size: 384/512, colorOffset: 0.3 },
  { x: 120/512, y: 380/512, size: 352/512, colorOffset: 0.5 },
  { x: 400/512, y: 380/512, size: 400/512, colorOffset: 0.7 },
  { x: 256/512, y: 256/512, size: 376/512, colorOffset: 0.9 },
  { x: 250/512, y: 40/512,  size: 352/512, colorOffset: 0.2 },
  { x: 40/512,  y: 240/512, size: 368/512, colorOffset: 0.4 },
  { x: 470/512, y: 250/512, size: 352/512, colorOffset: 0.6 },
  { x: 260/512, y: 470/512, size: 368/512, colorOffset: 0.8 }
];
const chameleonZones = [];
const dollsData = [];

function generateDollsData() {
  dollsData.length = 0;
  let seed = 77777;
  function seededDollRandom() {
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
  }

  const pileCenterX = -10.0;
  const pileCenterZ = 8.0;

  // 결정론적 랜덤으로 5개의 가짜 오각 별 인형 인덱스 선정 (총 110개 중 5개)
  const fakeFiveIndices = new Set();
  while (fakeFiveIndices.size < 5) {
    fakeFiveIndices.add(Math.floor(seededDollRandom() * 110));
  }

  // 결정론적 랜덤으로 점프하는 인형 5개 인덱스 선정 (110개 중 5개)
  const jumpIndices = new Set();
  while (jumpIndices.size < 5) {
    jumpIndices.add(Math.floor(seededDollRandom() * 110));
  }
  
  // 5개 층(Layer) 정보 정의 - 110개로 쾌적 조율
  const layers = [
    { yBase: 0.0, maxR: 8.0, count: 50 },
    { yBase: 0.55, maxR: 6.2, count: 30 },
    { yBase: 1.1, maxR: 4.4, count: 15 },
    { yBase: 1.65, maxR: 2.8, count: 10 },
    { yBase: 2.2, maxR: 1.2, count: 5 }
  ];

  let totalIndex = 0;
  layers.forEach(layer => {
    const placedInLayer = [];
    
    for (let i = 0; i < layer.count; i++) {
      let found = false;
      let dx = 0, dz = 0;
      let scaleX = 0, scaleY = 0, scaleZ = 0;
      
      // 위치 탐색 (각 층 내부에서 자연스럽게 분포 및 겹침 체크)
      for (let attempt = 0; attempt < 50; attempt++) {
        const angle = seededDollRandom() * Math.PI * 2;
        const r = seededDollRandom() * layer.maxR;
        dx = Math.cos(angle) * r;
        dz = Math.sin(angle) * r;

        // 기계 부품/우주선 파편 크기 다양화 (Scale 다양성 부여)
        const sX = 0.8 + seededDollRandom() * 0.45;
        const sY = 0.8 + seededDollRandom() * 0.45;
        const sZ = 0.7 + seededDollRandom() * 0.35;
        
        let overlap = false;
        for (const placed of placedInLayer) {
          const distSq = (dx - placed.dx) * (dx - placed.dx) + (dz - placed.dz) * (dz - placed.dz);
          if (distSq < 0.65 * 0.65) { // 촘촘한 적재 분포 마진
            overlap = true;
            break;
          }
        }
        if (!overlap) {
          scaleX = sX;
          scaleY = sY;
          scaleZ = sZ;
          found = true;
          break;
        }
      }

      if (!found) {
        const angle = seededDollRandom() * Math.PI * 2;
        const r = seededDollRandom() * layer.maxR;
        dx = Math.cos(angle) * r;
        dz = Math.sin(angle) * r;
        scaleX = 1.0;
        scaleY = 1.0;
        scaleZ = 0.9;
      }

      placedInLayer.push({ dx, dz });

      const rotX = Math.PI / 2;
      const rotY = seededDollRandom() * Math.PI * 2;
      const rotZ = 0;
      const color = TILE_COLORS[Math.floor(seededDollRandom() * TILE_COLORS.length)];

      // 돔형 경사면 효과: 중심부에 가까울수록 아주 미세한 추가 높이를 더해 경사를 매끄럽게 보정
      const dist = Math.sqrt(dx * dx + dz * dz);
      const dy = layer.yBase + Math.max(0, (8.0 - dist) * 0.08) + 0.05;

      dollsData.push({
        x: pileCenterX + dx,
        y: dy,
        z: pileCenterZ + dz,
        origX: pileCenterX + dx,
        origY: dy,
        origZ: pileCenterZ + dz,
        origRotX: rotX,
        origRotY: rotY,
        origRotZ: rotZ,
        sx: 0.62 * scaleX, // 콜라이더 X 반경 (매끄러운 이동 및 끼임 방지를 위해 0.65 -> 0.62로 살짝 보정)
        sy: 0.22 * scaleY, // 콜라이더 Y 두께
        sz: 0.62 * scaleZ, // 콜라이더 Z 반경
        scaleX: scaleX,
        scaleY: scaleY,
        scaleZ: scaleZ,
        rotX: rotX,
        rotY: rotY,
        rotZ: rotZ,
        color: color,
        vx: 0,
        vy: 0, // Y 속도 추가
        vz: 0,
        isDynamic: false,
        isReturning: false,
        returnTimer: 0,
        canJump: jumpIndices.has(totalIndex), // 110개 중 정확히 5개의 인형만 점프 허용
        isFakeFivePoint: fakeFiveIndices.has(totalIndex)
      });

      totalIndex++;
    }
  });
}

// Call on startup
generateDollsData();

function isInAnyRoom(x, z) {
  // Avoid SW Room, NE Room, SE Room, NW Room (boundary is 17.5m)
  return Math.abs(x) > 17.5 && Math.abs(z) > 17.5;
}

function generateChameleonZones() {
  chameleonZones.length = 0;
  let seed = 54321; // Fixed seed for identical random zones across all connected clients!
  function seededRandom() {
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
  }
  
  let attempts = 0;
  while (chameleonZones.length < 1 && attempts < 500) {
    attempts++;
    const cx = 10.0 + (seededRandom() * 10.0 - 5.0); // (10.0, -8.0) 기준 ±5m 분산
    const cz = -8.0 + (seededRandom() * 10.0 - 5.0);
    const radius = 8.8; // Fixed radius of 8.8 meters for 1.35x expansion
    
    // SW Room, NE Room, SE Room, NW Room (boundary is 17.5m) 피하기
    if (isInAnyRoom(cx, cz)) continue;

    // 중요 오브젝트들과의 거리 측정
    const distReactor = Math.sqrt(cx * cx + cz * cz);
    const distDoll = Math.sqrt((cx - (-10.0)) * (cx - (-10.0)) + (cz - 8.0) * (cz - 8.0));
    const distObsS = Math.sqrt(cx * cx + (cz - (-10.0)) * (cz - (-10.0)));
    const distObsN = Math.sqrt(cx * cx + (cz - 10.0) * (cz - 10.0));
    const distPadS = Math.sqrt(cx * cx + (cz - (-7.2)) * (cz - (-7.2)));
    const distPadN = Math.sqrt(cx * cx + (cz - 7.2) * (cz - 7.2));

    // 겹침 여부 판단 (각각의 임계 거리 이하인 경우 겹침)
    const overlapsReactor = distReactor < (3.5 + radius);
    const overlapsDoll = distDoll < (8.0 + radius);
    const overlapsObsS = distObsS < (4.0 + radius);
    const overlapsObsN = distObsN < (4.0 + radius);
    const overlapsPadS = distPadS < (2.5 + radius);
    const overlapsPadN = distPadN < (2.5 + radius);

    if (!overlapsReactor && !overlapsDoll && !overlapsObsS && !overlapsObsN && !overlapsPadS && !overlapsPadN) {
      chameleonZones.push({ x: cx, z: cz, r: radius });
    }
  }
}

const generatedHexagons = [];

function generateFloorHexagons() {
  generatedHexagons.length = 0;
  if (chameleonZones.length === 0) return;
  const zone = chameleonZones[0];
  
  let seed = 99999;
  function seededRandomDraw() {
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
  }
  
  const numHexagons = 2400; // High density to ensure absolutely zero black spaces show
  const hexSize = 0.51; // 1.35x scaled up hexSize (0.38 * 1.35 = 0.513)
  
  for (let i = 0; i < numHexagons; i++) {
    const theta = seededRandomDraw() * Math.PI * 2;
    // Uniform radial distribution: sqrt(rand) * radius
    const dist = Math.sqrt(seededRandomDraw()) * (zone.r + hexSize * 0.5);
    const hx = zone.x + Math.cos(theta) * dist;
    const hz = zone.z + Math.sin(theta) * dist;
    const rot = seededRandomDraw() * Math.PI * 2;
    
    const colorIndex = Math.floor(seededRandomDraw() * TILE_COLORS.length);
    const color = TILE_COLORS[colorIndex];
    
    generatedHexagons.push({ x: hx, z: hz, r: hexSize, rot: rot, color: color });
  }
}

// Generate the single zone and its hexagons immediately on load
generateChameleonZones();
generateFloorHexagons();

function isInChameleonZone(x, z) {
  for (const zone of chameleonZones) {
    const dx = x - zone.x;
    const dz = z - zone.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < zone.r) {
      return true;
    }
  }
  return false;
}

function isPointInHexagon(px, pz, hx, hz, R, rot) {
  const dx = px - hx;
  const dz = pz - hz;
  const cos = Math.cos(-rot);
  const sin = Math.sin(-rot);
  const qx = dx * cos - dz * sin;
  const qz = dx * sin + dz * cos;
  
  const h = R * Math.sqrt(3) / 2;
  const ax = Math.abs(qx);
  const az = Math.abs(qz);
  if (ax > R || az > h) return false;
  return (h - az) * R >= ax * h;
}

function findClosestFlower(worldX, worldZ) {
  if (!isInChameleonZone(worldX, worldZ)) {
    return { x: worldX, z: worldZ, color: '#1e1f29' };
  }
  
  // Search from top layer to bottom layer (reverse order)
  for (let i = generatedHexagons.length - 1; i >= 0; i--) {
    const hex = generatedHexagons[i];
    if (isPointInHexagon(worldX, worldZ, hex.x, hex.z, hex.r, hex.rot)) {
      return { x: hex.x, z: hex.z, color: hex.color };
    }
  }
  
  // Fallback to simple distance check if slightly outside the hexagon bodies
  let closestHex = null;
  let minDistanceSq = Infinity;
  for (let i = 0; i < generatedHexagons.length; i++) {
    const hex = generatedHexagons[i];
    const dx = worldX - hex.x;
    const dz = worldZ - hex.z;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDistanceSq) {
      minDistanceSq = distSq;
      closestHex = hex;
    }
  }
  
  if (closestHex) {
    return { x: closestHex.x, z: closestHex.z, color: closestHex.color };
  }
  return { x: worldX, z: worldZ, color: '#1e1f29' };
}

function createFlowerFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d');
  const S = 2048;

  const zone = chameleonZones[0];

  // Background - Beautiful dark pastel purple base to hide any microscopic gaps
  ctx.fillStyle = '#4a148c';
  ctx.fillRect(0, 0, S, S);

  // Hexagon drawing helper - ONLY solid fill color, NO strokes or overlays
  function drawRotatedHexagon(x, y, size, rotation, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    
    // Scale up slightly by 1.02 to ensure absolute gapless overlap
    const drawSize = size * 1.02;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      const hx = Math.cos(angle) * drawSize;
      const hy = Math.sin(angle) * drawSize;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    
    ctx.restore();
  }

  // Draw the generated hexagons in order, mapped exactly to the circular zone bounding box
  const halfSize = zone.r;
  const doubleSize = zone.r * 2.0;

  generatedHexagons.forEach(hex => {
    // Map absolute world coordinate to local canvas space [0, 2048]
    const px = (hex.x - (zone.x - halfSize)) / doubleSize * S;
    const py = (hex.z - (zone.z - halfSize)) / doubleSize * S;
    const pSize = hex.r / doubleSize * S;
    
    drawRotatedHexagon(px, py, pSize, hex.rot, hex.color);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter; // Highest quality mipmapping filtering!
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  
  if (renderer) {
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  } else {
    texture.anisotropy = 16;
  }

  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

// Client gameplay vars
let hunterHp = 100;
let shootCooldown = false;
let morphTargetProp = null; 
let myCurrentMorph = { type: 'default', color: '#ffffff' };
let clientPropsData = []; 
let hostId = null; // ID of the lobby host

// Particles
let particles = [];
let clock = new THREE.Clock();
let roomDoorA = null; // Interactive room A door
let roomDoorB = null; // Interactive room B door
let roomDoorC = null; // Interactive room C door
let velocityY = 0;
let isGrounded = true;

// DOM Elements
const canvasContainer = document.getElementById('canvas-container');
const crosshair = document.getElementById('crosshair');
const hud = document.getElementById('hud');
const startScreen = document.getElementById('start-screen');
const gameoverScreen = document.getElementById('gameover-screen');
const gameoverTitle = document.getElementById('gameover-title');
const gameoverReason = document.getElementById('gameover-reason');
const aimBlocker = document.getElementById('aim-blocker');

// Touch specific DOM
const mobileControls = document.getElementById('mobile-controls');
const joystickBase = document.getElementById('joystick-base');
const joystickHandle = document.getElementById('joystick-handle');
const touchShootBtn = document.getElementById('touch-shoot-btn');
const touchMorphBtn = document.getElementById('touch-morph-btn');
const touchStickBtn = null;
const touchJumpBtn = document.getElementById('touch-jump-btn');
const touchCrouchBtn = document.getElementById('touch-crouch-btn');
const touchClimbBtn = document.getElementById('touch-climb-btn');
const touchDescendBtn = document.getElementById('touch-descend-btn');
const touchLieBtn = document.getElementById('touch-lie-btn');

const timerVal = document.getElementById('timer-val');
const myRoleVal = document.getElementById('my-role-val');
const targetPropSwatch = document.getElementById('target-prop-swatch');
const myMorphSwatch = document.getElementById('my-morph-swatch');
const hunterHud = document.getElementById('hunter-hud');
const camoHud = document.getElementById('camo-hud');
const hunterHpVal = document.getElementById('hunter-hp-val');
const hunterHpBar = document.getElementById('hunter-hp-bar');

// Lobby View & Room Management DOM
const roomSelectView = document.getElementById('room-select-view');
const lobbyView = document.getElementById('lobby-view');
const roomNameInput = document.getElementById('room-name-input');
const createRoomBtn = document.getElementById('create-room-btn');
const roomListContainer = document.getElementById('room-list-container');
const currentRoomTitle = document.getElementById('current-room-title');
const leaveRoomBtn = document.getElementById('leave-room-btn');

const nicknameInput = document.getElementById('nickname-input');
const roleHiderBtn = document.getElementById('role-hider-btn');
const roleHunterBtn = document.getElementById('role-hunter-btn');
const joinBtn = document.getElementById('join-btn');
const startGameBtn = document.getElementById('start-game-btn');
const lobbyStatus = document.getElementById('lobby-status');
const lobbyBtn = document.getElementById('lobby-btn');
const readyBtn = document.getElementById('ready-btn');
const lobbyPlayerList = document.getElementById('lobby-player-list');

const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatMessagesBox = document.getElementById('chat-messages-box');

// Materials
const ghostMaterial = new THREE.MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.4, wireframe: true });
const whiteHumanMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.08,
  metalness: 0.05
});

// Procedural Metal Panel Texture (slate metal with seams and circular bolts)
function createStylizedPanelTexture(baseColorHex, lineColorHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Base metallic color
  ctx.fillStyle = baseColorHex; 
  ctx.fillRect(0, 0, 512, 512);

  // Draw panel division seams
  ctx.strokeStyle = lineColorHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 506);
  ctx.beginPath();
  ctx.moveTo(256, 0); ctx.lineTo(256, 512);
  ctx.moveTo(0, 256); ctx.lineTo(512, 256);
  ctx.stroke();

  // Draw steel rivet bolts in corners
  ctx.fillStyle = '#78909c';
  ctx.strokeStyle = '#1a2327';
  ctx.lineWidth = 1.5;
  const bolts = [
    [20, 20], [236, 20], [20, 236], [236, 236],
    [276, 20], [492, 20], [276, 236], [492, 236],
    [20, 276], [236, 276], [20, 492], [236, 492],
    [276, 276], [492, 276], [276, 492], [492, 492]
  ];

  bolts.forEach(([bx, by]) => {
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // bolt thread slot
    ctx.beginPath();
    ctx.moveTo(bx - 4, by - 2); ctx.lineTo(bx + 4, by + 2);
    ctx.stroke();
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Procedural Anti-slip Metal Grating Floor
function createGratingFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Dark industrial base
  ctx.fillStyle = '#151d27';
  ctx.fillRect(0, 0, 128, 128);

  // Draw diagonal steel grids (highly readable anti-slip look)
  ctx.strokeStyle = '#2d3846';
  ctx.lineWidth = 3;
  for (let i = -128; i < 256; i += 12) {
    ctx.beginPath();
    ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + 128, 0); ctx.lineTo(i, 128);
    ctx.stroke();
  }

  // Plate borders
  ctx.strokeStyle = '#0a0d12';
  ctx.lineWidth = 4;
  ctx.strokeRect(1, 1, 126, 126);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Procedural Space Nebula
function createStylizedSpaceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(256, 256, 10, 256, 256, 280);
  grad.addColorStop(0, '#0c1020');
  grad.addColorStop(1, '#02040b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = 'rgba(0, 240, 255, 0.35)';
  for (let i = 0; i < 20; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    const rad = Math.random() * 3 + 2;
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

// Rebuild colliders lists (collidersList for platform height checks, collidableObjects for horizontal Raycasts)
function rebuildColliders() {
  collidersList = [];
  
  // SW Room Furniture (Scaled by 1.4x (X/Z) and 1.15x (Y) visually, 100% matching collision boundaries!)
  collidersList.push({ x: -MAP_BOUNDS + 5.6, y: 0.46, z: MAP_BOUNDS - 5.6, sx: 2.8, sy: 1.12, sz: 1.4, shape: 'box' }); // Desk Top/Legs
  collidersList.push({ x: -MAP_BOUNDS + 5.6, y: 1.38, z: MAP_BOUNDS - 5.6 - 0.28, sx: 1.12, sy: 0.78, sz: 0.28, shape: 'box' }); // Monitor
  collidersList.push({ x: -MAP_BOUNDS + 5.6, y: 0.23, z: MAP_BOUNDS - 10.0, sx: 3.36, sy: 0.66, sz: 3.08, shape: 'box' }); // Bed
  collidersList.push({ x: -MAP_BOUNDS + 5.6, y: 0.575, z: MAP_BOUNDS - 7.7, sx: 0.84, sy: 1.35, sz: 0.84, shape: 'box' }); // Gaming Chair
  collidersList.push({ x: -MAP_BOUNDS + 16.8, y: 0.8, z: MAP_BOUNDS - 5.6, sx: 1.4, sy: 1.81, sz: 1.4, shape: 'cylinder' }); // Flower Pot
  collidersList.push({ x: -MAP_BOUNDS + 8.5, y: 4.0, z: MAP_BOUNDS - 0.075, sx: 4.0, sy: 3.0, sz: 0.15, shape: 'box' }); // Huge Picture Frame
  
  // NE Room Furniture
  collidersList.push({ x: MAP_BOUNDS - 8.4, y: 1.61, z: -MAP_BOUNDS + 8.4, sx: 2.52, sy: 3.42, sz: 2.52, shape: 'cylinder' }); // Specimen capsule
  collidersList.push({ x: MAP_BOUNDS - 12.6, y: 4.025, z: -MAP_BOUNDS + 0.084, sx: 5.6, sy: 2.875, sz: 0.168, shape: 'box' }); // Whiteboard
  
  // SE Room Furniture
  collidersList.push({ x: MAP_BOUNDS - 8.4, y: 0.46, z: MAP_BOUNDS - 7.0, sx: 4.2, sy: 1.12, sz: 1.26, shape: 'box' }); // Sofa
  collidersList.push({ x: MAP_BOUNDS - 8.4, y: 0.23, z: MAP_BOUNDS - 11.2, sx: 2.24, sy: 0.66, sz: 1.26, shape: 'box' }); // Coffee table
  
  // Reactor Core (Central Reactor Core collision boundary)
  // 1. Central Core Column (Radius 1.6)
  collidersList.push({ x: 0, y: 4.0, z: 0, sx: 3.2, sy: 8.0, sz: 3.2, shape: 'cylinder' });
  // 2. Heavy steel ring harnesses (Radius 1.9, height 0.3)
  collidersList.push({ x: 0, y: 2.2 + 0.125, z: 0, sx: 3.8, sy: 0.3, sz: 3.8, shape: 'cylinder' });
  collidersList.push({ x: 0, y: 4.0 + 0.125, z: 0, sx: 3.8, sy: 0.3, sz: 3.8, shape: 'cylinder' });
  collidersList.push({ x: 0, y: 5.8 + 0.125, z: 0, sx: 3.8, sy: 0.3, sz: 3.8, shape: 'cylinder' });

  // Structural Columns on Outer Walls (Columns remain standard wall structure scale)
  for (let x = -MAP_BOUNDS + 6; x < MAP_BOUNDS; x += 12) {
    collidersList.push({ x: -MAP_BOUNDS + 0.4, y: 4.0, z: x, sx: 0.8, sy: 8.0, sz: 0.8, shape: 'box' });
    collidersList.push({ x: MAP_BOUNDS - 0.4, y: 4.0, z: x, sx: 0.8, sy: 8.0, sz: 0.8, shape: 'box' });
  }
  
  // Outer Boundary Walls (North, South, West, East) to prevent clipping outside the map
  collidersList.push({ x: 0, y: 4.0, z: -MAP_BOUNDS - 0.5, sx: MAP_BOUNDS * 2 + 1.0, sy: 12.0, sz: 1.0, shape: 'box' });
  collidersList.push({ x: 0, y: 4.0, z: MAP_BOUNDS + 0.5, sx: MAP_BOUNDS * 2 + 1.0, sy: 12.0, sz: 1.0, shape: 'box' });
  collidersList.push({ x: -MAP_BOUNDS - 0.5, y: 4.0, z: 0, sx: 1.0, sy: 12.0, sz: MAP_BOUNDS * 2 + 1.0, shape: 'box' });
  collidersList.push({ x: MAP_BOUNDS + 0.5, y: 4.0, z: 0, sx: 1.0, sy: 12.0, sz: MAP_BOUNDS * 2 + 1.0, shape: 'box' });
  
  // Cockpit Console
  collidersList.push({ x: 0, y: 0.69, z: -MAP_BOUNDS + 7.0, sx: 8.4, sy: 1.58, sz: 2.1, shape: 'box' });
  
  // --- 전망대 타워 충돌체 (Observatory Tower Colliders - South & North 대칭 등록) ---
  // South Observatory (z = -10.0)
  collidersList.push({ x: 0, y: 2.5, z: -10.0, sx: 1.0, sy: 5.0, sz: 1.0, shape: 'cylinder' });
  collidersList.push({ x: 0, y: 5.0, z: -10.0, sx: 5.0, sy: 0.2, sz: 5.0, shape: 'box' });
  collidersList.push({ x: 0, y: 5.5, z: -12.5, sx: 5.0, sy: 1.0, sz: 0.1, shape: 'box' }); 
  collidersList.push({ x: 0, y: 5.5, z: -7.5, sx: 5.0, sy: 1.0, sz: 0.1, shape: 'box' });  
  collidersList.push({ x: -2.5, y: 5.5, z: -10.0, sx: 0.1, sy: 1.0, sz: 5.0, shape: 'box' }); 
  collidersList.push({ x: 2.5, y: 5.5, z: -10.0, sx: 0.1, sy: 1.0, sz: 5.0, shape: 'box' });  

  // North Observatory (z = 10.0 Symmetric)
  collidersList.push({ x: 0, y: 2.5, z: 10.0, sx: 1.0, sy: 5.0, sz: 1.0, shape: 'cylinder' });
  collidersList.push({ x: 0, y: 5.0, z: 10.0, sx: 5.0, sy: 0.2, sz: 5.0, shape: 'box' });
  collidersList.push({ x: 0, y: 5.5, z: 12.5, sx: 5.0, sy: 1.0, sz: 0.1, shape: 'box' }); 
  collidersList.push({ x: 0, y: 5.5, z: 7.5, sx: 5.0, sy: 1.0, sz: 0.1, shape: 'box' });  
  collidersList.push({ x: -2.5, y: 5.5, z: 10.0, sx: 0.1, sy: 1.0, sz: 5.0, shape: 'box' }); 
  collidersList.push({ x: 2.5, y: 5.5, z: 10.0, sx: 0.1, sy: 1.0, sz: 5.0, shape: 'box' });
  
  // SW Room Walls
  collidersList.push({ x: -MAP_BOUNDS + 3, y: 4.0, z: MAP_BOUNDS - 14, sx: 6, sy: 8.0, sz: 0.4, shape: 'box' });
  collidersList.push({ x: -MAP_BOUNDS + 13, y: 4.0, z: MAP_BOUNDS - 14, sx: 6, sy: 8.0, sz: 0.4, shape: 'box' });
  collidersList.push({ x: -MAP_BOUNDS + 16, y: 4.0, z: MAP_BOUNDS - 7, sx: 0.4, sy: 8.0, sz: 14, shape: 'box' });
  if (roomDoorA) {
    collidersList.push({ x: roomDoorA.position.x, y: 3.5, z: MAP_BOUNDS - 14, sx: 4.2, sy: 7.0, sz: 0.25, shape: 'box', isDoor: true, doorName: 'A' });
  }

  // NE Room Walls
  collidersList.push({ x: MAP_BOUNDS - 3, y: 4.0, z: -MAP_BOUNDS + 14, sx: 6, sy: 8.0, sz: 0.4, shape: 'box' });
  collidersList.push({ x: MAP_BOUNDS - 13, y: 4.0, z: -MAP_BOUNDS + 14, sx: 6, sy: 8.0, sz: 0.4, shape: 'box' });
  collidersList.push({ x: MAP_BOUNDS - 16, y: 4.0, z: -MAP_BOUNDS + 7, sx: 0.4, sy: 8.0, sz: 14, shape: 'box' });
  if (roomDoorB) {
    collidersList.push({ x: roomDoorB.position.x, y: 3.5, z: -MAP_BOUNDS + 14, sx: 4.2, sy: 7.0, sz: 0.25, shape: 'box', isDoor: true, doorName: 'B' });
  }

  // SE Room Walls
  collidersList.push({ x: MAP_BOUNDS - 3, y: 4.0, z: MAP_BOUNDS - 14, sx: 6, sy: 8.0, sz: 0.4, shape: 'box' });
  collidersList.push({ x: MAP_BOUNDS - 13, y: 4.0, z: MAP_BOUNDS - 14, sx: 6, sy: 8.0, sz: 0.4, shape: 'box' });
  collidersList.push({ x: MAP_BOUNDS - 16, y: 4.0, z: MAP_BOUNDS - 7, sx: 0.4, sy: 8.0, sz: 14, shape: 'box' });
  if (roomDoorC) {
    collidersList.push({ x: roomDoorC.position.x, y: 3.5, z: MAP_BOUNDS - 14, sx: 4.2, sy: 7.0, sz: 0.25, shape: 'box', isDoor: true, doorName: 'C' });
  }

  // Add dynamic props to collidersList
  clientPropsData.forEach(prop => {
    // 3단 복층 은신 구조물(multi_tier_platform)의 딛기 충돌체 분할 등록 (초기화 누락 방지!)
    if (prop.name === 'multi_tier_platform') {
      const wsx = prop.sx * 1.3;
      const wsz = prop.sz * 1.3;
      const worldX = prop.x;
      const worldZ = prop.z;

      if (typeof collidersList !== 'undefined' && collidersList) {
        collidersList.push({
          x: worldX,
          y: 0.23, // 0.2m * 1.15
          z: worldZ,
          sx: wsx,
          sy: 0.46, // 0.4m * 1.15
          sz: wsz,
          shape: 'box',
          isPlatformTier: 1
        });
        collidersList.push({
          x: worldX,
          y: 0.69, // 0.6m * 1.15
          z: worldZ,
          sx: wsx * 0.66,
          sy: 0.46, // 0.4m * 1.15
          sz: wsz * 0.66,
          shape: 'box',
          isPlatformTier: 2
        });
        collidersList.push({
          x: worldX,
          y: 1.15, // 1.0m * 1.15
          z: worldZ,
          sx: wsx * 0.33,
          sy: 0.46, // 0.4m * 1.15
          sz: wsz * 0.33,
          shape: 'box',
          isPlatformTier: 3
        });
      }
      return;
    }

    if (prop.name === 'giant_donut') {
      // Generate a ring of 12 box colliders to represent the torus shape with an empty center
      const segments = 12;
      const majorRadius = 1.6 * 1.4; // 2.24m
      const tubeRadius = 0.6 * 1.4;  // 0.84m
      const segmentWidth = tubeRadius * 2; // 1.68m
      const segmentHeight = 0.6 * 2 * 1.15; // 1.38m (actual visual height of the donut)
      const segmentLength = 1.4; // Slightly wider than 2*PI*R/12 (1.17m) to close gaps

      for (let i = 0; i < segments; i++) {
        const angle = (i / segments) * Math.PI * 2;
        const segX = prop.x + Math.cos(angle) * majorRadius;
        const segZ = prop.z + Math.sin(angle) * majorRadius;
        
        collidersList.push({
          x: segX,
          y: segmentHeight / 2,
          z: segZ,
          sx: segmentWidth,
          sy: segmentHeight,
          sz: segmentLength,
          shape: 'box',
          rotationY: angle
        });
      }
      return;
    }

    let shape = 'box';
    if (prop.name === 'oxygen_tank' || prop.name === 'hazmat_barrel' || prop.name === 'warning_light' || prop.name === 'hydroponic_pod') {
      shape = 'cylinder';
    }
    // 90도 단위 회전(rotationY)이 들어간 경우 AABB 박스 충돌체의 sx, sz 넓이를 비주얼에 맞추어 스위칭!
    const is90Rotated = (prop.rotationY && (Math.abs(prop.rotationY - Math.PI/2) < 0.1 || Math.abs(prop.rotationY + Math.PI/2) < 0.1));
    const wsx = (is90Rotated ? prop.sz : prop.sx) * 1.1;
    const wsy = prop.sy * 1.15;
    const wsz = (is90Rotated ? prop.sx : prop.sz) * 1.1;
    
    collidersList.push({
      x: prop.x,
      y: wsy / 2,
      z: prop.z,
      sx: wsx,
      sy: wsy,
      sz: wsz,
      shape: shape
    });
  });

  // 6대 유명 명화 대형 액자 충돌체 등록 (벽 뚫림 방지)
  const painters = ['gogh', 'munch', 'mondrian', 'monet', 'klimt', 'davinci'];
  const paintingSpawns = [
    { x: -14.0, y: 4.0, z: -MAP_BOUNDS + 0.08, rotY: 0, painter: painters[0] }, // 북벽 좌
    { x: 14.0, y: 4.0, z: -MAP_BOUNDS + 0.08, rotY: 0, painter: painters[1] },  // 북벽 우
    { x: 0, y: 4.0, z: MAP_BOUNDS - 0.08, rotY: Math.PI, painter: painters[2] },  // 남벽 중앙
    { x: MAP_BOUNDS - 0.08, y: 4.0, z: -12.0, rotY: -Math.PI / 2, painter: painters[3] }, // 동벽 북부
    { x: MAP_BOUNDS - 0.08, y: 4.0, z: 12.0, rotY: -Math.PI / 2, painter: painters[4] },  // 동벽 남부
    { x: -MAP_BOUNDS + 0.08, y: 4.0, z: 0, rotY: Math.PI / 2, painter: painters[5] }    // 서벽 중앙
  ];

  paintingSpawns.forEach(spawn => {
    const isRotated = (Math.abs(spawn.rotY - Math.PI/2) < 0.1 || Math.abs(spawn.rotY + Math.PI/2) < 0.1);
    collidersList.push({
      x: spawn.x,
      y: spawn.y,
      z: spawn.z,
      sx: isRotated ? 0.22 : 4.8, // 프레임보다 아주 약간 살짝 두껍게 가드를 얹어 뚫림 원천 차단
      sy: 3.8,
      sz: isRotated ? 4.8 : 0.22,
      shape: 'box'
    });
  });
  


  // Recompile collidableObjects using low-poly proxy shapes (AABB Collision)
  collidableObjects = [];

  // Remove old collisionGroup from scene
  if (collisionGroup) {
    scene.remove(collisionGroup);
  }
  collisionGroup = new THREE.Group();
  scene.add(collisionGroup);

  const collMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 });

  // Generate simple collision proxy meshes for each static item in collidersList
  collidersList.forEach(c => {
    if (c.isDoor) return; // Doors are added dynamically below to support correct animations

    let geom;
    if (c.shape === 'cylinder') {
      geom = new THREE.CylinderGeometry(c.sx / 2, c.sx / 2, c.sy, 8);
    } else {
      geom = new THREE.BoxGeometry(c.sx, c.sy, c.sz);
    }
    const mesh = new THREE.Mesh(geom, collMat);
    mesh.position.set(c.x, c.y, c.z);
    if (c.rotationY !== undefined) {
      mesh.rotation.y = c.rotationY;
    }
    mesh.updateMatrixWorld(true);
    
    collisionGroup.add(mesh);
    collidableObjects.push(mesh);

    if (c.dollData) {
      c.dollData.colliderMesh = mesh;
    }
  });

  // Add animated sliding doors directly to collidableObjects so they move correctly
  if (roomDoorA) collidableObjects.push(roomDoorA);
  if (roomDoorB) collidableObjects.push(roomDoorB);
  if (roomDoorC) collidableObjects.push(roomDoorC);

  // Add Chameleon Zone Garden RUG directly to collidableObjects so characters can step on it
  const gardenRug = scene.getObjectByName('chameleon_zone_garden');
  if (gardenRug) {
    collidableObjects.push(gardenRug);
  }
}

function init() {
  isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

  // Show BGM panel on PC only (Teacher/Controller)
  if (!isTouchDevice) {
    const lobbyBgmContainer = document.getElementById('lobby-bgm-container');
    if (lobbyBgmContainer) {
      lobbyBgmContainer.classList.remove('hidden');
    }
    const hudBgmBtn = document.getElementById('hud-bgm-toggle-btn');
    if (hudBgmBtn) {
      hudBgmBtn.classList.remove('hidden');
    }
  }

  // Create clean industrial textures
  texFloorColor = createGratingFloorTexture();
  texWallColor = createStylizedPanelTexture('#263238', '#455a64'); 
  texSpace = createStylizedSpaceTexture();

  // 1. Create Scene
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0c16);
  scene.fog = new THREE.FogExp2(0x0a0c16, 0.012);

  // 2. Camera setup inside pitchObject
  camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 1000);
  pitchObject.add(camera);

  // Audio Listener for 3D Spatial Sound
  audioListener = new THREE.AudioListener();
  camera.add(audioListener);

  // iOS/iPad audio unlock on first click or touch
  const unlockAudioContext = () => {
    if (audioListener && audioListener.context) {
      const ctx = audioListener.context;
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          console.log("AudioContext successfully resumed on user gesture.");
        }).catch(err => {
          console.error("Failed to resume AudioContext:", err);
        });
      }
    }
    // iOS Silent Switch override hack via dummy play
    try {
      const dummyAudio = document.createElement('audio');
      dummyAudio.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAA==';
      dummyAudio.volume = 0.01;
      dummyAudio.play().then(() => {
        console.log("Dummy audio played to unlock iOS silent switch.");
      }).catch(err => {
        console.warn("Failed dummy play:", err);
      });
    } catch (e) {
      console.error(e);
    }
    window.removeEventListener('click', unlockAudioContext);
    window.removeEventListener('touchstart', unlockAudioContext);
  };
  window.addEventListener('click', unlockAudioContext);
  window.addEventListener('touchstart', unlockAudioContext);

  // 3. Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvasContainer.appendChild(renderer.domElement);

  const ambientLight = new THREE.AmbientLight(0xe1bee7, 1.15); // Ambient light with a soft lavender tint matching space nebula
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 0.3); 
  dirLight.position.set(10, 45, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  scene.add(dirLight);

  const hemiLight = new THREE.HemisphereLight(0xce93d8, 0x1a237e, 0.25); // Hemisphere light reflecting space skybox colors
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  // 5. Draw Spaceship environment & Landmarks
  createSpaceshipEnvironment();
  createWallLightStrips();
  createFamousPaintings();
  rebuildColliders();

  // 6. Bind Listeners
  window.addEventListener('resize', onWindowResize);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', (e) => { 
    keysPressed[e.code] = false; 
    if (e.code === 'KeyF') {
      isClimbing = false;
      if (touchClimbBtn) touchClimbBtn.classList.remove('active-touch-climb');
    }
    if (e.code === 'KeyC') {
      isDescending = false;
    }
  });

  window.addEventListener('blur', () => {
    keysPressed = {};
    isJoyActive = false;
    joyMoveVector = { x: 0, y: 0 };
    isClimbing = false;
    isDescending = false;
  });
  
  // 핀치 줌(Pinch-to-zoom) 차단 (화면 비율 고정 - Request 3!)
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) {
      e.preventDefault();
    }
  }, { passive: false });

  // 더블 탭 줌(Double-tap-to-zoom) 차단 (화면 비율 고정 - Request 3!)
  let lastTouchTime = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouchTime <= 300) {
      e.preventDefault();
    }
    lastTouchTime = now;
  }, { passive: false });
  
  
  canvasContainer.addEventListener('mousedown', onCanvasMouseDown);
  window.addEventListener('mousemove', onCanvasMouseMove);
  window.addEventListener('mouseup', onCanvasMouseUp);
  
  // iPad/Mobile Touch drawing & eyedropper support (Request 1 & 2!)
  canvasContainer.addEventListener('touchstart', (e) => {
    if (e.touches.length > 0) {
      const touch = e.touches[0];
      const syntheticEvent = {
        clientX: touch.clientX,
        clientY: touch.clientY,
        target: touch.target,
        preventDefault: () => e.preventDefault()
      };
      if (isBrushActive || isEyedropperActive) {
        e.preventDefault();
        e.stopPropagation();
      }
      onCanvasMouseDown(syntheticEvent);
    }
  }, { passive: false });

  window.addEventListener('touchmove', (e) => {
    if (e.touches.length > 0) {
      const touch = e.touches[0];
      const syntheticEvent = {
        clientX: touch.clientX,
        clientY: touch.clientY,
        target: touch.target,
        preventDefault: () => e.preventDefault()
      };
      if (isBrushActive || isEyedropperActive) {
        e.preventDefault();
        e.stopPropagation();
      }
      onCanvasMouseMove(syntheticEvent);
    }
  }, { passive: false });

  window.addEventListener('touchend', (e) => {
    const touch = e.changedTouches ? e.changedTouches[0] : null;
    const syntheticEvent = {
      clientX: touch ? touch.clientX : 0,
      clientY: touch ? touch.clientY : 0,
      target: e.target,
      preventDefault: () => e.preventDefault()
    };
    if (isBrushActive || isEyedropperActive) {
      e.preventDefault();
      e.stopPropagation();
    }
    onCanvasMouseUp(syntheticEvent);
  }, { passive: false });
  
  // Hunter FPS events (removed permanent click-lock, now locked via drag on mousedown/mouseup)
  document.addEventListener('pointerlockchange', onPointerLockChange);
  document.addEventListener('mousemove', onMouseMoveFPS);
  window.addEventListener('focus', () => {
    lastPointerLockTime = Date.now(); // Reset pointer lock startup filter on window focus gain
  });

  setupTouchControls();

  const roleTeacherBtn = document.getElementById('role-teacher-btn');
  roleHiderBtn.addEventListener('click', () => {
    preferredRole = 'CHAMELEON';
    roleHiderBtn.classList.add('active-hider');
    roleHunterBtn.classList.remove('active-hunter');
    if (roleTeacherBtn) roleTeacherBtn.classList.remove('active-hunter');
    if (socket) {
      socket.emit('select_role', { preferredRole: 'CHAMELEON' });
    }
  });
  roleHunterBtn.addEventListener('click', () => {
    preferredRole = 'HUNTER';
    roleHunterBtn.classList.add('active-hunter');
    roleHiderBtn.classList.remove('active-hider');
    if (roleTeacherBtn) roleTeacherBtn.classList.remove('active-hunter');
    if (socket) {
      socket.emit('select_role', { preferredRole: 'HUNTER' });
    }
  });
  if (roleTeacherBtn) {
    roleTeacherBtn.addEventListener('click', () => {
      preferredRole = 'TEACHER';
      roleTeacherBtn.classList.add('active-hunter');
      roleHunterBtn.classList.remove('active-hunter');
      roleHiderBtn.classList.remove('active-hider');
      if (socket) {
        socket.emit('select_role', { preferredRole: 'TEACHER' });
      }
    });
  }

  if (touchTauntBtn) {
    touchTauntBtn.addEventListener('click', () => {
      if (gameState === 'PLAYING' && myRole === 'CHAMELEON' && !isDead) {
        socket.emit('taunt', { x: physicsPos.x, y: physicsPos.y, z: physicsPos.z });
      }
    });
  }

  // Connect socket immediately to listen for room list
  connectSocketToServer();

  if (createRoomBtn) {
    createRoomBtn.addEventListener('click', () => {
      const rName = roomNameInput.value.trim();
      if (!rName) {
        alert("방 제목을 입력해주세요!");
        return;
      }
      joinRoom(rName);
    });
  }

  if (leaveRoomBtn) {
    leaveRoomBtn.addEventListener('click', () => {
      if (socket) {
        socket.emit('leave_room');
        // Reset view to room select
        lobbyView.classList.add('hidden');
        roomSelectView.classList.remove('hidden');
        readyBtn.classList.add('hidden');
        leaveRoomBtn.classList.add('hidden');
        startGameBtn.classList.add('hidden');
        lobbyStatus.textContent = '방에서 퇴장했습니다.';
        
        // Clear 3D players
        Object.keys(remotePlayers).forEach(id => {
          scene.remove(remotePlayers[id]);
        });
        remotePlayers = {};
        if (localPlayer) {
          scene.remove(localPlayer);
          localPlayer = null;
        }
      }
    });
  }

  startGameBtn.addEventListener('click', () => { 
    if (socket) {
      const durationVal = document.getElementById('game-duration-select').value;
      socket.emit('start_round', { duration: durationVal });
    }
  });
  if (readyBtn) {
    readyBtn.addEventListener('click', () => {
      if (socket) {
        socket.emit('toggle_ready');
      }
    });
  }

  lobbyBtn.addEventListener('click', () => {
    isGameFrozen = false; // Freeze 해제
    gameoverScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
    roomSelectView.classList.add('hidden');
    lobbyView.classList.remove('hidden');
    leaveRoomBtn.classList.remove('hidden');
    if (myId !== hostId) {
      readyBtn.classList.remove('hidden');
    }
  });

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const txt = chatInput.value.trim();
    if (txt && socket) {
      socket.emit('chat_message', txt);
      chatInput.value = '';
    }
  });

  requestAnimationFrame(animate);
}

/// Generate Spaceship Environment (Industrial Design & High-tech Devices)
function createSpaceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  // Dark deep space background
  ctx.fillStyle = '#030108';
  ctx.fillRect(0, 0, 1024, 1024);

  // Draw nebula clouds (smooth purple/lavender gradients)
  const drawCloud = (x, y, r, color1, color2) => {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color1);
    grad.addColorStop(0.3, color2);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  // Draw several colored nebula regions
  drawCloud(300, 400, 350, 'rgba(124, 77, 255, 0.25)', 'rgba(69, 39, 160, 0.08)');
  drawCloud(700, 300, 400, 'rgba(224, 64, 251, 0.2)', 'rgba(136, 14, 79, 0.05)');
  drawCloud(500, 700, 300, 'rgba(0, 229, 255, 0.15)', 'rgba(0, 96, 100, 0.05)');

  // Draw galaxy stream (milky way diagonal)
  const gradGal = ctx.createLinearGradient(0, 0, 1024, 1024);
  gradGal.addColorStop(0, 'rgba(0,0,0,0)');
  gradGal.addColorStop(0.4, 'rgba(186, 104, 200, 0.1)');
  gradGal.addColorStop(0.5, 'rgba(225, 190, 231, 0.15)');
  gradGal.addColorStop(0.6, 'rgba(128, 222, 234, 0.1)');
  gradGal.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradGal;
  ctx.fillRect(0, 0, 1024, 1024);

  // Draw thousands of tiny stars
  for (let i = 0; i < 600; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const r = Math.random() * 1.5;
    const alpha = 0.3 + Math.random() * 0.7;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw some larger shining stars with lens flares
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Star cross flares
    ctx.strokeStyle = 'rgba(225, 190, 231, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 12, y); ctx.lineTo(x + 12, y);
    ctx.moveTo(x, y - 12); ctx.lineTo(x, y + 12);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function createSpaceshipEnvironment() {
  // 3D 공간 노이즈 점 패턴 텍스처 생성기 (Request!)
  function createDottedPatternTexture(baseColorHex, dotColorHex, repeatX, repeatY) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    
    // 바탕색 채우기
    ctx.fillStyle = baseColorHex;
    ctx.fillRect(0, 0, 64, 64);
    
    // 은은한 아주 작은 노이즈 도트 흩뿌리기
    ctx.fillStyle = dotColorHex;
    for (let i = 0; i < 35; i++) {
      const rx = Math.random() * 64;
      const ry = Math.random() * 64;
      ctx.fillRect(rx, ry, 1.2, 1.2); // 아주 작은 1.2px 점
    }
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    return texture;
  }

  const floorTex = createDottedPatternTexture('#311b92', '#512da8', 40, 40);
  const ceilTex = createDottedPatternTexture('#311b92', '#512da8', 40, 40);
  const wallTex = createDottedPatternTexture('#311b92', '#512da8', 40, 8);

  // 1. Pastel Mint Floor (Base spaceship floor with bright pastel tone)
  const floorGeo = new THREE.BoxGeometry(GRID_SIZE * TILE_SIZE, 0.5, GRID_SIZE * TILE_SIZE);
  const floorMat = new THREE.MeshBasicMaterial({
    map: floorTex // Dotted blue pattern (Request!)
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.25;
  floor.name = 'floor_mesh';
  floor.receiveShadow = true;
  scene.add(floor);

  // 1.5. Elevated Chameleon Zone garden circular RUG overlay mesh
  if (chameleonZones.length > 0) {
    const zone = chameleonZones[0];
    const gardenGeo = new THREE.CylinderGeometry(zone.r, zone.r, 0.12, 64);
    const flowerFloorTex = createFlowerFloorTexture();
    const gardenMat = new THREE.MeshStandardMaterial({
      map: flowerFloorTex,
      roughness: 0.9,
      metalness: 0.02
    });
    const gardenMesh = new THREE.Mesh(gardenGeo, gardenMat);
    gardenMesh.position.set(zone.x, 0.06, zone.z); // Elevated as rug (y=0.06)
    gardenMesh.name = 'chameleon_zone_garden';
    scene.add(gardenMesh);
  }

  // Ceilings (Deep Lavender StandardMaterial)
  const ceilGeo = new THREE.BoxGeometry(GRID_SIZE * TILE_SIZE, 0.5, GRID_SIZE * TILE_SIZE);
  const ceilMat = new THREE.MeshStandardMaterial({
    map: ceilTex, // Dotted blue pattern (Request!)
    roughness: 0.8,
    metalness: 0.02
  });
  const ceiling = new THREE.Mesh(ceilGeo, ceilMat);
  ceiling.position.y = 8.25; 
  ceiling.name = 'ceiling_mesh';
  scene.add(ceiling);

  // 2. Structural Girders / H-Beams with Bolt Highlights
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x1a0f3d, metalness: 0.2, roughness: 0.5 });
  
  for (let z = -MAP_BOUNDS + 8; z < MAP_BOUNDS; z += 8) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(GRID_SIZE * TILE_SIZE, 0.35, 0.35), beamMat);
    beam.position.set(0, 8.0, z);
    scene.add(beam);
  }

  // Structural Columns on outer walls (Steel blocks with glowing neon tubes)
  const pillarGeo = new THREE.BoxGeometry(0.8, 8.0, 0.8);
  const ledMatCyan = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  const ledMatOrange = new THREE.MeshBasicMaterial({ color: 0xffaa00 });

  for (let x = -MAP_BOUNDS + 6; x < MAP_BOUNDS; x += 12) {
    // West pillars
    const pW = new THREE.Mesh(pillarGeo, beamMat);
    pW.position.set(-MAP_BOUNDS + 0.4, 4.0, x);
    scene.add(pW);
    const ledW = new THREE.Mesh(new THREE.BoxGeometry(0.05, 7.0, 0.82), ledMatCyan);
    ledW.position.set(-MAP_BOUNDS + 0.81, 4.0, x);
    scene.add(ledW);

    // East pillars
    const pE = new THREE.Mesh(pillarGeo, beamMat);
    pE.position.set(MAP_BOUNDS - 0.4, 4.0, x);
    scene.add(pE);
    const ledE = new THREE.Mesh(new THREE.BoxGeometry(0.05, 7.0, 0.82), ledMatOrange);
    ledE.position.set(MAP_BOUNDS - 0.81, 4.0, x);
    scene.add(ledE);
  }

  // 3. Metallic Wall Panels with Procedural Bolts
  const wallGeoN = new THREE.BoxGeometry(GRID_SIZE * TILE_SIZE + 1, 8, 1);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex, // Dotted blue pattern (Request!)
    metalness: 0.05,
    roughness: 0.9
  });
  
  // North Wall
  const wallNLeft = new THREE.Mesh(new THREE.BoxGeometry(15, 8, 1), wallMat);
  wallNLeft.position.set(-GRID_SIZE * TILE_SIZE / 2 + 7.5, 4, -MAP_BOUNDS - 0.5);
  scene.add(wallNLeft);

  const wallNRight = new THREE.Mesh(new THREE.BoxGeometry(15, 8, 1), wallMat);
  wallNRight.position.set(GRID_SIZE * TILE_SIZE / 2 - 7.5, 4, -MAP_BOUNDS - 0.5);
  scene.add(wallNRight);

  // Window in center
  const windowGeo = new THREE.BoxGeometry(GRID_SIZE * TILE_SIZE - 30, 6, 0.2);
  const windowMat = new THREE.MeshPhysicalMaterial({
    color: 0x80deea,
    transparent: true,
    opacity: 0.15,
    roughness: 0.05,
    transmission: 0.95
  });
  const observationWindow = new THREE.Mesh(windowGeo, windowMat);
  observationWindow.position.set(0, 4, -MAP_BOUNDS - 0.4);
  scene.add(observationWindow);

  // South Wall
  const wallS = new THREE.Mesh(wallGeoN, wallMat);
  wallS.position.set(0, 4, MAP_BOUNDS + 0.5);
  scene.add(wallS);

  // East Wall
  const wallGeoE = new THREE.BoxGeometry(1, 8, GRID_SIZE * TILE_SIZE + 1);
  const wallE = new THREE.Mesh(wallGeoE, wallMat);
  wallE.position.set(MAP_BOUNDS + 0.5, 4, 0);
  scene.add(wallE);

  // West Wall
  const wallW = new THREE.Mesh(wallGeoE, wallMat);
  wallW.position.set(-MAP_BOUNDS - 0.5, 4, 0);
  scene.add(wallW);

  // 5. Space visuals outside window
  const spaceTex = createSpaceTexture();
  scene.background = spaceTex;

  // Giant Equirectangular Space Skybox Sphere
  spaceNebulaMesh = new THREE.Mesh(
    new THREE.SphereGeometry(140, 32, 32),
    new THREE.MeshBasicMaterial({ map: spaceTex, side: THREE.BackSide })
  );
  spaceNebulaMesh.position.set(0, 0, 0);
  scene.add(spaceNebulaMesh);

  // Saturn Planet
  saturnPlanet = new THREE.Group();
  const planetBody = new THREE.Mesh(
    new THREE.SphereGeometry(7, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0xffcc80, roughness: 0.7, metalness: 0.05 })
  );
  saturnPlanet.add(planetBody);

  const ringGeo = new THREE.RingGeometry(9, 13, 64);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xffe082, side: THREE.DoubleSide, roughness: 0.6 });
  const rings = new THREE.Mesh(ringGeo, ringMat);
  rings.rotation.x = Math.PI / 2.3;
  rings.rotation.y = Math.PI / 8;
  saturnPlanet.add(rings);

  saturnPlanet.position.set(8, 12, -MAP_BOUNDS - 50); 
  scene.add(saturnPlanet);

  // Space dust particle system behind the window
  const particleGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  velocities = [];

  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() * 60) - 30; // x: [-30, 30]
    positions[i * 3 + 1] = (Math.random() * 20) - 2; // y: [-2, 18]
    positions[i * 3 + 2] = -MAP_BOUNDS - 2 - (Math.random() * 28); // z: [-58, -32]

    const isPurple = Math.random() > 0.5;
    if (isPurple) {
      colors[i * 3] = 0.72;     // R
      colors[i * 3 + 1] = 0.3;  // G
      colors[i * 3 + 2] = 0.98; // B
    } else {
      colors[i * 3] = 0.0;      // R
      colors[i * 3 + 1] = 0.94; // G
      colors[i * 3 + 2] = 1.0;  // B
    }

    velocities.push({
      x: (Math.random() * 0.1) - 0.05,
      y: (Math.random() * 0.15) + 0.05,
      z: (Math.random() * 0.1) - 0.05
    });
  }

  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const pCanvas = document.createElement('canvas');
  pCanvas.width = 16;
  pCanvas.height = 16;
  const particleCtx = pCanvas.getContext('2d');
  const pGrad = particleCtx.createRadialGradient(8, 8, 0, 8, 8, 8);
  pGrad.addColorStop(0, 'rgba(255,255,255,1)');
  pGrad.addColorStop(1, 'rgba(255,255,255,0)');
  particleCtx.fillStyle = pGrad;
  particleCtx.fillRect(0, 0, 16, 16);
  const pTex = new THREE.CanvasTexture(pCanvas);

  const particleMat = new THREE.PointsMaterial({
    size: 0.4,
    map: pTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexColors: true
  });

  spaceParticles = new THREE.Points(particleGeo, particleMat);
  scene.add(spaceParticles);

  // 6. Central Power Generator Reactor (Industrial Reactor Core)
  reactorCoreMesh = new THREE.Group();
  const coreCol = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 1.6, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0x263238, metalness: 0.8, roughness: 0.2 })
  );
  coreCol.position.y = 4;
  reactorCoreMesh.add(coreCol);

  // Heavy steel ring harnesses around core cylinder
  const ringMatNeon = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.7 });
  const steelRingMat = new THREE.MeshStandardMaterial({ color: 0x111, metalness: 0.9 });
  
  [2.2, 4.0, 5.8].forEach(ry => {
    const ringPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.25, 16), steelRingMat);
    ringPlate.position.y = ry;
    reactorCoreMesh.add(ringPlate);

    const glowTorus = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.06, 8, 24), ringMatNeon);
    glowTorus.rotation.x = Math.PI / 2;
    glowTorus.position.y = ry + 0.15;
    reactorCoreMesh.add(glowTorus);
  });

  reactorCoreMesh.position.set(0, 0, 0);
  scene.add(reactorCoreMesh);

  // 9. ROOM A: South-West Crew Bedroom (x: -34 to -18, z: 18 to 34)
  const roomWallMat = new THREE.MeshStandardMaterial({
    color: 0x37474f,
    metalness: 0.6,
    roughness: 0.3
  });

  // SW Room Walls
  const roomAWall1 = new THREE.Mesh(new THREE.BoxGeometry(6, 8, 0.4), roomWallMat);
  roomAWall1.position.set(-MAP_BOUNDS + 3, 4, MAP_BOUNDS - 14);
  scene.add(roomAWall1);

  const roomAWall2 = new THREE.Mesh(new THREE.BoxGeometry(6, 8, 0.4), roomWallMat);
  roomAWall2.position.set(-MAP_BOUNDS + 13, 4, MAP_BOUNDS - 14);
  scene.add(roomAWall2);

  const roomAWallInner = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8, 14), roomWallMat);
  roomAWallInner.position.set(-MAP_BOUNDS + 16, 4, MAP_BOUNDS - 7);
  scene.add(roomAWallInner);

  // Sliding Room A Door Panel (x: -MAP_BOUNDS + 8, z: MAP_BOUNDS - 14)
  roomDoorA = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 7.0, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x00e5ff, metalness: 0.7, roughness: 0.2 })
  );
  roomDoorA.position.set(-MAP_BOUNDS + 8, 3.5, MAP_BOUNDS - 14);
  scene.add(roomDoorA);

  // Room A Furniture (Desk, Gaming Chair, Bed, Picture Frame, Flower Pot)
  const deskGroup = new THREE.Group();
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 1.0), new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.6 }));
  deskTop.position.y = 0.8;
  deskGroup.add(deskTop);
  const deskLegGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8);
  const deskLegMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.8 });
  [[-0.9, -0.4], [0.9, -0.4], [-0.9, 0.4], [0.9, 0.4]].forEach(([dx, dz]) => {
    const leg = new THREE.Mesh(deskLegGeo, deskLegMat);
    leg.position.set(dx, 0.4, dz);
    deskGroup.add(leg);
  });
  const monitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.1), deskLegMat);
  monitorStand.position.set(0, 0.95, -0.2);
  deskGroup.add(monitorStand);
  const monitorScreen = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.06), new THREE.MeshStandardMaterial({ color: 0x222222 }));
  monitorScreen.position.set(0, 1.2, -0.2);
  deskGroup.add(monitorScreen);
  const monitorGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.41), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
  monitorGlow.position.set(0, 1.2, -0.16);
  deskGroup.add(monitorGlow);
  deskGroup.position.set(-MAP_BOUNDS + 5.6, 0, MAP_BOUNDS - 5.6);
  deskGroup.scale.set(1.4, 1.15, 1.4);
  deskGroup.updateMatrixWorld(true);
  const deskBbox = new THREE.Box3().setFromObject(deskGroup);
  deskGroup.position.y = -deskBbox.min.y;
  scene.add(deskGroup);

  const chairGroup = new THREE.Group();
  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), new THREE.MeshStandardMaterial({ color: 0x212121 }));
  chairSeat.position.y = 0.55;
  chairGroup.add(chairSeat);
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.08), new THREE.MeshStandardMaterial({ color: 0x212121 }));
  chairBack.position.set(0, 0.9, -0.26);
  chairGroup.add(chairBack);
  const chairLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), deskLegMat);
  chairLeg.position.y = 0.25;
  chairGroup.add(chairLeg);
  chairGroup.position.set(-MAP_BOUNDS + 5.6, 0, MAP_BOUNDS - 7.7);
  chairGroup.scale.set(1.4, 1.15, 1.4);
  chairGroup.updateMatrixWorld(true);
  const chairBbox = new THREE.Box3().setFromObject(chairGroup);
  chairGroup.position.y = -chairBbox.min.y;
  scene.add(chairGroup);

  const bedGroup = new THREE.Group();
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 2.2), new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.7 }));
  bedFrame.position.y = 0.2;
  bedGroup.add(bedFrame);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 2.0), new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.85 }));
  mattress.position.y = 0.45;
  bedGroup.add(mattress);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.38, 2.02), new THREE.MeshStandardMaterial({ color: 0x00b0ff, roughness: 0.8 }));
  blanket.position.set(0.3, 0.46, 0);
  bedGroup.add(blanket);
  [[-0.6], [0.6]].forEach(([bz]) => {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.8), new THREE.MeshStandardMaterial({ color: 0xb0bec5, roughness: 0.9 }));
    pillow.position.set(-0.8, 0.65, bz);
    bedGroup.add(pillow);
  });
  bedGroup.position.set(-MAP_BOUNDS + 5.6, 0, MAP_BOUNDS - 10.0);
  bedGroup.scale.set(1.4, 1.15, 1.4);
  bedGroup.updateMatrixWorld(true);
  const bedBbox = new THREE.Box3().setFromObject(bedGroup);
  bedGroup.position.y = -bedBbox.min.y;
  scene.add(bedGroup);

  const hugeFrame = new THREE.Mesh(
    new THREE.BoxGeometry(4.0, 3.0, 0.15),
    new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 })
  );
  hugeFrame.position.set(-MAP_BOUNDS + 8.5, 4.0, MAP_BOUNDS - 0.075);
  scene.add(hugeFrame);
  
  const canvasPic = document.createElement('canvas');
  canvasPic.width = 512;
  canvasPic.height = 384;
  const pCtx = canvasPic.getContext('2d');
  const picGrad = pCtx.createRadialGradient(256, 192, 10, 256, 192, 280);
  picGrad.addColorStop(0, '#7c4dff');
  picGrad.addColorStop(1, '#001122');
  pCtx.fillStyle = picGrad;
  pCtx.fillRect(0, 0, 512, 384);
  pCtx.fillStyle = 'rgba(0, 229, 255, 0.4)';
  pCtx.beginPath(); pCtx.arc(200, 150, 90, 0, Math.PI * 2); pCtx.fill();
  pCtx.fillStyle = 'rgba(245, 0, 87, 0.3)';
  pCtx.beginPath(); pCtx.arc(320, 220, 110, 0, Math.PI * 2); pCtx.fill();
  const picTex = new THREE.CanvasTexture(canvasPic);
  const bigArt = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 2.8),
    new THREE.MeshBasicMaterial({ map: picTex, side: THREE.DoubleSide })
  );
  bigArt.position.set(-MAP_BOUNDS + 8.5, 4.0, MAP_BOUNDS - 0.16);
  bigArt.rotation.y = Math.PI; // Face the room (North)
  scene.add(bigArt);

  const potGroup = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.35, 0.8, 12), new THREE.MeshStandardMaterial({ color: 0xd7ccc8, roughness: 0.7 }));
  pot.position.y = 0.4;
  potGroup.add(pot);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.6 });
  const leafGeo = new THREE.SphereGeometry(0.5, 8, 8);
  leafGeo.scale(0.8, 2.4, 0.2);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.rotation.z = Math.PI / 4;
    leaf.rotation.y = (i * Math.PI) / 3;
    leaf.position.set(0, 1.2, 0);
    potGroup.add(leaf);
  }
  potGroup.position.set(-MAP_BOUNDS + 16.8, 0, MAP_BOUNDS - 5.6);
  potGroup.scale.set(1.4, 1.15, 1.4);
  potGroup.updateMatrixWorld(true);
  const potBbox = new THREE.Box3().setFromObject(potGroup);
  potGroup.position.y = -potBbox.min.y;
  scene.add(potGroup);

  // 10. ROOM B: North-East Research Lab (x: 18 to 34, z: -34 to -18)
  // NE Room Walls
  const roomBWall1 = new THREE.Mesh(new THREE.BoxGeometry(6, 8, 0.4), roomWallMat);
  roomBWall1.position.set(MAP_BOUNDS - 13, 4, -MAP_BOUNDS + 14);
  scene.add(roomBWall1);

  const roomBWall2 = new THREE.Mesh(new THREE.BoxGeometry(6, 8, 0.4), roomWallMat);
  roomBWall2.position.set(MAP_BOUNDS - 3, 4, -MAP_BOUNDS + 14);
  scene.add(roomBWall2);

  const roomBWallInner = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8, 14), roomWallMat);
  roomBWallInner.position.set(MAP_BOUNDS - 16, 4, -MAP_BOUNDS + 7);
  scene.add(roomBWallInner);

  // Sliding Room B Door Panel (x: MAP_BOUNDS - 8, z: -MAP_BOUNDS + 14)
  roomDoorB = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 7.0, 0.25),
    new THREE.MeshStandardMaterial({ color: 0xffaa00, metalness: 0.7, roughness: 0.2 })
  );
  roomDoorB.position.set(MAP_BOUNDS - 8, 3.5, -MAP_BOUNDS + 14);
  scene.add(roomDoorB);

  // Room B Furniture: High-tech Scientific Glass Specimen Capsule
  const capsuleGroup = new THREE.Group();
  const capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.4, 16), new THREE.MeshStandardMaterial({ color: 0x222, metalness: 0.9 }));
  capBase.position.y = 0.2;
  capsuleGroup.add(capBase);
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.4, 16), new THREE.MeshStandardMaterial({ color: 0x222, metalness: 0.9 }));
  capTop.position.y = 2.6;
  capsuleGroup.add(capTop);
  const capGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.0, 16), new THREE.MeshPhysicalMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.25, transmission: 0.9, roughness: 0.1 }));
  capGlass.position.y = 1.4;
  capsuleGroup.add(capGlass);
  const coreSpecimen = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 1), new THREE.MeshBasicMaterial({ color: 0x00f0ff, wireframe: true }));
  coreSpecimen.position.y = 1.4;
  capsuleGroup.add(coreSpecimen);
  capsuleGroup.position.set(MAP_BOUNDS - 8.4, 0, -MAP_BOUNDS + 8.4);
  capsuleGroup.scale.set(1.4, 1.15, 1.4);
  capsuleGroup.updateMatrixWorld(true);
  const capsuleBbox = new THREE.Box3().setFromObject(capsuleGroup);
  capsuleGroup.position.y = -capsuleBbox.min.y;
  scene.add(capsuleGroup);

  // Large Whiteboard / Research Chart Board (Mounted flush to wall, no gaps, faces the room)
  const whiteboard = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.5, 0.12), new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.9 }));
  whiteboard.position.set(MAP_BOUNDS - 12.6, 4.025, -MAP_BOUNDS + 0.084);
  whiteboard.scale.set(1.4, 1.15, 1.4);
  scene.add(whiteboard);
  const boardContent = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 2.3),
    new THREE.MeshBasicMaterial({ color: 0x1a237e, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  boardContent.position.set(MAP_BOUNDS - 12.6, 4.025, -MAP_BOUNDS + 0.178);
  boardContent.scale.set(1.4, 1.15, 1.4);
  scene.add(boardContent);

  // 11. ROOM C: South-East Lounge Rest Area (x: 18 to 34, z: 18 to 34)
  // SE Room Walls
  const roomCWall1 = new THREE.Mesh(new THREE.BoxGeometry(6, 8, 0.4), roomWallMat);
  roomCWall1.position.set(MAP_BOUNDS - 13, 4, MAP_BOUNDS - 14);
  scene.add(roomCWall1);

  const roomCWall2 = new THREE.Mesh(new THREE.BoxGeometry(6, 8, 0.4), roomWallMat);
  roomCWall2.position.set(MAP_BOUNDS - 3, 4, MAP_BOUNDS - 14);
  scene.add(roomCWall2);

  const roomCWallInner = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8, 14), roomWallMat);
  roomCWallInner.position.set(MAP_BOUNDS - 16, 4, MAP_BOUNDS - 7);
  scene.add(roomCWallInner);

  // Sliding Room C Door Panel (x: MAP_BOUNDS - 8, z: MAP_BOUNDS - 14)
  roomDoorC = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 7.0, 0.25),
    new THREE.MeshStandardMaterial({ color: 0xe040fb, metalness: 0.7, roughness: 0.2 })
  );
  roomDoorC.position.set(MAP_BOUNDS - 8, 3.5, MAP_BOUNDS - 14);
  scene.add(roomDoorC);

  // Room C Furniture: Cozy Sofa (Couch)
  const sofaGroup = new THREE.Group();
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.35, 0.9), new THREE.MeshStandardMaterial({ color: 0xe65100, roughness: 0.8 }));
  sofaBase.position.y = 0.2;
  sofaGroup.add(sofaBase);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.75, 0.25), new THREE.MeshStandardMaterial({ color: 0xe65100, roughness: 0.8 }));
  sofaBack.position.set(0, 0.6, -0.325);
  sofaGroup.add(sofaBack);
  // Sofa Armrests
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.6, 0.9), new THREE.MeshStandardMaterial({ color: 0xd84315, roughness: 0.8 }));
  armL.position.set(-1.375, 0.3, 0);
  sofaGroup.add(armL);
  const armR = armL.clone();
  armR.position.x = 1.375;
  sofaGroup.add(armR);
  sofaGroup.position.set(MAP_BOUNDS - 8.4, 0, MAP_BOUNDS - 7.0);
  sofaGroup.scale.set(1.4, 1.15, 1.4);
  sofaGroup.updateMatrixWorld(true);
  const sofaBbox = new THREE.Box3().setFromObject(sofaGroup);
  sofaGroup.position.y = -sofaBbox.min.y;
  scene.add(sofaGroup);

  // Lounge Coffee Table
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.9), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }));
  tableTop.position.set(MAP_BOUNDS - 8.4, 0.46, MAP_BOUNDS - 11.2);
  tableTop.scale.set(1.4, 1.15, 1.4);
  scene.add(tableTop);
  const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 8), deskLegMat);
  tableLeg.position.set(MAP_BOUNDS - 8.4, 0.23, MAP_BOUNDS - 11.2);
  tableLeg.scale.set(1.4, 1.15, 1.4);
  scene.add(tableLeg);

  reactorCoreMesh.position.set(0, 0, 0);
  reactorCoreMesh.updateMatrixWorld(true);
  const reactorBbox = new THREE.Box3().setFromObject(reactorCoreMesh);
  reactorCoreMesh.position.y = -reactorBbox.min.y;
  scene.add(reactorCoreMesh);

  // 7. Command Deck Central Console
  const cockpitConsole = new THREE.Group();
  const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.8, 1.6), beamMat);
  baseFrame.position.y = 0.4;
  cockpitConsole.add(baseFrame);

  // Angled dashboard panel
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x1a2530, roughness: 0.3 });
  const dashPanel = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.6, 1.2), panelMat);
  dashPanel.rotation.x = -Math.PI / 6;
  dashPanel.position.set(0, 0.9, -0.1);
  cockpitConsole.add(dashPanel);

  // Glowing holographic data graph screen
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 256;
  screenCanvas.height = 128;
  const sCtx = screenCanvas.getContext('2d');
  sCtx.fillStyle = '#08101a';
  sCtx.fillRect(0,0,256,128);
  sCtx.strokeStyle = '#00f0ff';
  sCtx.lineWidth = 4;
  sCtx.strokeRect(2, 2, 252, 124);
  sCtx.beginPath();
  sCtx.moveTo(0, 64);
  for (let i = 0; i < 256; i += 10) {
    sCtx.lineTo(i, 64 + Math.sin(i * 0.15) * 35 + (Math.random() - 0.5) * 10);
  }
  sCtx.stroke();
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  const holoScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.8),
    new THREE.MeshBasicMaterial({ map: screenTex, transparent: true, opacity: 0.9 })
  );
  holoScreen.rotation.x = -Math.PI / 6;
  holoScreen.position.set(0, 1.15, -0.3);
  cockpitConsole.add(holoScreen);

  cockpitConsole.position.set(0, 0, -MAP_BOUNDS + 7.0);
  cockpitConsole.scale.set(1.4, 1.15, 1.4);
  scene.add(cockpitConsole);

  // 8. Industrial Ventilation Exits (Grating panel portals)
  const ventGeo = new THREE.BoxGeometry(1.5, 1.5, 0.2);
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x455a64, roughness: 0.4 });
  
  const ventW = new THREE.Mesh(ventGeo, ventMat);
  ventW.position.set(-MAP_BOUNDS + 0.1, 0.75, 0);
  ventW.rotation.y = Math.PI / 2;
  scene.add(ventW);
  vents.push(ventW);
  const ventE = new THREE.Mesh(ventGeo, ventMat);
  ventE.position.set(MAP_BOUNDS - 0.1, 0.75, 0);
  ventE.rotation.y = Math.PI / 2;
  scene.add(ventE);
  vents.push(ventE);

  // 9. Pile of humanoid robot dolls (Doll Zone Cluster)
  const dollGroup = new THREE.Group();
  dollGroup.name = 'doll_zone_cluster';
  
  dollsData.forEach(d => {
    let doll;
    if (d.isFakeFivePoint) {
      // 플레이어 캐릭터와 완전히 똑같은 외형의 오각형 가짜 인형 생성
      doll = buildPlayerModel('default', d.color);
      const starBody = doll.getObjectByName('star_body');
      if (starBody) {
        starBody.position.y = 0; // 지면 완전 밀착용 오프셋 해제
      }
    } else {
      doll = buildRobotDoll(d.color, d.scaleX, d.scaleY, d.scaleZ);
    }

    doll.position.set(d.x, d.y, d.z);
    doll.rotation.set(d.rotX, d.rotY, d.rotZ);
    dollGroup.add(doll);
    d.visualMesh = doll; // Store visual mesh reference
  });
  scene.add(dollGroup);

  // 10. Observatory Tower & Bounce Pad
  // 10. Observatory Tower (South: z = -10.0, North: z = 10.0 대칭 스폰)
  const towerGroup = new THREE.Group();
  towerGroup.name = 'observatory_tower';

  // Tower Base / Column Material
  const columnGeo = new THREE.CylinderGeometry(0.5, 0.5, 5.0, 16);
  const columnMat = new THREE.MeshStandardMaterial({
    color: 0x1e272c,
    roughness: 0.4,
    metalness: 0.8
  });
  
  // South Column
  const columnS = new THREE.Mesh(columnGeo, columnMat);
  columnS.position.set(0, 2.5, -10.0);
  columnS.castShadow = true;
  columnS.receiveShadow = true;
  towerGroup.add(columnS);

  // North Column (Symmetric)
  const columnN = new THREE.Mesh(columnGeo, columnMat);
  columnN.position.set(0, 2.5, 10.0);
  columnN.castShadow = true;
  columnN.receiveShadow = true;
  towerGroup.add(columnN);

  // Platform Material
  const platformGeo = new THREE.CylinderGeometry(2.5, 2.5, 0.2, 32);
  const platformMat = new THREE.MeshStandardMaterial({
    color: 0x2d3846,
    roughness: 0.1,
    metalness: 0.9
  });
  
  // South Platform
  const platformS = new THREE.Mesh(platformGeo, platformMat);
  platformS.position.set(0, 5.0, -10.0);
  platformS.receiveShadow = true;
  platformS.castShadow = true;
  towerGroup.add(platformS);

  // North Platform (Symmetric)
  const platformN = new THREE.Mesh(platformGeo, platformMat);
  platformN.position.set(0, 5.0, 10.0);
  platformN.receiveShadow = true;
  platformN.castShadow = true;
  towerGroup.add(platformN);

  // Platform Rim Neon Ring Material
  const neonRingGeo = new THREE.TorusGeometry(2.5, 0.05, 8, 32);
  const neonRingMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.8
  });
  
  // South Neon Ring
  const neonRingS = new THREE.Mesh(neonRingGeo, neonRingMat);
  neonRingS.position.set(0, 5.1, -10.0);
  neonRingS.rotation.x = Math.PI / 2;
  towerGroup.add(neonRingS);

  // North Neon Ring (Symmetric)
  const neonRingN = new THREE.Mesh(neonRingGeo, neonRingMat);
  neonRingN.position.set(0, 5.1, 10.0);
  neonRingN.rotation.x = Math.PI / 2;
  towerGroup.add(neonRingN);

  // Railing Group
  const railingGroup = new THREE.Group();
  
  const railingPostGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.0, 8);
  const railingPostMat = new THREE.MeshStandardMaterial({
    color: 0x546e7a,
    roughness: 0.2,
    metalness: 0.8
  });

  const handrailGeo = new THREE.TorusGeometry(2.48, 0.05, 8, 32);
  const handrailMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.45
  });
  
  // South Handrail
  const handrailS = new THREE.Mesh(handrailGeo, handrailMat);
  handrailS.position.set(0, 6.0, -10.0);
  handrailS.rotation.x = Math.PI / 2;
  railingGroup.add(handrailS);

  // North Handrail (Symmetric)
  const handrailN = new THREE.Mesh(handrailGeo, handrailMat);
  handrailN.position.set(0, 6.0, 10.0);
  handrailN.rotation.x = Math.PI / 2;
  railingGroup.add(handrailN);

  // South posts
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    const px = Math.cos(angle) * 2.48;
    const pz = Math.sin(angle) * 2.48 - 10.0;
    
    const post = new THREE.Mesh(railingPostGeo, railingPostMat);
    post.position.set(px, 5.5, pz);
    post.castShadow = true;
    railingGroup.add(post);
  }

  // North posts (Symmetric)
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI * 2) / 8;
    const px = Math.cos(angle) * 2.48;
    const pz = Math.sin(angle) * 2.48 + 10.0;
    
    const post = new THREE.Mesh(railingPostGeo, railingPostMat);
    post.position.set(px, 5.5, pz);
    post.castShadow = true;
    railingGroup.add(post);
  }
  
  towerGroup.add(railingGroup);
  scene.add(towerGroup);

  // 11. Bounce Pad (Central Lobby & Room High-Jump Pads)
  const padGroup = new THREE.Group();
  padGroup.name = 'bounce_pad';

  const padBaseGeo = new THREE.CylinderGeometry(1.0, 1.1, 0.08, 16);
  const padBaseMat = new THREE.MeshStandardMaterial({
    color: 0x37474f,
    roughness: 0.5,
    metalness: 0.7
  });

  const padCoreGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.04, 16);
  const padCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffea00,
    transparent: true,
    opacity: 0.85
  });

  const padRingGeo = new THREE.TorusGeometry(0.8, 0.04, 8, 24);
  const padRingMat = new THREE.MeshBasicMaterial({
    color: 0x39ff14,
    transparent: true,
    opacity: 0.9
  });

  bouncePadLocations.forEach(pad => {
    // Base
    const padBase = new THREE.Mesh(padBaseGeo, padBaseMat);
    padBase.position.set(pad.x, 0.04, pad.z);
    padBase.receiveShadow = true;
    padGroup.add(padBase);

    // Glowing Core
    const padCore = new THREE.Mesh(padCoreGeo, padCoreMat);
    padCore.position.set(pad.x, 0.08, pad.z);
    padGroup.add(padCore);

    // Neon Ring
    const padRing = new THREE.Mesh(padRingGeo, padRingMat);
    padRing.position.set(pad.x, 0.09, pad.z);
    padRing.rotation.x = Math.PI / 2;
    padGroup.add(padRing);
  });

  scene.add(padGroup);
}

// Build spaceship props (Detailed high-quality 3D sci-fi models)
function buildProps(propsData) {
  clientPropsData = propsData; // Sync colliders data with visual models
  propsList.forEach(p => scene.remove(p));
  propsList = [];

  // Compute door bounding boxes in world space for collision verification
  const doorBoxes = [];
  [roomDoorA, roomDoorB, roomDoorC].forEach(door => {
    if (door) {
      door.geometry.computeBoundingBox();
      const doorBox = new THREE.Box3().setFromObject(door);
      doorBoxes.push(doorBox);
    }
  });

  const cabinetFrameMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, metalness: 0.8, roughness: 0.3 });
  const latchMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.9, roughness: 0.1 });
  const warningYellow = new THREE.MeshStandardMaterial({ color: 0xfbc02d, roughness: 0.4 });
  const digitalNeon = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  const softBedsheet = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.9 });
  const dangerRed = new THREE.MeshStandardMaterial({ color: 0xff3333, roughness: 0.4 });
  const hazardousYellow = new THREE.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.5 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x80deea, transparent: true, opacity: 0.25, transmission: 0.9, roughness: 0.1 });

  propsData.forEach((prop, idx) => {
    let propGroup = new THREE.Group();
    propGroup.userData = prop;

    // 1. Wall-mounted Emergency Station (소화기 + 비상 도끼)
    if (prop.name === 'emergency_station') {
      const redBox = new THREE.Mesh(new THREE.BoxGeometry(prop.sx, prop.sy, prop.sz), dangerRed);
      propGroup.add(redBox);

      // Glass front
      const glass = new THREE.Mesh(new THREE.BoxGeometry(prop.sx - 0.1, prop.sy - 0.2, 0.02), glassMat);
      glass.position.z = prop.sz / 2 + 0.01;
      propGroup.add(glass);

      // Extinguisher cylinder inside
      const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, prop.sy - 0.4, 8), dangerRed);
      cylinder.position.set(-0.1, 0, 0);
      propGroup.add(cylinder);

      // Axe
      const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, prop.sy - 0.4, 8), latchMat);
      axeHandle.position.set(0.1, 0, 0);
      axeHandle.rotation.z = -Math.PI / 12;
      propGroup.add(axeHandle);

      const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.03), warningYellow);
      axeHead.position.set(0.13, 0.15, 0.02);
      propGroup.add(axeHead);
    }
    // 2. Ceiling Rail Crane (천장 레일 크레인)
    else if (prop.name === 'ceiling_crane') {
      // Long rails
      const rail1 = new THREE.Mesh(new THREE.BoxGeometry(prop.sx, 0.12, 0.12), cabinetFrameMat);
      rail1.position.set(0, prop.sy / 2 - 0.06, -0.2);
      propGroup.add(rail1);
      const rail2 = rail1.clone();
      rail2.position.z = 0.2;
      propGroup.add(rail2);

      // Crane central box
      const mainBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.6), latchMat);
      mainBox.position.y = prop.sy / 2 - 0.2;
      propGroup.add(mainBox);

      // Heavy Hook / Claw
      const hookClaw = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 12, Math.PI), warningYellow);
      hookClaw.position.y = -0.3;
      hookClaw.rotation.x = Math.PI / 2;
      mainBox.add(hookClaw);
    }
    // 3. Oxygen Tanks (순환식 산소 탱크와 압력계)
    else if (prop.name === 'oxygen_tank') {
      const tankGeo = new THREE.CylinderGeometry(0.15, 0.15, prop.sy - 0.3, 12);
      const tankMat = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, metalness: 0.7 });
      
      [[-0.28], [0], [0.28]].forEach(([bx]) => {
        const tank = new THREE.Mesh(tankGeo, tankMat);
        tank.position.set(bx, 0, 0);
        propGroup.add(tank);
        
        // Gauge meter
        const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 8), dangerRed);
        gauge.rotation.x = Math.PI / 2;
        gauge.position.set(bx, 0.3, 0.16);
        propGroup.add(gauge);
      });
    }
    // 4. Ventilation Fan (노출된 환기 휀)
    else if (prop.name === 'vent_fan') {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(prop.sx, prop.sy, prop.sz), cabinetFrameMat);
      propGroup.add(frame);

      const circleHole = new THREE.Mesh(new THREE.CylinderGeometry(prop.sx / 2 - 0.05, prop.sx / 2 - 0.05, prop.sz + 0.02, 16), glassMat);
      circleHole.rotation.x = Math.PI / 2;
      propGroup.add(circleHole);

      // Fan Blades
      const bladeGroup = new THREE.Group();
      const bladeGeo = new THREE.BoxGeometry(prop.sx - 0.2, 0.15, 0.02);
      const blade1 = new THREE.Mesh(bladeGeo, latchMat);
      bladeGroup.add(blade1);
      const blade2 = blade1.clone();
      blade2.rotation.z = Math.PI / 2;
      bladeGroup.add(blade2);
      bladeGroup.position.z = prop.sz / 2 + 0.01; // Position on outer face of frame with safety margin
      bladeGroup.name = "fan_blades";
      propGroup.add(bladeGroup);
    }
    // 5. Captain's Chair (승무원용 회전형 조종 의자)
    else if (prop.name === 'captain_chair') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12), cabinetFrameMat);
      base.position.y = -0.4;
      propGroup.add(base);

      // Ergonomic seat
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.65), new THREE.MeshStandardMaterial({ color: 0x11161b, roughness: 0.8 }));
      seat.position.y = -0.15;
      propGroup.add(seat);

      // Armrests with mini panel console
      [[-0.4], [0.4]].forEach(([bx]) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.5), cabinetFrameMat);
        arm.position.set(bx, 0.05, 0.05);
        propGroup.add(arm);

        const miniPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.18), digitalNeon);
        miniPanel.position.set(bx, 0.21, 0.15);
        propGroup.add(miniPanel);
      });

      const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 0.12), new THREE.MeshStandardMaterial({ color: 0x11161b }));
      chairBack.position.set(0, 0.45, -0.3);
      propGroup.add(chairBack);
    }
    // 6. Sci-fi Vending Machine (미래형 자판기)
    else if (prop.name === 'vending_machine') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(prop.sx, prop.sy, prop.sz), cabinetFrameMat);
      propGroup.add(body);

      // Glowing Neon headers
      const neonLabel = new THREE.Mesh(new THREE.BoxGeometry(prop.sx - 0.2, 0.25, 0.1), digitalNeon);
      neonLabel.position.set(0, prop.sy / 2 - 0.2, prop.sz / 2 + 0.01);
      propGroup.add(neonLabel);

      // Display window
      const dispWindow = new THREE.Mesh(new THREE.BoxGeometry(prop.sx - 0.25, 0.9, 0.15), glassMat);
      dispWindow.position.set(0, 0.1, prop.sz / 2 + 0.01);
      propGroup.add(dispWindow);

      // Small soda display cylinders inside
      const sodas = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8), dangerRed);
      sodas.position.set(-0.15, 0.15, prop.sz / 2 - 0.02);
      propGroup.add(sodas);
    }
    // 7. Maintenance Tool Cart (이동식 공구 카트)
    else if (prop.name === 'tool_cart') {
      const shelvesMat = new THREE.MeshStandardMaterial({ color: 0x78909c, metalness: 0.8 });
      // 3 Tier shelves
      [-0.4, 0, 0.4].forEach(hy => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(prop.sx, 0.05, prop.sz), shelvesMat);
        shelf.position.y = hy;
        propGroup.add(shelf);
      });

      // Cart handles
      const cartHandles = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, prop.sy, 8), latchMat);
      cartHandles.position.set(-prop.sx / 2 + 0.02, 0, 0);
      propGroup.add(cartHandles);

      const cartHandlesR = cartHandles.clone();
      cartHandlesR.position.x = prop.sx / 2 - 0.02;
      propGroup.add(cartHandlesR);

      // Small flashlight tool on top shelf
      const flashlight = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), warningYellow);
      flashlight.rotation.x = Math.PI / 2;
      flashlight.position.set(0.1, 0.45, 0.1);
      propGroup.add(flashlight);
    }
    // 8. Hazmat Barrels (방사능 폐기물 통)
    else if (prop.name === 'hazmat_barrel') {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(prop.sx / 2, prop.sx / 2, prop.sy, 16), hazardousYellow);
      propGroup.add(barrel);

      // Black warning stripe plate
      const stripes = new THREE.Mesh(new THREE.CylinderGeometry(prop.sx / 2 + 0.01, prop.sx / 2 + 0.01, 0.25, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
      stripes.position.y = 0.2;
      propGroup.add(stripes);

      // Lid
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(prop.sx / 2 + 0.03, prop.sx / 2 + 0.03, 0.06, 16), latchMat);
      lid.position.y = prop.sy / 2;
      propGroup.add(lid);
    }
    // 9. Server Racks (서버 랙 및 데이터 센터)
    else if (prop.name === 'server_rack') {
      const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(prop.sx, prop.sy, prop.sz), new THREE.MeshStandardMaterial({ color: 0x11161b, roughness: 0.6 }));
      propGroup.add(rackFrame);

      // Blinky lights nodes on servers front
      for (let y = -prop.sy / 2 + 0.3; y < prop.sy / 2 - 0.2; y += 0.22) {
        const rowGlow = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), new THREE.MeshBasicMaterial({ color: Math.random() > 0.5 ? 0x39ff14 : 0xff3131 }));
        rowGlow.position.set(-0.25, y, prop.sz / 2 + 0.015);
        propGroup.add(rowGlow);
        
        const rowGlow2 = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), new THREE.MeshBasicMaterial({ color: Math.random() > 0.5 ? 0x00e5ff : 0xffa500 }));
        rowGlow2.position.set(-0.15, y, prop.sz / 2 + 0.015);
        propGroup.add(rowGlow2);
      }
    }
    // 10. Hydroponic Pods (수경재배용 유리 실린더)
    else if (prop.name === 'hydroponic_pod') {
      const capBase = new THREE.Mesh(new THREE.CylinderGeometry(prop.sx / 2, prop.sx / 2, 0.3, 16), cabinetFrameMat);
      capBase.position.y = -prop.sy / 2 + 0.15;
      propGroup.add(capBase);

      const capTop = capBase.clone();
      capTop.position.y = prop.sy / 2 - 0.15;
      propGroup.add(capTop);

      // Liquid specimen container
      const podGlass = new THREE.Mesh(new THREE.CylinderGeometry(prop.sx / 2 - 0.05, prop.sx / 2 - 0.05, prop.sy - 0.6, 16), glassMat);
      podGlass.position.y = 0;
      propGroup.add(podGlass);

      // Alien glowing plant inside
      const greenPlant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 1), new THREE.MeshBasicMaterial({ color: 0x39ff14, wireframe: true }));
      greenPlant.position.y = 0.05;
      propGroup.add(greenPlant);
    }
    // 11. Rotary Warning Light (비상 싸이렌 조명)
    else if (prop.name === 'warning_light') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(prop.sx / 2, prop.sx / 2, 0.12, 12), cabinetFrameMat);
      propGroup.add(base);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(prop.sx / 2 - 0.04, 12, 12), new THREE.MeshBasicMaterial({ color: 0xff3333 }));
      bulb.position.y = 0.14;
      propGroup.add(bulb);
    }
    // 12. Toy Block (레고 블록)
    else if (prop.name === 'toy_block') {
      const blockMat = new THREE.MeshStandardMaterial({ map: getPatternedTexture(prop.color, idx), roughness: 0.2, metalness: 0.1 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(prop.sx, prop.sy - 0.2, prop.sz), blockMat);
      body.position.y = (prop.sy - 0.2) / 2 - prop.sy / 2;
      propGroup.add(body);

      const studGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.2, 12);
      const studOffsets = [
        [-0.35, -0.22], [0.35, -0.22],
        [-0.35, 0.22], [0.35, 0.22]
      ];
      studOffsets.forEach(([ox, oz]) => {
        const stud = new THREE.Mesh(studGeo, blockMat);
        stud.position.set(ox, prop.sy / 2 - 0.1, oz);
        propGroup.add(stud);
      });
    }
    // 13. Toy Dice (주사위)
    else if (prop.name === 'toy_dice') {
      const diceMat = new THREE.MeshStandardMaterial({ map: getPatternedTexture(prop.color, idx), roughness: 0.3, metalness: 0.1 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(prop.sx, prop.sy, prop.sz), diceMat);
      propGroup.add(body);

      const dotGeo = new THREE.SphereGeometry(0.08, 8, 8);
      const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

      const topDot = new THREE.Mesh(dotGeo, dotMat);
      topDot.position.set(0, prop.sy / 2 + 0.01, 0);
      propGroup.add(topDot);

      [[-0.2, -0.2], [0, 0], [0.2, 0.2]].forEach(([ox, oy]) => {
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.position.set(ox, oy, prop.sz / 2 + 0.01);
        propGroup.add(dot);
      });
    }
    // 14. Paint Can (대형 페인트 통)
    else if (prop.name === 'paint_can') {
      const canMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, roughness: 0.3, metalness: 0.6 });
      const paintMat = new THREE.MeshStandardMaterial({ map: getPatternedTexture(prop.color, idx), roughness: 0.1, metalness: 0.1 });
      
      const body = new THREE.Mesh(new THREE.CylinderGeometry(prop.sx / 2, prop.sx / 2, prop.sy - 0.2, 16), canMat);
      body.position.y = -0.1;
      propGroup.add(body);

      const lidPaint = new THREE.Mesh(new THREE.CylinderGeometry(prop.sx / 2 - 0.02, prop.sx / 2 - 0.02, 0.08, 16), paintMat);
      lidPaint.position.y = prop.sy / 2 - 0.16;
      propGroup.add(lidPaint);

      const dripGeo = new THREE.SphereGeometry(0.12, 8, 8);
      [[-0.3, -0.2], [0.3, -0.2], [0.1, -0.3]].forEach(([ox, oz]) => {
        const drip = new THREE.Mesh(dripGeo, paintMat);
        drip.position.set(ox, prop.sy / 2 - 0.26, oz);
        drip.scale.set(0.6, 2.0, 0.6);
        propGroup.add(drip);
      });
    }
    // 15. Retro Arcade Game Machine (네온 레트로 오락기)
    else if (prop.name === 'retro_arcade') {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.5 });
      const accentMat = new THREE.MeshStandardMaterial({ map: getPatternedTexture(prop.color, idx), roughness: 0.3, metalness: 0.2 });
      
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(prop.sx, prop.sy * 0.5, prop.sz), bodyMat);
      cabinet.position.y = -prop.sy * 0.25;
      propGroup.add(cabinet);

      const ctrlPanel = new THREE.Mesh(new THREE.BoxGeometry(prop.sx, 0.15, prop.sz * 0.4), accentMat);
      ctrlPanel.position.set(0, 0.05, prop.sz * 0.3);
      ctrlPanel.rotation.x = Math.PI / 8;
      propGroup.add(ctrlPanel);

      const stickGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.15, 8);
      const knobGeo = new THREE.SphereGeometry(0.05, 8, 8);
      const knobMat = new THREE.MeshBasicMaterial({ color: 0xff3333 });

      const joystick = new THREE.Group();
      const stick = new THREE.Mesh(stickGeo, cabinetFrameMat);
      stick.position.y = 0.075;
      joystick.add(stick);
      const knob = new THREE.Mesh(knobGeo, knobMat);
      knob.position.y = 0.15;
      joystick.add(knob);
      joystick.position.set(-0.25, 0.1, prop.sz * 0.35);
      propGroup.add(joystick);

      const marquee = new THREE.Mesh(new THREE.BoxGeometry(prop.sx, 0.3, prop.sz * 0.5), accentMat);
      marquee.position.set(0, prop.sy * 0.4, -prop.sz * 0.25);
      propGroup.add(marquee);

      const screenGeo = new THREE.PlaneGeometry(prop.sx - 0.15, 0.65);
      const screenMat = new THREE.MeshBasicMaterial({ color: prop.color, side: THREE.DoubleSide });
      const screen = new THREE.Mesh(screenGeo, screenMat);
      screen.position.set(0, prop.sy * 0.15, prop.sz * 0.15);
      screen.rotation.x = -Math.PI / 12;
      propGroup.add(screen);
    }
    // 16. Giant Candy (거대 사탕)
    else if (prop.name === 'giant_candy') {
      const candyMat = new THREE.MeshStandardMaterial({
        map: getPatternedTexture(prop.color, idx),
        roughness: 0.1,
        metalness: 0.1
      });
      const candyGroup = new THREE.Group();
      
      const cyRadius = prop.sz / 2;
      const cyHeight = Math.max(0.1, prop.sx - prop.sz);
      
      // Center cylinder
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(cyRadius, cyRadius, cyHeight, 12), candyMat);
      candyGroup.add(cyl);
      
      // End spheres fallback for Capsule
      const sphereGeo = new THREE.SphereGeometry(cyRadius, 12, 12);
      const sph1 = new THREE.Mesh(sphereGeo, candyMat);
      sph1.position.y = cyHeight / 2;
      candyGroup.add(sph1);
      
      const sph2 = new THREE.Mesh(sphereGeo, candyMat);
      sph2.position.y = -cyHeight / 2;
      candyGroup.add(sph2);
      
      candyGroup.rotation.z = Math.PI / 2; // Lay flat
      propGroup.add(candyGroup);
    }
    // 18. Giant Melting Donut (초대형 초코-딸기 멜팅 도넛)
    else if (prop.name === 'giant_donut') {
      const doughMat = new THREE.MeshStandardMaterial({ color: 0xe5a65d, roughness: 0.8 });
      const frostingMat = new THREE.MeshStandardMaterial({ color: 0xff4081, roughness: 0.1 }); // Shiny Strawberry Pink

      // Base Dough Torus
      const donutBase = new THREE.Mesh(new THREE.TorusGeometry(2.6, 1.6, 16, 64), doughMat);
      donutBase.rotation.x = Math.PI / 2;
      propGroup.add(donutBase);

      // Strawberry Frosting Top Cover
      const frosting = new THREE.Mesh(new THREE.TorusGeometry(2.6, 1.62, 16, 64, Math.PI), frostingMat);
      frosting.rotation.x = Math.PI / 2;
      frosting.rotation.z = Math.PI; // Cover top half
      propGroup.add(frosting);

      // Colorful Sprinkles on top
      const sprinkleColors = [0xffffff, 0xff3333, 0xffea00, 0x39ff14, 0x00f0ff];
      for (let i = 0; i < 24; i++) {
        const sprinkle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: sprinkleColors[i % sprinkleColors.length], roughness: 0.2 }));
        const angle = (i / 24) * Math.PI * 2;
        const radius = 1.6 + (Math.random() * 0.3 - 0.15);
        sprinkle.position.set(Math.cos(angle) * radius, 0.58 + Math.random() * 0.05, Math.sin(angle) * radius);
        sprinkle.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        propGroup.add(sprinkle);
      }
    }
    // 19. Giant Triple-Scoop Ice Cream (삼색 젤라토 아이스크림 타워)
    else if (prop.name === 'ice_cream_tower') {
      // Waffle Cone Base
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.2, 16), new THREE.MeshStandardMaterial({ color: 0xc59b6d, roughness: 0.8 }));
      cone.position.y = 1.6;
      propGroup.add(cone);

      // Scoop 1: Mint Choc (Mint Green with small chocolate chips)
      const mintColor = new THREE.MeshStandardMaterial({ color: 0x5cd6a8, roughness: 0.3 });
      const scoop1 = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 16), mintColor);
      scoop1.position.y = 3.3;
      propGroup.add(scoop1);

      // Choc chips
      const chipMat = new THREE.MeshStandardMaterial({ color: 0x3d2723, roughness: 0.8 });
      for (let i = 0; i < 12; i++) {
        const chip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.04), chipMat);
        const theta = Math.random() * Math.PI;
        const phi = Math.random() * Math.PI * 2;
        chip.position.set(
          Math.sin(theta) * Math.cos(phi) * 1.3,
          Math.sin(theta) * Math.sin(phi) * 1.3,
          Math.cos(theta) * 1.3
        ).add(scoop1.position);
        chip.rotation.set(Math.random(), Math.random(), Math.random());
        propGroup.add(chip);
      }

      // Scoop 2: Strawberry (Pink)
      const scoop2 = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 16), new THREE.MeshStandardMaterial({ color: 0xff66cc, roughness: 0.3 }));
      scoop2.position.y = 4.7;
      propGroup.add(scoop2);

      // Scoop 3: Vanilla (Custard Yellow)
      const scoop3 = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 16), new THREE.MeshStandardMaterial({ color: 0xfffad2, roughness: 0.3 }));
      scoop3.position.y = 5.9;
      propGroup.add(scoop3);
    }
    // 20. Giant Rubber Duck (초대형 노란 고무 오리)
    else if (prop.name === 'giant_duck') {
      const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffea00, roughness: 0.1 });
      const orangeMat = new THREE.MeshStandardMaterial({ color: 0xff5500, roughness: 0.3 });

      // Duck Body
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 24), yellowMat);
      body.scale.set(1.2, 1.0, 1.0);
      body.position.y = 1.0;
      propGroup.add(body);

      // Duck Head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 16), yellowMat);
      head.position.set(0.7, 2.2, 0);
      propGroup.add(head);

      // Duck Beak
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 8), orangeMat);
      beak.rotation.z = -Math.PI / 2;
      beak.position.set(1.5, 2.1, 0);
      propGroup.add(beak);

      // Duck Eyes
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0x000000 }));
      eyeL.position.set(1.3, 2.6, 0.55);
      const eyeR = eyeL.clone();
      eyeR.position.z = -0.55;
      propGroup.add(eyeL);
      propGroup.add(eyeR);

      // Duck Wings
      const wingL = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 16), yellowMat);
      wingL.scale.set(1.1, 0.5, 0.25);
      wingL.position.set(0, 1.0, 1.1);
      wingL.rotation.y = Math.PI / 12;
      const wingR = wingL.clone();
      wingR.position.z = -1.1;
      wingR.rotation.y = -Math.PI / 12;
      propGroup.add(wingL);
      propGroup.add(wingR);
    }
    // 21. Lego Block Castle (알록달록 장난감 블록 성)
    else if (prop.name === 'lego_castle') {
      const redMat = new THREE.MeshStandardMaterial({ color: 0xff3333, roughness: 0.3 });
      const blueMat = new THREE.MeshStandardMaterial({ color: 0x00f0ff, roughness: 0.3 });
      const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffea00, roughness: 0.3 });

      // Lego Base blocks
      const base1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 1.6), redMat);
      base1.position.set(-1.4, 0.5, 0);
      propGroup.add(base1);

      const base2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 1.6), redMat);
      base2.position.set(1.4, 0.5, 0);
      propGroup.add(base2);

      // Bridge block
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.8, 1.6), yellowMat);
      bridge.position.set(0, 1.4, 0);
      propGroup.add(bridge);

      // Left and Right towers
      const towerL = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.6, 12), blueMat);
      towerL.position.set(-2.0, 1.3, 0);
      propGroup.add(towerL);

      const towerR = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.6, 12), blueMat);
      towerR.position.set(2.0, 1.3, 0);
      propGroup.add(towerR);

      // Red Conic roofs for towers
      const roofL = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.4, 12), redMat);
      roofL.position.set(-2.0, 3.3, 0);
      propGroup.add(roofL);

      const roofR = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.4, 12), redMat);
      roofR.position.set(2.0, 3.3, 0);
      propGroup.add(roofR);
    }
    // 17. Multi-Tier Platforms (복층 은신 발판 구조물)
    else if (prop.name === 'multi_tier_platform') {
      const tierColors = [
        prop.color,
        '#eceff1',
        '#1a237e'
      ];

      const t1Geo = new THREE.BoxGeometry(prop.sx, 0.4, prop.sz);
      const t1Mat = new THREE.MeshStandardMaterial({ map: getPatternedTexture(prop.color, idx), roughness: 0.4 });
      const t1Mesh = new THREE.Mesh(t1Geo, t1Mat);
      t1Mesh.position.y = 0.2; // Top level at 0.4m
      propGroup.add(t1Mesh);

      const t2Geo = new THREE.BoxGeometry(prop.sx * 0.66, 0.4, prop.sz * 0.66);
      const t2Mat = new THREE.MeshStandardMaterial({ color: tierColors[1], roughness: 0.4 });
      const t2Mesh = new THREE.Mesh(t2Geo, t2Mat);
      t2Mesh.position.y = 0.6; // Top level at 0.8m
      propGroup.add(t2Mesh);

      const t3Geo = new THREE.BoxGeometry(prop.sx * 0.33, 0.4, prop.sz * 0.33);
      const t3Mat = new THREE.MeshStandardMaterial({ color: tierColors[2], roughness: 0.4 });
      const t3Mesh = new THREE.Mesh(t3Geo, t3Mat);
      t3Mesh.position.y = 1.0; // Top level at 1.2m
      propGroup.add(t3Mesh);

    }

    propGroup.position.set(prop.x, 0, prop.z);
    propGroup.scale.set(1.4, 1.15, 1.4);
    propGroup.rotation.y = prop.rotationY;

    // Auto-align the bottom of the prop group flush with the floor (y = 0)
    if (prop.name !== 'multi_tier_platform') {
      propGroup.updateMatrixWorld(true);
      const bbox = new THREE.Box3().setFromObject(propGroup);
      propGroup.position.y = -bbox.min.y;
      propGroup.updateMatrixWorld(true);
    } else {
      propGroup.position.y = 0;
      propGroup.updateMatrixWorld(true);
    }

    // Perform bounding box intersection check with doors to prevent blocking them
    const propBox = new THREE.Box3().setFromObject(propGroup);
    let intersectsDoor = false;
    for (const doorBox of doorBoxes) {
      if (doorBox.intersectsBox(propBox)) {
        intersectsDoor = true;
        break;
      }
    }

    if (intersectsDoor) {
      console.warn(`Nullifying prop placement for ${prop.name} due to door collision at x:${prop.x}, z:${prop.z}`);
      return; // Skip adding this prop to prevent clipping
    }

    // Apply color morph material color mapping (keep unique neon colors, only map frames)
    propGroup.traverse(child => {
      if (child.isMesh && child.material && child.material.color && child.material !== digitalNeon && child.material !== softBedsheet && child.material !== glassMat) {
        if (child.material.color.getHex() === 0x2c3e50 || child.material.color.getHex() === 0x11161b) {
          child.material = new THREE.MeshStandardMaterial({
            color: new THREE.Color(prop.color),
            metalness: 0.8,
            roughness: 0.3
          });
        }
      }
    });

    // 3. Overlap Check (이중 안전장치: 패턴 발판, 인형존, 비상 버튼 및 주요 기믹 구역 충돌 시 파괴)
    const exclusionZones = [
      { x: -10.0, z: 8.0, r: 8.0 },   // 인형존 피라미드 및 슬라이딩 반경
      { x: -32.0, z: -20.0, r: 2.0 }, // 비상 호출 스테이션 A
      { x: -19.0, z: -32.0, r: 2.0 }, // 비상 호출 스테이션 B
      { x: 32.0, z: -25.0, r: 2.0 },  // 비상 호출 스테이션 C
      { x: -19.0, z: 32.0, r: 2.0 },   // 비상 호출 스테이션 D
      { x: 0.0, z: -7.2, r: 2.5 },    // 남쪽 점프대
      { x: 0.0, z: 7.2, r: 2.5 },     // 북쪽 점프대
      { x: 0.0, z: -10.0, r: 4.0 },   // 남쪽 전망대
      { x: 0.0, z: 10.0, r: 4.0 }     // 북쪽 전망대
    ];

    let isOverlappingExclusion = false;
    
    // 패턴 플랫폼 Exclusion Box (가로/세로 전체 면적 + 마진) 중첩 재검증
    if (chameleonZones.length > 0) {
      const zone = chameleonZones[0];
      const margin = 0.6;
      if (propGroup.position.x >= zone.x - zone.r - margin &&
          propGroup.position.x <= zone.x + zone.r + margin &&
          propGroup.position.z >= zone.z - zone.r - margin &&
          propGroup.position.z <= zone.z + zone.r + margin) {
        isOverlappingExclusion = true;
      }
    }

    if (!isOverlappingExclusion) {
      for (const zone of exclusionZones) {
        const dx = propGroup.position.x - zone.x;
        const dz = propGroup.position.z - zone.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < zone.r) {
          isOverlappingExclusion = true;
          break;
        }
      }
    }

    if (isOverlappingExclusion) {
      console.warn(`[Overlap Check] Destroying prop ${prop.name} due to proximity to exclusion zone at x:${prop.x}, z:${prop.z}`);
      return; // Skip scene adding & registration
    }

    propGroup.userData = {
      propId: prop.id,
      name: prop.name,
      type: prop.type,
      color: prop.color
    };

    scene.add(propGroup);
    propsList.push(propGroup);
  });
  rebuildColliders();
}

// Get exact 3D dimensions and collision radius of the morph type
function getMorphSize(type) {
  let sx = 0.8, sy = 1.2, sz = 0.8;
  
  if (type === 'default' || !type) {
    return { sx: 0.8, sy: 1.3, sz: 0.8, radius: 0.47 };
  }
  
  if (type === 'emergency_station') {
    sx = 0.6; sz = 0.35; sy = 1.0;
  } else if (type === 'ceiling_crane') {
    sx = 1.8; sz = 1.2; sy = 2.4;
  } else if (type === 'oxygen_tank') {
    sx = 1.1; sz = 0.45; sy = 1.8;
  } else if (type === 'vent_fan') {
    sx = 1.3; sz = 0.4; sy = 1.3;
  } else if (type === 'captain_chair') {
    sx = 1.0; sz = 1.0; sy = 1.4;
  } else if (type === 'vending_machine') {
    sx = 1.2; sz = 1.0; sy = 2.1;
  } else if (type === 'tool_cart') {
    sx = 0.95; sz = 0.7; sy = 0.95;
  } else if (type === 'hazmat_barrel') {
    sx = 0.75; sz = 0.75; sy = 1.2;
  } else if (type === 'server_rack') {
    sx = 1.1; sz = 1.0; sy = 2.3;
  } else if (type === 'hydroponic_pod') {
    sx = 0.85; sz = 0.85; sy = 2.1;
  } else if (type === 'warning_light') {
    sx = 0.45; sz = 0.45; sy = 0.45;
  }
  
  const radius = Math.max(sx, sz) / 2;
  return { sx, sy, sz, radius };
}

// Generate Player Character model (Stylized 3D Star Shape with symmetrically rounded points and Canvas Painting map)
function buildPlayerModel(type, colorHex) {
  const group = new THREE.Group();
  
  const colorStr = (colorHex && typeof colorHex === 'string') ? colorHex : '#ffffff,#ffffff,#ffffff,#ffffff';
  const parts = colorStr.split(',');
  const mainColor = parts[0] || '#ffffff';

  // Create local 2D Canvas for texture painting
  const starCanvas = document.createElement('canvas');
  starCanvas.width = 256;
  starCanvas.height = 256;
  const sCtx = starCanvas.getContext('2d');
  sCtx.fillStyle = mainColor;
  sCtx.fillRect(0, 0, 256, 256);

  const starTex = new THREE.CanvasTexture(starCanvas);
  starTex.minFilter = THREE.LinearFilter;

  const starMat = new THREE.MeshBasicMaterial({
    map: starTex,
    side: THREE.DoubleSide // Allow intersection from any angle
  });

  const starShape = new THREE.Shape();
  const spikes = 5;
  const outerDist = 0.30; // distance from center to lobe center
  const tipRadius = 0.16; // radius of each rounded point lobe
  
  // Symmetrically draw 5 rounded outer lobes using absarc
  for (let i = 0; i < spikes; i++) {
    const angle = (i * Math.PI * 2) / spikes - Math.PI / 2;
    const tx = Math.cos(angle) * outerDist;
    const ty = Math.sin(angle) * outerDist;
    
    if (i === 0) {
      // Starting point at the beginning of the first arc
      starShape.moveTo(tx + Math.cos(angle - Math.PI / 2) * tipRadius, ty + Math.sin(angle - Math.PI / 2) * tipRadius);
    }
    // Draw rounded tip dome centered at (tx, ty)
    starShape.absarc(tx, ty, tipRadius, angle - Math.PI / 1.5, angle + Math.PI / 1.5, false);
  }

  const extrudeSettings = {
    depth: 0.12, // depth of star
    bevelEnabled: true,
    bevelSegments: 4, // smoother round bevels
    steps: 1,
    bevelSize: 0.03, // rounder edges
    bevelThickness: 0.03
  };
  
  const starGeo = new THREE.ExtrudeGeometry(starShape, extrudeSettings);
  starGeo.center();

  // Custom Planar UV projection to perfectly map to canvas
  const pos = starGeo.attributes.position;
  const uvs = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Project centered star bounds [-0.5, 0.5] into [0, 1] UV space
    const u = x + 0.5;
    const v = y + 0.5;
    uvs.push(u, v);
  }
  starGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  const starMesh = new THREE.Mesh(starGeo, starMat);
  starMesh.rotation.x = 0; // Upright standing star!
  starMesh.position.y = 0.65;
  starMesh.name = 'star_body';
  starMesh.castShadow = true;
  
  // Store canvas descriptors inside mesh userData for raycasting texture painting access
  starMesh.userData = { starCanvas, sCtx, starTex };
  
  group.add(starMesh);

  // Soft drop shadow mesh (subtle ambient occlusion hint)
  const shadowGeo = new THREE.PlaneGeometry(1.2, 1.2);
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 64;
  shadowCanvas.height = 64;
  const shadowCtx = shadowCanvas.getContext('2d');
  const grad = shadowCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,0.5)'); // soft dark center
  grad.addColorStop(1, 'rgba(0,0,0,0)');   // completely transparent edge
  shadowCtx.fillStyle = grad;
  shadowCtx.fillRect(0, 0, 64, 64);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.35,
    depthWrite: false
  });
  
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2; // Flat on the ground
  shadowMesh.position.y = 0.01; // slightly above floor level
  shadowMesh.name = 'drop_shadow';
  group.add(shadowMesh);

  return group;
}

// Helper to generate a 6-point rounded hexagon robot doll similar to player but with pointy edges for visual hints (for the Doll Zone Cluster)
function buildRobotDoll(colorHex, scaleX = 1.0, scaleY = 1.0, scaleZ = 1.0) {
  const group = new THREE.Group();
  const starMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide
  });

  const starShape = new THREE.Shape();
  const spikes = 6;
  
  // Make the tips round and similar to the player (outerDist = 0.29, tipRadius = 0.15)
  const outerDist = 0.29; // player is 0.30
  const tipRadius = 0.15; // player is 0.16
  
  for (let i = 0; i < spikes; i++) {
    const angle = (i * Math.PI * 2) / spikes - Math.PI / 2;
    const tx = Math.cos(angle) * outerDist;
    const ty = Math.sin(angle) * outerDist;
    
    if (i === 0) {
      starShape.moveTo(tx + Math.cos(angle - Math.PI / 2) * tipRadius, ty + Math.sin(angle - Math.PI / 2) * tipRadius);
    }
    starShape.absarc(tx, ty, tipRadius, angle - Math.PI / 1.5, angle + Math.PI / 1.5, false);
  }

  const extrudeSettings = {
    depth: 0.13, // player is 0.12
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.032, // player is 0.03
    bevelThickness: 0.032
  };
  
  const starGeo = new THREE.ExtrudeGeometry(starShape, extrudeSettings);
  starGeo.center();

  // 지오메트리의 로컬 Y축 최하단(Bottom)이 0이 되도록 정렬하여 피벗을 맨 바닥면으로 이전
  starGeo.computeBoundingBox();
  const yMin = starGeo.boundingBox.min.y;
  starGeo.translate(0, -yMin, 0);

  const starMesh = new THREE.Mesh(starGeo, starMat);
  starMesh.name = 'star_body';
  starMesh.castShadow = true;
  group.add(starMesh);

  group.scale.set(scaleX, scaleY, scaleZ);
  return group;
}

// 8. Mannequin Walking Animation utility (Star wobble)
function animateMannequinWalk(model, isMoving, isLying = false) {
  const star = model.getObjectByName('star_body');
  if (!star) return;
  
  if (isLying) {
    // If lying flat, do not wobble or overwrite height (handled by update loop to stay flush at 0.001)
    return;
  }
  
  if (isMoving) {
    const time = clock.getElapsedTime();
    star.rotation.y = Math.sin(time * 12) * 0.3;
    star.position.y = 0.75 + Math.abs(Math.sin(time * 12)) * 0.1;
  } else {
    star.rotation.y = THREE.MathUtils.lerp(star.rotation.y, 0, 0.15);
    star.position.y = THREE.MathUtils.lerp(star.position.y, 0.65, 0.15);
  }
}

// Helper to construct a stylized 3D laser rifle
function createVisualRifle() {
  const rifleGroup = new THREE.Group();
  
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x212121, metalness: 0.8, roughness: 0.2 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  const stockMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.5 });

  // 1. Rifle Main Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.35), stockMat);
  body.position.set(0, 0, 0);
  rifleGroup.add(body);

  // 2. Long Barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 8), metalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, -0.28);
  rifleGroup.add(barrel);

  // 3. Scope on top
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), metalMat);
  scope.rotation.x = Math.PI / 2;
  scope.position.set(0, 0.06, -0.05);
  rifleGroup.add(scope);
  
  const scopeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.01, 8), glowMat);
  scopeLens.rotation.x = Math.PI / 2;
  scopeLens.position.set(0, 0.06, -0.12);
  rifleGroup.add(scopeLens);

  // 4. Handle Grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.035), metalMat);
  grip.rotation.x = -Math.PI / 6;
  grip.position.set(0, -0.08, 0.05);
  rifleGroup.add(grip);

  // 5. Laser Emitter Tip
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 8), glowMat);
  tip.rotation.x = Math.PI / 2;
  tip.position.set(0, 0.02, -0.47);
  rifleGroup.add(tip);

  return rifleGroup;
}

// NEW: HTML5 Canvas 기반 동적 텍스처 생성기 (줄무늬, 도트, 체크무늬)
function createStripeTexture(color1, color2) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color1; ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = color2;
  const stripeWidth = 32;
  for (let i = 0; i < 256; i += stripeWidth * 2) {
    ctx.fillRect(i, 0, stripeWidth, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createDotTexture(color1, color2) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color1; ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = color2;
  const dotSpacing = 64;
  for (let x = 32; x < 256; x += dotSpacing) {
    for (let y = 32; y < 256; y += dotSpacing) {
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createCheckeredTexture(color1, color2) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color1; ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = color2;
  const size = 64;
  for (let x = 0; x < 256; x += size * 2) {
    for (let y = 0; y < 256; y += size * 2) {
      ctx.fillRect(x, y, size, size);
      ctx.fillRect(x + size, y + size, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function getPatternedTexture(baseColorHex, patternIndex) {
  const color1 = baseColorHex;
  let color2 = '#ffffff';
  if (baseColorHex === '#ff3333' || baseColorHex === '#ff5252' || baseColorHex === '#ff5500') color2 = '#00e5ff';
  else if (baseColorHex === '#39ff14') color2 = '#e040fb';
  else if (baseColorHex === '#00f0ff') color2 = '#ff5500';
  else if (baseColorHex === '#ffea00') color2 = '#7c4dff';
  else color2 = '#11161b';
  
  if (patternIndex % 3 === 0) return createStripeTexture(color1, color2);
  else if (patternIndex % 3 === 1) return createDotTexture(color1, color2);
  else return createCheckeredTexture(color1, color2);
}

// Sockets Setup
function setupSockets() {
  socket.on('connect', () => {
    lobbyStatus.textContent = '서버에 연결되었습니다. 방을 선택하거나 생성하세요.';
  });

  socket.on('room_list', (roomsList) => {
    if (!roomListContainer) return;
    roomListContainer.innerHTML = '';
    
    if (roomsList.length === 0) {
      roomListContainer.innerHTML = `<div style="color: var(--text-secondary); text-align: center; padding: 20px; font-size: 0.85rem; grid-column: 1 / -1;">개설된 방이 없습니다. 새 방을 만들어보세요!</div>`;
      return;
    }
    
    roomsList.forEach(room => {
      const item = document.createElement('div');
      item.style.cssText = `
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: center;
        padding: 16px;
        border-radius: 12px;
        background: rgba(10, 20, 30, 0.6);
        border: 1px solid rgba(0, 240, 255, 0.2);
        box-shadow: 0 4px 15px rgba(0, 240, 255, 0.1);
        transition: all 0.2s ease;
        min-height: 120px;
        text-align: center;
      `;
      
      const titleSpan = document.createElement('div');
      titleSpan.style.cssText = `
        font-size: 1.05rem;
        font-weight: 800;
        color: #fff;
        margin-bottom: 4px;
        word-break: break-all;
      `;
      titleSpan.textContent = room.name;

      const countSpan = document.createElement('div');
      countSpan.style.cssText = `
        font-size: 0.8rem;
        color: var(--neon-blue);
        text-shadow: 0 0 5px rgba(0, 240, 255, 0.5);
        margin-bottom: 12px;
      `;
      countSpan.textContent = `👤 ${room.playerCount}명 대기 중`;
      
      const btn = document.createElement('button');
      btn.className = 'neon-btn';
      btn.style.cssText = `
        width: 100%;
        margin-top: auto;
        padding: 6px 12px;
        font-size: 0.85rem;
        background: ${room.gameStarted ? 'rgba(255,49,49,0.1)' : 'rgba(0, 240, 255, 0.1)'};
        border-color: ${room.gameStarted ? '#ff3131' : '#00f0ff'};
        color: ${room.gameStarted ? '#ff3131' : '#00f0ff'};
      `;
      btn.textContent = room.gameStarted ? '🎮 게임 중' : '입장하기';
      btn.disabled = room.gameStarted;
      
      btn.addEventListener('click', () => {
        joinRoom(room.name);
      });
      
      item.appendChild(titleSpan);
      item.appendChild(countSpan);
      item.appendChild(btn);
      roomListContainer.appendChild(item);
    });
  });

  socket.on('score_update', (scoreData) => {
    scoreboardTimerVal = 5;
    const timerElem = document.getElementById('scoreboard-next-timer');
    if (timerElem) timerElem.textContent = scoreboardTimerVal;
    updateScoreboardUI(scoreData);
  });

  socket.on('taunt_triggered', (data) => {
    if (myRole === 'HUNTER') {
      play3DTaunt(data.playerId, data.x, data.y, data.z);
    }
  });

  socket.on('init_data', (data) => {
    myId = data.myId;
    clientPropsData = data.props;
    buildProps(data.props);
    gravityDir = data.gravityDirection || 1;
    hostId = data.hostId;
    
    // Switch UI to lobby-view
    roomSelectView.classList.add('hidden');
    lobbyView.classList.remove('hidden');
    leaveRoomBtn.classList.remove('hidden');
    
    currentRoomTitle.textContent = data.roomName;
    lobbyStatus.textContent = `'${data.roomName}' 대기실에 입장했습니다.`;
    
    updateHostUI();
    
    Object.keys(data.players).forEach((id) => {
      if (id !== myId) {
        spawnRemotePlayer(data.players[id]);
      }
    });
  });

  socket.on('host_changed', (data) => {
    hostId = data.hostId;
    updateHostUI();
  });

  socket.on('lobby_status_updated', (data) => {
    const playersData = data.players;
    hostId = data.hostId;
    
    // Update host UI and ready/start button states
    updateHostUI();
    
    // Check if all players other than host are ready
    let allOtherPlayersReady = true;
    let count = 0;
    Object.keys(playersData).forEach(id => {
      if (id !== hostId) {
        count++;
        if (!playersData[id].isReady) {
          allOtherPlayersReady = false;
        }
      }
    });
    
    // Update Start Game Button status for Host
    if (myId === hostId) {
      if (allOtherPlayersReady) {
        startGameBtn.textContent = '🚀 라운드 시작';
        startGameBtn.disabled = false;
        startGameBtn.style.opacity = '1';
        startGameBtn.style.cursor = 'pointer';
      } else {
        startGameBtn.textContent = '⏳ 모든 플레이어 준비 대기 중';
        startGameBtn.disabled = true;
        startGameBtn.style.opacity = '0.5';
        startGameBtn.style.cursor = 'not-allowed';
      }
    }
    
    // Update Ready Button style if we are not the host
    if (myId !== hostId && playersData[myId]) {
      const isReady = playersData[myId].isReady;
      if (readyBtn) {
        if (isReady) {
          readyBtn.textContent = '준비 해제';
          readyBtn.style.background = '#ff3131';
          readyBtn.style.borderColor = '#ff6090';
          readyBtn.style.color = '#fff';
        } else {
          readyBtn.textContent = '준비 완료';
          readyBtn.style.background = '#00e676';
          readyBtn.style.borderColor = '#69f0ae';
          readyBtn.style.color = '#000';
        }
      }
    }
    
    // Rebuild lobby players list DOM
    if (lobbyPlayerList) {
      lobbyPlayerList.innerHTML = '';
      Object.keys(playersData).forEach(id => {
        const player = playersData[id];
        const item = document.createElement('div');
        item.style.cssText = `
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 6px 10px;
          border-radius: 6px;
          background: rgba(255, 255, 255, 0.03);
          margin-bottom: 6px;
          font-size: 0.85rem;
          border: 1px solid ${id === hostId ? '#00f0ff' : 'transparent'};
        `;
        
        const nameSpan = document.createElement('span');
        const isMe = id === myId;
        const hostLabel = id === hostId ? ' (방장 👑)' : '';
        const preferredRoleText = player.preferredRole === 'HUNTER' ? ' 🔫술래' : (player.preferredRole === 'CHAMELEON' ? ' 🦎위장' : ' ❔선택 중');
        nameSpan.innerHTML = `<strong>${player.nickname}</strong>${hostLabel} <span style="font-size:0.75rem; color:#888;">[${preferredRoleText}]</span>${isMe ? ' (나)' : ''}`;
        
        const badge = document.createElement('span');
        const isReady = id === hostId || player.isReady;
        badge.textContent = isReady ? '준비 완료' : '대기 중';
        badge.style.cssText = `
          font-size: 0.75rem;
          padding: 2px 8px;
          border-radius: 4px;
          font-weight: bold;
          background: ${isReady ? 'rgba(57, 255, 20, 0.15)' : 'rgba(255, 49, 49, 0.15)'};
          color: ${isReady ? '#39ff14' : '#ff3131'};
        `;
        
        item.appendChild(nameSpan);
        item.appendChild(badge);
        lobbyPlayerList.appendChild(item);
      });
    }
  });

  socket.on('player_joined', (playerData) => {
    if (playerData.id !== myId) {
      spawnRemotePlayer(playerData);
      addChatMessage('SYSTEM', `${playerData.nickname}님이 접속했습니다.`, '#00f0ff');
    }
  });

  socket.on('player_left', (id) => {
    if (remotePlayers[id]) {
      scene.remove(remotePlayers[id]);
      delete remotePlayers[id];
    }
  });

  socket.on('player_moved', (data) => {
    const remote = remotePlayers[data.id];
    if (remote) {
      remote.position.set(data.x, data.y, data.z); 
      remote.rotation.y = data.rotationY;
      remote.userData.isCrouched = data.isCrouched || false;
      remote.userData.isLyingDown = data.isLyingDown || false;
      remote.userData.isMoving = data.isMoving || false;

      // If remote player is dead and not marked as dead locally, convert to ghost model
      if (data.isDead && !remote.userData.isDead) {
        remote.userData.isDead = true;
        const oldModel = remote.getObjectByName('model');
        if (oldModel) remote.remove(oldModel);

        const ghostModel = buildPlayerModel('default', '#88ccff');
        ghostModel.name = 'model';
        applyGhostVisuals(ghostModel);
        remote.add(ghostModel);
      }
    }
  });

  socket.on('gravity_toggled', (data) => {
    gravityDir = data.gravityDirection;
    createExplosion(new THREE.Vector3(0, 4, 0), 0xffaa00, 40);
  });

  socket.on('player_morphed', (data) => {
    if (data.id === myId) return;
    const remote = remotePlayers[data.id];
    if (remote) {
      remote.userData.morphType = data.type;
      remote.userData.morphColor = data.color;
      
      const oldModel = remote.getObjectByName('model');
      if (oldModel) remote.remove(oldModel);

      const newModel = buildPlayerModel(data.type, data.color);
      newModel.name = 'model';
      remote.add(newModel);

      // Replay custom painting strokes!
      if (data.paintStrokes) {
        replayPaintStrokes(newModel, data.paintStrokes);
        remote.userData.appliedStrokesCount = data.paintStrokes.length;
      } else {
        remote.userData.appliedStrokesCount = 0;
      }
    }
  });

  socket.on('player_painted', (data) => {
    const remote = remotePlayers[data.id];
    if (remote) {
      const model = remote.getObjectByName('model');
      if (model) {
        const star = model.getObjectByName('star_body');
        if (star && star.userData.sCtx) {
          const ctx = star.userData.sCtx;
          const targetX = data.x * 256;
          const targetY = (1 - data.y) * 256;
          ctx.fillStyle = data.color;
          
          const rad = data.radius || 26;
          const prev = lastRemotePaintUV[data.id];
          if (prev) {
            const startX = prev.x * 256;
            const startY = (1 - prev.y) * 256;
            const dx = targetX - startX;
            const dy = targetY - startY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist < 50) { // Continuous brush stroke connection
              const steps = Math.max(1, Math.floor(dist / 3));
              for (let i = 0; i <= steps; i++) {
                const t = i / steps;
                const px = startX + dx * t;
                const py = startY + dy * t;
                ctx.beginPath();
                ctx.arc(px, py, rad, 0, Math.PI * 2);
                ctx.fill();
              }
            } else {
              ctx.beginPath();
              ctx.arc(targetX, targetY, rad, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            ctx.beginPath();
            ctx.arc(targetX, targetY, rad, 0, Math.PI * 2);
            ctx.fill();
          }
          
          lastRemotePaintUV[data.id] = { x: data.x, y: data.y };
          star.userData.starTex.needsUpdate = true;
          remote.userData.appliedStrokesCount = (remote.userData.appliedStrokesCount || 0) + 1;
        }
      }
    }
  });

  socket.on('player_paint_ended', (data) => {
    delete lastRemotePaintUV[data.id];
  });

  socket.on('sync_players_visual', (data) => {
    if (gameState !== 'PLAYING') return;

    data.players.forEach(p => {
      if (p.id === myId) return; // Autoritative: don't overwrite self

      const remote = remotePlayers[p.id];
      if (remote) {
        const isGhost = p.isDead || false;
        // Mismatch check in morphType, morphColor or isDead status
        if (remote.userData.morphType !== p.morphType || remote.userData.morphColor !== p.morphColor || remote.userData.isDead !== isGhost) {
          remote.userData.morphType = p.morphType;
          remote.userData.morphColor = p.morphColor;
          remote.userData.isDead = isGhost;

          const oldModel = remote.getObjectByName('model');
          if (oldModel) remote.remove(oldModel);

          let newModel;
          if (isGhost) {
            newModel = buildPlayerModel('default', '#88ccff');
            applyGhostVisuals(newModel);
          } else {
            newModel = buildPlayerModel(p.morphType, p.morphColor);
          }
          newModel.name = 'model';
          remote.add(newModel);

          replayPaintStrokes(newModel, p.paintStrokes);
          remote.userData.appliedStrokesCount = p.paintStrokes.length;
        } else {
          // Morph state same, compare stroke counts
          const localCount = remote.userData.appliedStrokesCount || 0;
          if (localCount !== p.paintStrokes.length) {
            const oldModel = remote.getObjectByName('model');
            if (oldModel) remote.remove(oldModel);

            const newModel = buildPlayerModel(p.morphType, p.morphColor);
            newModel.name = 'model';
            remote.add(newModel);

            replayPaintStrokes(newModel, p.paintStrokes);
            remote.userData.appliedStrokesCount = p.paintStrokes.length;
          }
        }
      }
    });
  });

  socket.on('round_started', (data) => {
    gameState = 'PLAYING';
    isGameFrozen = false; // Freeze 해제
    roundStartTime = Date.now();
    currentRemainingTime = 120;
    stopWinSiren();
    if (bgmAudio) bgmAudio.volume = 0.22;
    const myData = data.players[myId];
    isTeacherPlayer = myData ? (myData.isTeacher || false) : false;
    
    // 실시간 점수표 노출 및 초기화
    const panel = document.getElementById('scoreboard-panel');
    if (panel) panel.classList.remove('hidden');
    
    // 타이머 초기화 및 가동
    scoreboardTimerVal = 5;
    const timerElem = document.getElementById('scoreboard-next-timer');
    if (timerElem) timerElem.textContent = scoreboardTimerVal;
    
    if (scoreboardInterval) clearInterval(scoreboardInterval);
    scoreboardInterval = setInterval(() => {
      scoreboardTimerVal--;
      if (scoreboardTimerVal < 0) {
        scoreboardTimerVal = 5;
      }
      const tElem = document.getElementById('scoreboard-next-timer');
      if (tElem) tElem.textContent = scoreboardTimerVal;
    }, 1000);

    const scoreData = Object.values(data.players).map(p => ({
      id: p.id,
      nickname: p.nickname,
      role: p.role,
      score: p.score || 0
    }));
    updateScoreboardUI(scoreData);
    myRole = myData.role;
    isDead = false;
    isFreeCam = false;
    if (camera) {
      camera.layers.disable(1); // Hide ghosts from living players at round start
    }

    // 도발 버튼 및 PC 단축키 가이드 패널 노출 제어
    if (myRole === 'CHAMELEON') {
      if (isTouchDevice) {
        // 모바일/패드 카멜레온 유저
        if (touchTauntBtn) touchTauntBtn.classList.remove('hidden');
        if (pcControlsGuide) pcControlsGuide.classList.add('hidden');
      } else {
        // PC 카멜레온 유저
        if (touchTauntBtn) touchTauntBtn.classList.add('hidden');
        if (pcControlsGuide) pcControlsGuide.classList.remove('hidden');
      }
    } else {
      // 헌터 유저
      if (touchTauntBtn) touchTauntBtn.classList.add('hidden');
      if (pcControlsGuide) pcControlsGuide.classList.add('hidden');
    }
    hunterHp = 100;
    gravityDir = data.gravityDirection || 1;

    // Turn off brush mode if active on round start
    if (isBrushActive) {
      isBrushActive = false;
      if (controls) controls.enabled = true;
      const brushBtn = document.getElementById('camo-brush-btn');
      if (brushBtn) {
        brushBtn.textContent = '🎨 브러쉬 모드 켜기';
        brushBtn.classList.remove('active-eyedropper');
      }
      document.body.style.cursor = 'default';
    }

    myPaintStrokes = []; // Reset local paint strokes on new round
    bodyColors = {
      head: '#ffffff',
      torso: '#ffffff',
      arms: '#ffffff',
      legs: '#ffffff'
    };
    myCurrentMorph = { type: 'default', color: '#ffffff' };
    
    // Reset Color UI controls to white
    const colorInput = document.getElementById('camo-color-input');
    if (colorInput) colorInput.value = '#ffffff';

    const rSlider = document.getElementById('camo-r-slider');
    const gSlider = document.getElementById('camo-g-slider');
    const bSlider = document.getElementById('camo-b-slider');
    if (rSlider && gSlider && bSlider) {
      rSlider.value = 255;
      gSlider.value = 255;
      bSlider.value = 255;
      
      const rVal = document.getElementById('camo-r-val');
      const gVal = document.getElementById('camo-g-val');
      const bVal = document.getElementById('camo-b-val');
      if (rVal) rVal.textContent = 255;
      if (gVal) gVal.textContent = 255;
      if (bVal) bVal.textContent = 255;
      
      const textDisplay = document.getElementById('rgb-text-display');
      if (textDisplay) textDisplay.textContent = 'RGB: 255, 255, 255';
    }

    if (myMorphSwatch) {
      myMorphSwatch.style.backgroundColor = '#ffffff';
      myMorphSwatch.textContent = '';
    }
    if (targetPropSwatch) {
      targetPropSwatch.style.backgroundColor = '#222';
      targetPropSwatch.textContent = '?';
    }

    Object.keys(remotePlayers).forEach(id => {
      scene.remove(remotePlayers[id]);
    });
    remotePlayers = {};

    buildProps(data.props);

    Object.keys(data.players).forEach((id) => {
      if (id === myId) {
        spawnLocalPlayer(data.players[id]);
      } else {
        spawnRemotePlayer(data.players[id]);
      }
    });

    startScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    
    // 모바일 컨트롤 패널은 터치 디바이스 기기인 경우만 노출
    if (isTouchDevice) {
      mobileControls.classList.remove('hidden');
    } else {
      mobileControls.classList.add('hidden');
    }

    myRoleVal.textContent = myRole;
    
    const camoPaletteOverlay = document.getElementById('camo-color-palette');
    isLockedInPlace = false; // Reset lock
    isFreeCam = false; // Revert free spectator cam back to default gameplay cam on round transition
    
    if (myRole === 'HUNTER') {
      if (myRoleVal) myRoleVal.style.color = '#ff3131';
      if (crosshair) crosshair.classList.remove('hidden');
      if (hunterHud) hunterHud.classList.remove('hidden');
      if (touchShootBtn) touchShootBtn.classList.remove('hidden');
      if (touchMorphBtn) touchMorphBtn.classList.add('hidden');
      if (touchStickBtn) touchStickBtn.classList.add('hidden');
      if (touchClimbBtn) touchClimbBtn.classList.add('hidden');
      if (touchDescendBtn) touchDescendBtn.classList.add('hidden');
      const camoTogglePaletteBtn = document.getElementById('camo-toggle-palette-btn');
      if (camoPaletteOverlay) camoPaletteOverlay.classList.add('hidden');
      if (camoTogglePaletteBtn) camoTogglePaletteBtn.classList.add('hidden');
      
      if (!isTouchDevice) {
        const pcChamGuide = document.getElementById('pc-controls-guide');
        if (pcChamGuide) pcChamGuide.classList.add('hidden');
        const pcHuntGuide = document.getElementById('pc-hunter-guide');
        if (pcHuntGuide) pcHuntGuide.classList.remove('hidden');
      }

      // Request pointer lock for FPS Hunter
      if (!isTouchDevice) {
        requestPointerLock();
      }
    } else {
      if (myRoleVal) myRoleVal.style.color = '#39ff14';
      if (crosshair) crosshair.classList.add('hidden');
      if (hunterHud) hunterHud.classList.add('hidden');
      if (camoHud) camoHud.classList.remove('hidden');
      if (touchMorphBtn) touchMorphBtn.classList.add('hidden');
      if (touchStickBtn) touchStickBtn.classList.remove('hidden');
      if (touchLieBtn) touchLieBtn.classList.remove('hidden');
      if (touchShootBtn) touchShootBtn.classList.add('hidden');
      if (touchClimbBtn) touchClimbBtn.classList.remove('hidden');
      if (touchDescendBtn) touchDescendBtn.classList.remove('hidden');
      
      if (!isTouchDevice) {
        const pcChamGuide = document.getElementById('pc-controls-guide');
        if (pcChamGuide) pcChamGuide.classList.remove('hidden');
        const pcHuntGuide = document.getElementById('pc-hunter-guide');
        if (pcHuntGuide) pcHuntGuide.classList.add('hidden');
      }
      
      setTimeout(() => { showCamoPalette(true); }, 50);
      
      // Force exit pointer lock for Chameleon (Hider) to use paintbrush
      if (!isTouchDevice) {
        document.exitPointerLock();
      }
    }

    if (!isTouchDevice && myRole === 'HUNTER') {
      requestPointerLock();
    }

    // 역할별 거대 알림 연출 (Request 2!)
    const rAnnounce = document.getElementById('role-announcement');
    const rAnnounceTitle = document.getElementById('role-announce-title');
    const rAnnounceDesc = document.getElementById('role-announce-desc');

    if (rAnnounce && rAnnounceTitle && rAnnounceDesc) {
      rAnnounce.className = 'role-announcement-overlay'; // Reset classes
      rAnnounce.classList.add(myRole === 'HUNTER' ? 'hunter-theme' : 'chameleon-theme');
      
      if (myRole === 'HUNTER') {
        rAnnounceTitle.textContent = '당신은 보안 술래 (HUNTER) 입니다';
        rAnnounceDesc.textContent = '숨은 카멜레온을 찾아 빔 소총으로 모두 소탕하세요!';
      } else {
        rAnnounceTitle.textContent = '당신은 위장자 (CHAMELEON) 입니다';
        rAnnounceDesc.textContent = '사물로 변형하고 브러쉬를 사용해 방 내부로 완전히 위장하세요!';
      }
      
      rAnnounce.classList.remove('hidden');
      
      // 3.5초 뒤 서서히 사라짐
      setTimeout(() => {
        rAnnounce.style.transition = 'opacity 0.8s ease';
        rAnnounce.style.opacity = '0';
        setTimeout(() => {
          rAnnounce.classList.add('hidden');
          rAnnounce.style.opacity = '1';
          rAnnounce.style.transition = '';
        }, 800);
      }, 3500);
    }
  });

  socket.on('timer_update', (time) => {
    currentRemainingTime = time;
    const minutes = Math.floor(time / 60);
    const seconds = time % 60;
    const paddedSeconds = seconds < 10 ? '0' + seconds : seconds;
    timerVal.textContent = `${minutes}:${paddedSeconds}`;
  });

  socket.on('hunter_shot', (data) => {
    drawTracerLine(
      new THREE.Vector3(data.origin.x, data.origin.y, data.origin.z),
      new THREE.Vector3(data.direction.x, data.direction.y, data.direction.z),
      data.hunterId
    );
    if (data.hunterId !== myId) {
      playPewSound(); // Play laser sound for remote hunters
    }
  });

  socket.on('player_eliminated', (data) => {
    const isMe = data.targetId === myId;
    let pos = new THREE.Vector3();
    playGhostLaughSound(); // Play cute ghost laugh sound for everyone when a chameleon dies

    if (isMe && localPlayer) {
      pos.copy(localPlayer.position);
      isDead = true;
      
      const oldModel = localPlayer.getObjectByName('model');
      if (oldModel) localPlayer.remove(oldModel);

      // Create ghost model using buildPlayerModel
      const ghostModel = buildPlayerModel('default', '#88ccff');
      ghostModel.name = 'model';
      applyGhostVisuals(ghostModel);
      localPlayer.add(ghostModel);
      
      // Keep chase camera active
      isFreeCam = false;
      if (camera) {
        camera.layers.enable(0);
        camera.layers.enable(1); // Dead local player can see both living and dead!
      }

      // Hide mobile action buttons
      if (isTouchDevice) {
        mobileControls.classList.remove('hidden');
        if (touchTauntBtn) touchTauntBtn.classList.add('hidden');
        if (touchStickBtn) touchStickBtn.classList.add('hidden');
        if (touchLieBtn) touchLieBtn.classList.add('hidden');
        if (touchClimbBtn) touchClimbBtn.classList.add('hidden');
        const touchDescendBtn = document.getElementById('touch-descend-btn');
        if (touchDescendBtn) touchDescendBtn.classList.add('hidden');
      }
    } else if (remotePlayers[data.targetId]) {
      const remote = remotePlayers[data.targetId];
      pos.copy(remote.position);
      remote.userData.isDead = true;

      const oldModel = remote.getObjectByName('model');
      if (oldModel) remote.remove(oldModel);

      const ghostModel = buildPlayerModel('default', '#88ccff');
      ghostModel.name = 'model';
      applyGhostVisuals(ghostModel);
      remote.add(ghostModel);
    }
    createExplosion(pos, 0xff3131, 30);
  });

  socket.on('chat_message', (data) => {
    addChatMessage(data.sender, data.text, data.color);
  });

  socket.on('round_ended', (data) => {
    gameState = 'LOBBY';
    isGameFrozen = true; // 컨트롤 프리즈
    stopWinSiren();
    
    // 도발 버튼 및 PC 단축키 가이드 숨기기
    if (touchTauntBtn) touchTauntBtn.classList.add('hidden');
    if (pcControlsGuide) pcControlsGuide.classList.add('hidden');
    
    // 타이머 정리
    if (scoreboardInterval) {
      clearInterval(scoreboardInterval);
      scoreboardInterval = null;
    }
    
    // 점수표 숨기기
    const panel = document.getElementById('scoreboard-panel');
    if (panel) panel.classList.add('hidden');
 
    // hud.classList.add('hidden');
    crosshair.classList.add('hidden');
    mobileControls.classList.add('hidden');
    gameoverScreen.classList.remove('hidden');
 
    if (isBrushActive) {
      isBrushActive = false;
      if (controls) controls.enabled = true;
      const brushBtn = document.getElementById('camo-brush-btn');
      if (brushBtn) {
        brushBtn.textContent = '🎨 브러쉬 모드 켜기';
        brushBtn.classList.remove('active-eyedropper');
      }
      document.body.style.cursor = 'default';
    }
 
    if (!isTouchDevice) {
      document.exitPointerLock();
    }
 
    if (data.winner === 'HUNTERS_WIN') {
      gameoverTitle.textContent = 'HUNTERS WIN';
      gameoverTitle.className = 'logo-text text-danger';
      startWinSiren(); // Police siren for hunters win
    } else {
      gameoverTitle.textContent = 'CHAMELEONS WIN';
      gameoverTitle.className = 'logo-text text-neon-blue';
      playVuvuzelaSound(); // Vuvuzela for chameleons win
    }
    gameoverReason.textContent = data.reason;

    // 최종 결과 랭킹 테이블 렌더링
    const finalRankingBox = document.getElementById('final-ranking-box');
    if (finalRankingBox && data.players) {
      // 카멜레온 플레이어들만 필터링
      const playersList = Object.values(data.players).filter(p => p.role === 'CHAMELEON');
      playersList.sort((a, b) => (b.score || 0) - (a.score || 0));

      let tableHtml = `
        <h2 style="font-size: 1.1rem; color: #fff; margin-bottom: 12px; font-weight: 800; font-family: 'Outfit', sans-serif;">
          놓친 것 랭킹 <span style="color:#ffea00;">[${playersList.length}]</span>
        </h2>
        <table class="ranking-table">
          <thead>
            <tr>
              <th style="width: 50px;">순위</th>
              <th>닉네임</th>
              <th style="text-align: right;">최종 점수</th>
            </tr>
          </thead>
          <tbody>
      `;

      playersList.forEach((player, idx) => {
        const rank = idx + 1;
        let badgeClass = 'normal';
        if (rank === 1) badgeClass = 'gold';
        else if (rank === 2) badgeClass = 'silver';
        else if (rank === 3) badgeClass = 'bronze';

        const isMeClass = player.id === myId ? 'is-me-row' : '';

        tableHtml += `
          <tr class="rank-${rank} ${isMeClass}">
            <td><span class="rank-badge ${badgeClass}">#${rank}</span></td>
            <td><strong>${player.nickname}</strong></td>
            <td style="text-align: right; font-weight: 800; color: #ffaa00;">${player.score || 0}</td>
          </tr>
        `;
      });

      tableHtml += `
          </tbody>
        </table>
      `;
      finalRankingBox.innerHTML = tableHtml;
    }

    if (localPlayer) {
      scene.remove(localPlayer);
      localPlayer = null;
    }
    Object.keys(remotePlayers).forEach(id => {
      scene.remove(remotePlayers[id]);
    });
    remotePlayers = {};

    document.getElementById('camo-color-palette').classList.add('hidden');

  });
}

function spawnLocalPlayer(data) {
  // Clear old local player group from the scene
  if (localPlayer) {
    scene.remove(localPlayer);
  }

  // Remove any leftover meshes (like old rifles) from the camera pitch object
  for (let i = pitchObject.children.length - 1; i >= 0; i--) {
    const child = pitchObject.children[i];
    if (child !== camera) {
      pitchObject.remove(child);
    }
  }
  
  localGun = null;
  isLockedInPlace = false;

  localPlayer = new THREE.Group();
  
  // 1프레임 지상 정밀 스냅 (바닥 충돌체 윗표면에 칼같이 정렬)
  let initialGroundY = 0;
  const downRay = new THREE.Raycaster();
  downRay.set(
    new THREE.Vector3(data.x, data.y + 0.65, data.z),
    new THREE.Vector3(0, -1, 0)
  );
  downRay.near = 0;
  downRay.far = 10.0;
  const downIntersects = downRay.intersectObjects(collidableObjects, true);
  if (downIntersects.length > 0) {
    initialGroundY = downIntersects[0].point.y;
  }
  
  const targetSpawnY = Math.max(0.0, initialGroundY);
  localPlayer.position.set(data.x, targetSpawnY, data.z);
  physicsPos.set(data.x, targetSpawnY, data.z);
  
  if (data.role === 'HUNTER') {
    isGrounded = true;
    velocityY = 0;
  }

  if (data.role === 'HUNTER') {
    // 1st Person camera coordinates for Hunter
    pitchObject.position.set(0, 1.4, 0); 
    camera.position.set(0, 0, 0); 
    camera.rotation.x = 0; 
    localPlayer.add(pitchObject);

    localPlayerModel = buildPlayerModel('default', '#ffffff,#ffffff,#ffffff,#ffffff');
    localPlayerModel.name = 'model';
    localPlayerModel.visible = false; // Hidden in 1st person
    localPlayer.add(localPlayerModel);

    localGun = createVisualRifle();
    localGun.position.set(0.25, -0.25, -0.4); // Floating FPS rifle
    pitchObject.add(localGun);
  } else {
    // 3rd Person chase camera coordinates for Chameleon
    pitchObject.position.set(0, 1.4, 0); 
    camera.position.set(0, 0.4, 3.2); // chase camera offset
    camera.rotation.x = -0.15; 
    localPlayer.add(pitchObject);

    localPlayerModel = buildPlayerModel('default', '#ffffff,#ffffff,#ffffff,#ffffff');
    localPlayerModel.name = 'model';
    localPlayerModel.visible = true; // Visible in 3rd person
    localPlayer.add(localPlayerModel);
    
    // Replay custom painting strokes!
    replayPaintStrokes(localPlayerModel, data.paintStrokes);
  }

  scene.add(localPlayer);
}

function applyGhostVisuals(ghostModel) {
  // Make all meshes semi-transparent and cyan
  ghostModel.traverse(child => {
    if (child.isMesh) {
      child.material = child.material.clone();
      child.material.transparent = true;
      child.material.opacity = 0.4;
      if (child.material.color) {
        child.material.color.setHex(0x88ccff);
      }
    }
  });

  // Add circular angel ring (TorusGeometry) above the head
  const ringGeo = new THREE.TorusGeometry(0.18, 0.022, 8, 24);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    emissive: 0xffd700,
    emissiveIntensity: 0.8,
    roughness: 0.2
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  ringMesh.position.y = 1.25; // Floating above the star body head (top is ~1.11m)
  ringMesh.name = 'angel_ring';
  ghostModel.add(ringMesh);

  // Set everything inside the model to Layer 1 (Ghost Layer)
  ghostModel.traverse(child => {
    child.layers.set(1);
  });
}

function spawnRemotePlayer(data) {
  if (remotePlayers[data.id]) scene.remove(remotePlayers[data.id]);

  const group = new THREE.Group();
  group.position.set(data.x, data.y, data.z);
  group.rotation.y = data.rotationY;

  const isGhost = data.isDead || false;
  group.userData = {
    role: data.role,
    morphType: data.morphType,
    morphColor: data.morphColor,
    lastPos: group.position.clone(),
    appliedStrokesCount: data.paintStrokes ? data.paintStrokes.length : 0,
    isDead: isGhost
  };

  let model;
  if (isGhost) {
    model = buildPlayerModel('default', '#88ccff');
    applyGhostVisuals(model);
  } else {
    model = buildPlayerModel(data.morphType, data.morphColor);
  }
  model.name = 'model';
  group.add(model);

  // 카멜레온 피격 판정 반경 확장용 투명 힛박스 (Request 3!)
  if (data.role === 'CHAMELEON') {
    const hitGeo = new THREE.SphereGeometry(0.55, 8, 8); // 넉넉하게 0.55m 구체 가드 얹음
    const hitMat = new THREE.MeshBasicMaterial({ visible: false }); // 투명 보이지 않음
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.name = 'hitbox_mesh';
    hitMesh.position.y = 0.55; // 중심 높이 조율
    hitMesh.userData = { targetId: data.id };
    model.add(hitMesh);
  }

  // Replay custom painting strokes!
  replayPaintStrokes(model, data.paintStrokes);

  // If remote player is a Hunter, equip them with a visible 3D rifle
  if (data.role === 'HUNTER') {
    const gunMesh = createVisualRifle();
    gunMesh.scale.set(0.8, 0.8, 0.8); // Scale down slightly to fit remote player model scale
    gunMesh.rotation.x = Math.PI / 2; // Point forward
    gunMesh.rotation.y = -Math.PI / 12; // Rotate outward slightly to match right arm angle
    gunMesh.position.set(0.32, 0.42, -0.15); // Exactly in the right hand!
    group.add(gunMesh);
  }

  scene.add(group);
  remotePlayers[data.id] = group;
}

function connectSocketToServer() {
  if (socket) return;
  
  let primaryUrl;
  const host = window.location.hostname || 'localhost';
  if (window.location.protocol === 'file:') {
    primaryUrl = `http://${host}:8080`;
  } else {
    primaryUrl = `${window.location.protocol}//${window.location.host}`;
  }
  const fallbackUrl = `http://localhost:8080`;
  
  console.log("Primary socket URL:", primaryUrl);
  lobbyStatus.textContent = '서버 접속 대기 중...';
  
  socket = io(primaryUrl, {
    timeout: 5000,
    reconnection: true,
    reconnectionDelay: 500,
    reconnectionAttempts: 3
  });

  socket.on('connect_error', () => {
    if (socket.io.uri !== fallbackUrl) {
      console.log("UNC connection failed. Falling back to localhost socket server.");
      socket.io.uri = fallbackUrl;
      socket.connect();
    } else {
      lobbyStatus.innerHTML = `서버 접속 실패!<br><span style="color:#ff9400; font-size:0.78rem; display:inline-block; margin-top:6px; line-height:1.4;">※ 다른 컴퓨터에서 접속할 때는 폴더 파일(file://)로 열면 안 됩니다!<br>인터넷 창(Chrome 등) 주소창에 이 컴퓨터의 IP 주소<br>(예: <b>http://[서버PC의 IP주소]:8080</b>)를 직접 입력하고 접속해주세요.</span>`;
    }
  });

  setupSockets();
}

function joinRoom(roomName) {
  myNickname = nicknameInput.value.trim() || 'Astronaut';
  if (!socket) {
    alert("서버에 연결되지 않았습니다. 잠시 후 다시 시도해주세요.");
    return;
  }
  
  socket.emit('join_room', {
    roomName: roomName,
    nickname: myNickname,
    preferredRole: preferredRole
  });
  
  lobbyStatus.textContent = `'${roomName}' 방에 입장하는 중...`;
}

// 7. Interactive 3D Canvas Click & Drag Look Around Logic
let startClickPos = { x: 0, y: 0 };
let hasDragged = false;

function onCanvasMouseDown(e) {
  if (gameState !== 'PLAYING') return;
  // UI 영역 클릭 시 뒷배경 3D 조작(이동, 드로우, 시야 회전) 관류 원천 차단
  if (e.target.closest('#camo-color-palette') || e.target.closest('#hud') || e.target.closest('#mobile-controls') || e.target.closest('#pc-controls-guide') || e.target.closest('#camo-toggle-palette-btn')) {
    return;
  }
  isMouseDown = true;
  hasDragged = false;
  startClickPos = { x: e.clientX, y: e.clientY };
  lastMousePos = { x: e.clientX, y: e.clientY };

  if (myRole === 'HUNTER' && !isTouchDevice && !isDead) {
    requestPointerLock();
  }

  // Eyedropper floor and props color picking handler
  if (isEyedropperActive && myRole === 'CHAMELEON') {
    const mouse = new THREE.Vector2();
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, camera);
    
    // Intersect all meshes in scene to allow picking color from props
    const intersects = raycaster.intersectObjects(scene.children, true);
    let pickedColor = null;
    
    for (const hit of intersects) {
      // Skip self player mesh to prevent picking own colors
      let pObj = hit.object;
      let isSelf = false;
      while (pObj) {
        if (pObj.name === 'my_player_group' || pObj.name === 'player_model') {
          isSelf = true;
          break;
        }
        pObj = pObj.parent;
      }
      if (isSelf) continue;
      
      // 1) Circular rug overlay
      if (hit.object.name === 'chameleon_zone_garden') {
        const closestFlower = findClosestFlower(hit.point.x, hit.point.z);
        pickedColor = closestFlower.color;
        break;
      }
      
      // 2) Floor mesh
      if (hit.object.name === 'floor_mesh') {
        pickedColor = '#311b92'; // Current dark lavender floor color
        break;
      }
      
      // 3) Standard Props (Mesh color picking)
      if (hit.object.isMesh && hit.object.material) {
        const mat = Array.isArray(hit.object.material) ? hit.object.material[0] : hit.object.material;
        if (mat && mat.color) {
          pickedColor = '#' + mat.color.getHexString();
          break;
        }
      }
    }
    
    if (pickedColor) {
      // Apply color morph to Chameleon
      applyColorMorph(pickedColor);
      
      // Apply picked color to the Paintbrush input (Request 2!)
      const colorInput = document.getElementById('camo-color-input');
      if (colorInput) {
        colorInput.value = pickedColor;
        colorInput.dispatchEvent(new Event('input'));
        colorInput.dispatchEvent(new Event('change'));
      }
      
      // Turn off eyedropper
      toggleEyedropper(false);
      isMouseDown = false;
      return;
    }
  }

  if (isBrushActive && myRole === 'CHAMELEON') {
    const brushIndicator = document.getElementById('brush-circle');
    if (brushIndicator) {
      brushIndicator.classList.remove('hidden');
      brushIndicator.style.left = `${e.clientX}px`;
      brushIndicator.style.top = `${e.clientY}px`;
    }
    triggerChameleonClickAction(e.clientX, e.clientY);
  }
}

function onCanvasMouseMove(e) {
  if (gameState !== 'PLAYING') return;
  if (myRole === 'HUNTER') return; // Hunter uses pointer lock for free mouse look (no drag)
  if (isPointerLocked) return; // Rotation is handled in onMouseMoveFPS when pointer is locked

  // 브러쉬 모드가 활성화되어 있으면 마우스 다운 여부와 상관없이 브러쉬 서클이 마우스를 실시간으로 따라다니게 함
  if (isBrushActive && myRole === 'CHAMELEON') {
    const brushIndicator = document.getElementById('brush-circle');
    if (brushIndicator) {
      brushIndicator.classList.remove('hidden');
      brushIndicator.style.left = `${e.clientX}px`;
      brushIndicator.style.top = `${e.clientY}px`;
    }
  } else {
    const brushIndicator = document.getElementById('brush-circle');
    if (brushIndicator) {
      brushIndicator.classList.add('hidden');
    }
  }

  // 마우스 버튼을 누르고 있지 않으면 3D 카메라 회전 및 드로우 실행 방지
  if (!isMouseDown) {
    lastMousePos = { x: e.clientX, y: e.clientY };
    return;
  }
  
  const dx = e.clientX - lastMousePos.x;
  const dy = e.clientY - lastMousePos.y;
  
  if (Math.abs(e.clientX - startClickPos.x) > 4 || Math.abs(e.clientY - startClickPos.y) > 4) {
    hasDragged = true;
  }
  
  if (!isBrushActive) {
    if (isFreeCam) {
      // Standard FPS/Spectator Mouse Look: moving mouse right looks right, moving mouse up looks up
      camera.rotation.order = 'YXZ';
      camera.rotation.y -= dx * DRAG_LOOK_SENSITIVITY;
      camera.rotation.x -= dy * DRAG_LOOK_SENSITIVITY;
      camera.rotation.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, camera.rotation.x));
    } else if (isLockedInPlace) {
      // Stuck to wall: Rotate camera yaw/pitch only, keep player's body rotation completely frozen!
      pitchObject.rotation.y -= dx * DRAG_LOOK_SENSITIVITY;
      pitchObject.rotation.x -= dy * DRAG_LOOK_SENSITIVITY;
      pitchObject.rotation.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, pitchObject.rotation.x));
    } else {
      // Camera and player yaw are always aligned (stuck or not)
      pitchObject.rotation.y = 0; // force local camera yaw to 0
      localPlayer.rotation.y -= dx * DRAG_LOOK_SENSITIVITY;
      pitchObject.rotation.x -= dy * DRAG_LOOK_SENSITIVITY; // vertical pitch
      pitchObject.rotation.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, pitchObject.rotation.x));
    }
  } else {
    // BRUSH ACTIVE: Draw continuous paint strokes
    triggerChameleonClickAction(e.clientX, e.clientY);
  }
  
  lastMousePos = { x: e.clientX, y: e.clientY };
}

function onCanvasMouseUp(e) {
  if (!isMouseDown) return;
  isMouseDown = false;
  
  // Reset painting interpolation coordinates
  lastPaintUV = null;
  if (socket && isBrushActive && myRole === 'CHAMELEON') {
    socket.emit('paint_stroke_end');
  }
  
  const brushIndicator = document.getElementById('brush-circle');
  if (brushIndicator) {
    brushIndicator.classList.add('hidden');
  }

  if (isDragRotating) {
    isDragRotating = false;
    if (document.pointerLockElement === canvasContainer) {
      document.exitPointerLock();
    }
  }

  if (!hasDragged && gameState === 'PLAYING' && !isDead) {
    if (myRole === 'HUNTER') {
      triggerShootLaser();
    }
  }
}

function triggerChameleonClickAction(clientX, clientY) {
  try {
    const mouse = new THREE.Vector2();
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, camera);
    
    if (isBrushActive && localPlayer) {
      // 3D BRUSH MODE: Direct circular UV pixel painting instead of whole body morphing!
      const intersects = raycaster.intersectObjects(localPlayer.children, true);
      if (intersects.length > 0) {
        const hit = intersects[0];
        const mesh = hit.object;
        
        if (mesh.name === 'star_body' && mesh.userData.sCtx) {
          const uv = hit.uv;
          if (uv) {
            const ctx = mesh.userData.sCtx;
            const activeColor = document.getElementById('camo-color-input').value;
            
            // Map UV coordinates (0-1) to 256x256 texture space
            const targetX = uv.x * 256;
            const targetY = (1 - uv.y) * 256;
            
            const rad = BRUSH_SIZES[activeBrushSize] || 26;
            ctx.fillStyle = activeColor;
            
            // If we have a previous stroke coordinate on this drag, draw interpolation steps to bridge gaps
            if (lastPaintUV && lastPaintUV.mesh === mesh) {
              const startX = lastPaintUV.x * 256;
              const startY = (1 - lastPaintUV.y) * 256;
              
              const dx = targetX - startX;
              const dy = targetY - startY;
              const dist = Math.sqrt(dx * dx + dy * dy);
              const steps = Math.max(1, Math.floor(dist / 3)); // Draw overlapping circles every 3px
              
              for (let i = 0; i <= steps; i++) {
                const t = i / steps;
                const px = startX + dx * t;
                const py = startY + dy * t;
                
                ctx.beginPath();
                ctx.arc(px, py, rad, 0, Math.PI * 2);
                ctx.fill();
              }
            } else {
              // Direct click single spot paint
              ctx.beginPath();
              ctx.arc(targetX, targetY, rad, 0, Math.PI * 2);
              ctx.fill();
            }
            
            // Update last paint trace
            lastPaintUV = { x: uv.x, y: uv.y, mesh: mesh };
            mesh.userData.starTex.needsUpdate = true;
            myPaintStrokes.push({ x: uv.x, y: uv.y, color: activeColor, radius: rad });
            
            // Emit coordinates to other players
            if (socket) {
              socket.emit('paint_stroke', {
                x: uv.x,
                y: uv.y,
                color: activeColor,
                radius: rad
              });
            }
          }
        }
      } else {
        // If mouse moved outside the star, break the continuous line bridge
        if (lastPaintUV && socket) {
          socket.emit('paint_stroke_end');
        }
        lastPaintUV = null;
      }
    }
  } catch (err) {
    console.error("Canvas click handler error:", err);
  }
}

function toggleEyedropper(active) {
  isEyedropperActive = active;
  const btn = document.getElementById('camo-eyedropper-btn');
  if (btn) {
    if (active) {
      btn.classList.add('active-eyedropper');
      document.body.style.cursor = 'crosshair';
    } else {
      btn.classList.remove('active-eyedropper');
      document.body.style.cursor = 'default';
    }
  }
}

function addChatMessage(sender, text, color) {
  const msgEl = document.createElement('div');
  msgEl.className = 'message';
  if (sender === 'SYSTEM') {
    msgEl.innerHTML = `<span class="system-msg" style="color: ${color}">${text}</span>`;
  } else {
    msgEl.innerHTML = `<span class="sender" style="color: ${color}">${sender}:</span><span class="text">${text}</span>`;
  }
  chatMessagesBox.appendChild(msgEl);
  chatMessagesBox.scrollTop = chatMessagesBox.scrollHeight;
}

// Dead/FPS request pointers removed for 3rd person visibility
function requestPointerLock() {
  if (myRole !== 'HUNTER') {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    return;
  }
  if (gameState === 'PLAYING' && !isDead && !isTouchDevice) {
    canvasContainer.requestPointerLock();
  }
}

function onPointerLockChange() {
  if (isTouchDevice || myRole !== 'HUNTER') return;
  if (document.pointerLockElement === canvasContainer) {
    isPointerLocked = true;
    lastPointerLockTime = Date.now(); // Track lock timestamp to prevent jumpy frames
    accumulatedMouseX = 0; // Reset look accumulators on focus
    accumulatedMouseY = 0;
    aimBlocker.classList.add('hidden');
    if (crosshair) {
      crosshair.classList.remove('hidden');
    }
  } else {
    isPointerLocked = false;
    isDragRotating = false; // Reset drag rotating state on escape/loss of lock
    accumulatedMouseX = 0;
    accumulatedMouseY = 0;
    if (crosshair) {
      crosshair.classList.add('hidden');
    }
    if (gameState === 'PLAYING' && !isDead) {
      aimBlocker.classList.remove('hidden');
    }
  }
}

function onMouseMoveFPS(event) {
  if (!isPointerLocked || !localPlayer || isDead || isTouchDevice || myRole !== 'HUNTER' || isGameFrozen) return;

  // 1. Skip jumpy mouse movements immediately after locking pointer (within 150ms)
  if (Date.now() - lastPointerLockTime < 150) {
    return;
  }

  // 2. Clamp large movement deltas instead of discarding to allow fast flicks without stutters
  const maxDelta = 400;
  const clampedX = Math.max(-maxDelta, Math.min(maxDelta, event.movementX));
  const clampedY = Math.max(-maxDelta, Math.min(maxDelta, event.movementY));

  // 3. Accumulate movements to be applied smoothly in the render frame loop
  accumulatedMouseX += clampedX;
  accumulatedMouseY += clampedY;
}

// FPS Mouse controls deactivated

// Laser fires bound directly to canvas clicks

function triggerShootLaser() {
  const roundElapsed = roundStartTime ? (Date.now() - roundStartTime) / 1000 : 0;
  const isHunterBlindfolded = (myRole === 'HUNTER' && !isTeacherPlayer && roundElapsed < 60.0);
  if (gameState !== 'PLAYING' || myRole !== 'HUNTER' || isDead || shootCooldown || isGameFrozen || isHunterBlindfolded) return;

  shootCooldown = true;
  setTimeout(() => { shootCooldown = false; }, 400); 
  playPewSound(); // Play pew laser sound locally on fire

  const gunTipWorld = new THREE.Vector3();
  if (localGun) {
    localGun.getWorldPosition(gunTipWorld);
  } else {
    pitchObject.getWorldPosition(gunTipWorld);
  }

  const shootDir = new THREE.Vector3();
  camera.getWorldDirection(shootDir);

  socket.emit('shoot', {
    origin: { x: gunTipWorld.x, y: gunTipWorld.y, z: gunTipWorld.z },
    direction: { x: shootDir.x, y: shootDir.y, z: shootDir.z }
  });

  // 1-person tracer starts slightly in front of the actual gun tip to prevent near clipping, angled to lookAt target
  const localOrigin = gunTipWorld.clone().addScaledVector(shootDir, 0.3);
  drawTracerLine(localOrigin, shootDir, myId);

  const ray = new THREE.Raycaster(gunTipWorld, shootDir, 0, 45);
  let targetObjects = [];
  Object.keys(remotePlayers).forEach(id => {
    const rp = remotePlayers[id];
    rp.traverse(child => {
      if (child.isMesh) {
        child.userData = { targetId: id };
        targetObjects.push(child);
      }
    });
  });

  const intersectsPlayers = ray.intersectObjects(targetObjects);
  if (intersectsPlayers.length > 0) {
    const hitTargetId = intersectsPlayers[0].object.userData.targetId;
    if (hitTargetId) {
      socket.emit('player_hit', hitTargetId);
      playQuackSound(); // Play rubber duck quack feedback "꽥!"
      return;
    }
  }

  const intersectsProps = ray.intersectObjects(propsList);
  if (intersectsProps.length > 0) {
    createExplosion(intersectsProps[0].point, 0x00f0ff, 6);
    playTingSound(); // Play metallic miss sound "팅!" when hitting props
  } else {
    playTingSound(); // Play metallic miss sound "팅!" when hitting walls/floors
  }

  hunterHp = Math.max(0, hunterHp - 15);
  updateHunterHP_UI();

  if (hunterHp <= 0) {
    addChatMessage('SYSTEM', '과도한 빔 반동으로 회로가 일시 손상되었습니다! (3초 기절)', '#ff3131');
    shootCooldown = true;
    setTimeout(() => {
      hunterHp = 100;
      updateHunterHP_UI();
      shootCooldown = false;
    }, 3000);
  }
}

function updateHunterHP_UI() {
  hunterHpVal.textContent = `${hunterHp}/100`;
  hunterHpBar.style.width = `${hunterHp}%`;
}

function drawTracerLine(origin, direction, shooterId) {
  // Filter out the shooter's own mesh parts completely to prevent clipping self-intersecting distance = 0
  const colliders = [];
  scene.traverse(child => {
    if (child.isMesh) {
      let isShooterRelated = false;
      let parent = child;
      while (parent) {
        if (parent === localPlayer || parent === pitchObject || parent === camera) {
          isShooterRelated = true;
          break;
        }
        if (shooterId && remotePlayers[shooterId] && parent === remotePlayers[shooterId]) {
          isShooterRelated = true;
          break;
        }
        parent = parent.parent;
      }
      if (!isShooterRelated) {
        colliders.push(child);
      }
    }
  });

  // Raycast to find the exact collision point for the laser end
  const ray = new THREE.Raycaster(origin, direction, 0.5, 45);
  const intersects = ray.intersectObjects(colliders);
  
  let targetPoint = origin.clone().addScaledVector(direction, 45);
  let distance = 45;
  
  for (let i = 0; i < intersects.length; i++) {
    const hit = intersects[i];
    targetPoint = hit.point;
    distance = hit.distance;
    // Trigger a cool explosion of neon sparks at the hit impact point!
    createExplosion(hit.point, 0x00f0ff, 12);
    break;
  }

  // Create a 3D Cylinder laser beam instead of a thin 1px line (Thicker 0.2 thickness for massive impact)
  const thickness = 0.2;
  const beamGeo = new THREE.CylinderGeometry(thickness, thickness, distance, 8);
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, distance / 2); // Pivot at the start tip
  
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending // Glow additive blend
  });
  
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.copy(origin);
  beam.lookAt(targetPoint);
  scene.add(beam);
  
  // Gun tip muzzle flash effect - ONLY for remote players (prevent first-person bubble obstruction)
  const camPos = new THREE.Vector3();
  camera.getWorldPosition(camPos);
  const isLocalFirstPerson = (myRole === 'HUNTER' && origin.distanceTo(camPos) < 1.2);
  if (!isLocalFirstPerson) {
    createExplosion(origin, 0xffffff, 4);
  }

  // Animate the beam fading out and shrinking in size (Tuned for slightly longer 12-frame visibility)
  let alpha = 0.95;
  let scale = 1.0;
  const fade = setInterval(() => {
    alpha -= 0.08;
    scale -= 0.08;
    if (alpha <= 0 || scale <= 0) {
      scene.remove(beam);
      beamGeo.dispose();
      beamMat.dispose();
      clearInterval(fade);
    } else {
      beamMat.opacity = alpha;
      beam.scale.set(scale, scale, 1.0); // Shrink width but keep length (Z)
    }
  }, 20);
}

function createExplosion(position, hexColor, count) {
  const pGeo = new THREE.SphereGeometry(0.08, 4, 4);
  const pMat = new THREE.MeshBasicMaterial({ color: hexColor });

  for (let i = 0; i < count; i++) {
    const particle = new THREE.Mesh(pGeo, pMat);
    particle.position.copy(position);

    const velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6
    );

    particle.userData = {
      velocity: velocity,
      life: 1.0,
      decay: Math.random() * 2 + 1.5
    };

    scene.add(particle);
    particles.push(particle);
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.position.addScaledVector(p.userData.velocity, dt);
    p.userData.life -= p.userData.decay * dt;

    if (p.userData.life <= 0) {
      scene.remove(p);
      particles.splice(i, 1);
    }
  }
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function onKeyDown(e) {
  keysPressed[e.code] = true;
  
  // Enter key for Taunting (Only on PC, when not active in input fields)
  if (e.code === 'Enter' || e.key === 'Enter') {
    const activeElem = document.activeElement;
    const isChatting = activeElem && (activeElem.id === 'chat-input' || activeElem.tagName === 'INPUT' || activeElem.tagName === 'TEXTAREA');
    
    if (!isChatting && myRole === 'CHAMELEON' && gameState === 'PLAYING' && !isDead && !isGameFrozen) {
      e.preventDefault();
      socket.emit('taunt', { x: physicsPos.x, y: physicsPos.y, z: physicsPos.z });
    }
  }

  if (gameState !== 'PLAYING' || isDead || isGameFrozen) return;
  
  if (e.code === 'KeyE' && myRole === 'CHAMELEON') {
    morphToTarget();
  }

  // Stick/Anchor: Q key (Disabled in Free Cam)
  if (e.code === 'KeyQ' && myRole === 'CHAMELEON' && !isFreeCam) {
    toggleStickToNearest();
  }

  // Camo Color Palette Toggle: V key (Request 2!)
  if (e.code === 'KeyV' && myRole === 'CHAMELEON') {
    e.preventDefault();
    const camoPaletteOverlay = document.getElementById('camo-color-palette');
    const isHidden = camoPaletteOverlay ? camoPaletteOverlay.classList.contains('hidden') : true;
    showCamoPalette(isHidden);
  }

  // Lying Down: X key
  if (e.code === 'KeyX' && myRole === 'CHAMELEON') {
    isLyingDown = !isLyingDown;
    const touchLie = document.getElementById('touch-lie-btn');
    if (isLyingDown) {
      if (touchLie) touchLie.classList.add('active-touch-lie');
    } else {
      if (touchLie) touchLie.classList.remove('active-touch-lie');
    }
    socket.emit('move', {
      x: localPlayer.position.x,
      y: localPlayer.position.y,
      z: localPlayer.position.z,
      rotationY: localPlayer.rotation.y,
      isCrouched: isCrouched,
      isLyingDown: isLyingDown,
      isMoving: false
    });
  }

  // Jump / Stand up: SPACE key
  if (e.code === 'Space') {
    if (keysPressed['ControlLeft'] || keysPressed['ControlRight']) {
      // CTRL + SPACE -> Stand up
      isCrouched = false;
      const touchCrouch = document.getElementById('touch-crouch-btn');
      if (touchCrouch) touchCrouch.textContent = '웅크리기';
    } else {
      // SPACE alone -> Jump (Hunter & Chameleon)
      if (isGrounded && !isDead) {
        velocityY = 7.0;
        isGrounded = false;
      }
    }
  }

  // Climb / Fly: F key (Visual active sync with mobile button)
  if (e.code === 'KeyF' && myRole === 'CHAMELEON') {
    isFlying = true;
    isClimbing = true;
    if (touchClimbBtn) touchClimbBtn.classList.add('active-touch-climb');
  }

  // Descend: C key
  if (e.code === 'KeyC' && myRole === 'CHAMELEON') {
    isDescending = true;
  }
}

function morphToTarget() {
  if (morphTargetProp) {
    const data = morphTargetProp.userData;
    myCurrentMorph = { type: data.type, color: data.color };

    const oldModel = localPlayer.getObjectByName('model');
    if (oldModel) localPlayer.remove(oldModel);

    localPlayerModel = buildPlayerModel(data.type, data.color);
    localPlayerModel.name = 'model';
    localPlayerModel.visible = false; 
    localPlayer.add(localPlayerModel);

    // Replay custom painting strokes!
    replayPaintStrokes(localPlayerModel, myPaintStrokes);

    if (myMorphSwatch) {
      myMorphSwatch.style.backgroundColor = data.color;
      myMorphSwatch.textContent = data.name.substring(0, 2).toUpperCase();
    }

    socket.emit('morph', {
      type: data.type,
      color: data.color
    });

    createExplosion(localPlayer.position.clone().add(new THREE.Vector3(0, 0.5, 0)), new THREE.Color(data.color).getHex(), 20);
  }
}

function setupTouchControls() {
  joystickBase.addEventListener('touchstart', (e) => {
    if (joystickTouchId !== null) return;
    const touch = e.changedTouches[0];
    joystickTouchId = touch.identifier;
    isJoyActive = true;
    const rect = joystickBase.getBoundingClientRect();
    joyStartPos = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2
    };
  }, { passive: true });

  joystickBase.addEventListener('touchmove', (e) => {
    if (!isJoyActive || joystickTouchId === null) return;
    let touch = null;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === joystickTouchId) {
        touch = e.touches[i];
        break;
      }
    }
    if (!touch) return;

    const dx = touch.clientX - joyStartPos.x;
    const dy = touch.clientY - joyStartPos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    const maxRadius = 45;
    let moveX = dx;
    let moveY = dy;
    
    if (dist > maxRadius) {
      moveX = (dx / dist) * maxRadius;
      moveY = (dy / dist) * maxRadius;
    }

    joystickHandle.style.transform = `translate(${moveX}px, ${moveY}px)`;
    const rawX = moveX / maxRadius;
    const rawY = moveY / maxRadius;
    const joystickDist = Math.sqrt(rawX * rawX + rawY * rawY);
    const deadzone = 0.1;
    if (joystickDist < deadzone) {
      joyMoveVector = { x: 0, y: 0 };
    } else {
      const factor = (joystickDist - deadzone) / (1 - deadzone);
      joyMoveVector = { x: (rawX / joystickDist) * factor, y: (rawY / joystickDist) * factor };
    }
  }, { passive: true });

  const endJoystickTouch = (e) => {
    let ended = false;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joystickTouchId) {
        ended = true;
        break;
      }
    }
    if (ended) {
      isJoyActive = false;
      joystickTouchId = null;
      joystickHandle.style.transform = 'translate(0px, 0px)';
      joyMoveVector = { x: 0, y: 0 };
    }
  };
  joystickBase.addEventListener('touchend', endJoystickTouch, { passive: true });
  joystickBase.addEventListener('touchcancel', endJoystickTouch, { passive: true });

  canvasContainer.addEventListener('touchstart', (e) => {
    if (dragTouchId !== null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      const inJoystickArea = (touch.clientX < window.innerWidth * 0.4 && touch.clientY > window.innerHeight * 0.5);
      if (inJoystickArea) continue;

      if (e.target.closest('#mobile-controls') || e.target.closest('#hud') || e.target.closest('#camo-color-palette') || e.target.closest('#pc-controls-guide') || e.target.closest('#camo-toggle-palette-btn')) {
        continue;
      }

      dragTouchId = touch.identifier;
      isTouchDragging = true;
      lastTouchPos = { x: touch.clientX, y: touch.clientY };
      break;
    }
  }, { passive: true });

  canvasContainer.addEventListener('touchmove', (e) => {
    if (!isTouchDragging || !localPlayer || isGameFrozen || isBrushActive) return;
    let touch = null;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === dragTouchId) {
        touch = e.touches[i];
        break;
      }
    }
    if (!touch) return;

    const dx = touch.clientX - lastTouchPos.x;
    const dy = touch.clientY - lastTouchPos.y;

    if (isFreeCam) {
      camera.rotation.order = 'YXZ';
      camera.rotation.y -= dx * DRAG_LOOK_SENSITIVITY;
      camera.rotation.x -= dy * DRAG_LOOK_SENSITIVITY;
      camera.rotation.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, camera.rotation.x));
    } else {
      localPlayer.rotation.y -= dx * DRAG_LOOK_SENSITIVITY; 
      pitchObject.rotation.x -= dy * DRAG_LOOK_SENSITIVITY; 
      pitchObject.rotation.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, pitchObject.rotation.x));
    }

    lastTouchPos = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });

  const endDragTouch = (e) => {
    let ended = false;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === dragTouchId) {
        ended = true;
        break;
      }
    }
    if (ended) {
      isTouchDragging = false;
      dragTouchId = null;
    }
  };
  canvasContainer.addEventListener('touchend', endDragTouch, { passive: true });
  canvasContainer.addEventListener('touchcancel', endDragTouch, { passive: true });

  touchShootBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (isGameFrozen) return;
    triggerShootLaser();
  });
  touchMorphBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (isGameFrozen) return;
    morphToTarget();
  });

  // Lie Down Button (Chameleon only)
  const touchLieBtn = document.getElementById('touch-lie-btn');
  if (touchLieBtn) {
    touchLieBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (isGameFrozen) return;
      isLyingDown = !isLyingDown;
      if (isLyingDown) {
        touchLieBtn.classList.add('active-touch-lie');
      } else {
        touchLieBtn.classList.remove('active-touch-lie');
      }
    });
  }

  // Crouch Button (Toggle crouch/stand)
  touchCrouchBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (isGameFrozen) return;
    isCrouched = !isCrouched;
    if (isCrouched) {
      touchCrouchBtn.classList.add('active-touch-crouch');
      touchCrouchBtn.textContent = '일어서기';
    } else {
      touchCrouchBtn.classList.remove('active-touch-crouch');
      touchCrouchBtn.textContent = '웅크리기';
    }
  });

  // Jump Button (Tap to jump)
  if (touchJumpBtn) {
    touchJumpBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (isGameFrozen || isDead) return;
      if (isGrounded) {
        velocityY = 7.0;
        isGrounded = false;
      }
    });
  }

  // Climb / Fly Button (Hold to climb / fly)
  if (touchClimbBtn) {
    touchClimbBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (isGameFrozen || myRole !== 'CHAMELEON') return;
      isFlying = true;
      isClimbing = true;
      touchClimbBtn.classList.add('active-touch-climb');
    });

    touchClimbBtn.addEventListener('touchend', (e) => {
      e.preventDefault();
      isClimbing = false;
      touchClimbBtn.classList.remove('active-touch-climb');
    });
  }

  // Descend Button (Hold to descend)
  if (touchDescendBtn) {
    touchDescendBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (isGameFrozen || myRole !== 'CHAMELEON') return;
      isDescending = true;
      touchDescendBtn.classList.add('active-touch-climb');
    });

    touchDescendBtn.addEventListener('touchend', (e) => {
      e.preventDefault();
      isDescending = false;
      touchDescendBtn.classList.remove('active-touch-climb');
    });
  }

  if (touchTauntBtn) {
    touchTauntBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (gameState === 'PLAYING' && myRole === 'CHAMELEON' && !isDead && !isGameFrozen) {
        socket.emit('taunt', { x: physicsPos.x, y: physicsPos.y, z: physicsPos.z });
      }
    });
  }
}

// Visual Frame Update
function update(dt) {
  if (gameState !== 'PLAYING' || !localPlayer) return;

  // Apply accumulated mouse movement for Hunter PC controls in render thread for absolute buttery smoothness
  if (myRole === 'HUNTER' && isPointerLocked && !isDead && !isTouchDevice && localPlayer && pitchObject) {
    localPlayer.rotation.y -= accumulatedMouseX * PC_MOUSE_SENSITIVITY;
    pitchObject.rotation.x -= accumulatedMouseY * PC_MOUSE_SENSITIVITY;
    pitchObject.rotation.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, pitchObject.rotation.x));
  }
  accumulatedMouseX = 0;
  accumulatedMouseY = 0;

  // 0. Update Hunter blindfold overlay / Chameleon Lock overlay
  const roundElapsed = roundStartTime ? (Date.now() - roundStartTime) / 1000 : 0;
  const isHunterBlindfolded = (myRole === 'HUNTER' && !isTeacherPlayer && roundElapsed < 60.0);
  const isChameleonLocked = (myRole === 'CHAMELEON' && roundElapsed >= 60.0);

  const blindfoldEl = document.getElementById('hunter-blindfold');
  if (blindfoldEl) {
    if (isHunterBlindfolded) {
      blindfoldEl.classList.remove('hidden');
      const timerEl = document.getElementById('blindfold-timer');
      if (timerEl) {
        timerEl.textContent = Math.ceil(60 - roundElapsed);
      }
    } else {
      blindfoldEl.classList.add('hidden');
    }
  }

  // Show freeze warning banner on screen
  let chamLockBanner = document.getElementById('chameleon-lock-banner');
  if (isChameleonLocked) {
    if (!chamLockBanner) {
      chamLockBanner = document.createElement('div');
      chamLockBanner.id = 'chameleon-lock-banner';
      chamLockBanner.style.cssText = `
        position: fixed;
        top: 20%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(255, 49, 49, 0.95);
        color: #fff;
        padding: 15px 30px;
        border-radius: 12px;
        border: 2px solid #ff3131;
        font-size: 1.3rem;
        font-weight: 800;
        z-index: 9999;
        text-shadow: 0 0 10px #000;
        box-shadow: 0 0 25px rgba(255, 49, 49, 0.7);
        pointer-events: none;
        letter-spacing: 1px;
        font-family: 'Outfit', 'Noto Sans KR', sans-serif;
      `;
      chamLockBanner.textContent = '⚠️ 움직임이 차단되었습니다! (1분 경과) ⚠️';
      document.body.appendChild(chamLockBanner);
    }
  } else {
    if (chamLockBanner) {
      chamLockBanner.remove();
    }
  }

  // 1. Smoothly interpolate visual player position to calculated physical position
  if (physicsPos && !isNaN(physicsPos.x) && !isNaN(physicsPos.y) && !isNaN(physicsPos.z) && isFinite(physicsPos.x) && isFinite(physicsPos.y) && isFinite(physicsPos.z)) {
    if (myRole === 'HUNTER') {
      localPlayer.position.copy(physicsPos); // Instant copy for Hunter to prevent first-person camera lag/jitter
    } else {
      localPlayer.position.lerp(physicsPos, dt * 25); // Smooth lerp for Chameleon 3rd person
    }
  }

  // Smoothly lerp BGM volume based on game state & remaining time
  if (bgmAudio && bgmEnabled && !bgmAudio.paused) {
    if (currentRemainingTime <= 30 && currentRemainingTime > 0) {
      bgmAudio.volume = THREE.MathUtils.lerp(bgmAudio.volume, 0.08, dt * 2); // Dim music during countdown
    } else {
      bgmAudio.volume = THREE.MathUtils.lerp(bgmAudio.volume, 0.22, dt * 2); // Restore music volume
    }
  }

  // Play low dramatic heartbeat under 30s
  if (gameState === 'PLAYING' && currentRemainingTime <= 30 && currentRemainingTime > 0 && !isDead) {
    const now = Date.now();
    const t = Math.max(0, Math.min(30, currentRemainingTime));
    const intervalMs = (0.4 + (t / 30) * 0.8) * 1000; // Heartbeat speeds up from 1.2s to 0.4s
    if (now - lastHeartbeatTime >= intervalMs) {
      playHeartbeatSound();
      lastHeartbeatTime = now;
    }
  }

  // 2. Slide SW, NE, and SE Room Doors automatically based on player proximity
  if (roomDoorA) {
    const doorPosA = new THREE.Vector3(-MAP_BOUNDS + 8, localPlayer.position.y, MAP_BOUNDS - 14);
    const distA = localPlayer.position.distanceTo(doorPosA);
    let targetXA = -MAP_BOUNDS + 8;
    if (distA < 3.5) targetXA = -MAP_BOUNDS + 3.8; 
    roomDoorA.position.x = THREE.MathUtils.lerp(roomDoorA.position.x, targetXA, dt * 5);
  }
  if (roomDoorB) {
    const doorPosB = new THREE.Vector3(MAP_BOUNDS - 8, localPlayer.position.y, -MAP_BOUNDS + 14);
    const distB = localPlayer.position.distanceTo(doorPosB);
    let targetXB = MAP_BOUNDS - 8;
    if (distB < 3.5) targetXB = MAP_BOUNDS - 3.8; 
    roomDoorB.position.x = THREE.MathUtils.lerp(roomDoorB.position.x, targetXB, dt * 5);
  }
  if (roomDoorC) {
    const doorPosC = new THREE.Vector3(MAP_BOUNDS - 8, localPlayer.position.y, MAP_BOUNDS - 14);
    const distC = localPlayer.position.distanceTo(doorPosC);
    let targetXC = MAP_BOUNDS - 8;
    if (distC < 3.5) targetXC = MAP_BOUNDS - 3.8; 
    roomDoorC.position.x = THREE.MathUtils.lerp(roomDoorC.position.x, targetXC, dt * 5);
  }

  // Smoothly adjust player height based on gravity direction, crouch height and lying down height
  let targetEyeHeight = 1.4;
  if (isLyingDown) {
    targetEyeHeight = 0.25;
  } else if (isCrouched) {
    targetEyeHeight = 0.7;
  }

  // 1인칭 카메라 천장 뚫림(외부 노출) 방쇄 하드 락
  if (myRole === 'HUNTER' && pitchObject && localPlayer) {
    const worldPlayerY = localPlayer.position.y;
    const maxCameraWorldY = 7.6; // 천장 Y=8.0m 대비 0.4m 안전 마진
    const allowedCameraWorldY = Math.min(maxCameraWorldY, worldPlayerY + targetEyeHeight);
    const clampedEyeHeight = Math.max(0.1, allowedCameraWorldY - worldPlayerY);
    targetEyeHeight = clampedEyeHeight;
  }

  pitchObject.position.y = THREE.MathUtils.lerp(pitchObject.position.y, targetEyeHeight, dt * 10);

  // 3인칭 카메라 충돌 및 장애물 차단 시스템 (Chameleon Camera Occlusion/Collision)
  if (myRole === 'CHAMELEON' && pitchObject && camera && !isFreeCam) {
    // 1. 카메라의 기본 지향 로컬 좌표 정의 (chase camera offset)
    const localTarget = new THREE.Vector3(0, 0.4, 3.2);
    
    // 2. 플레이어의 눈높이(focus point) 월드 좌표 계산
    const focusWorld = new THREE.Vector3(0, 0, 0).applyMatrix4(pitchObject.matrixWorld);
    
    // 3. 카메라의 지향 월드 좌표 계산
    const desiredCamWorld = localTarget.clone().applyMatrix4(pitchObject.matrixWorld);
    
    const rayDir = new THREE.Vector3().subVectors(desiredCamWorld, focusWorld);
    const maxDist = rayDir.length();
    rayDir.normalize();
    
    // 4. 장애물 레이캐스트 검사 (interior props, walls, pillars)
    const camRay = new THREE.Raycaster();
    camRay.set(focusWorld, rayDir);
    camRay.near = 0.05;
    camRay.far = maxDist;
    
    const intersects = camRay.intersectObjects(collidableObjects, true);
    let hitDist = maxDist;
    if (intersects.length > 0) {
      // 0.15m 안전 마진을 주어 카메라가 장애물 면에 파묻히지 않게 조율
      hitDist = Math.max(0.1, intersects[0].distance - 0.15);
    }
    
    // 5. 천장 충돌 수학적 체크 (Ceiling Y = 8.0, 7.9 안전 가드선 기준)
    const ceilingLimitY = 7.9;
    if (desiredCamWorld.y > ceilingLimitY) {
      const dy = desiredCamWorld.y - focusWorld.y;
      if (dy > 0.001) {
        const t = (ceilingLimitY - focusWorld.y) / dy;
        if (t >= 0 && t <= 1) {
          const ceilingDist = t * maxDist - 0.05;
          hitDist = Math.min(hitDist, Math.max(0.1, ceilingDist));
        }
      }
    }
    
    // 6. 바닥 충돌 수학적 체크 (Floor Y = 0.0, 0.15 안전 가드선 기준)
    const floorLimitY = 0.15;
    if (desiredCamWorld.y < floorLimitY) {
      const dy = focusWorld.y - desiredCamWorld.y;
      if (dy > 0.001) {
        const t = (focusWorld.y - floorLimitY) / dy;
        if (t >= 0 && t <= 1) {
          const floorDist = t * maxDist - 0.05;
          hitDist = Math.min(hitDist, Math.max(0.1, floorDist));
        }
      }
    }
    
    // 7. 네 방향 외곽 벽 충돌 수학적 체크 (x/z = +-MAP_BOUNDS)
    const wallMarginForCam = 0.2;
    const checkWallPlane = (planeVal, isX) => {
      const focusCoord = isX ? focusWorld.x : focusWorld.z;
      const desiredCoord = isX ? desiredCamWorld.x : desiredCamWorld.z;
      const diff = desiredCoord - focusCoord;
      if (Math.abs(diff) > 0.001) {
        const t = (planeVal - focusCoord) / diff;
        if (t >= 0 && t <= 1) {
          const hitP = new THREE.Vector3().lerpVectors(focusWorld, desiredCamWorld, t);
          const otherCoord = isX ? hitP.z : hitP.x;
          // 교차점이 맵 내부에 실존하고, 높이 범위 내인 경우 유효
          if (otherCoord >= -MAP_BOUNDS && otherCoord <= MAP_BOUNDS && hitP.y >= 0 && hitP.y <= 8.0) {
            const wallDist = t * maxDist - wallMarginForCam;
            hitDist = Math.min(hitDist, Math.max(0.1, wallDist));
          }
        }
      }
    };
    
    // 서벽 (x = -MAP_BOUNDS)
    checkWallPlane(-MAP_BOUNDS + wallMarginForCam, true);
    // 동벽 (x = MAP_BOUNDS)
    checkWallPlane(MAP_BOUNDS - wallMarginForCam, true);
    // 북벽 (z = -MAP_BOUNDS)
    checkWallPlane(-MAP_BOUNDS + wallMarginForCam, false);
    // 남벽 (z = MAP_BOUNDS)
    checkWallPlane(MAP_BOUNDS - wallMarginForCam, false);
    
    // 8. 최종 도출된 거리로 카메라 로컬 위치 보정
    const finalCamLocal = localTarget.clone().normalize().multiplyScalar(hitDist);
    camera.position.copy(finalCamLocal);
  }

  // Rotate localPlayer model if lying down
  if (localPlayerModel) {
    const starBody = localPlayerModel.getObjectByName('star_body');
    if (starBody) {
      const targetRotX = isLyingDown ? Math.PI / 2 : 0;
      const targetPosY = isLyingDown ? 0.05 : 0.65;
      starBody.rotation.x = THREE.MathUtils.lerp(starBody.rotation.x, targetRotX, dt * 8);
      starBody.position.y = THREE.MathUtils.lerp(starBody.position.y, targetPosY, dt * 8);
    }
  }

  // Animate local walking motion
  const model = localPlayer.getObjectByName('model');
  if (model) {
    const isMoving = (keysPressed['KeyW'] || keysPressed['KeyS'] || keysPressed['KeyA'] || keysPressed['KeyD'] || keysPressed['ArrowUp'] || keysPressed['ArrowDown'] || keysPressed['ArrowLeft'] || keysPressed['ArrowRight'] || isJoyActive) && !isLockedInPlace && !isFreeCam;
    animateMannequinWalk(model, isMoving && !isDead, isLyingDown && !isDead);
  }

  // Animate remote walking motions
  Object.keys(remotePlayers).forEach(id => {
    const remote = remotePlayers[id];
    if (remote) {
      const model = remote.getObjectByName('model');
      if (model) {
        const rpLying = remote.userData.isLyingDown || false;
        
        // Rotate remote player star body or mesh if lying down
        const starBody = model.getObjectByName('star_body');
        if (starBody) {
          const targetRotX = rpLying ? Math.PI / 2 : 0;
          const targetPosY = rpLying ? 0.05 : 0.65;
          starBody.rotation.x = THREE.MathUtils.lerp(starBody.rotation.x, targetRotX, dt * 8);
          starBody.position.y = THREE.MathUtils.lerp(starBody.position.y, targetPosY, dt * 8);
        } else {
          // If morphed into a prop (no star_body), rotate the entire model mesh to lie flat
          const targetRotX = rpLying ? Math.PI / 2 : 0;
          model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, targetRotX, dt * 8);
        }

        if (remote.userData.lastPos) {
          const isMoving = remote.userData.isMoving || false;
          animateMannequinWalk(model, isMoving, rpLying);
          remote.userData.lastPos.copy(remote.position);
        }
      }
    }
  });

  // Vent teleport spark explosion and high-voltage wires visual hit trigger
  exposedWires.forEach(wire => {
    const dx = localPlayer.position.x - wire.position.x;
    const dz = localPlayer.position.z - wire.position.z;
    const distXZ = Math.sqrt(dx*dx + dz*dz);
    if (distXZ < 1.0 && Math.random() < 0.2) {
      createExplosion(localPlayer.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xfff01f, 2);
    }
  });
  
  vents.forEach((vent, index) => {
    const dist = localPlayer.position.distanceTo(vent.position);
    if (dist < 1.5 && Math.random() < 0.1) {
      createExplosion(localPlayer.position.clone(), 0x39ff14, 2);
    }
  });

  const isLocalMoving = (keysPressed['KeyW'] || keysPressed['KeyS'] || keysPressed['KeyA'] || keysPressed['KeyD'] || keysPressed['ArrowUp'] || keysPressed['ArrowDown'] || keysPressed['ArrowLeft'] || keysPressed['ArrowRight'] || isJoyActive) && !isLockedInPlace && !isFreeCam;

  // Sync to server using the valid physical position
  socket.emit('move', {
    x: physicsPos.x,
    y: physicsPos.y,
    z: physicsPos.z,
    rotationY: localPlayer.rotation.y,
    isCrouched: isCrouched,
    isLyingDown: isLyingDown,
    isMoving: isLocalMoving
  });

  if (myRole === 'CHAMELEON') {
    let closestProp = null;
    let minDist = 3.5; 

    propsList.forEach(prop => {
      const dist = localPlayer.position.distanceTo(prop.position);
      if (dist < minDist) {
        minDist = dist;
        closestProp = prop;
      }
    });

    morphTargetProp = closestProp;

    if (morphTargetProp) {
      const data = morphTargetProp.userData;
      if (targetPropSwatch) {
        targetPropSwatch.style.backgroundColor = data.color;
        targetPropSwatch.textContent = data.name.substring(0, 2).toUpperCase();
      }
    } else {
      if (targetPropSwatch) {
        targetPropSwatch.style.backgroundColor = '#222';
        targetPropSwatch.textContent = '?';
      }
    }
  }
}

// Liang-Barsky line segment to box intersection CCD (지속적 충돌 감지)
function getBoxSegmentIntersection(x0, z0, x1, z1, minX, maxX, minZ, maxZ) {
  let t0 = 0.0;
  let t1 = 1.0;
  const dx = x1 - x0;
  const dz = z1 - z0;

  const p = [-dx, dx, -dz, dz];
  const q = [x0 - minX, maxX - x0, z0 - minZ, maxZ - z0];

  let hitFaceIdx = -1;

  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return null;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return null;
        if (t > t0) {
          t0 = t;
          hitFaceIdx = i;
        }
      } else {
        if (t < t0) return null;
        if (t < t1) t1 = t;
      }
    }
  }

  if (t0 <= t1 && t0 >= 0 && t0 <= 1) {
    // hitFaceIdx: 0 = West/Left (-x), 1 = East/Right (+x), 2 = North/Bottom (-z), 3 = South/Top (+z)
    let normalX = 0;
    let normalZ = 0;
    if (hitFaceIdx === 0) normalX = -1;
    else if (hitFaceIdx === 1) normalX = 1;
    else if (hitFaceIdx === 2) normalZ = -1;
    else if (hitFaceIdx === 3) normalZ = 1;
    return { t: t0, nx: normalX, nz: normalZ };
  }
  return null;
}

// Line segment to circle intersection CCD (지속적 원형 충돌 감지)
function getCircleSegmentIntersection(x0, z0, x1, z1, cx, cz, r) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const fx = x0 - cx;
  const fz = z0 - cz;

  const a = dx * dx + dz * dz;
  if (a < 0.0001) return null;

  const b = 2 * (fx * dx + fz * dz);
  const c = (fx * fx + fz * fz) - r * r;

  const discriminant = b * b - 4 * a * c;
  if (discriminant >= 0) {
    const t = (-b - Math.sqrt(discriminant)) / (2 * a);
    if (t >= 0 && t <= 1) {
      // Normal vector pointing outwards from circle center to hit point
      const hitX = x0 + t * dx;
      const hitZ = z0 + t * dz;
      let nx = hitX - cx;
      let nz = hitZ - cz;
      const len = Math.sqrt(nx * nx + nz * nz);
      if (len > 0.001) {
        nx /= len;
        nz /= len;
      } else {
        nx = 1; nz = 0;
      }
      return { t: t, nx: nx, nz: nz };
    }
  }
  return null;
}

// Fixed Update physics loop
function fixedUpdate(fixedDt) {
  if (gameState !== 'PLAYING' || !localPlayer || isGameFrozen) return;

  if (isDead) {
    // Spectator flying noclip mode
    velocityY = 0;
    isGrounded = false;
    
    // Calculate 3D fly direction based on camera orientation
    const tempDir = new THREE.Vector3();
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));
    forward.normalize();
    right.normalize();
    
    const flyDir = new THREE.Vector3();
    if (keysPressed['KeyW'] || keysPressed['ArrowUp']) flyDir.addScaledVector(forward, 1);
    if (keysPressed['KeyS'] || keysPressed['ArrowDown']) flyDir.addScaledVector(forward, -1);
    if (keysPressed['KeyA'] || keysPressed['ArrowLeft']) flyDir.addScaledVector(right, -1);
    if (keysPressed['KeyD'] || keysPressed['ArrowRight']) flyDir.addScaledVector(right, 1);
    
    // Joystick movement support for mobile/iPad
    let joyX = 0;
    let joyZ = 0;
    if (isJoyActive) {
      joyX = joyMoveVector.x;
      joyZ = joyMoveVector.y;
      flyDir.addScaledVector(forward, -joyZ);
      flyDir.addScaledVector(right, joyX);
    }
    
    if (flyDir.lengthSq() > 0) {
      flyDir.normalize();
      const flySpeed = 15.0;
      physicsPos.addScaledVector(flyDir, flySpeed * fixedDt);
    }

    // Clamp ghost coordinates to map boundaries to prevent escaping
    const wallMargin = 0.5;
    physicsPos.x = Math.max(-MAP_BOUNDS + wallMargin, Math.min(MAP_BOUNDS - wallMargin, physicsPos.x));
    physicsPos.z = Math.max(-MAP_BOUNDS + wallMargin, Math.min(MAP_BOUNDS - wallMargin, physicsPos.z));
    physicsPos.y = Math.max(0.1, Math.min(7.9, physicsPos.y));
    
    // Set ghost rotation to align with camera look rotation
    const camRotY = new THREE.Euler().setFromQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()), 'YXZ').y;
    localPlayer.rotation.y = camRotY;
    
    // Sync to server using the valid physical position
    socket.emit('move', {
      x: physicsPos.x,
      y: physicsPos.y,
      z: physicsPos.z,
      rotationY: localPlayer.rotation.y,
      isCrouched: false,
      isLyingDown: false,
      isMoving: flyDir.lengthSq() > 0,
      isDead: true
    });
    
    return; // Skip all regular gravity and collision physics!
  }

  // Define movement variables here so they are available early in the function scope
  let moveX = 0;
  let moveZ = 0;

  if (keysPressed['KeyW'] || keysPressed['ArrowUp']) moveZ -= 1;
  if (keysPressed['KeyS'] || keysPressed['ArrowDown']) moveZ += 1;
  if (keysPressed['KeyA'] || keysPressed['ArrowLeft']) moveX -= 1;
  if (keysPressed['KeyD'] || keysPressed['ArrowRight']) moveX += 1;

  if (isJoyActive) {
    moveX = joyMoveVector.x;
    moveZ = joyMoveVector.y;
  }

  const roundElapsed = roundStartTime ? (Date.now() - roundStartTime) / 1000 : 0;
  const isChameleonLocked = (myRole === 'CHAMELEON' && roundElapsed >= 60.0);
  const isHunterBlindfolded = (myRole === 'HUNTER' && !isTeacherPlayer && roundElapsed < 60.0);

  if (isChameleonLocked || isHunterBlindfolded) {
    moveX = 0;
    moveZ = 0;
    isJoyActive = false;
    isClimbing = false;
    isDescending = false;
  }

  // --- 점프 패드 물리 처리 (Bounce Pad Physics - Room & Hall Launch Pads) ---
  if (!isDead && !isFreeCam) {
    bouncePadLocations.forEach(pad => {
      const dx = physicsPos.x - pad.x;
      const dz = physicsPos.z - pad.z;
      const dist2D = Math.sqrt(dx * dx + dz * dz);
      
      if (dist2D < 1.1 && physicsPos.y <= 0.25) {
        velocityY = 18.0; 
        isGrounded = false;
        
        createExplosion(new THREE.Vector3(pad.x, 0.1, pad.z), 0xffea00, 20);
        addChatMessage('SYSTEM', '⚡ 하이 점프 패드 작동! 수직 급상승합니다.', '#ffaa00');
      }
    });
  }

  updateDollPhysics(fixedDt);

  if (isFreeCam) {
    const camSpeed = 15.0; // Fly speed
    if (keysPressed['KeyW'] || keysPressed['ArrowUp']) camera.translateZ(-camSpeed * fixedDt);
    if (keysPressed['KeyS'] || keysPressed['ArrowDown']) camera.translateZ(camSpeed * fixedDt);
    if (keysPressed['KeyA'] || keysPressed['ArrowLeft']) camera.translateX(-camSpeed * fixedDt);
    if (keysPressed['KeyD'] || keysPressed['ArrowRight']) camera.translateX(camSpeed * fixedDt);

    // Mobile/iPad Joystick controls (Request 1!)
    if (isJoyActive && (moveX !== 0 || moveZ !== 0)) {
      camera.translateX(moveX * camSpeed * fixedDt);
      camera.translateZ(moveZ * camSpeed * fixedDt); // Sign correction to move forward/backward properly
    }

    // Clamp spec camera inside spaceship outer boundaries
    const worldCam = new THREE.Vector3();
    camera.getWorldPosition(worldCam);
    const cMargin = 0.3;
    const cx = Math.max(-MAP_BOUNDS + cMargin, Math.min(MAP_BOUNDS - cMargin, worldCam.x));
    const cz = Math.max(-MAP_BOUNDS + cMargin, Math.min(MAP_BOUNDS - cMargin, worldCam.z));
    const cy = Math.max(0.1, Math.min(8.0 - 0.1, worldCam.y));

    if (cx !== worldCam.x || cz !== worldCam.z || cy !== worldCam.y) {
      if (camera.parent) {
        const localPos = camera.parent.worldToLocal(new THREE.Vector3(cx, cy, cz));
        camera.position.copy(localPos);
      }
    }
    return; // Exit fixedUpdate early so player physics is not run while in Free Cam
  }

  const isHunterFrozen = (myRole === 'HUNTER' && hunterHp <= 0);

  // Keyboard Movement Vector was calculated at the top of fixedUpdate

  if (isLockedInPlace && !isFreeCam) {
    // Movement disabled when anchored/locked (Only when NOT in Free Cam)
    moveX = 0;
    moveZ = 0;
  }

  if (isInputLockedByFreeCam) {
    // Input lock delay: ignore all movements for 100ms when returning to player camera
    moveX = 0;
    moveZ = 0;
  }

  if (isBrushActive && myRole === 'CHAMELEON') {
    moveX = 0;
    moveZ = 0;
    velocityY = 0;
    isJoyActive = false;
    isClimbing = false;
    isDescending = false;
  }

  // Determine dynamic size of the player based on role and morph
  baseRadius = 0.47;
  charHeight = 1.4;
  if (myRole === 'CHAMELEON') {
    if (myCurrentMorph && myCurrentMorph.type && myCurrentMorph.type !== 'default') {
      const morphSize = getMorphSize(myCurrentMorph.type);
      baseRadius = morphSize.radius;
      charHeight = morphSize.sy;
    } else {
      baseRadius = 0.47; // default chameleon player radius (matching 0.46m visual star tip)
      charHeight = 1.3;
    }
  }

  // If lying down, increase the collision radius to account for the rotated length!
  if (isLyingDown) {
    baseRadius = Math.max(baseRadius, charHeight * 0.5 + 0.02); // 0.67m to cover visual mannequin length (1.3m / 2 + 0.02m)
  }

  // 1. Calculate floor/ceiling Y bounds using vertical Raycasts against collidableObjects (AABB proxy meshes)
  let groundY = 0;
  let ceilY = 8.0;

  // Downward raycast to find ground platform Y (multi-point check if lying down to support narrow props)
  const checkPoints = [new THREE.Vector3(physicsPos.x, physicsPos.y + charHeight / 2, physicsPos.z)];
  if (isLyingDown) {
    const angle = localPlayer ? localPlayer.rotation.y : 0;
    const dx = Math.sin(angle) * 0.5;
    const dz = Math.cos(angle) * 0.5;
    checkPoints.push(new THREE.Vector3(physicsPos.x + dx, physicsPos.y + charHeight / 2, physicsPos.z + dz));
    checkPoints.push(new THREE.Vector3(physicsPos.x - dx, physicsPos.y + charHeight / 2, physicsPos.z - dz));
  }

  const downRay = new THREE.Raycaster();
  downRay.near = 0;
  downRay.far = 10.0;
  for (const pt of checkPoints) {
    downRay.set(pt, new THREE.Vector3(0, -1, 0));
    const downIntersects = downRay.intersectObjects(collidableObjects, true);
    if (downIntersects.length > 0) {
      const hitY = downIntersects[0].point.y;
      if (hitY > groundY) {
        groundY = hitY;
      }
    }
  }

  // Upward raycast to find ceiling platform Y
  const upRay = new THREE.Raycaster();
  upRay.set(
    new THREE.Vector3(physicsPos.x, physicsPos.y + charHeight / 2, physicsPos.z),
    new THREE.Vector3(0, 1, 0)
  );
  upRay.near = 0;
  upRay.far = 10.0;
  const upIntersects = upRay.intersectObjects(collidableObjects, true);
  if (upIntersects.length > 0) {
    ceilY = upIntersects[0].point.y;
  }

  if (!isFreeCam) {
    if (myRole === 'HUNTER') {
      // Force disable flying for Hunter
      isFlying = false;
      isClimbing = false;
      isDescending = false;

      // 2. Gravity physics for Hunter (Jump & Fall)
      velocityY -= 20.0 * fixedDt; // Gravity acceleration
      physicsPos.y += velocityY * fixedDt;
      
      const groundLevel = Math.max(0.0, groundY); // Standing flat ground or platform height
      if (physicsPos.y <= groundLevel) {
        physicsPos.y = groundLevel;
        velocityY = 0;
        isGrounded = true;
      }
    } else {
      // Chameleon: isFlying 상태일 때는 공중 부양(Hovering) 물리 적용!
      const safeCeilY = Math.max(0.0, ceilY - charHeight);
      const safeGroundY = Math.max(0.0, groundY);
      
      if (isFlying) {
        velocityY = 0;
        isGrounded = false;
        
        if (isClimbing && !isLockedInPlace) {
          physicsPos.y += gravityDir * 6.0 * fixedDt;
          if (physicsPos.y > safeCeilY) physicsPos.y = safeCeilY;
        } else if (isDescending && !isLockedInPlace) {
          physicsPos.y -= gravityDir * 6.0 * fixedDt;
          if (physicsPos.y <= safeGroundY) {
            physicsPos.y = safeGroundY;
            isGrounded = true;
            isFlying = false; // 바닥/플랫폼에 닿으면 비행 모드 자동 OFF 및 걷기 모드 진입!
          }
        }
      } else {
        // 일반 지상 모드: 헌터와 동일한 점프/낙하 중력 물리 적용!
        velocityY -= 20.0 * fixedDt; // 일반 중력 가속도
        physicsPos.y += velocityY * fixedDt;

        const groundLevel = Math.max(0.0, groundY);
        if (physicsPos.y <= groundLevel) {
          physicsPos.y = groundLevel;
          velocityY = 0;
          isGrounded = true;
        } else {
          isGrounded = false;
        }
      }
      
      // Strict ceiling bounds check
      if (physicsPos.y > safeCeilY) {
        physicsPos.y = safeCeilY;
        if (velocityY > 0) velocityY = 0;
      }
    }
    // Final security guard to guarantee player is never under the floor
    physicsPos.y = Math.max(0.0, physicsPos.y);

    // Hard Y-clamping for multi_tier_platform steps to prevent vertical clipping (Step 1, 2, 3)
    clientPropsData.forEach(prop => {
      if (prop.name === 'multi_tier_platform') {
        const px = prop.x;
        const pz = prop.z;
        const half1 = prop.sx / 2;
        const half2 = half1 * 0.66;
        const half3 = half1 * 0.33;

        const inside1 = (physicsPos.x >= px - half1 && physicsPos.x <= px + half1 &&
                         physicsPos.z >= pz - half1 && physicsPos.z <= pz + half1);
        const inside2 = (physicsPos.x >= px - half2 && physicsPos.x <= px + half2 &&
                         physicsPos.z >= pz - half2 && physicsPos.z <= pz + half2);
        const inside3 = (physicsPos.x >= px - half3 && physicsPos.x <= px + half3 &&
                         physicsPos.z >= pz - half3 && physicsPos.z <= pz + half3);

        if (inside1) {
          let targetY = 0.46; // 0.4m * 1.15
          if (inside2) {
            if (inside3 && physicsPos.y >= 1.15) { // 1.0m * 1.15
              targetY = 1.38; // 1.2m * 1.15
            } else if (physicsPos.y >= 0.69) { // 0.6m * 1.15
              targetY = 0.92; // 0.8m * 1.15
            }
          }
          if (physicsPos.y < targetY) {
            physicsPos.y = targetY;
            velocityY = 0;
            isGrounded = true;
          }
        }
      }
    });
  }

  // 3. Horizontal movement + Raycast sweep and slide using cached collidableObjects (Optimized: runs ONLY when moving!)
  if ((moveX !== 0 || moveZ !== 0) && !isHunterFrozen && !isLockedInPlace && !isFreeCam) {
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(localPlayer.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(localPlayer.quaternion);
    
    forward.y = 0;
    right.y = 0;
    forward.normalize();
    right.normalize();

    let dir;
    if (isJoyActive) {
      dir = new THREE.Vector3()
        .addScaledVector(forward, -moveZ) 
        .addScaledVector(right, moveX);
    } else {
      dir = new THREE.Vector3()
        .addScaledVector(forward, -moveZ)
        .addScaledVector(right, moveX)
        .normalize();
    }

    const normalSpeed = myRole === 'CHAMELEON' && myCurrentMorph.type !== 'default' ? 6.5 : 10;
    const speed = isCrouched ? normalSpeed * 0.5 : normalSpeed;
    let moveDist = speed * fixedDt;
    const radius = baseRadius * 1.0; // Use precise 1.0x charRadius directly in movement sweeps to prevent fighting
    const contactOffset = 0.001;

    let currentPos = physicsPos.clone();
    let currentDir = dir.clone();
    let remainingDist = moveDist;

    // Execute 2-iteration sweep and slide collision algorithm (Hybrid Raycast + CCD)
    for (let iter = 0; iter < 2; iter++) {
      if (remainingDist <= 0.001) break;

      let closestHit = null;
      let closestDist = Infinity;
      let hitNormal = null;
      const heights = [
        0.1 * charHeight,
        0.5 * charHeight,
        0.9 * charHeight
      ];

      // 1. Raycast Sweep Check (Interior props, visual meshes, doors)
      for (const h of heights) {
        const origin = new THREE.Vector3(currentPos.x, currentPos.y + h, currentPos.z);
        const moveRay = new THREE.Raycaster();
        moveRay.set(origin, currentDir);
        moveRay.near = 0;
        moveRay.far = radius + remainingDist + 0.05;

        const intersects = moveRay.intersectObjects(collidableObjects, true);
        if (intersects.length > 0) {
          const hit = intersects[0];
          const distToEdge = hit.distance - radius;
          if (distToEdge < closestDist) {
            closestDist = distToEdge;
            closestHit = hit;
            hitNormal = null; // Compute from face normal later
          }
        }
      }

      // 2. Mathematical CCD Sweep Check (Absolutely solid walls/props checking)
      const nextPosProposedX = currentPos.x + currentDir.x * remainingDist;
      const nextPosProposedZ = currentPos.z + currentDir.z * remainingDist;

      collidersList.forEach(c => {
        if (c.isDoor) return;

        // Height overlap check (only CCD check if player vertical span overlaps with collider)
        const charBottom = currentPos.y;
        const charTop = currentPos.y + charHeight;
        const cBottom = c.y - c.sy / 2;
        const cTop = c.y + c.sy / 2;
        if (charTop < cBottom || charBottom >= (cTop - 0.001)) return;

        // If the player's center is already inside the collider's actual unexpanded boundary,
        // skip the CCD check for this obstacle to prevent freezing.
        // The static repulsion lock will safely push them out to the closest edge.
        if (c.shape === 'cylinder') {
          const r = c.sx / 2;
          const dx = currentPos.x - c.x;
          const dz = currentPos.z - c.z;
          if (dx * dx + dz * dz < r * r) return;
        } else {
          const halfX = c.sx / 2;
          const halfZ = c.sz / 2;
          const minX = c.x - halfX;
          const maxX = c.x + halfX;
          const minZ = c.z - halfZ;
          const maxZ = c.z + halfZ;
          if (currentPos.x > minX && currentPos.x < maxX &&
              currentPos.z > minZ && currentPos.z < maxZ) {
            return;
          }
        }

        // Direction check: only check collision if player is moving towards the obstacle boundary
        if (c.shape === 'cylinder') {
          const toCenterX = currentPos.x - c.x;
          const toCenterZ = currentPos.z - c.z;
          const dot = toCenterX * currentDir.x + toCenterZ * currentDir.z;
          if (dot > 0) return; // Moving away from cylinder, skip!
        } else {
          const halfX = c.sx / 2;
          const halfZ = c.sz / 2;
          const cx = Math.max(c.x - halfX, Math.min(c.x + halfX, currentPos.x));
          const cz = Math.max(c.z - halfZ, Math.min(c.z + halfZ, currentPos.z));
          const fromBoxX = currentPos.x - cx;
          const fromBoxZ = currentPos.z - cz;
          if (fromBoxX * fromBoxX + fromBoxZ * fromBoxZ > 0.00001) {
            const dot = fromBoxX * currentDir.x + fromBoxZ * currentDir.z;
            if (dot > 0) return; // Moving away from the box boundary, skip!
          }
        }

        if (c.shape === 'cylinder') {
          const r = (c.sx / 2) + radius;
          const intersection = getCircleSegmentIntersection(
            currentPos.x, currentPos.z,
            nextPosProposedX, nextPosProposedZ,
            c.x, c.z, r
          );
          if (intersection) {
            const dist = remainingDist * intersection.t;
            if (dist < closestDist) {
              closestDist = dist;
              closestHit = { isCCD: true };
              hitNormal = new THREE.Vector3(intersection.nx, 0, intersection.nz);
            }
          }
        } else {
          const halfX = c.sx / 2;
          const halfZ = c.sz / 2;
          const minX = c.x - halfX - radius;
          const maxX = c.x + halfX + radius;
          const minZ = c.z - halfZ - radius;
          const maxZ = c.z + halfZ + radius;

          const intersection = getBoxSegmentIntersection(
            currentPos.x, currentPos.z,
            nextPosProposedX, nextPosProposedZ,
            minX, maxX, minZ, maxZ
          );
          if (intersection) {
            const dist = remainingDist * intersection.t;
            if (dist < closestDist) {
              closestDist = dist;
              closestHit = { isCCD: true };
              hitNormal = new THREE.Vector3(intersection.nx, 0, intersection.nz);
            }
          }
        }
      });

      if (closestHit) {
        let snapPos;
        let worldNormal = null;

        if (closestHit.isCCD) {
          worldNormal = hitNormal;
          // Snap slightly outside using a tiny margin (contactOffset)
          snapPos = currentPos.clone().addScaledVector(currentDir, closestDist - contactOffset);
        } else if (closestHit.face) {
          worldNormal = closestHit.face.normal.clone().transformDirection(closestHit.object.matrixWorld);
          worldNormal.y = 0;
          worldNormal.normalize();
          snapPos = closestHit.point.clone().addScaledVector(worldNormal, radius + contactOffset);
        } else {
          snapPos = closestHit.point.clone().subScaledVector(currentDir, radius + contactOffset);
        }

        // Coordinate validity check!
        if (snapPos && !isNaN(snapPos.x) && !isNaN(snapPos.y) && !isNaN(snapPos.z) && isFinite(snapPos.x) && isFinite(snapPos.y) && isFinite(snapPos.z)) {
          currentPos.x = snapPos.x;
          currentPos.z = snapPos.z;
        }

        if (worldNormal) {
          const slideDir = currentDir.clone().projectOnPlane(worldNormal).normalize();
          const dot = currentDir.dot(slideDir);
          // Low friction sliding: use Math.sqrt(dot) to keep more speed during sliding
          remainingDist = remainingDist * Math.sqrt(Math.max(0, dot));
          currentDir.copy(slideDir);
        } else {
          break;
        }
      } else {
        currentPos.addScaledVector(currentDir, remainingDist);
        break;
      }
    }

    // Coordinate validity check!
    if (currentPos && !isNaN(currentPos.x) && !isNaN(currentPos.y) && !isNaN(currentPos.z) && isFinite(currentPos.x) && isFinite(currentPos.y) && isFinite(currentPos.z)) {
      physicsPos.x = currentPos.x;
      physicsPos.z = currentPos.z;
    }
  }

  // 캐릭터 사물 파묻힘(Clipping) 오류를 100% 방쇄하는 물리 압출 척력 락 (Static Collision Repulsion Lock)
  if (!isHunterFrozen && !isFreeCam) {
    const charRadius = baseRadius * 1.0; // Early-Detection Margin Buffer based on dynamic morph size to prevent any clipping/overlap
    collidersList.forEach(c => {
      if (c.isDoor) return;
      
      const charBottom = physicsPos.y;
      const charTop = physicsPos.y + charHeight;
      const cBottom = c.y - c.sy / 2;
      const cTop = c.y + c.sy / 2;
      
      // 윗면 마진 0.001m 보안: 지붕 바로 위 혹은 위에 딛고 있는 경우 수평 압출을 타지 않고 윗면 딛기로 흐름 유지!
      if (charTop < cBottom || charBottom >= (cTop - 0.001)) return;
      
      if (c.shape === 'cylinder') {
        const dx = physicsPos.x - c.x;
        const dz = physicsPos.z - c.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        const minDist = (c.sx / 2) + charRadius;
        if (dist < minDist) {
          const overlap = minDist - dist;
          const pushX = dist > 0.01 ? (dx / dist) * overlap : 1.0 * overlap;
          const pushZ = dist > 0.01 ? (dz / dist) * overlap : 0.0 * overlap;
          physicsPos.x += pushX;
          physicsPos.z += pushZ;
        }
      } else {
        const halfX = c.sx / 2;
        const halfZ = c.sz / 2;
        
        const minX = c.x - halfX - charRadius;
        const maxX = c.x + halfX + charRadius;
        const minZ = c.z - halfZ - charRadius;
        const maxZ = c.z + halfZ + charRadius;
        
        if (physicsPos.x > minX && physicsPos.x < maxX &&
            physicsPos.z > minZ && physicsPos.z < maxZ) {
          const distL = physicsPos.x - minX;
          const distR = maxX - physicsPos.x;
          const distB = physicsPos.z - minZ;
          const distF = maxZ - physicsPos.z;
          
          const minDist = Math.min(distL, distR, distB, distF);
          if (minDist === distL) physicsPos.x = minX;
          else if (minDist === distR) physicsPos.x = maxX;
          else if (minDist === distB) physicsPos.z = minZ;
          else physicsPos.z = maxZ;
        }
      }
    });
  }

  // Clamp boundaries strictly inside outer walls (Tuned margin based on dynamic morph size for Chameleon)
  const wallMargin = myRole === 'CHAMELEON' ? baseRadius : 1.6;
  const clampedX = Math.max(-MAP_BOUNDS + wallMargin, Math.min(MAP_BOUNDS - wallMargin, physicsPos.x));
  const clampedZ = Math.max(-MAP_BOUNDS + wallMargin, Math.min(MAP_BOUNDS - wallMargin, physicsPos.z));
  
  if (!isNaN(clampedX) && isFinite(clampedX)) physicsPos.x = clampedX;
  if (!isNaN(clampedZ) && isFinite(clampedZ)) physicsPos.z = clampedZ;


  // 4. High-voltage wires hit checking
  exposedWires.forEach(wire => {
    const dx = physicsPos.x - wire.position.x;
    const dz = physicsPos.z - wire.position.z;
    const distXZ = Math.sqrt(dx*dx + dz*dz);
    if (distXZ < 1.0) {
      hunterHp = Math.max(0, hunterHp - 20 * fixedDt);
      updateHunterHP_UI();
    }
  });

  // 5. Ventilation Portals interaction
  vents.forEach((vent, index) => {
    const dist = physicsPos.distanceTo(vent.position);
    if (dist < 1.5) {
      const destIndex = index === 0 ? 1 : 0;
      const destination = vents[destIndex].position.clone();
      destination.x += index === 0 ? -2.0 : 2.0; 
      
      // Coordinate validity check!
      if (destination && !isNaN(destination.x) && !isNaN(destination.y) && !isNaN(destination.z) && isFinite(destination.x) && isFinite(destination.y) && isFinite(destination.z)) {
        physicsPos.copy(destination);
      }
    }
  });

  // 누운 상태로 러그 단상 밑으로 기어들어가 파묻히는 오류 방쇄 (Request 2!)
  if (myRole === 'CHAMELEON' && chameleonZones.length > 0) {
    const zone = chameleonZones[0];
    const dx = physicsPos.x - zone.x;
    const dz = physicsPos.z - zone.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    // 러그 단상 반경(zone.r) 이내이고 비행/날기 상태가 아닐 때 고도 최하단을 0.12m 로 강력 Clamping!
    if (dist < zone.r && !isFlying) {
      physicsPos.y = Math.max(0.12, physicsPos.y);
    }
  }
}

function updateDollPhysics(dt) {
  if (!dollsData || dollsData.length === 0) return;

  // 헌터(방 관리자 또는 원격 플레이어)의 3D 위치 추적
  let hunterPos = null;
  if (myRole === 'HUNTER' && localPlayer) {
    hunterPos = physicsPos;
  } else {
    Object.values(remotePlayers).forEach(p => {
      if (p && p.userData.role === 'HUNTER') {
        hunterPos = p.position;
      }
    });
  }

  const pileCenterX = -10.0;
  const pileCenterZ = 8.0;

  // 1. 인형 간 상호 척력 및 연쇄 충돌 (Doll-to-Doll Repulsion - Request 해결!)
  for (let i = 0; i < dollsData.length; i++) {
    const d1 = dollsData[i];
    for (let j = i + 1; j < dollsData.length; j++) {
      const d2 = dollsData[j];
      
      const dx = d2.x - d1.x;
      const dz = d2.z - d1.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const minDist = 0.82; // 두 인형 간 최소 안전 거리 (0.41m * 2)
      
      if (dist < minDist) {
        const overlap = minDist - dist;
        const pushX = dist > 0.01 ? (dx / dist) * overlap * 12.0 : (Math.random() - 0.5) * overlap * 12.0;
        const pushZ = dist > 0.01 ? (dz / dist) * overlap * 12.0 : (Math.random() - 0.5) * overlap * 12.0;
        
        d1.isDynamic = true;
        d2.isDynamic = true;
        
        // 반대 방향으로 연쇄 튕김 속도 가산!
        d1.vx -= pushX * 0.5;
        d1.vz -= pushZ * 0.5;
        d2.vx += pushX * 0.5;
        d2.vz += pushZ * 0.5;
      }
    }
  }

  dollsData.forEach((d) => {
    // 2. 레이캐스트를 통한 실제 바닥 표면 높이 탐색 (Y축 뚫림 방쇄 및 CCD)
    const raycaster = new THREE.Raycaster();
    const downDir = new THREE.Vector3(0, -1, 0);
    const origin = new THREE.Vector3(d.x, 10.0, d.z);
    raycaster.set(origin, downDir);
    
    const floorMesh = scene.getObjectByName('floor_mesh');
    let groundY = 0;
    if (floorMesh) {
      const intersects = raycaster.intersectObject(floorMesh);
      if (intersects.length > 0) {
        groundY = intersects[0].point.y;
      }
    }

    // 헌터와의 3D 거리 계산 및 척력(AddForce) 주입 (감지 반경 3.0m로 2배 확장! - Request 해결!)
    let distToHunter = Infinity;
    if (hunterPos) {
      const dx = d.x - hunterPos.x;
      const dy = d.y - hunterPos.y;
      const dz = d.z - hunterPos.z;
      distToHunter = Math.sqrt(dx * dx + dy * dy + dz * dz);
      
      // 헌터의 물리 충돌 반경(3.0m) 이내 진입 시 강체 활성화 및 수평 밀기 적용
      if (distToHunter < 3.0) {
        d.isDynamic = true;
        
        // 헌터로부터 멀어지는 방향 벡터 계산
        const fDx = d.x - hunterPos.x;
        const fDz = d.z - hunterPos.z;
        const len = Math.sqrt(fDx * fDx + fDz * fDz);
        const pushDirX = len > 0.01 ? fDx / len : (Math.random() - 0.5);
        const pushDirZ = len > 0.01 ? fDz / len : (Math.random() - 0.5);
        
        // 수평 밀림 속도만 누적 가산 (수직 점프 vy는 0으로 고정하여 날아다님 방지)
        const forceMagnitude = (3.0 - distToHunter) * 26.0; // 시원하게 밀려나도록 밀기 강도 살짝 상향
        d.vx += pushDirX * forceMagnitude;
        d.vz += pushDirZ * forceMagnitude;
        d.vy = 0;
      }
    }

    // 3. 동적 물리 연산 (Dynamic Rigidbody 시뮬레이션)
    if (d.isDynamic) {
      d.vy = 0; // 수직 속도 항상 0으로 리셋
      
      // 좌표 갱신 (수평 위치만 부드럽게 미끄러지도록 반영)
      d.x += d.vx * dt;
      d.y = groundY; // 바닥 밀착 고정
      d.z += d.vz * dt;
      
      // 선형 감속 저항 (마찰력)
      d.vx *= Math.max(0, 1 - 3.8 * dt); // 미끄러진 후 단정하게 멈추도록 감속 적용
      d.vz *= Math.max(0, 1 - 3.8 * dt);
      
      // 맵 외곽 끝 바운더리 체크 (MAP_BOUNDS = 20 이며, 마진 0.5 적용하여 낙사/이탈 방쇄)
      const boundsLimit = 19.5;
      if (d.x < -boundsLimit) { d.x = -boundsLimit; d.vx = -d.vx * 0.2; }
      if (d.x > boundsLimit) { d.x = boundsLimit; d.vx = -d.vx * 0.2; }
      if (d.z < -boundsLimit) { d.z = -boundsLimit; d.vz = -d.vz * 0.2; }
      if (d.z > boundsLimit) { d.z = boundsLimit; d.vz = -d.vz * 0.2; }
      
      // 육각 패턴 플랫폼 가상 Solid Barrier 반사 (인형 구르기 플랫폼 진입 완전 차단)
      if (chameleonZones.length > 0) {
        const zone = chameleonZones[0];
        const minX = zone.x - zone.r;
        const maxX = zone.x + zone.r;
        const minZ = zone.z - zone.r;
        const maxZ = zone.z + zone.r;
        
        if (d.x >= minX && d.x <= maxX && d.z >= minZ && d.z <= maxZ) {
          const dx = d.x - zone.x;
          const dz = d.z - zone.z;
          const len = Math.sqrt(dx * dx + dz * dz);
          if (len > 0.01) {
            d.x = zone.x + (dx / len) * (zone.r + 0.2);
            d.z = zone.z + (dz / len) * (zone.r + 0.2);
            d.vx = -d.vx * 0.3;
            d.vz = -d.vz * 0.3;
          }
        }
      }

      // 인형들이 뒤집히거나 뒹굴지 않고 서서 스케이팅하듯 밀리게 연출
      d.rotX = THREE.MathUtils.lerp(d.rotX, 0, dt * 8);
      d.rotZ = THREE.MathUtils.lerp(d.rotZ, 0, dt * 8);
      d.rotY += (Math.abs(d.vx) + Math.abs(d.vz)) * dt * 1.5; // 미끄러질 때 수평 Y축 회전만 잔잔하게 추가

      // 바닥에 접지한 상태이고 속도가 완전히 0에 도달하면 물리 해제 고정
      if (Math.abs(d.vx) < 0.01 && Math.abs(d.vz) < 0.01) {
        d.isDynamic = false;
        d.vx = 0;
        d.vy = 0;
        d.vz = 0;
      }
    }


    // 바닥 접점 높이(groundY) 밑으로 5.0m 까지를 터널링 영역으로 넓게 확장 인지
    if (d.y < groundY && d.y >= groundY - 5.0) {
      d.y = groundY;
    }
    
    // 최종 Y축 값은 바닥 표면 레이어 밑으로 절대 떨어질 수 없도록 Hard Lock 적용
    d.y = Math.max(groundY, d.y);

    // Update 3D visual mesh position & rotation
    if (d.visualMesh) {
      d.visualMesh.position.x = d.x;
      d.visualMesh.position.y = d.y;
      d.visualMesh.position.z = d.z;
      d.visualMesh.rotation.set(d.rotX, d.rotY, d.rotZ);
    }

    // Update AABB collider mesh position (원래 스폰 좌표에 고정하여 격리! 카멜레온 딛기 안정성 및 헌터 등반 발판 보존)
    if (d.colliderMesh) {
      d.colliderMesh.position.x = d.origX;
      d.colliderMesh.position.y = d.origY;
      d.colliderMesh.position.z = d.origZ;
      d.colliderMesh.updateMatrixWorld(true);
    }
  });
}

function createCoveGradientTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0.0, 'rgba(255, 170, 68, 0.65)'); // source
  grad.addColorStop(0.18, 'rgba(255, 170, 68, 0.28)');
  grad.addColorStop(0.45, 'rgba(255, 170, 68, 0.08)');
  grad.addColorStop(1.0, 'rgba(255, 170, 68, 0.0)');  // fully transparent
  
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1, 256);
  
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

function createWallLightStrips() {
  const stripMat = new THREE.MeshStandardMaterial({
    color: 0xffaa44,
    emissive: 0xffaa44,
    emissiveIntensity: 3.5,
    roughness: 0.2,
    metalness: 0.1
  });

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffaa44,
    transparent: true,
    opacity: 0.15,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });

  // Dark grey matte material for the cove / skirting trim structures
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x211050, // Dark Purple Skirting board
    roughness: 0.7,
    metalness: 0.2
  });

  // Create the gradient texture once
  const gradTex = createCoveGradientTexture();

  // Create standard additive material for gradient planes
  const gradMat = new THREE.MeshBasicMaterial({
    map: gradTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const unitBox = new THREE.BoxGeometry(1, 1, 1);

  function addCoveLighting(x, z, length, dir, offsetSign, wallThickness = 0.4) {
    const coverOffset = wallThickness / 2 + 0.03; // Trim cover offset
    const stripOffset = wallThickness / 2 + 0.01; // Hidden strip offset
    const gradWallOffset = wallThickness / 2 + 0.035; // Wall gradient plane offset (just in front of trim)
    const gradFloorCeilOffset = wallThickness / 2 + 0.03; // Base offset for floor/ceiling planes

    // 1. Skirting Board (Bottom Cover) & Ceiling Cove (Top Cover)
    const skirting = new THREE.Mesh(unitBox, trimMat);
    const ceilingCove = new THREE.Mesh(unitBox, trimMat);

    // 2. Hidden LED Strips (Top & Bottom)
    const stripBottom = new THREE.Mesh(unitBox, stripMat);
    const stripTop = new THREE.Mesh(unitBox, stripMat);

    // 3. Additive Glow Halos (Top & Bottom)
    const glowBottom = new THREE.Mesh(unitBox, glowMat);
    const glowTop = new THREE.Mesh(unitBox, glowMat);

    // 4. Gradient light projection planes (continuous horizontal lines!)
    // We project 4 planes:
    //   - wallGradBottom: rising up from skirting (height = 0.6m, from Y=0.22 to 0.82)
    //   - wallGradTop: falling down from ceiling cove (height = 0.6m, from Y=7.18 to 7.78)
    //   - floorGrad: casting out onto floor (width = 0.6m, on Y=0.002)
    //   - ceilingGrad: casting out onto ceiling (width = 0.6m, on Y=7.998)
    
    // We use PlaneGeometry to save vertices and render perfectly flat
    const wallGeo = new THREE.PlaneGeometry(length, 0.6);
    const floorCeilGeo = new THREE.PlaneGeometry(length, 0.6);

    const wallGradBottom = new THREE.Mesh(wallGeo, gradMat);
    const wallGradTop = new THREE.Mesh(wallGeo, gradMat);
    const floorGrad = new THREE.Mesh(floorCeilGeo, gradMat);
    const ceilingGrad = new THREE.Mesh(floorCeilGeo, gradMat);

    // Rotate wallGradTop upside down (Z rotation = Math.PI) so its bright source is at the top
    wallGradTop.rotation.z = Math.PI;

    if (dir === 'x') {
      // Covers
      skirting.scale.set(length, 0.22, 0.02);
      skirting.position.set(x, 0.11, z + offsetSign * coverOffset);

      ceilingCove.scale.set(length, 0.22, 0.02);
      ceilingCove.position.set(x, 7.89, z + offsetSign * coverOffset);

      // LED Strips
      stripBottom.scale.set(length, 0.02, 0.01);
      stripBottom.position.set(x, 0.18, z + offsetSign * stripOffset);

      stripTop.scale.set(length, 0.02, 0.01);
      stripTop.position.set(x, 7.82, z + offsetSign * stripOffset);

      // Glow Halos
      glowBottom.scale.set(length, 0.08, 0.03);
      glowBottom.position.set(x, 0.05, z + offsetSign * coverOffset);

      glowTop.scale.set(length, 0.08, 0.03);
      glowTop.position.set(x, 7.95, z + offsetSign * coverOffset);

      // Wall Bottom Gradient (rising up: Y center = 0.52)
      wallGradBottom.position.set(x, 0.52, z + offsetSign * gradWallOffset);
      if (offsetSign < 0) wallGradBottom.rotation.y = Math.PI; // Face the correct way

      // Wall Top Gradient (falling down: Y center = 7.48)
      wallGradTop.position.set(x, 7.48, z + offsetSign * gradWallOffset);
      wallGradTop.rotation.y = offsetSign > 0 ? 0 : Math.PI;
      wallGradTop.rotation.y += (offsetSign < 0 ? Math.PI : 0);

      // Floor Gradient (horizontal, Y = 0.002, centered at offsetSign * (gradFloorCeilOffset + 0.3))
      floorGrad.rotation.x = -Math.PI / 2; // Flat on floor facing up
      floorGrad.rotation.z = offsetSign > 0 ? 0 : Math.PI;
      floorGrad.position.set(x, 0.002, z + offsetSign * (gradFloorCeilOffset + 0.3));

      // Ceiling Gradient (horizontal, Y = 7.998, facing down)
      ceilingGrad.rotation.x = Math.PI / 2; // Flat on ceiling facing down
      ceilingGrad.rotation.z = offsetSign > 0 ? 0 : Math.PI;
      ceilingGrad.position.set(x, 7.998, z + offsetSign * (gradFloorCeilOffset + 0.3));

    } else {
      // Covers
      skirting.scale.set(0.02, 0.22, length);
      skirting.position.set(x + offsetSign * coverOffset, 0.11, z);

      ceilingCove.scale.set(0.02, 0.22, length);
      ceilingCove.position.set(x + offsetSign * coverOffset, 7.89, z);

      // LED Strips
      stripBottom.scale.set(0.01, 0.02, length);
      stripBottom.position.set(x + offsetSign * stripOffset, 0.18, z);

      stripTop.scale.set(0.01, 0.02, length);
      stripTop.position.set(x + offsetSign * stripOffset, 7.82, z);

      // Glow Halos
      glowBottom.scale.set(0.03, 0.08, length);
      glowBottom.position.set(x + offsetSign * coverOffset, 0.05, z);

      glowTop.scale.set(0.03, 0.08, length);
      glowTop.position.set(x + offsetSign * coverOffset, 7.95, z);

      // Wall Bottom Gradient
      wallGradBottom.rotation.y = offsetSign > 0 ? Math.PI / 2 : -Math.PI / 2;
      wallGradBottom.position.set(x + offsetSign * gradWallOffset, 0.52, z);

      // Wall Top Gradient
      wallGradTop.rotation.y = offsetSign > 0 ? Math.PI / 2 : -Math.PI / 2;
      wallGradTop.position.set(x + offsetSign * gradWallOffset, 7.48, z);

      // Floor Gradient
      floorGrad.rotation.x = -Math.PI / 2;
      floorGrad.rotation.z = offsetSign > 0 ? -Math.PI / 2 : Math.PI / 2;
      floorGrad.position.set(x + offsetSign * (gradFloorCeilOffset + 0.3), 0.002, z);

      // Ceiling Gradient
      ceilingGrad.rotation.x = Math.PI / 2;
      ceilingGrad.rotation.z = offsetSign > 0 ? Math.PI / 2 : -Math.PI / 2;
      ceilingGrad.position.set(x + offsetSign * (gradFloorCeilOffset + 0.3), 7.998, z);
    }

    scene.add(skirting);
    scene.add(ceilingCove);
    scene.add(stripBottom);
    scene.add(stripTop);
    scene.add(glowBottom);
    scene.add(glowTop);
    scene.add(wallGradBottom);
    scene.add(wallGradTop);
    scene.add(floorGrad);
    scene.add(ceilingGrad);
  }

  // Room Walls (A, B, C) - thickness is 0.4
  const roomWalls = [
    // Room A (SW)
    { x: -MAP_BOUNDS + 3, z: MAP_BOUNDS - 14, len: 6, dir: 'x' },
    { x: -MAP_BOUNDS + 13, z: MAP_BOUNDS - 14, len: 6, dir: 'x' },
    { x: -MAP_BOUNDS + 16, z: MAP_BOUNDS - 7, len: 14, dir: 'z' },
    // Room B (NE)
    { x: MAP_BOUNDS - 3, z: -MAP_BOUNDS + 14, len: 6, dir: 'x' },
    { x: MAP_BOUNDS - 13, z: -MAP_BOUNDS + 14, len: 6, dir: 'x' },
    { x: MAP_BOUNDS - 16, z: -MAP_BOUNDS + 7, len: 14, dir: 'z' },
    // Room C (SE)
    { x: MAP_BOUNDS - 13, z: MAP_BOUNDS - 14, len: 6, dir: 'x' },
    { x: MAP_BOUNDS - 3, z: MAP_BOUNDS - 14, len: 6, dir: 'x' },
    { x: MAP_BOUNDS - 16, z: MAP_BOUNDS - 7, len: 14, dir: 'z' }
  ];

  roomWalls.forEach(w => {
    addCoveLighting(w.x, w.z, w.len, w.dir, 1, 0.4);
    addCoveLighting(w.x, w.z, w.len, w.dir, -1, 0.4);
  });

  // Outer Boundary Walls (North, South, East, West) - thickness is 1.0 (we only place strips on the inner side)
  // North Wall
  addCoveLighting(-GRID_SIZE * TILE_SIZE / 2 + 7.5, -MAP_BOUNDS - 0.5, 15, 'x', 1, 1.0);
  addCoveLighting(GRID_SIZE * TILE_SIZE / 2 - 7.5, -MAP_BOUNDS - 0.5, 15, 'x', 1, 1.0);
  // South Wall
  addCoveLighting(0, MAP_BOUNDS + 0.5, GRID_SIZE * TILE_SIZE + 1, 'x', -1, 1.0);
  // East Wall
  addCoveLighting(MAP_BOUNDS + 0.5, 0, GRID_SIZE * TILE_SIZE + 1, 'z', -1, 1.0);
  // West Wall
  addCoveLighting(-MAP_BOUNDS - 0.5, 0, GRID_SIZE * TILE_SIZE + 1, 'z', 1, 1.0);
}

// Render loop
function animate() {
  requestAnimationFrame(animate);

  const dt = clock.getDelta();
  const cappedDt = Math.min(dt, 0.1);

  // Rotations for sci-fi landmark meshes & ventilation fan blades
  if (reactorCoreMesh) {
    reactorCoreMesh.children.forEach(child => {
      if (child.material && child.material.color && child.material.color.getHex() === 0x00f0ff) {
        child.rotation.y += 0.8 * cappedDt;
      }
    });
  }
  propsList.forEach(prop => {
    const fanBlades = prop.getObjectByName("fan_blades");
    if (fanBlades) {
      fanBlades.rotation.z += 1.5 * cappedDt;
    }
  });
  if (hologramScreenMesh) {
    hologramScreenMesh.rotation.y += 0.4 * cappedDt;
    hologramScreenMesh.rotation.x += 0.15 * cappedDt;
  }
  if (saturnPlanet) {
    saturnPlanet.rotation.y += 0.02 * cappedDt;
  }
  if (spaceNebulaMesh) {
    spaceNebulaMesh.rotation.y += 0.003 * cappedDt; 
  }

  // Update space dust particles floating behind the window
  if (spaceParticles) {
    const posArr = spaceParticles.geometry.attributes.position.array;
    for (let i = 0; i < particleCount; i++) {
      posArr[i * 3] += velocities[i].x * cappedDt * 1.5;
      posArr[i * 3 + 1] += velocities[i].y * cappedDt * 1.5;
      posArr[i * 3 + 2] += velocities[i].z * cappedDt * 1.5;

      // Wrap around Y bounds (float up)
      if (posArr[i * 3 + 1] > 18) {
        posArr[i * 3 + 1] = -2;
        posArr[i * 3] = (Math.random() * 60) - 30;
      }
    }
    spaceParticles.geometry.attributes.position.needsUpdate = true;
  }

  // Cable spark particles
  exposedWires.forEach(wire => {
    if (Math.random() < 0.05) {
      const pos = wire.position.clone();
      pos.y -= 1.25; 
      createExplosion(pos, 0xffe57f, 2);
    }
  });

  // Run fixed update physics loop
  physicsAccumulator += cappedDt;
  const fixedTimeStep = 1 / 60;
  while (physicsAccumulator >= fixedTimeStep) {
    fixedUpdate(fixedTimeStep);
    physicsAccumulator -= fixedTimeStep;
  }

  update(cappedDt);
  updateParticles(cappedDt);

  renderer.render(scene, camera);
}

init();

// 6. Connect color palette overlay sliders and input wheel to morph player color
document.addEventListener('DOMContentLoaded', () => {
  const colorInput = document.getElementById('camo-color-input');
  const brushBtn = document.getElementById('camo-brush-btn');
  const rSlider = document.getElementById('camo-r-slider');
  const gSlider = document.getElementById('camo-g-slider');
  const bSlider = document.getElementById('camo-b-slider');
  
  const rVal = document.getElementById('camo-r-val');
  const gVal = document.getElementById('camo-g-val');
  const bVal = document.getElementById('camo-b-val');
  const textDisplay = document.getElementById('rgb-text-display');

  // Track part-by-part colors (comma separated head, torso, arms, legs)
  bodyColors = {
    head: '#ffffff',
    torso: '#ffffff',
    arms: '#ffffff',
    legs: '#ffffff'
  };

  // 메인 위장 팔레트 내부 마우스/터치 이벤트가 뒤쪽 Canvas로 흘러들어가지 않도록 전파 차단
  const camoPaletteOverlay = document.getElementById('camo-color-palette');
  if (camoPaletteOverlay) {
    ['mousedown', 'mouseup', 'click', 'touchstart', 'touchend'].forEach(evt => {
      camoPaletteOverlay.addEventListener(evt, (e) => {
        e.stopPropagation();
      });
    });
  }

  if (colorInput) {
    colorInput.addEventListener('input', () => {
      // 실시간으로 색상 및 UI 동기화 (오직 브러쉬 전용 칠하기 색상에만 저장, 캐릭터 전체 베이스 모프 차단)
      const hex = colorInput.value;
      
      const rgb = hexToRgb(hex);
      if (rSlider) rSlider.value = rgb.r;
      if (gSlider) gSlider.value = rgb.g;
      if (bSlider) bSlider.value = rgb.b;
      if (rVal) rVal.textContent = rgb.r;
      if (gVal) gVal.textContent = rgb.g;
      if (bVal) bVal.textContent = rgb.b;
      if (textDisplay) textDisplay.textContent = `RGB: ${rgb.r}, ${rgb.g}, ${rgb.b}`;
      console.log("Brush color selected:", hex);
    });

    colorInput.addEventListener('change', () => {
      // 최종 조작이 끝나 마우스를 뗐거나 스포이드 추출이 완료된 순간
      const hex = colorInput.value;
      
      const rgb = hexToRgb(hex);
      if (rSlider) rSlider.value = rgb.r;
      if (gSlider) gSlider.value = rgb.g;
      if (bSlider) bSlider.value = rgb.b;
      if (rVal) rVal.textContent = rgb.r;
      if (gVal) gVal.textContent = rgb.g;
      if (bVal) bVal.textContent = rgb.b;
      if (textDisplay) textDisplay.textContent = `RGB: ${rgb.r}, ${rgb.g}, ${rgb.b}`;
      console.log("Brush color selection completed:", hex);
      
      // 세부 컬러 피커 팝오버만 감추기 위해 포커스 아웃(blur) 실행. 
      // 이 시점에 1번째 메인 베이스 창은 그대로 열려 있습니다.
      colorInput.blur();
    });
  }

  const camoCloseBtn = document.getElementById('camo-close-btn');
  if (camoCloseBtn) {
    camoCloseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      showCamoPalette(false);
    });
  }

  const sizeBtns = {
    small: document.getElementById('brush-size-small'),
    medium: document.getElementById('brush-size-medium'),
    large: document.getElementById('brush-size-large')
  };

  Object.keys(sizeBtns).forEach(size => {
    const btn = sizeBtns[size];
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        
        Object.values(sizeBtns).forEach(b => {
          if (b) b.classList.remove('active');
        });
        
        btn.classList.add('active');
        activeBrushSize = size;
        console.log("Brush size selected:", size);
        updateBrushCircleSize();
      });
    }
  });

  const camoTogglePaletteBtn = document.getElementById('camo-toggle-palette-btn');
  if (camoTogglePaletteBtn) {
    camoTogglePaletteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      showCamoPalette(true);
    });
  }

  if (brushBtn) {
    brushBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      isBrushActive = !isBrushActive;
      if (isBrushActive) {
        brushBtn.textContent = '🎨 브러쉬 모드 켜짐 (ON)';
        brushBtn.classList.add('active-eyedropper');
        document.body.style.cursor = 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'32\' height=\'32\' style=\'fill:white\'><text y=\'24\' font-size=\'24\'>🖌️</text></svg>") 2 22, auto';
        if (controls) controls.enabled = false;
      } else {
        brushBtn.textContent = '🎨 브러쉬 모드 켜기';
        brushBtn.classList.remove('active-eyedropper');
        document.body.style.cursor = 'default';
        if (controls) controls.enabled = true;
      }
    });
  }



  const camoFreeCamBtn = document.getElementById('camo-freecam-btn');
  if (camoFreeCamBtn) {
    camoFreeCamBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      isFreeCam = !isFreeCam;
      
      // Flush input buffers and reset velocity on any mode change
      keysPressed = {};
      isJoyActive = false;
      joyMoveVector = { x: 0, y: 0 };
      velocityY = 0;

      if (isFreeCam) {
        camoFreeCamBtn.textContent = '🎥 자유시점 카메라 끄기';
        camoFreeCamBtn.style.background = '#e91e63';
        camoFreeCamBtn.style.borderColor = '#ff6090';
        
        // Setup initial free cam state: center on pitchObject and clear any stuck rotation bias
        camera.position.set(0, 0, 0);
        camera.rotation.set(0, 0, 0);
        pitchObject.rotation.set(0, 0, 0);
        
        // Turn off brush mode automatically
        if (isBrushActive) {
          isBrushActive = false;
          if (controls) controls.enabled = true;
          const brushBtn = document.getElementById('camo-brush-btn');
          if (brushBtn) {
            brushBtn.textContent = '🎨 브러쉬 모드 켜기';
            brushBtn.classList.remove('active-eyedropper');
          }
          document.body.style.cursor = 'default';
        }
      } else {
        camoFreeCamBtn.textContent = '🎥 자유시점 카메라 켜기';
        camoFreeCamBtn.style.background = '#673ab7';
        camoFreeCamBtn.style.borderColor = '#9575cd';
        
        // Snap spectator camera offsets back to player
        pitchObject.position.set(0, 1.4, 0);
        pitchObject.rotation.y = 0;
        
        if (myRole === 'CHAMELEON') {
          camera.position.set(0, 0.4, 3.2); // Restore 3rd person chase
          camera.rotation.set(-0.15, 0, 0); // Restore 3rd person pitch
        } else {
          camera.position.set(0, 0, 0);
          camera.rotation.set(0, 0, 0);
        }

        // Lock inputs temporarily for 100ms when returning to player camera
        isInputLockedByFreeCam = true;
        setTimeout(() => {
          isInputLockedByFreeCam = false;
        }, 100);
      }
    });
  }

  if (colorInput && rSlider) {
    rSlider.addEventListener('input', updateColorFromRGB);
    gSlider.addEventListener('input', updateColorFromRGB);
    bSlider.addEventListener('input', updateColorFromRGB);
    
    // Connect eyedropper click handler
    const dropBtn = document.getElementById('camo-eyedropper-btn');
    if (dropBtn) {
      dropBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        toggleEyedropper(!isEyedropperActive);
      });
      dropBtn.addEventListener('click', () => {
        toggleEyedropper(!isEyedropperActive);
      });
    }
  }

  function updateColorFromRGB() {
    const r = parseInt(rSlider.value);
    const g = parseInt(gSlider.value);
    const b = parseInt(bSlider.value);
    
    rVal.textContent = r;
    gVal.textContent = g;
    bVal.textContent = b;
    
    const hex = rgbToHex(r, g, b);
    colorInput.value = hex;
    textDisplay.textContent = `RGB: ${r}, ${g}, ${b}`;
  }


  function applyColorMorph(hex) {
    // If not painting body parts individually, apply to whole body
    if (!localPlayer) return;
    
    bodyColors.head = hex;
    bodyColors.torso = hex;
    bodyColors.arms = hex;
    bodyColors.legs = hex;

    const colorString = `${bodyColors.head},${bodyColors.torso},${bodyColors.arms},${bodyColors.legs}`;
    myCurrentMorph = { type: 'default', color: colorString };
    if (myMorphSwatch) {
      myMorphSwatch.style.backgroundColor = hex;
    }

    // Morph local player model
    const oldModel = localPlayer.getObjectByName('model');
    if (oldModel) localPlayer.remove(oldModel);

    localPlayerModel = buildPlayerModel('default', colorString);
    localPlayerModel.name = 'model';
    localPlayerModel.visible = true; // Always visible in 3rd person chase view
    localPlayer.add(localPlayerModel);

    // Replay custom painting strokes!
    replayPaintStrokes(localPlayerModel, myPaintStrokes);

    // Emit color selection string to server
    if (socket) {
      socket.emit('morph', {
        type: 'default',
        color: colorString
      });
    }
  }

  function rgbToHex(r, g, b) {
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : { r: 255, g: 255, b: 255 };
  }

  // BGM toggle bindings
  const lobbyBgmBtn = document.getElementById('bgm-toggle-btn');
  if (lobbyBgmBtn) {
    lobbyBgmBtn.addEventListener('click', toggleBGM);
  }
  const hudBgmBtn = document.getElementById('hud-bgm-toggle-btn');
  if (hudBgmBtn) {
    hudBgmBtn.addEventListener('click', toggleBGM);
  }
});

function updateHostUI() {
  const selectBox = document.getElementById('game-duration-select');
  const joined = !lobbyView.classList.contains('hidden');
  
  if (myId === hostId) {
    if (joined) {
      if (startGameBtn) startGameBtn.classList.remove('hidden');
      if (readyBtn) readyBtn.classList.add('hidden');
    }
    if (selectBox) selectBox.disabled = false;
  } else {
    if (joined) {
      if (startGameBtn) startGameBtn.classList.add('hidden');
      if (readyBtn) readyBtn.classList.remove('hidden');
    }
    if (selectBox) selectBox.disabled = true;
  }
}

function replayPaintStrokes(model, paintStrokes) {
  if (!paintStrokes || paintStrokes.length === 0) return;
  const star = model.getObjectByName('star_body');
  if (star && star.userData.sCtx) {
    const ctx = star.userData.sCtx;
    let prev = null;
    paintStrokes.forEach(stroke => {
      ctx.fillStyle = stroke.color;
      const targetX = stroke.x * 256;
      const targetY = (1 - stroke.y) * 256;
      
      const rad = stroke.radius || 26;
      if (prev && prev.color === stroke.color) {
        const startX = prev.x * 256;
        const startY = (1 - prev.y) * 256;
        const dx = targetX - startX;
        const dy = targetY - startY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        if (dist < 50) {
          const steps = Math.max(1, Math.floor(dist / 3));
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const px = startX + dx * t;
            const py = startY + dy * t;
            ctx.beginPath();
            ctx.arc(px, py, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.beginPath();
          ctx.arc(targetX, targetY, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.beginPath();
        ctx.arc(targetX, targetY, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      prev = stroke;
    });
    star.userData.starTex.needsUpdate = true;
  }
}

function updateBrushCircleSize() {
  const brushIndicator = document.getElementById('brush-circle');
  if (brushIndicator) {
    let sizePx = 44;
    if (activeBrushSize === 'small') sizePx = 20;
    else if (activeBrushSize === 'large') sizePx = 88;

    brushIndicator.style.width = `${sizePx}px`;
    brushIndicator.style.height = `${sizePx}px`;
  }
}

function showCamoPalette(show) {
  const camoPaletteOverlay = document.getElementById('camo-color-palette');
  const camoTogglePaletteBtn = document.getElementById('camo-toggle-palette-btn');
  if (camoPaletteOverlay) {
    if (show) {
      camoPaletteOverlay.classList.remove('hidden');
      updateBrushCircleSize(); // Set brush preview cursor size on open
      if (camoTogglePaletteBtn) camoTogglePaletteBtn.classList.add('hidden');
    } else {
      camoPaletteOverlay.classList.add('hidden');
      if (camoTogglePaletteBtn) camoTogglePaletteBtn.classList.remove('hidden');

      // 위장 설정을 끄면 브러쉬 모드도 함께 꺼짐 처리 (Request 1!)
      if (isBrushActive) {
        isBrushActive = false;
        if (controls) controls.enabled = true;
        const brushBtn = document.getElementById('camo-brush-btn');
        if (brushBtn) {
          brushBtn.textContent = '🎨 브러쉬 모드 켜기';
          brushBtn.classList.remove('active-eyedropper');
        }
        document.body.style.cursor = 'default';
      }
    }
  }
}



function toggleStickToNearest() {
  if (isDead || !localPlayer || isFreeCam) return; // Sticking disabled in Free Cam
  isLockedInPlace = !isLockedInPlace;
  
  const stickBtn = document.getElementById('touch-stick-btn');
  const pcStickBtn = document.getElementById('pc-stick-btn');
  
  if (isLockedInPlace) {
    let nearestObj = null;
    let minDist = 9999;
    let snapPos = physicsPos.clone();
    const starHalfDepth = 0.01; // Reverted to 0.01 for absolute zero visual gap
    
    // Check nearest prop
    clientPropsData.forEach(prop => {
      const dist = physicsPos.distanceTo(new THREE.Vector3(prop.x, physicsPos.y, prop.z));
      if (dist < minDist) {
        minDist = dist;
        nearestObj = { type: 'prop', data: prop };
      }
    });

    // Check central reactor core (at x: 0, z: 0)
    const distToReactor = physicsPos.distanceTo(new THREE.Vector3(0, physicsPos.y, 0));
    if (distToReactor < 3.5 && distToReactor < minDist) {
      minDist = distToReactor;
      nearestObj = { type: 'reactor' };
    }

    if (nearestObj && nearestObj.type === 'reactor') {
      // Snap to reactor outer boundary (outer ring radius is 1.9, column is 1.6 + activePlayerRadius + starHalfDepth for absolute flush zero-gap)
      const angle = Math.atan2(physicsPos.z, physicsPos.x);
      const currentRadius = physicsPos.y >= 2.0 ? 1.9 : 1.6;
      const activePlayerRadius = baseRadius * 1.0;
      snapPos.x = Math.cos(angle) * (currentRadius + activePlayerRadius + starHalfDepth);
      snapPos.z = Math.sin(angle) * (currentRadius + activePlayerRadius + starHalfDepth);
      
      // Face the reactor center (look from snap point inwards)
      localPlayer.rotation.y = Math.atan2(snapPos.x, snapPos.z);
    } else if (nearestObj && nearestObj.type === 'prop' && minDist < 4.5) {
      const prop = nearestObj.data;
      const px = prop.x;
      const pz = prop.z;
      const activePlayerRadius = baseRadius * 1.0;
      const halfX = (((prop.sx || 0.8) * 1.0) / 2) + activePlayerRadius + starHalfDepth;
      const halfZ = (((prop.sz || 0.8) * 1.0) / 2) + activePlayerRadius + starHalfDepth;
      
      const dx = physicsPos.x - px;
      const dz = physicsPos.z - pz;
      
      if (Math.abs(dx) > Math.abs(dz)) {
        snapPos.x = px + (dx > 0 ? 1 : -1) * halfX;
        snapPos.z = pz;
      } else {
        snapPos.x = px;
        snapPos.z = pz + (dz > 0 ? 1 : -1) * halfZ;
      }
      
      // Look at the stuck object
      localPlayer.rotation.y = Math.atan2(dx, dz);
    } else {
      // Snap flush to nearest boundary wall (Account for dynamic player radius + star half-depth for absolute flush zero-gap)
      const activePlayerRadius = baseRadius * 1.0;
      const snapCoords = [
        [-MAP_BOUNDS + activePlayerRadius + starHalfDepth, physicsPos.z], // West
        [MAP_BOUNDS - activePlayerRadius - starHalfDepth, physicsPos.z],  // East
        [physicsPos.x, -MAP_BOUNDS + activePlayerRadius + starHalfDepth], // North
        [physicsPos.x, MAP_BOUNDS - activePlayerRadius - starHalfDepth]   // South
      ];
      
      let bestWallIdx = 0;
      let minWallDist = 9999;
      snapCoords.forEach((coord, idx) => {
        const dist = physicsPos.distanceTo(new THREE.Vector3(coord[0], physicsPos.y, coord[1]));
        if (dist < minWallDist) {
          minWallDist = dist;
          bestWallIdx = idx;
        }
      });
      snapPos.x = snapCoords[bestWallIdx][0];
      snapPos.z = snapCoords[bestWallIdx][1];
      
      // Face the wall flush
      if (bestWallIdx === 0) localPlayer.rotation.y = -Math.PI / 2;
      if (bestWallIdx === 1) localPlayer.rotation.y = Math.PI / 2;
      if (bestWallIdx === 2) localPlayer.rotation.y = Math.PI;
      if (bestWallIdx === 3) localPlayer.rotation.y = 0;
    }
    
    // Coordinate validity check!
    if (snapPos && !isNaN(snapPos.x) && !isNaN(snapPos.y) && !isNaN(snapPos.z) && isFinite(snapPos.x) && isFinite(snapPos.y) && isFinite(snapPos.z)) {
      physicsPos.copy(snapPos);
      localPlayer.position.copy(snapPos);
    }
    
    if (stickBtn) {
      stickBtn.classList.add('active-touch-stick');
      stickBtn.textContent = '고정풀기';
    }
    if (pcStickBtn) {
      pcStickBtn.classList.add('active-state');
      pcStickBtn.textContent = '⚓ 고정풀기';
    }
    addChatMessage('SYSTEM', '📍 사물/벽면에 고정되었습니다! 브러쉬로 물감을 칠하세요.', '#00f0ff');
  } else {
    // Reset camera yaw to align back behind the player upon detaching
    pitchObject.rotation.y = 0;
    
    if (stickBtn) {
      stickBtn.classList.remove('active-touch-stick');
      stickBtn.textContent = '밀착고정';
    }
    if (pcStickBtn) {
      pcStickBtn.classList.remove('active-state');
      pcStickBtn.textContent = '⚓ 밀착고정';
    }
    addChatMessage('SYSTEM', '🔓 밀착 고정이 해제되어 자유 이동할 수 있습니다.', '#39ff14');
  }
}

function updateScoreboardUI(scoreData) {
  const panel = document.getElementById('scoreboard-panel');
  const list = document.getElementById('scoreboard-list');
  if (!panel || !list) return;

  if (gameState === 'PLAYING') {
    panel.classList.remove('hidden');
  } else {
    panel.classList.add('hidden');
    return;
  }

  // 카멜레온만 필터링
  const chameleons = scoreData.filter(p => p.role === 'CHAMELEON');
  
  // 개수 배칭
  const countSpan = document.getElementById('scoreboard-count');
  if (countSpan) countSpan.textContent = chameleons.length;

  // 내림차순 정렬
  chameleons.sort((a, b) => (b.score || 0) - (a.score || 0));

  list.innerHTML = '';
  chameleons.forEach((player, idx) => {
    const rank = idx + 1;
    const item = document.createElement('div');
    item.className = 'scoreboard-item';
    if (player.id === myId) {
      item.classList.add('is-me');
    }
    
    item.innerHTML = `
      <span class="scoreboard-item-rank">#${rank}</span>
      <span class="scoreboard-item-name">${player.nickname}</span>
      <span class="scoreboard-item-score">${player.score || 0}</span>
    `;
    list.appendChild(item);
  });
}

// Sound effect synthesis helpers using Web Audio API
function getAudioContext() {
  if (audioListener && audioListener.context) {
    return audioListener.context;
  }
  return THREE.AudioContext.getContext();
}

function playPewSound() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(800, now);
  osc.frequency.exponentialRampToValueAtTime(150, now + 0.15);

  gain.gain.setValueAtTime(0.2, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.15);
}

function playTingSound() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  const now = ctx.currentTime;
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();

  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(2000, now);
  
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(3200, now);

  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

  osc1.connect(gain);
  osc2.connect(gain);
  gain.connect(ctx.destination);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + 0.12);
  osc2.stop(now + 0.12);
}

function playQuackSound() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(450, now);
  osc.frequency.quadraticRampToValueAtTime(850, now + 0.07);
  osc.frequency.exponentialRampToValueAtTime(350, now + 0.22);

  gain.gain.setValueAtTime(0.3, now);
  gain.gain.linearRampToValueAtTime(0.3, now + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.22);
}

function playGhostLaughSound() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  const now = ctx.currentTime;
  const notes = [220, 260, 310, 360, 420];
  const duration = 0.08;
  const interval = 0.11;

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = now + idx * interval;

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.linearRampToValueAtTime(freq + 40, t + duration);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 1.5, t);

    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.005, t + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t);
    osc.stop(t + duration + 0.02);
  });
}

let winSirenInterval = null;
function startWinSiren() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  stopWinSiren();
  let count = 0;
  
  const playSirenBeep = () => {
    if (count > 16) {
      stopWinSiren();
      return;
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    const startFreq = count % 2 === 0 ? 550 : 880;
    const endFreq = count % 2 === 0 ? 880 : 550;
    
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.linearRampToValueAtTime(endFreq, now + 0.45);
    
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.45);
    count++;
  };
  
  playSirenBeep();
  winSirenInterval = setInterval(playSirenBeep, 500);
}

function stopWinSiren() {
  if (winSirenInterval) {
    clearInterval(winSirenInterval);
    winSirenInterval = null;
  }
}

function playVuvuzelaSound() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  const now = ctx.currentTime;
  const freqs = [185, 220, 277, 370];
  
  freqs.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.linearRampToValueAtTime(freq + (idx === 0 ? 3 : -3), now + 3.0);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 3, now);
    
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.1);
    gain.gain.linearRampToValueAtTime(0.06, now + 2.5);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 3.0);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 3.0);
  });
}

function playHeartbeatSound() {
  const ctx = getAudioContext();
  if (!ctx || ctx.state === 'suspended') return;

  const now = ctx.currentTime;
  
  const osc1 = ctx.createOscillator();
  const gain1 = ctx.createGain();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(55, now);
  gain1.gain.setValueAtTime(0, now);
  gain1.gain.linearRampToValueAtTime(0.35, now + 0.03);
  gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
  osc1.connect(gain1);
  gain1.connect(ctx.destination);
  osc1.start(now);
  osc1.stop(now + 0.15);

  const osc2 = ctx.createOscillator();
  const gain2 = ctx.createGain();
  const delay = 0.14;
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(50, now + delay);
  gain2.gain.setValueAtTime(0, now + delay);
  gain2.gain.linearRampToValueAtTime(0.28, now + delay + 0.03);
  gain2.gain.exponentialRampToValueAtTime(0.01, now + delay + 0.15);
  osc2.connect(gain2);
  gain2.connect(ctx.destination);
  osc2.start(now + delay);
  osc2.stop(now + delay + 0.2);
}

function play3DTaunt(playerId, tx, ty, tz) {
  if (!audioListener) return;
  if (myRole !== 'HUNTER') return;
  
  const ctx = audioListener.context;
  if (!ctx) return;
  
  const posAudio = new THREE.PositionalAudio(audioListener);
  posAudio.setRefDistance(2.0); // Better near distance spatial panning (Request 4!)
  posAudio.setMaxDistance(50.0);
  posAudio.setRolloffFactor(1.0); // Standard linear rolloff to propagate further (Request 4!)
  posAudio.setDistanceModel('inverse');
  if (posAudio.panner) {
    posAudio.panner.panningModel = 'HRTF';
  }
  
  const soundSource = new THREE.Object3D();
  soundSource.position.set(tx, ty, tz);
  scene.add(soundSource);
  soundSource.add(posAudio);
  soundSource.updateMatrixWorld(true);

  // 3D 도발 링 비활성화됨 (붉은 이펙트 제거)
  
  let hash = 0;
  for (let i = 0; i < playerId.length; i++) {
    hash = playerId.charCodeAt(i) + ((hash << 5) - hash);
  }
  const soundType = Math.abs(hash) % 2; // 0 or 1 for Squeak / Teasing sound
  
  const duration = soundType === 0 ? 0.4 : 0.55;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.connect(gain);
  posAudio.setNodeSource(gain);
  
  const now = ctx.currentTime;
  
  if (soundType === 0) {
    // 1. 삑삑이 장난감 소리 (Squeaky Toy Sound)
    osc.type = 'triangle';
    gain.gain.setValueAtTime(0, now);
    
    osc.frequency.setValueAtTime(1800, now);
    osc.frequency.exponentialRampToValueAtTime(2400, now + 0.08);
    gain.gain.linearRampToValueAtTime(0.8, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    
    const delay = 0.18;
    osc.frequency.setValueAtTime(2200, now + delay);
    osc.frequency.exponentialRampToValueAtTime(1500, now + delay + 0.1);
    gain.gain.setValueAtTime(0, now + delay);
    gain.gain.linearRampToValueAtTime(0.8, now + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  } else {
    // 2. 얄미운 메롱 소리 (Teasing Raspberry Sound)
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    for (let i = 0; i < 10; i++) {
      const t = now + (i * 0.05);
      osc.frequency.setValueAtTime(i % 2 === 0 ? 120 : 180, t);
    }
    osc.frequency.exponentialRampToValueAtTime(60, now + duration);
    
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.7, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  }
  
  osc.start(now);
  osc.stop(now + duration);
  
  setTimeout(() => {
    osc.disconnect();
    gain.disconnect();
    scene.remove(soundSource);
  }, (duration + 0.5) * 1000);
}

// 명화 액자용 2D Canvas 텍스처 생성기 (유명 화가의 대표 기믹을 Procedural 드로잉)
function createFamousPaintingTexture(painter) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384; // 4:3 landscape ratio
  const ctx = canvas.getContext('2d');

  if (painter === 'gogh') {
    // 반 고흐 - 별이 빛나는 밤 (The Starry Night)
    ctx.fillStyle = '#0d47a1'; ctx.fillRect(0, 0, 512, 384);
    // 소용돌이 구름
    ctx.strokeStyle = '#1e88e5'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(256, 192, 100, 0, Math.PI * 1.6); ctx.stroke();
    ctx.strokeStyle = '#90caf9'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(256, 192, 70, Math.PI * 0.4, Math.PI * 1.9); ctx.stroke();
    // 달과 별들
    ctx.fillStyle = '#fdd835';
    ctx.beginPath(); ctx.arc(400, 100, 30, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = '#ffeb3b';
    ctx.beginPath(); ctx.arc(100, 100, 18, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(150, 240, 14, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(320, 280, 22, 0, Math.PI*2); ctx.fill();
    // 고흐 특유의 짧은 임파스토 터치 연출
    ctx.strokeStyle = '#ffeb3b'; ctx.lineWidth = 3;
    for (let i = 0; i < 50; i++) {
      const rx = Math.random() * 512;
      const ry = Math.random() * 384;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + 15, ry + (Math.random() * 6 - 3)); ctx.stroke();
    }
  } else if (painter === 'munch') {
    // 뭉크 - 절규 (The Scream)
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#e65100'); grad.addColorStop(0.35, '#f57c00');
    grad.addColorStop(0.65, '#1a237e'); grad.addColorStop(1.0, '#0d47a1');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 384);
    // 물길 곡선
    ctx.strokeStyle = '#3e2723'; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(0, 300); ctx.bezierCurveTo(150, 220, 320, 380, 512, 300); ctx.stroke();
    // 고뇌하는 인간 실루엣
    ctx.fillStyle = '#efebe9';
    ctx.beginPath(); ctx.ellipse(256, 230, 25, 40, 0, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = '#efebe9'; ctx.lineWidth = 12; // 두 뺨을 감싸는 팔
    ctx.beginPath(); ctx.moveTo(220, 290); ctx.lineTo(235, 240); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(292, 290); ctx.lineTo(277, 240); ctx.stroke();
    // 검은 해골 눈구멍과 입
    ctx.fillStyle = '#000000';
    ctx.beginPath(); ctx.arc(245, 220, 6, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(267, 220, 6, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(256, 248, 8, 14, 0, 0, Math.PI*2); ctx.fill();
  } else if (painter === 'mondrian') {
    // 몬드리안 - 빨강, 파랑, 노랑의 구성 (Composition)
    ctx.fillStyle = '#f5f5f5'; ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = '#b71c1c'; ctx.fillRect(0, 0, 280, 220); // 대형 레드 사각
    ctx.fillStyle = '#0d47a1'; ctx.fillRect(320, 260, 192, 124); // 블루 사각
    ctx.fillStyle = '#ffeb3b'; ctx.fillRect(0, 280, 90, 104); // 옐로우 사각
    // 몬드리안의 검은 격자 선들
    ctx.strokeStyle = '#212121'; ctx.lineWidth = 16;
    ctx.strokeRect(0, 0, 512, 384);
    ctx.beginPath(); ctx.moveTo(280, 0); ctx.lineTo(280, 384); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(320, 0); ctx.lineTo(320, 384); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 220); ctx.lineTo(512, 220); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 260); ctx.lineTo(512, 260); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 280); ctx.lineTo(512, 280); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(90, 220); ctx.lineTo(90, 384); ctx.stroke();
  } else if (painter === 'monet') {
    // 모네 - 수련 (Water Lilies)
    const grad = ctx.createRadialGradient(256, 192, 10, 256, 192, 280);
    grad.addColorStop(0, '#4db6ac'); grad.addColorStop(0.5, '#a1887f'); grad.addColorStop(1, '#80deea');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 384);
    // 잎사귀 둥둥
    ctx.fillStyle = '#33691e';
    for (let i = 0; i < 20; i++) {
      const rx = 40 + i * 23;
      const ry = 60 + (i % 4) * 70;
      ctx.beginPath(); ctx.ellipse(rx, ry, 28, 10, Math.PI / 12, 0, Math.PI * 2); ctx.fill();
    }
    // 화사한 수련 꽃망울
    ctx.fillStyle = '#f48fb1';
    for (let i = 0; i < 15; i++) {
      const rx = 60 + i * 30;
      const ry = 80 + (i % 3) * 90;
      ctx.beginPath(); ctx.ellipse(rx, ry, 12, 6, -Math.PI / 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8bbd0';
      ctx.beginPath(); ctx.ellipse(rx - 2, ry - 1, 6, 3, -Math.PI / 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f48fb1';
    }
  } else if (painter === 'klimt') {
    // 클림트 - 키스 (The Kiss)
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = '#ffb300'; ctx.fillRect(80, 60, 352, 264);
    // 골드 소용돌이 문양 및 장식성 도형들
    ctx.fillStyle = '#9c27b0';
    for (let i = 0; i < 30; i++) {
      const rx = 100 + (i % 8) * 40;
      const ry = 80 + Math.floor(i / 8) * 60;
      ctx.fillRect(rx, ry, 18, 18);
    }
    ctx.fillStyle = '#00b0ff';
    for (let i = 0; i < 30; i++) {
      const rx = 120 + (i % 8) * 40;
      const ry = 100 + Math.floor(i / 8) * 60;
      ctx.beginPath(); ctx.arc(rx, ry, 8, 0, Math.PI * 2); ctx.fill();
    }
    // 에메랄드 그린 모자이크 테두리
    ctx.strokeStyle = '#00e676'; ctx.lineWidth = 8;
    ctx.strokeRect(84, 64, 344, 256);
  } else {
    // 레오나르도 다 빈치 - 모나리자 (Mona Lisa)
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#1b5e20'); grad.addColorStop(0.6, '#3e2723'); grad.addColorStop(1.0, '#111111');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 384);
    // 모나리자의 은은한 피부 톤온톤 셰이프
    ctx.fillStyle = '#ffe082';
    ctx.beginPath(); ctx.arc(256, 120, 45, 0, Math.PI*2); ctx.fill();
    // 이목구비 음영
    ctx.fillStyle = '#ffb300';
    ctx.beginPath(); ctx.ellipse(256, 130, 20, 10, 0, 0, Math.PI*2); ctx.fill();
    // 검은 베일과 의복
    ctx.fillStyle = '#212121';
    ctx.beginPath(); ctx.moveTo(180, 384); ctx.lineTo(256, 200); ctx.lineTo(332, 384); ctx.fill();
    // 은은한 스푸마토 그라데이션 광배 필터
    const glow = ctx.createRadialGradient(256, 192, 10, 256, 192, 200);
    glow.addColorStop(0, 'rgba(255, 235, 59, 0.15)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, 512, 384);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

// 휑한 벽을 장식할 대형 유명 명화 액자 6개 스폰 팩토리
function createFamousPaintings() {
  const frameGeo = new THREE.BoxGeometry(4.7, 3.7, 0.15);
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x5d4037, // 중후한 다크 브라운 마호가니 원목 프레임
    roughness: 0.6,
    metalness: 0.2
  });

  const canvasGeo = new THREE.PlaneGeometry(4.5, 3.5);
  
  const painters = ['gogh', 'munch', 'mondrian', 'monet', 'klimt', 'davinci'];
  
  // 6개 액자의 벽면 부착 좌표 구성 (MAP_BOUNDS=30, 높이 y=4.0m)
  const paintingSpawns = [
    { x: -12.0, y: 4.0, z: MAP_BOUNDS - 0.08, rotY: Math.PI, painter: painters[0] }, // 남벽 좌
    { x: 12.0, y: 4.0, z: MAP_BOUNDS - 0.08, rotY: Math.PI, painter: painters[1] },  // 남벽 우
    { x: 0, y: 4.0, z: MAP_BOUNDS - 0.08, rotY: Math.PI, painter: painters[2] },     // 남벽 중앙
    { x: MAP_BOUNDS - 0.08, y: 4.0, z: -12.0, rotY: -Math.PI / 2, painter: painters[3] }, // 동벽 북부
    { x: MAP_BOUNDS - 0.08, y: 4.0, z: 12.0, rotY: -Math.PI / 2, painter: painters[4] },  // 동벽 남부
    { x: -MAP_BOUNDS + 0.08, y: 4.0, z: 0, rotY: Math.PI / 2, painter: painters[5] }    // 서벽 중앙
  ];

  paintingSpawns.forEach(spawn => {
    const artGroup = new THREE.Group();
    
    // 1. Wood Frame Mesh
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    artGroup.add(frameMesh);
    
    // 2. Painting Canvas Mesh
    const artTex = createFamousPaintingTexture(spawn.painter);
    const artMat = new THREE.MeshBasicMaterial({
      map: artTex,
      side: THREE.DoubleSide
    });
    const canvasMesh = new THREE.Mesh(canvasGeo, artMat);
    canvasMesh.position.z = 0.08; // frame 겉표면에 딱 오도록
    artGroup.add(canvasMesh);
    
    // Set position and rotation on the wall
    artGroup.position.set(spawn.x, spawn.y, spawn.z);
    artGroup.rotation.y = spawn.rotY;
    scene.add(artGroup);
  });
}





