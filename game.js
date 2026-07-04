/**
 * Meccha Chameleon 3D Multiplayer Client - Stylized 3D Spaceship Interior
 */

// Core Networking
let socket = null;
let myId = null;
let myRole = 'LOBBY'; 
let isDead = false;
let myNickname = 'Astronaut';
let preferredRole = 'CHAMELEON'; 

// Game configuration
const GRID_SIZE = 18;
const TILE_SIZE = 4;
const MAP_BOUNDS = (GRID_SIZE * TILE_SIZE) / 2;

// Three.js Core
let scene, camera, renderer;
let propsList = []; 
let remotePlayers = {}; 
let localPlayer = null; 
let localPlayerModel = null; 
let localGun = null; 

// First-Person Control Objects
let pitchObject = new THREE.Object3D(); 
pitchObject.rotation.order = 'YXZ'; // Yaw-Pitch rotation order to prevent diagonal rolling
let isPointerLocked = false;
let isTouchDevice = false;

// Gravity direction
let gravityDir = 1; 
let cameraRoll = 0; 
let gravityPads = []; 
let exposedWires = []; 
let vents = []; 

// Interactive landmark items for animations
let reactorCoreMesh;
let hologramScreenMesh;
let saturnPlanet;
let spaceNebulaMesh;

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

// Player Keyboard inputs
let keysPressed = {};
let isCrouched = false;
let isLyingDown = false; // Lying Down state
let isClimbing = false;
let isMouseDown = false;
let lastMousePos = { x: 0, y: 0 };
let isEyedropperActive = false;
let isBrushActive = false; // Brush Mode state
let lastPaintUV = null; // Track coordinates for brush path interpolation
let myPaintStrokes = []; // Track local player's custom painting strokes
let isDescending = false; // Descending flight state
let lastRemotePaintUV = {}; // Track coordinates for remote player brush interpolation
let isLockedInPlace = false; // Stick/Anchor status
let isFreeCam = false; // Free spec camera mode state
let bodyColors = {
  head: '#ffffff',
  torso: '#ffffff',
  arms: '#ffffff',
  legs: '#ffffff'
};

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
const touchStickBtn = document.getElementById('touch-stick-btn');
const touchCrouchBtn = document.getElementById('touch-crouch-btn');
const touchClimbBtn = document.getElementById('touch-climb-btn');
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

function init() {
  isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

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

  // 3. Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvasContainer.appendChild(renderer.domElement);

  // 4. Bright, Soft Stylized Lighting (High ambient, low contrast shadows)
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.88); // Raised ambient for cartoon visibility
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 0.8); 
  dirLight.position.set(10, 45, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  scene.add(dirLight);

  const hemiLight = new THREE.HemisphereLight(0xe3f2fd, 0x11121c, 0.48);
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  // 5. Draw Spaceship environment & Landmarks
  createSpaceshipEnvironment();

  // 6. Bind Listeners
  window.addEventListener('resize', onWindowResize);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', (e) => { 
    keysPressed[e.code] = false; 
    if (e.code === 'Space') {
      isClimbing = false;
    }
    if (e.code === 'KeyC') {
      isDescending = false;
    }
  });
  
  canvasContainer.addEventListener('mousedown', onCanvasMouseDown);
  window.addEventListener('mousemove', onCanvasMouseMove);
  window.addEventListener('mouseup', onCanvasMouseUp);
  
  // Hunter FPS events
  canvasContainer.addEventListener('click', requestPointerLock);
  document.addEventListener('pointerlockchange', onPointerLockChange);
  document.addEventListener('mousemove', onMouseMoveFPS);

  setupTouchControls();

  roleHiderBtn.addEventListener('click', () => {
    preferredRole = 'CHAMELEON';
    roleHiderBtn.classList.add('active-hider');
    roleHunterBtn.classList.remove('active-hunter');
    if (socket) {
      socket.emit('select_role', { preferredRole: 'CHAMELEON' });
    }
  });
  roleHunterBtn.addEventListener('click', () => {
    preferredRole = 'HUNTER';
    roleHunterBtn.classList.add('active-hunter');
    roleHiderBtn.classList.remove('active-hider');
    if (socket) {
      socket.emit('select_role', { preferredRole: 'HUNTER' });
    }
  });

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
function createSpaceshipEnvironment() {
  // 1. Metal Grating Floor
  const floorGeo = new THREE.BoxGeometry(GRID_SIZE * TILE_SIZE, 0.5, GRID_SIZE * TILE_SIZE);
  texFloorColor.repeat.set(16, 16);
  const floorMat = new THREE.MeshStandardMaterial({
    map: texFloorColor,
    roughness: 0.5,
    metalness: 0.65
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.25;
  floor.receiveShadow = true;
  scene.add(floor);

  // Ceilings (Steel grating texture)
  const ceilGeo = new THREE.BoxGeometry(GRID_SIZE * TILE_SIZE, 0.5, GRID_SIZE * TILE_SIZE);
  const ceiling = new THREE.Mesh(ceilGeo, floorMat);
  ceiling.position.y = 8.25; 
  scene.add(ceiling);

  // 2. Structural Girders / H-Beams with Bolt Highlights
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x37474f, metalness: 0.8, roughness: 0.3 });
  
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
  texWallColor.repeat.set(16, 2);
  const wallMat = new THREE.MeshStandardMaterial({
    map: texWallColor,
    metalness: 0.5,
    roughness: 0.35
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
  // scene.add(observationWindow);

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

  // 4. Industrial Piping harness lines with Wall Brackets
  const pipeMatOrange = new THREE.MeshStandardMaterial({ color: 0xe65100, metalness: 0.7, roughness: 0.2 }); 
  const pipeMatWhite = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, metalness: 0.7, roughness: 0.2 });
  const pipeGeo = new THREE.CylinderGeometry(0.12, 0.12, GRID_SIZE * TILE_SIZE, 12);
  
  const pipeW1 = new THREE.Mesh(pipeGeo, pipeMatOrange);
  pipeW1.rotation.x = Math.PI / 2;
  pipeW1.position.set(-MAP_BOUNDS + 0.6, 6.0, 0);
  scene.add(pipeW1);

  const pipeW2 = new THREE.Mesh(pipeGeo, pipeMatWhite);
  pipeW2.rotation.x = Math.PI / 2;
  pipeW2.position.set(-MAP_BOUNDS + 0.76, 6.2, 0);
  scene.add(pipeW2);

  // Wall Piping Harness Clamps
  const bracketGeo = new THREE.BoxGeometry(0.3, 0.3, 0.6);
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x212121 });
  for (let z = -MAP_BOUNDS + 10; z < MAP_BOUNDS; z += 12) {
    const bracket = new THREE.Mesh(bracketGeo, bracketMat);
    bracket.position.set(-MAP_BOUNDS + 0.65, 6.1, z);
    scene.add(bracket);
  }

  // 5. Space visuals outside window
  spaceNebulaMesh = new THREE.Mesh(
    new THREE.SphereGeometry(100, 32, 32),
    new THREE.MeshBasicMaterial({ map: texSpace, side: THREE.BackSide, transparent: true, opacity: 0.85 })
  );
  spaceNebulaMesh.position.set(0, 0, -MAP_BOUNDS - 40);
  // scene.add(spaceNebulaMesh);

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
  // scene.add(saturnPlanet);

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
  bedGroup.position.set(-MAP_BOUNDS + 5.6, 0, MAP_BOUNDS - 14.0);
  bedGroup.scale.set(1.4, 1.15, 1.4);
  scene.add(bedGroup);

  const hugeFrame = new THREE.Mesh(
    new THREE.BoxGeometry(4.0, 3.0, 0.15),
    new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 })
  );
  hugeFrame.position.set(-MAP_BOUNDS + 8.5, 4.0, MAP_BOUNDS - 0.9);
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
  bigArt.position.set(-MAP_BOUNDS + 8.5, 4.0, MAP_BOUNDS - 0.81);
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
  scene.add(capsuleGroup);

  // Large Whiteboard / Research Chart Board
  const whiteboard = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.5, 0.12), new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.9 }));
  whiteboard.position.set(MAP_BOUNDS - 12.6, 4.025, -MAP_BOUNDS + 1.26);
  whiteboard.scale.set(1.4, 1.15, 1.4);
  scene.add(whiteboard);
  const boardContent = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.3), new THREE.MeshBasicMaterial({ color: 0x1a237e, transparent: true, opacity: 0.85 }));
  boardContent.position.set(MAP_BOUNDS - 12.6, 4.025, -MAP_BOUNDS + 1.36);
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
}

// Build spaceship props (Detailed high-quality 3D sci-fi models)
function buildProps(propsData) {
  clientPropsData = propsData; // Sync colliders data with visual models
  propsList.forEach(p => scene.remove(p));
  propsList = [];

  const cabinetFrameMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, metalness: 0.8, roughness: 0.3 });
  const latchMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.9, roughness: 0.1 });
  const warningYellow = new THREE.MeshStandardMaterial({ color: 0xfbc02d, roughness: 0.4 });
  const digitalNeon = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  const softBedsheet = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.9 });
  const dangerRed = new THREE.MeshStandardMaterial({ color: 0xff3333, roughness: 0.4 });
  const hazardousYellow = new THREE.MeshStandardMaterial({ color: 0xffd54f, roughness: 0.5 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x80deea, transparent: true, opacity: 0.25, transmission: 0.9, roughness: 0.1 });

  propsData.forEach((prop) => {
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
      
      bladeGroup.position.z = 0.02;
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

    propGroup.position.set(prop.x, prop.y * 1.15, prop.z);
    propGroup.scale.set(1.4, 1.15, 1.4);
    propGroup.rotation.y = prop.rotationY;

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

    propGroup.userData = {
      propId: prop.id,
      name: prop.name,
      type: prop.type,
      color: prop.color
    };

    scene.add(propGroup);
    propsList.push(propGroup);
  });
}

// Get exact 3D dimensions and collision radius of the morph type
function getMorphSize(type) {
  let sx = 0.8, sy = 1.2, sz = 0.8;
  
  if (type === 'default' || !type) {
    return { sx: 0.8, sy: 1.3, sz: 0.8, radius: 0.45 };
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
  
  const parts = colorHex.split(',');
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

  const starMat = new THREE.MeshStandardMaterial({
    map: starTex,
    roughness: 0.35,
    metalness: 0.05,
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
        const preferredRoleText = player.preferredRole === 'HUNTER' ? ' 술래' : ' 위장';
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
      
      const oldModel = remote.getObjectByName('model');
      if (oldModel) remote.remove(oldModel);

      const newModel = buildPlayerModel(data.type, data.color);
      newModel.name = 'model';
      remote.add(newModel);

      // Replay custom painting strokes!
      if (data.paintStrokes) {
        replayPaintStrokes(newModel, data.paintStrokes);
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
                ctx.arc(px, py, 26, 0, Math.PI * 2);
                ctx.fill();
              }
            } else {
              ctx.beginPath();
              ctx.arc(targetX, targetY, 26, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            ctx.beginPath();
            ctx.arc(targetX, targetY, 26, 0, Math.PI * 2);
            ctx.fill();
          }
          
          lastRemotePaintUV[data.id] = { x: data.x, y: data.y };
          star.userData.starTex.needsUpdate = true;
        }
      }
    }
  });

  socket.on('round_started', (data) => {
    gameState = 'PLAYING';
    const myData = data.players[myId];
    myRole = myData.role;
    isDead = false;
    hunterHp = 100;
    gravityDir = data.gravityDirection || 1;

    // Turn off brush mode if active on round start
    if (isBrushActive) {
      isBrushActive = false;
      const brushBtn = document.getElementById('camo-brush-btn');
      if (brushBtn) {
        brushBtn.textContent = '🎨 브러쉬 모드 켜기';
        brushBtn.classList.remove('active-eyedropper');
      }
      document.body.style.cursor = 'default';
    }

    myPaintStrokes = []; // Reset local paint strokes on new round
    myCurrentMorph = { type: 'default', color: '#ffffff' };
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
    mobileControls.classList.remove('hidden');

    myRoleVal.textContent = myRole;
    
    const camoPaletteOverlay = document.getElementById('camo-color-palette');
    isLockedInPlace = false; // Reset lock
    
    if (myRole === 'HUNTER') {
      if (myRoleVal) myRoleVal.style.color = '#ff3131';
      if (crosshair) crosshair.classList.remove('hidden');
      if (hunterHud) hunterHud.classList.remove('hidden');
      if (camoHud) camoHud.classList.add('hidden');
      if (touchShootBtn) touchShootBtn.classList.remove('hidden');
      if (touchMorphBtn) touchMorphBtn.classList.add('hidden');
      if (touchStickBtn) touchStickBtn.classList.add('hidden');
      const camoTogglePaletteBtn = document.getElementById('camo-toggle-palette-btn');
      if (camoPaletteOverlay) camoPaletteOverlay.classList.add('hidden');
      if (camoTogglePaletteBtn) camoTogglePaletteBtn.classList.add('hidden');
      
      const camoLieBtn = document.getElementById('camo-lie-btn');
      if (camoLieBtn) camoLieBtn.classList.add('hidden');
      updatePCCamoPanelVisibility();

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
      
      const camoLieBtn = document.getElementById('camo-lie-btn');
      if (camoLieBtn) {
        camoLieBtn.classList.remove('hidden');
        camoLieBtn.classList.remove('active-lie');
        camoLieBtn.textContent = '🛏️ 캐릭터 눕히기';
      }

      setTimeout(() => { showCamoPalette(true); }, 50);
      updatePCCamoPanelVisibility();
      
      // Force exit pointer lock for Chameleon (Hider) to use paintbrush
      if (!isTouchDevice) {
        document.exitPointerLock();
      }
    }

    if (!isTouchDevice && myRole === 'HUNTER') {
      requestPointerLock();
    }
  });

  socket.on('timer_update', (time) => {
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
  });

  socket.on('player_eliminated', (data) => {
    const isMe = data.targetId === myId;
    let pos = new THREE.Vector3();

    if (isMe && localPlayer) {
      pos.copy(localPlayer.position);
      isDead = true;
      
      const oldModel = localPlayer.getObjectByName('model');
      if (oldModel) localPlayer.remove(oldModel);

      const ghost = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), ghostMaterial);
      ghost.name = 'model';
      localPlayer.add(ghost);
      
      if (!isTouchDevice) {
        document.exitPointerLock();
      }
      mobileControls.classList.add('hidden');
    } else if (remotePlayers[data.targetId]) {
      pos.copy(remotePlayers[data.targetId].position);
      scene.remove(remotePlayers[data.targetId]);
      delete remotePlayers[data.targetId];
    }
    createExplosion(pos, 0xff3131, 30);
  });

  socket.on('chat_message', (data) => {
    addChatMessage(data.sender, data.text, data.color);
  });

  socket.on('round_ended', (data) => {
    gameState = 'LOBBY';
    // hud.classList.add('hidden');
    crosshair.classList.add('hidden');
    mobileControls.classList.add('hidden');
    gameoverScreen.classList.remove('hidden');

    if (isBrushActive) {
      isBrushActive = false;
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
    } else {
      gameoverTitle.textContent = 'CHAMELEONS WIN';
      gameoverTitle.className = 'logo-text text-neon-blue';
    }
    gameoverReason.textContent = data.reason;

    if (localPlayer) {
      scene.remove(localPlayer);
      localPlayer = null;
    }
    Object.keys(remotePlayers).forEach(id => {
      scene.remove(remotePlayers[id]);
    });
    remotePlayers = {};

    document.getElementById('camo-color-palette').classList.add('hidden');
    const camoLieBtn = document.getElementById('camo-lie-btn');
    if (camoLieBtn) camoLieBtn.classList.add('hidden');
    updatePCCamoPanelVisibility();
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
  localPlayer.position.set(data.x, data.y, data.z);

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

function spawnRemotePlayer(data) {
  if (remotePlayers[data.id]) scene.remove(remotePlayers[data.id]);

  const group = new THREE.Group();
  group.position.set(data.x, data.y, data.z);
  group.rotation.y = data.rotationY;

  group.userData = {
    role: data.role,
    morphType: data.morphType,
    lastPos: group.position.clone()
  };

  const model = buildPlayerModel(data.morphType, data.morphColor);
  model.name = 'model';
  group.add(model);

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
  updatePCCamoPanelVisibility();
}

// 7. Interactive 3D Canvas Click & Drag Look Around Logic
let startClickPos = { x: 0, y: 0 };
let hasDragged = false;

function onCanvasMouseDown(e) {
  if (gameState !== 'PLAYING' || isDead) return;
  isMouseDown = true;
  hasDragged = false;
  startClickPos = { x: e.clientX, y: e.clientY };
  lastMousePos = { x: e.clientX, y: e.clientY };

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
  if (!isMouseDown || gameState !== 'PLAYING' || isDead) return;
  
  const dx = e.clientX - lastMousePos.x;
  const dy = e.clientY - lastMousePos.y;
  
  if (Math.abs(e.clientX - startClickPos.x) > 4 || Math.abs(e.clientY - startClickPos.y) > 4) {
    hasDragged = true;
  }
  
  if (!isBrushActive) {
    if (isFreeCam) {
      // In Free Cam, rotate camera only (localPlayer remains 100% frozen)
      pitchObject.rotation.y -= dx * 0.005;
      pitchObject.rotation.x -= dy * 0.005;
      pitchObject.rotation.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, pitchObject.rotation.x));
    } else if (isLockedInPlace) {
      // Stuck to wall: Rotate camera yaw/pitch only, keep player's body rotation completely frozen!
      pitchObject.rotation.y -= dx * 0.005;
      pitchObject.rotation.x -= dy * 0.005;
      pitchObject.rotation.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, pitchObject.rotation.x));
    } else {
      // Camera and player yaw are always aligned (stuck or not)
      pitchObject.rotation.y = 0; // force local camera yaw to 0
      localPlayer.rotation.y -= dx * 0.005;
      pitchObject.rotation.x -= dy * 0.005; // vertical pitch
      pitchObject.rotation.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, pitchObject.rotation.x));
    }
  } else {
    // BRUSH ACTIVE: Move circle indicator and paint continuous rub strokes!
    const brushIndicator = document.getElementById('brush-circle');
    if (brushIndicator) {
      if (isMouseDown) {
        brushIndicator.classList.remove('hidden');
        brushIndicator.style.left = `${e.clientX}px`;
        brushIndicator.style.top = `${e.clientY}px`;
      } else {
        brushIndicator.classList.add('hidden');
      }
    }
    if (isMouseDown) {
      triggerChameleonClickAction(e.clientX, e.clientY);
    }
  }
  
  lastMousePos = { x: e.clientX, y: e.clientY };
}

function onCanvasMouseUp(e) {
  if (!isMouseDown) return;
  isMouseDown = false;
  
  // Reset painting interpolation coordinates
  lastPaintUV = null;
  
  const brushIndicator = document.getElementById('brush-circle');
  if (brushIndicator) {
    brushIndicator.classList.add('hidden');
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
    mouse.x = (clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(clientY / window.innerHeight) * 2 + 1;
    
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
                ctx.arc(px, py, 26, 0, Math.PI * 2); // 26px radius brush
                ctx.fill();
              }
            } else {
              // Direct click single spot paint
              ctx.beginPath();
              ctx.arc(targetX, targetY, 26, 0, Math.PI * 2);
              ctx.fill();
            }
            
            // Update last paint trace
            lastPaintUV = { x: uv.x, y: uv.y, mesh: mesh };
            mesh.userData.starTex.needsUpdate = true;
            myPaintStrokes.push({ x: uv.x, y: uv.y, color: activeColor });
            
            // Emit coordinates to other players
            if (socket) {
              socket.emit('paint_stroke', {
                x: uv.x,
                y: uv.y,
                color: activeColor
              });
            }
          }
        }
      } else {
        // If mouse moved outside the star, break the continuous line bridge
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
    aimBlocker.classList.add('hidden');
  } else {
    isPointerLocked = false;
    if (gameState === 'PLAYING' && !isDead) {
      aimBlocker.classList.remove('hidden');
    }
  }
}

function onMouseMoveFPS(event) {
  if (!isPointerLocked || !localPlayer || isDead || isTouchDevice || myRole !== 'HUNTER') return;
  localPlayer.rotation.y -= event.movementX * 0.0022;
  pitchObject.rotation.x -= event.movementY * 0.0022;
  pitchObject.rotation.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, pitchObject.rotation.x));
}

// FPS Mouse controls deactivated

// Laser fires bound directly to canvas clicks

function triggerShootLaser() {
  if (gameState !== 'PLAYING' || myRole !== 'HUNTER' || isDead || shootCooldown) return;

  shootCooldown = true;
  setTimeout(() => { shootCooldown = false; }, 400); 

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
      return;
    }
  }

  const intersectsProps = ray.intersectObjects(propsList);
  if (intersectsProps.length > 0) {
    createExplosion(intersectsProps[0].point, 0x00f0ff, 6);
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
  beamGeo.translate(0, 0, -distance / 2); // Pivot at the start tip
  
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
  if (gameState !== 'PLAYING' || isDead) return;
  
  if (e.code === 'KeyE' && myRole === 'CHAMELEON') {
    morphToTarget();
  }

  // Stick/Anchor: Q key (Disabled in Free Cam)
  if (e.code === 'KeyQ' && myRole === 'CHAMELEON' && !isFreeCam) {
    toggleStickToNearest();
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
      isLyingDown: isLyingDown
    });
  }

  // Climb / Fly / Stand up: SPACE key
  if (e.code === 'Space') {
    if (keysPressed['ControlLeft'] || keysPressed['ControlRight']) {
      // CTRL + SPACE -> Stand up
      isCrouched = false;
      const touchCrouch = document.getElementById('touch-crouch-btn');
      if (touchCrouch) touchCrouch.textContent = '웅크리기';
    } else {
      // SPACE alone -> Jump (Hunter) or Climb/Fly (Chameleon)
      if (myRole === 'HUNTER') {
        if (isGrounded && !isDead) {
          velocityY = 7.5;
          isGrounded = false;
        }
      } else {
        isClimbing = true;
      }
    }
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
    isJoyActive = true;
    const touch = e.touches[0];
    const rect = joystickBase.getBoundingClientRect();
    joyStartPos = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2
    };
  }, { passive: true });

  joystickBase.addEventListener('touchmove', (e) => {
    if (!isJoyActive) return;
    const touch = e.touches[0];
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
    joyMoveVector = { x: moveX / maxRadius, y: moveY / maxRadius };
  }, { passive: true });

  joystickBase.addEventListener('touchend', () => {
    isJoyActive = false;
    joystickHandle.style.transform = 'translate(0px, 0px)';
    joyMoveVector = { x: 0, y: 0 };
  }, { passive: true });

  canvasContainer.addEventListener('touchstart', (e) => {
    const touch = e.touches[0];
    if (touch.clientX < window.innerWidth * 0.4 && touch.clientY > window.innerHeight * 0.5) return;
    if (e.target.closest('#mobile-controls') || e.target.closest('#hud')) return;

    isTouchDragging = true;
    lastTouchPos = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });

  canvasContainer.addEventListener('touchmove', (e) => {
    if (!isTouchDragging || !localPlayer || isDead) return;
    const touch = e.touches[0];

    const dx = touch.clientX - lastTouchPos.x;
    const dy = touch.clientY - lastTouchPos.y;

    localPlayer.rotation.y -= dx * 0.004; 
    pitchObject.rotation.x -= dy * 0.004; 
    pitchObject.rotation.x = Math.max(-Math.PI / 2.3, Math.min(Math.PI / 2.3, pitchObject.rotation.x));

    lastTouchPos = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });

  canvasContainer.addEventListener('touchend', () => {
    isTouchDragging = false;
  }, { passive: true });

  touchShootBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    triggerShootLaser();
  });
  touchMorphBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    morphToTarget();
  });

  // Stick Button (Chameleon only)
  touchStickBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    toggleStickToNearest();
  });

  // Lie Down Button (Chameleon only)
  const touchLieBtn = document.getElementById('touch-lie-btn');
  if (touchLieBtn) {
    touchLieBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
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
    isCrouched = !isCrouched;
    if (isCrouched) {
      touchCrouchBtn.classList.add('active-touch-crouch');
      touchCrouchBtn.textContent = '일어서기';
    } else {
      touchCrouchBtn.classList.remove('active-touch-crouch');
      touchCrouchBtn.textContent = '웅크리기';
    }
  });

  // Climb / Fly Button (Hold to climb / fly)
  touchClimbBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    isClimbing = true;
  });

  touchClimbBtn.addEventListener('touchend', (e) => {
    e.preventDefault();
    isClimbing = false;
  });
}

// Update loop
function update(dt) {
  if (gameState !== 'PLAYING' || !localPlayer || isDead) return;

  const isHunterFrozen = (myRole === 'HUNTER' && hunterHp <= 0);

  // Keyboard Movement Vector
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

  if (isLockedInPlace && !isFreeCam) {
    // Movement disabled when anchored/locked (Only when NOT in Free Cam)
    moveX = 0;
    moveZ = 0;
  }

  // Gather all 3D colliders (Room Furniture + Server Props) for unified collision & platform standing height checks
  const colliders = [];
  
  // SW Room Furniture (Scaled by 1.4x (X/Z) and 1.15x (Y) visually, 100% matching collision boundaries!)
  colliders.push({ x: -MAP_BOUNDS + 5.6, y: 0.46, z: MAP_BOUNDS - 5.6, sx: 2.8, sy: 1.12, sz: 1.4, shape: 'box' }); // Desk Top/Legs
  colliders.push({ x: -MAP_BOUNDS + 5.6, y: 1.38, z: MAP_BOUNDS - 5.6 - 0.28, sx: 1.12, sy: 0.78, sz: 0.28, shape: 'box' }); // Monitor
  colliders.push({ x: -MAP_BOUNDS + 5.6, y: 0.23, z: MAP_BOUNDS - 14.0, sx: 3.36, sy: 0.66, sz: 3.08, shape: 'box' }); // Bed
  colliders.push({ x: -MAP_BOUNDS + 5.6, y: 0.575, z: MAP_BOUNDS - 7.7, sx: 0.84, sy: 1.35, sz: 0.84, shape: 'box' }); // Gaming Chair
  colliders.push({ x: -MAP_BOUNDS + 16.8, y: 0.8, z: MAP_BOUNDS - 5.6, sx: 1.4, sy: 1.81, sz: 1.4, shape: 'cylinder' }); // Flower Pot
  colliders.push({ x: -MAP_BOUNDS + 11.9, y: 4.6, z: MAP_BOUNDS - 1.26, sx: 5.6, sy: 3.65, sz: 0.21, shape: 'box' }); // Huge Picture Frame
  
  // NE Room Furniture
  colliders.push({ x: MAP_BOUNDS - 8.4, y: 1.61, z: -MAP_BOUNDS + 8.4, sx: 2.52, sy: 3.42, sz: 2.52, shape: 'cylinder' }); // Specimen capsule
  colliders.push({ x: MAP_BOUNDS - 12.6, y: 4.025, z: -MAP_BOUNDS + 1.26, sx: 5.6, sy: 3.075, sz: 0.168, shape: 'box' }); // Whiteboard
  
  // SE Room Furniture
  colliders.push({ x: MAP_BOUNDS - 8.4, y: 0.46, z: MAP_BOUNDS - 7.0, sx: 4.2, sy: 1.12, sz: 1.26, shape: 'box' }); // Sofa
  colliders.push({ x: MAP_BOUNDS - 8.4, y: 0.23, z: MAP_BOUNDS - 11.2, sx: 2.24, sy: 0.66, sz: 1.26, shape: 'box' }); // Coffee table
  
  // Structural Columns on Outer Walls (Columns remain standard wall structure scale)
  for (let x = -MAP_BOUNDS + 6; x < MAP_BOUNDS; x += 12) {
    colliders.push({ x: -MAP_BOUNDS + 0.4, y: 4.0, z: x, sx: 0.8, sy: 8.0, sz: 0.8, shape: 'box' });
    colliders.push({ x: MAP_BOUNDS - 0.4, y: 4.0, z: x, sx: 0.8, sy: 8.0, sz: 0.8, shape: 'box' });
  }
  
  // Cockpit Console
  colliders.push({ x: 0, y: 0.69, z: -MAP_BOUNDS + 7.0, sx: 8.4, sy: 1.58, sz: 2.1, shape: 'box' });
  
  // SW Room Walls
  colliders.push({ x: -MAP_BOUNDS + 3, y: 4.0, z: MAP_BOUNDS - 14, sx: 6, sy: 8.0, sz: 0.4, shape: 'box' });
  colliders.push({ x: -MAP_BOUNDS + 13, y: 4.0, z: MAP_BOUNDS - 14, sx: 6, sy: 8.0, sz: 0.4, shape: 'box' });
  colliders.push({ x: -MAP_BOUNDS + 16, y: 4.0, z: MAP_BOUNDS - 7, sx: 0.4, sy: 8.0, sz: 14, shape: 'box' });
  if (roomDoorA && roomDoorA.position.x > -MAP_BOUNDS + 5.5) {
    colliders.push({ x: roomDoorA.position.x, y: 3.5, z: MAP_BOUNDS - 14, sx: 4.2, sy: 7.0, sz: 0.25, shape: 'box' });
  }

  // NE Room Walls
  colliders.push({ x: MAP_BOUNDS - 13, y: 4.0, z: -MAP_BOUNDS + 14, sx: 6, sy: 8.0, sz: 0.4, shape: 'box' });
  colliders.push({ x: MAP_BOUNDS - 3, y: 4.0, z: -MAP_BOUNDS + 14, sx: 6, sy: 8.0, sz: 0.4, shape: 'box' });
  colliders.push({ x: MAP_BOUNDS - 16, y: 4.0, z: -MAP_BOUNDS + 7, sx: 0.4, sy: 8.0, sz: 14, shape: 'box' });
  if (roomDoorB && roomDoorB.position.x < MAP_BOUNDS - 5.5) {
    colliders.push({ x: roomDoorB.position.x, y: 3.5, z: -MAP_BOUNDS + 14, sx: 4.2, sy: 7.0, sz: 0.25, shape: 'box' });
  }

  // SE Room Walls
  colliders.push({ x: MAP_BOUNDS - 13, y: 4.0, z: MAP_BOUNDS - 14, sx: 6, sy: 8.0, sz: 0.4, shape: 'box' });
  colliders.push({ x: MAP_BOUNDS - 3, y: 4.0, z: MAP_BOUNDS - 14, sx: 6, sy: 8.0, sz: 0.4, shape: 'box' });
  colliders.push({ x: MAP_BOUNDS - 16, y: 4.0, z: MAP_BOUNDS - 7, sx: 0.4, sy: 8.0, sz: 14, shape: 'box' });
  if (roomDoorC && roomDoorC.position.x < MAP_BOUNDS - 5.5) {
    colliders.push({ x: roomDoorC.position.x, y: 3.5, z: MAP_BOUNDS - 14, sx: 4.2, sy: 7.0, sz: 0.25, shape: 'box' });
  }

  // Merge server spawn props into unified colliders list with 1.4x (X/Z) & 1.15x (Y) scale (No artificial margins)
  clientPropsData.forEach(prop => {
    let shape = 'box';
    if (prop.name === 'oxygen_tank' || prop.name === 'hazmat_barrel' || prop.name === 'warning_light' || prop.name === 'hydroponic_pod') {
      shape = 'cylinder';
    }
    colliders.push({
      x: prop.x,
      y: prop.y * 1.15, 
      z: prop.z,
      sx: prop.sx * 1.4,
      sy: prop.sy * 1.15,
      sz: prop.sz * 1.4,
      shape: shape
    });
  });


  // Calculate floor/ceiling Y bounds based on colliders (Platforming engine)
  let groundY = 0;
  let ceilY = 8.0;

  colliders.forEach(c => {
    const pRadius = myRole === 'CHAMELEON' ? (isLyingDown ? 0.35 : getMorphSize(myCurrentMorph.type).radius) : 0.42;
    const halfY = c.sy / 2;
    const topY = c.y + halfY;
    const bottomY = c.y - halfY;
    
    let isInsideHorizontal = false;
    
    if (c.shape === 'cylinder') {
      const dx = localPlayer.position.x - c.x;
      const dz = localPlayer.position.z - c.z;
      const distXZ = Math.sqrt(dx * dx + dz * dz);
      const cRadius = c.sx / 2;
      isInsideHorizontal = distXZ < (cRadius + pRadius);
    } else {
      const halfX = (c.sx / 2) + pRadius;
      const halfZ = (c.sz / 2) + pRadius;
      const dx = localPlayer.position.x - c.x;
      const dz = localPlayer.position.z - c.z;
      isInsideHorizontal = Math.abs(dx) < halfX && Math.abs(dz) < halfZ;
    }
    
    if (isInsideHorizontal) {
      // Land on top of prop/furniture in normal gravity
      if (localPlayer.position.y >= topY - 0.25) {
        if (topY > groundY) groundY = topY;
      }
      // Cling to ceiling prop in inverted gravity
      if (localPlayer.position.y <= bottomY + 0.25) {
        if (bottomY < ceilY) ceilY = bottomY;
      }
    }
  });

  if (isFreeCam) {
    const localForward = new THREE.Vector3(0, 0, -1).applyEuler(pitchObject.rotation);
    localForward.normalize();
    
    const localRight = new THREE.Vector3().crossVectors(localForward, new THREE.Vector3(0, 1, 0)).normalize();
    
    const camDir = new THREE.Vector3()
      .addScaledVector(localForward, -moveZ)
      .addScaledVector(localRight, moveX)
      .normalize();
      
    const camSpeed = 12;
    pitchObject.position.addScaledVector(camDir, camSpeed * dt);
    
    const maxOffset = MAP_BOUNDS * 1.5;
    pitchObject.position.x = Math.max(-maxOffset, Math.min(maxOffset, pitchObject.position.x));
    pitchObject.position.y = Math.max(-10, Math.min(30, pitchObject.position.y));
    pitchObject.position.z = Math.max(-maxOffset, Math.min(maxOffset, pitchObject.position.z));
  } else {
    // Smoothly adjust player height based on gravity direction, crouch height and lying down height
    let targetEyeHeight = 1.4;
    if (isLyingDown) {
      targetEyeHeight = 0.25;
    } else if (isCrouched) {
      targetEyeHeight = 0.7;
    }
    pitchObject.position.y = THREE.MathUtils.lerp(pitchObject.position.y, targetEyeHeight, dt * 10);
  }

  // Rotate localPlayer model if lying down (rotate X-axis by 90 degrees to lie flat on back/stomach)
  if (localPlayerModel) {
    const starBody = localPlayerModel.getObjectByName('star_body');
    if (starBody) {
      const targetRotX = isLyingDown ? Math.PI / 2 : 0;
      const targetPosY = isLyingDown ? 0.001 : 0.65;
      starBody.rotation.x = THREE.MathUtils.lerp(starBody.rotation.x, targetRotX, dt * 8);
      starBody.position.y = THREE.MathUtils.lerp(starBody.position.y, targetPosY, dt * 8);
    }
  }

  let playerYTarget = gravityDir === 1 ? groundY : ceilY - 1.4;

  if (myRole === 'HUNTER') {
    if (!isFreeCam) {
      // 1. Gravity physics for Hunter (Jump & Fall)
      velocityY -= 20.0 * dt; // Gravity acceleration
      localPlayer.position.y += velocityY * dt;
      
      const groundLevel = 0; // Standing flat ground height
      if (localPlayer.position.y <= groundLevel) {
        localPlayer.position.y = groundLevel;
        velocityY = 0;
        isGrounded = true;
      }
    }
  } else {
    // 2. Flight & float physics for Chameleon (Original Spacebar flight)
    if (isClimbing && !isLockedInPlace && !isFreeCam) {
      localPlayer.position.y += gravityDir * 6.0 * dt;
      localPlayer.position.y = Math.min(8.0 - 1.4, Math.max(0, localPlayer.position.y));
    } else if (isDescending && !isLockedInPlace && !isFreeCam) {
      localPlayer.position.y -= gravityDir * 6.0 * dt;
      localPlayer.position.y = Math.min(8.0 - 1.4, Math.max(groundY, localPlayer.position.y));
    } else if (!isLockedInPlace && !isFreeCam) {
      // Maintain floating height on key release, only land if sinking below groundY
      if (localPlayer.position.y < groundY) {
        localPlayer.position.y = THREE.MathUtils.lerp(localPlayer.position.y, groundY, dt * 10);
      }
      if (localPlayer.position.y > 8.0 - 1.4) {
        localPlayer.position.y = 8.0 - 1.4;
      }
    }
  }

  // Slide SW, NE, and SE Room Doors automatically based on player proximity
  if (localPlayer) {
    // Door A (SW)
    if (roomDoorA) {
      const doorPosA = new THREE.Vector3(-MAP_BOUNDS + 8, localPlayer.position.y, MAP_BOUNDS - 14);
      const distA = localPlayer.position.distanceTo(doorPosA);
      let targetXA = -MAP_BOUNDS + 8;
      if (distA < 3.5) targetXA = -MAP_BOUNDS + 3.8; 
      roomDoorA.position.x = THREE.MathUtils.lerp(roomDoorA.position.x, targetXA, dt * 5);
    }
    // Door B (NE)
    if (roomDoorB) {
      const doorPosB = new THREE.Vector3(MAP_BOUNDS - 8, localPlayer.position.y, -MAP_BOUNDS + 14);
      const distB = localPlayer.position.distanceTo(doorPosB);
      let targetXB = MAP_BOUNDS - 8;
      if (distB < 3.5) targetXB = MAP_BOUNDS - 3.8; 
      roomDoorB.position.x = THREE.MathUtils.lerp(roomDoorB.position.x, targetXB, dt * 5);
    }
    // Door C (SE)
    if (roomDoorC) {
      const doorPosC = new THREE.Vector3(MAP_BOUNDS - 8, localPlayer.position.y, MAP_BOUNDS - 14);
      const distC = localPlayer.position.distanceTo(doorPosC);
      let targetXC = MAP_BOUNDS - 8;
      if (distC < 3.5) targetXC = MAP_BOUNDS - 3.8; 
      roomDoorC.position.x = THREE.MathUtils.lerp(roomDoorC.position.x, targetXC, dt * 5);
    }

    // Animate local walking motion
    const model = localPlayer.getObjectByName('model');
    if (model) {
      const isMoving = (moveX !== 0 || moveZ !== 0) && !isLockedInPlace && !isDead && !isFreeCam;
      animateMannequinWalk(model, isMoving, isLyingDown);
    }
  }

  // Animate remote walking motions
  Object.keys(remotePlayers).forEach(id => {
    const remote = remotePlayers[id];
    if (remote) {
      const model = remote.getObjectByName('model');
      if (model && remote.userData.lastPos) {
        const distMoved = remote.position.distanceTo(remote.userData.lastPos);
        const isMoving = distMoved > 0.005;
        const rpLying = remote.userData.isLyingDown || false;
        animateMannequinWalk(model, isMoving, rpLying);
        remote.userData.lastPos.copy(remote.position);
      }
    }
  });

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
    localPlayer.position.addScaledVector(dir, speed * dt);
  }

  // Dynamic 3D collision checking utility function (Runs EVERY frame)
  function checkAndResolve3DCollision(c) {
    // Zero-gap configuration: set player collision margin to 0.01 for absolute visual contact!
    const pRadius = 0.01; 
    
    if (c.shape === 'cylinder') {
      const dx = localPlayer.position.x - c.x;
      const dz = localPlayer.position.z - c.z;
      const distXZ = Math.sqrt(dx * dx + dz * dz);
      
      const cRadius = c.sx / 2; // Cylinder radius
      const halfY = c.sy / 2;
      
      const playerMinY = localPlayer.position.y;
      const playerMaxY = localPlayer.position.y + 1.4;
      const boxMinY = c.y - halfY;
      const boxMaxY = c.y + halfY;
      
      if (playerMinY < boxMaxY && playerMaxY > boxMinY) {
        if (playerMinY < boxMaxY - 0.08) {
          // Prevent penetration by clamping player position strictly to the cylinder edge!
          if (distXZ < cRadius) {
            const angle = Math.atan2(dz, dx);
            localPlayer.position.x = c.x + Math.cos(angle) * cRadius;
            localPlayer.position.z = c.z + Math.sin(angle) * cRadius;
          }
        }
      }
    } else {
      const halfX = c.sx / 2;
      const halfZ = c.sz / 2;
      const halfY = c.sy / 2;
      
      const dx = localPlayer.position.x - c.x;
      const dz = localPlayer.position.z - c.z;
      
      // Execute check when player is in close proximity of the box
      if (Math.abs(dx) < halfX + 0.35 && Math.abs(dz) < halfZ + 0.35) {
        const playerMinY = localPlayer.position.y;
        const playerMaxY = localPlayer.position.y + 1.4;
        const boxMinY = c.y - halfY;
        const boxMaxY = c.y + halfY;
        
        if (playerMinY < boxMaxY && playerMaxY > boxMinY) {
          if (playerMinY < boxMaxY - 0.08) {
            // Absolute zero-gap border clamp: if player center penetrates the box border, snap it back to edge!
            if (Math.abs(dx) < halfX && Math.abs(dz) < halfZ) {
              const overlapX = halfX - Math.abs(dx);
              const overlapZ = halfZ - Math.abs(dz);
              if (overlapX < overlapZ) {
                localPlayer.position.x = c.x + (dx > 0 ? 1 : -1) * halfX;
              } else {
                localPlayer.position.z = c.z + (dz > 0 ? 1 : -1) * halfZ;
              }
            }
          }
        }
      }
    }
  }

  // Resolve collisions with all active colliders (Skip if player is locked/stuck to prevent collision pushback gap!)
  if (!isLockedInPlace) {
    colliders.forEach(c => {
      checkAndResolve3DCollision(c);
    });
  }

  // 6. Central Reactor Core boundary collision (cylindrical snap with dynamic pRadius to prevent pushback gap!)
  if (!isLockedInPlace) {
    const distToCore = Math.sqrt(localPlayer.position.x * localPlayer.position.x + localPlayer.position.z * localPlayer.position.z);
    const pRadius = myRole === 'CHAMELEON' ? (isLyingDown ? 0.35 : getMorphSize(myCurrentMorph.type).radius) : 0.42;
    const minCoreDist = 1.6 + pRadius;
    if (distToCore < minCoreDist) {
      const angle = Math.atan2(localPlayer.position.z, localPlayer.position.x);
      localPlayer.position.x = Math.cos(angle) * minCoreDist;
      localPlayer.position.z = Math.sin(angle) * minCoreDist;
    }
  }

  // Clamp boundaries strictly inside outer walls (Tuned margin for absolute flush zero-gap for Chameleon)
  const wallMargin = myRole === 'CHAMELEON' ? (isLyingDown ? 0.35 : getMorphSize(myCurrentMorph.type).radius) : 1.6;
  localPlayer.position.x = Math.max(-MAP_BOUNDS + wallMargin, Math.min(MAP_BOUNDS - wallMargin, localPlayer.position.x));
  localPlayer.position.z = Math.max(-MAP_BOUNDS + wallMargin, Math.min(MAP_BOUNDS - wallMargin, localPlayer.position.z));

  // 2. High-voltage wires hit checking
  exposedWires.forEach(wire => {
    const dx = localPlayer.position.x - wire.position.x;
    const dz = localPlayer.position.z - wire.position.z;
    const distXZ = Math.sqrt(dx*dx + dz*dz);
    if (distXZ < 1.0) {
      hunterHp = Math.max(0, hunterHp - 20 * dt);
      updateHunterHP_UI();
      createExplosion(localPlayer.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xfff01f, 2);
    }
  });

  // 3. Ventilation Portals interaction
  vents.forEach((vent, index) => {
    const dist = localPlayer.position.distanceTo(vent.position);
    if (dist < 1.5) {
      const destIndex = index === 0 ? 1 : 0;
      const destination = vents[destIndex].position.clone();
      destination.x += index === 0 ? -2.0 : 2.0; 
      localPlayer.position.copy(destination);
      createExplosion(localPlayer.position.clone(), 0x39ff14, 15);
    }
  });

  // Sync to server
  socket.emit('move', {
    x: localPlayer.position.x,
    y: localPlayer.position.y,
    z: localPlayer.position.z,
    rotationY: localPlayer.rotation.y,
    isCrouched: isCrouched,
    isLyingDown: isLyingDown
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

  // 4. Smooth barrel roll camera rotation transition for gravity shifts
  const targetRoll = gravityDir === 1 ? 0 : Math.PI;
  cameraRoll = THREE.MathUtils.lerp(cameraRoll, targetRoll, dt * 5);
  camera.rotation.z = cameraRoll;

  // 5. Dynamic Squishy jelly bounce scale loop (only when moving!)
  const time = clock.getElapsedTime();
  const isMoving = (moveX !== 0 || moveZ !== 0) && !isHunterFrozen && !isFreeCam;
  let targetScaleY = isMoving ? 1.0 + Math.sin(time * 16) * 0.14 : 1.0;
  const targetScaleXZ = isMoving ? 1.0 - Math.sin(time * 16) * 0.07 : 1.0;
  
  if (isCrouched) {
    targetScaleY *= 0.5; // fold character in half!
  }

  if (localPlayerModel && myCurrentMorph.type === 'default') {
    localPlayerModel.scale.y = THREE.MathUtils.lerp(localPlayerModel.scale.y, targetScaleY, dt * 10);
    localPlayerModel.scale.x = THREE.MathUtils.lerp(localPlayerModel.scale.x, targetScaleXZ, dt * 10);
    localPlayerModel.scale.z = THREE.MathUtils.lerp(localPlayerModel.scale.z, targetScaleXZ, dt * 10);
  }

  // Clamp camera position inside map boundaries to prevent moving outside walls when stuck (Reset relative offset first to avoid feedback drift)
  if (localPlayer) {
    if (isFreeCam) {
      camera.position.set(0, 0, 0); // Spectator view centered on pitchObject
    } else {
      if (myRole === 'CHAMELEON') {
        camera.position.set(0, 0.4, 3.2); // Reset to base 3rd person offset
      } else {
        camera.position.set(0, 0, 0); // Reset to base 1st person offset
      }

      const camWorld = new THREE.Vector3();
      camera.getWorldPosition(camWorld);
      
      // Strict bounding box clamp on camera world position
      const border = 0.8; // Safe padding inside wall meshes
      let clamped = false;
      let cx = camWorld.x;
      let cy = camWorld.y;
      let cz = camWorld.z;
      if (cx < -MAP_BOUNDS + border) { cx = -MAP_BOUNDS + border; clamped = true; }
      if (cx > MAP_BOUNDS - border) { cx = MAP_BOUNDS - border; clamped = true; }
      if (cz < -MAP_BOUNDS + border) { cz = -MAP_BOUNDS + border; clamped = true; }
      if (cz > MAP_BOUNDS - border) { cz = MAP_BOUNDS - border; clamped = true; }
      
      // Prevent camera from clipping through ceiling (Max height Y = 8.0 - border) and ground
      if (cy > 8.0 - border) { cy = 8.0 - border; clamped = true; }
      if (cy < 0.1) { cy = 0.1; clamped = true; }
      
      if (clamped) {
        camWorld.set(cx, cy, cz);
        // Transform back to relative local camera coordinates
        const localCam = camWorld.clone().applyMatrix4(localPlayer.matrixWorld.clone().invert());
        camera.position.copy(localCam);
      }
    }
  }

  // Synced remote squishy updates
  Object.keys(remotePlayers).forEach(id => {
    const rp = remotePlayers[id];
    const rpModel = rp.getObjectByName('model');
    if (rpModel) {
      const star = rpModel.getObjectByName('star_body');
      if (star) {
        const rpCrouched = rp.userData.isCrouched || false;
        const rpLying = rp.userData.isLyingDown || false;
        
        let targetYScale = 1.0;
        let targetXRot = 0;
        let targetYPos = 0.65;
        
        if (rpLying) {
          targetXRot = Math.PI / 2; // Lie flat on back/stomach!
          targetYPos = 0.001;
        }
        if (rpCrouched) {
          targetYScale = 0.5; // fold in half
        }
        
        star.rotation.x = THREE.MathUtils.lerp(star.rotation.x, targetXRot, dt * 8);
        star.position.y = THREE.MathUtils.lerp(star.position.y, targetYPos, dt * 8);
        rpModel.scale.y = THREE.MathUtils.lerp(rpModel.scale.y, targetYScale, dt * 10);
      }
    }
  });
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

  // Cable spark particles
  exposedWires.forEach(wire => {
    if (Math.random() < 0.05) {
      const pos = wire.position.clone();
      pos.y -= 1.25; 
      createExplosion(pos, 0xffe57f, 2);
    }
  });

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

  if (colorInput) {
    colorInput.addEventListener('input', () => {
      // Direct color picker only loads to the active brush color, does NOT morph star directly
      console.log("Brush color selected:", colorInput.value);
    });
    colorInput.addEventListener('change', () => {
      console.log("Brush color selection completed:", colorInput.value);
      // Keep palette open on change! (User requested UI to stay open)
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
        document.body.style.cursor = 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'32\' height=\'32\' style=\'fill:white\'><text y=\'24\' font-size=\'24\'>🖌️</text></svg>"), auto';
      } else {
        brushBtn.textContent = '🎨 브러쉬 모드 켜기';
        brushBtn.classList.remove('active-eyedropper');
        document.body.style.cursor = 'default';
      }
    });
  }

  const camoLieBtn = document.getElementById('camo-lie-btn');
  if (camoLieBtn) {
    camoLieBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      isLyingDown = !isLyingDown;
      if (isLyingDown) {
        camoLieBtn.textContent = '🛏️ 캐릭터 세우기';
        camoLieBtn.classList.add('active-lie');
      } else {
        camoLieBtn.textContent = '🛏️ 캐릭터 눕히기';
        camoLieBtn.classList.remove('active-lie');
      }
      
      const touchLie = document.getElementById('touch-lie-btn');
      if (touchLie) {
        if (isLyingDown) touchLie.classList.add('active-touch-lie');
        else touchLie.classList.remove('active-touch-lie');
      }

      socket.emit('move', {
        x: localPlayer.position.x,
        y: localPlayer.position.y,
        z: localPlayer.position.z,
        rotationY: localPlayer.rotation.y,
        isCrouched: isCrouched,
        isLyingDown: isLyingDown
      });
    });
  }

  const camoFreeCamBtn = document.getElementById('camo-freecam-btn');
  if (camoFreeCamBtn) {
    camoFreeCamBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      isFreeCam = !isFreeCam;
      if (isFreeCam) {
        camoFreeCamBtn.textContent = '🎥 자유시점 카메라 끄기';
        camoFreeCamBtn.style.background = '#e91e63';
        camoFreeCamBtn.style.borderColor = '#ff6090';
        
        // Setup initial free cam state: center on pitchObject
        camera.position.set(0, 0, 0);
        
        // Turn off brush mode automatically
        if (isBrushActive) {
          isBrushActive = false;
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
        } else {
          camera.position.set(0, 0, 0);
        }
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
    
    applyColorMorph(hex);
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
            ctx.arc(px, py, 26, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.beginPath();
          ctx.arc(targetX, targetY, 26, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.beginPath();
        ctx.arc(targetX, targetY, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      prev = stroke;
    });
    star.userData.starTex.needsUpdate = true;
  }
}

function showCamoPalette(show) {
  const camoPaletteOverlay = document.getElementById('camo-color-palette');
  const camoTogglePaletteBtn = document.getElementById('camo-toggle-palette-btn');
  const camoLieBtn = document.getElementById('camo-lie-btn');
  if (camoPaletteOverlay) {
    if (show) {
      camoPaletteOverlay.classList.remove('hidden');
      if (camoTogglePaletteBtn) camoTogglePaletteBtn.classList.add('hidden');
      if (camoLieBtn && (myRole === 'CHAMELEON' || myRole === 'LOBBY')) camoLieBtn.classList.remove('hidden');
    } else {
      camoPaletteOverlay.classList.add('hidden');
      if (camoTogglePaletteBtn) camoTogglePaletteBtn.classList.remove('hidden');
      if (camoLieBtn) camoLieBtn.classList.add('hidden');
    }
  }
}

function updatePCCamoPanelVisibility() {
  const pcPanel = document.getElementById('pc-chameleon-panel');
  if (pcPanel) {
    if (myRole === 'CHAMELEON' || myRole === 'LOBBY') {
      pcPanel.classList.remove('hidden');
    } else {
      pcPanel.classList.add('hidden');
    }
  }
}

// 9. Snapping and locking to nearest prop or wall for paint coloring mode
function toggleStickToNearest() {
  if (isDead || !localPlayer || isFreeCam) return; // Sticking disabled in Free Cam
  isLockedInPlace = !isLockedInPlace;
  
  const stickBtn = document.getElementById('touch-stick-btn');
  const pcStickBtn = document.getElementById('pc-stick-btn');
  
  if (isLockedInPlace) {
    let nearestObj = null;
    let minDist = 9999;
    let snapPos = localPlayer.position.clone();
    const starHalfDepth = isLyingDown ? 0.35 : getMorphSize(myCurrentMorph.type).radius;
    
    // Check nearest prop
    clientPropsData.forEach(prop => {
      const dist = localPlayer.position.distanceTo(new THREE.Vector3(prop.x, localPlayer.position.y, prop.z));
      if (dist < minDist) {
        minDist = dist;
        nearestObj = { type: 'prop', data: prop };
      }
    });

    // Check central reactor core (at x: 0, z: 0)
    const distToReactor = localPlayer.position.distanceTo(new THREE.Vector3(0, localPlayer.position.y, 0));
    if (distToReactor < 3.5 && distToReactor < minDist) {
      minDist = distToReactor;
      nearestObj = { type: 'reactor' };
    }

    if (nearestObj && nearestObj.type === 'reactor') {
      // Snap to reactor core cylinder boundary (radius 1.7 + starHalfDepth for absolute flush zero-gap)
      const angle = Math.atan2(localPlayer.position.z, localPlayer.position.x);
      snapPos.x = Math.cos(angle) * (1.6 + starHalfDepth);
      snapPos.z = Math.sin(angle) * (1.6 + starHalfDepth);
      
      // Face the reactor center (look from snap point inwards)
      localPlayer.rotation.y = Math.atan2(snapPos.x, snapPos.z);
    } else if (nearestObj && nearestObj.type === 'prop' && minDist < 4.5) {
      const prop = nearestObj.data;
      const px = prop.x;
      const pz = prop.z;
      const halfX = ((prop.sx || 0.8) / 2) + starHalfDepth;
      const halfZ = ((prop.sz || 0.8) / 2) + starHalfDepth;
      
      const dx = localPlayer.position.x - px;
      const dz = localPlayer.position.z - pz;
      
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
      // Snap flush to nearest boundary wall (Account for star half-depth for absolute flush zero-gap)
      const snapCoords = [
        [-MAP_BOUNDS + starHalfDepth, localPlayer.position.z], // West
        [MAP_BOUNDS - starHalfDepth, localPlayer.position.z],  // East
        [localPlayer.position.x, -MAP_BOUNDS + starHalfDepth], // North
        [localPlayer.position.x, MAP_BOUNDS - starHalfDepth]   // South
      ];
      
      let bestWallIdx = 0;
      let minWallDist = 9999;
      snapCoords.forEach((coord, idx) => {
        const dist = localPlayer.position.distanceTo(new THREE.Vector3(coord[0], localPlayer.position.y, coord[1]));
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
    
    localPlayer.position.copy(snapPos);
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

// 10. PC Chameleon controller panel buttons listeners & visual sync
document.addEventListener('DOMContentLoaded', () => {
  const camoLieBtn = document.getElementById('camo-lie-btn');
  const pcLieBtn = document.getElementById('pc-lie-btn');
  const pcStickBtn = document.getElementById('pc-stick-btn');
  
  if (pcLieBtn && camoLieBtn) {
    pcLieBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      camoLieBtn.click();
      
      // Sync PC button style state based on isLyingDown
      setTimeout(() => {
        if (isLyingDown) {
          pcLieBtn.classList.add('active-state');
          pcLieBtn.textContent = '🛏️ 캐릭터 세우기';
        } else {
          pcLieBtn.classList.remove('active-state');
          pcLieBtn.textContent = '🛏️ 캐릭터 눕히기';
        }
      }, 50);
    });
  }
  
  if (pcStickBtn) {
    pcStickBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      toggleStickToNearest();
    });
  }
});
