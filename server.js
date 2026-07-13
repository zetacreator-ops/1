const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 8080;

// 안전이 검증된 12개의 바닥 스폰 거점 3D 좌표 정의
const SPAWN_POINTS = [
  { x: 15.0, y: 0.0, z: 5.0 },
  { x: -15.0, y: 0.0, z: -5.0 },
  { x: 25.0, y: 0.0, z: -20.0 },
  { x: -20.0, y: 0.0, z: 25.0 },
  { x: 0.0, y: 0.0, z: -22.0 },
  { x: 10.0, y: 0.0, z: -15.0 },
  { x: -28.0, y: 0.0, z: 10.0 },
  { x: 28.0, y: 0.0, z: -10.0 },
  { x: -25.0, y: 0.0, z: -25.0 },
  { x: 25.0, y: 0.0, z: 25.0 },
  { x: -8.0, y: 0.0, z: 12.0 },
  { x: 8.0, y: 0.0, z: -12.0 }
];

app.use(express.static(__dirname, {
  etag: false,
  lastModified: false,
  setHeaders: (res, path) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
}));

// Game State
const rooms = {};

// Helper to get room list
function getRoomList() {
  const list = [];
  for (const name in rooms) {
    list.push({
      name: name,
      playerCount: Object.keys(rooms[name].players).length,
      gameStarted: rooms[name].gameStarted
    });
  }
  return list;
}

// Helper to broadcast room list to everyone
function broadcastRoomList() {
  io.emit('room_list', getRoomList());
}

// Helper to check 2D AABB intersection with a margin
function intersects(b1, b2, margin = 0.3) {
  const halfX1 = b1.sx / 2;
  const halfZ1 = b1.sz / 2;
  const halfX2 = b2.sx / 2;
  const halfZ2 = b2.sz / 2;
  
  return (
    Math.abs(b1.x - b2.x) < (halfX1 + halfX2 + margin) &&
    Math.abs(b1.z - b2.z) < (halfZ1 + halfZ2 + margin)
  );
}

// Generate spaceship-themed props without clipping
function generateProps() {
  const MAP_BOUNDS = 34;

  // chameleonZones [0]의 위치 결정론적 계산 (시드 54321 동일 적용)
  let zoneSeed = 54321;
  function seededZoneRandom() {
    const x = Math.sin(zoneSeed++) * 10000;
    return x - Math.floor(x);
  }
  
  let zoneX = 10.0, zoneZ = -8.0, zoneR = 8.8; // 남동쪽 (10.0, -8.0) 대각선 타겟팅
  for (let attempt = 0; attempt < 500; attempt++) {
    const cx = 10.0 + (seededZoneRandom() * 10.0 - 5.0); // (10.0, -8.0) 기준 ±5m 분산
    const cz = -8.0 + (seededZoneRandom() * 10.0 - 5.0);
    
    // SW Room, NE Room, SE Room, NW Room (boundary is 17.5m) 피하기
    const isInRoom = Math.abs(cx) > 17.5 && Math.abs(cz) > 17.5;
    if (isInRoom) continue;

    // 중요 오브젝트들과의 거리 측정
    const distReactor = Math.sqrt(cx * cx + cz * cz);
    const distDoll = Math.sqrt((cx - (-10.0)) * (cx - (-10.0)) + (cz - 8.0) * (cz - 8.0));
    const distObsS = Math.sqrt(cx * cx + (cz - (-10.0)) * (cz - (-10.0)));
    const distObsN = Math.sqrt(cx * cx + (cz - 10.0) * (cz - 10.0));
    const distPadS = Math.sqrt(cx * cx + (cz - (-7.2)) * (cz - (-7.2)));
    const distPadN = Math.sqrt(cx * cx + (cz - 7.2) * (cz - 7.2));

    // 겹침 여부 판단 (각각의 임계 거리 이하인 경우 겹침)
    const overlapsReactor = distReactor < (3.5 + zoneR);
    const overlapsDoll = distDoll < (8.0 + zoneR);
    const overlapsObsS = distObsS < (4.0 + zoneR);
    const overlapsObsN = distObsN < (4.0 + zoneR);
    const overlapsPadS = distPadS < (2.5 + zoneR);
    const overlapsPadN = distPadN < (2.5 + zoneR);

    if (!overlapsReactor && !overlapsDoll && !overlapsObsS && !overlapsObsN && !overlapsPadS && !overlapsPadN) {
      zoneX = cx;
      zoneZ = cz;
      break;
    }
  }

  // 플랫폼 Exclusion Box 정의 (8.8m 반경 + 사물 마진 0.6m)
  const hexZoneMinX = zoneX - zoneR - 0.6;
  const hexZoneMaxX = zoneX + zoneR + 0.6;
  const hexZoneMinZ = zoneZ - zoneR - 0.6;
  const hexZoneMaxZ = zoneZ + zoneR + 0.6;

  // 1. Compile all static colliders (walls, doors, built-in furniture)
  const staticColliders = [
    // Central Reactor Column (radius 1.6)
    { x: 0, z: 0, sx: 3.8, sz: 3.8 }, // Use outer ring size for safety

    // SW Room Furniture
    { x: -MAP_BOUNDS + 5.6, z: MAP_BOUNDS - 5.6, sx: 2.8, sz: 1.4 }, // Desk
    { x: -MAP_BOUNDS + 5.6, z: MAP_BOUNDS - 10.0, sx: 3.36, sz: 3.08 }, // Bed
    { x: -MAP_BOUNDS + 5.6, z: MAP_BOUNDS - 7.7, sx: 0.84, sz: 0.84 }, // Chair

    // NE Room Furniture
    { x: MAP_BOUNDS - 8.4, z: -MAP_BOUNDS + 8.4, sx: 2.52, sz: 2.52 }, // Specimen capsule
    { x: MAP_BOUNDS - 12.6, z: -MAP_BOUNDS + 0.084, sx: 5.6, sz: 0.168 }, // Whiteboard

    // SE Room Furniture
    { x: MAP_BOUNDS - 8.4, z: MAP_BOUNDS - 7.0, sx: 4.2, sz: 1.26 }, // Sofa
    { x: MAP_BOUNDS - 8.4, z: MAP_BOUNDS - 11.2, sx: 2.24, sz: 1.26 }, // Coffee table

    // SW Room Walls
    { x: -MAP_BOUNDS + 3, z: MAP_BOUNDS - 14, sx: 6, sz: 0.4 },
    { x: -MAP_BOUNDS + 13, z: MAP_BOUNDS - 14, sx: 6, sz: 0.4 },
    { x: -MAP_BOUNDS + 16, z: MAP_BOUNDS - 7, sx: 0.4, sz: 14 },

    // NE Room Walls
    { x: MAP_BOUNDS - 3, z: -MAP_BOUNDS + 14, sx: 6, sz: 0.4 },
    { x: MAP_BOUNDS - 13, z: -MAP_BOUNDS + 14, sx: 6, sz: 0.4 },
    { x: MAP_BOUNDS - 16, z: -MAP_BOUNDS + 7, sx: 0.4, sz: 14 },

    // SE Room Walls
    { x: MAP_BOUNDS - 3, z: MAP_BOUNDS - 14, sx: 6, sz: 0.4 },
    { x: MAP_BOUNDS - 13, z: MAP_BOUNDS - 14, sx: 6, sz: 0.4 },
    { x: MAP_BOUNDS - 16, z: MAP_BOUNDS - 7, sx: 0.4, sz: 14 }
  ];

  // Structural columns
  for (let x = -MAP_BOUNDS + 6; x < MAP_BOUNDS; x += 12) {
    staticColliders.push({ x: -MAP_BOUNDS + 0.4, z: x, sx: 0.8, sz: 0.8 });
    staticColliders.push({ x: MAP_BOUNDS - 0.4, z: x, sx: 0.8, sz: 0.8 });
  }

  // Outer bounds safety zones (No-spawn near boundaries)
  // Outer bounds safety zones (No-spawn near boundaries, doll zone, pattern zone, symmetric pads/towers)
  const noSpawnZones = [
    { x: -MAP_BOUNDS + 8, z: MAP_BOUNDS - 14, r: 2.5 },  // Door A (SW Room Door)
    { x: MAP_BOUNDS - 8, z: -MAP_BOUNDS + 14, r: 2.5 },  // Door B (NE Room Door)
    { x: MAP_BOUNDS - 8, z: MAP_BOUNDS - 14, r: 2.5 },   // Door C (SE Room Door)
    { x: -10.0, z: 8.0, r: 8.0 },                        // 인형존 피라미드 및 슬라이딩 시동 반경
    { x: 0.0, z: -7.2, r: 2.5 },                         // 남쪽 점프 패드
    { x: 0.0, z: 7.2, r: 2.5 },                          // 북쪽 점프 패드
    { x: 0.0, z: -10.0, r: 4.0 },                        // 남쪽 전망대 타워
    { x: 0.0, z: 10.0, r: 4.0 },                         // 북쪽 전망대 타워
    { x: -32.0, z: -20.0, r: 2.0 },                      // 비상 호출 스테이션 A
    { x: -19.0, z: -32.0, r: 2.0 },                      // 비상 호출 스테이션 B
    { x: 32.0, z: -25.0, r: 2.0 },                       // 비상 호출 스테이션 C
    { x: -19.0, z: 32.0, r: 2.0 }                        // 비상 호출 스테이션 D
  ];

  const staticProps = [
    // 1. Central Lobby Props (Filtered: removed vending/warning/carts near doll zone and symmetric pads)
    { name: 'warning_light', x: -5.0, z: -5.0, color: '#00f0ff', rotationY: 0 },
    { name: 'warning_light', x: 5.0, z: 5.0, color: '#ff5500', rotationY: 0 },
    { name: 'warning_light', x: 5.0, z: -5.0, color: '#7c4dff', rotationY: 0 },
    { name: 'vending_machine', x: -12.0, z: -2.0, color: '#eceff1', rotationY: 0 },
    { name: 'server_rack', x: 12.0, z: -2.0, color: '#7c4dff', rotationY: 0 },
    { name: 'server_rack', x: 12.0, z: 2.0, color: '#00f0ff', rotationY: 0 },
    { name: 'hazmat_barrel', x: -9.0, z: -9.0, color: '#ff5500', rotationY: 0 },
    { name: 'hazmat_barrel', x: 9.0, z: 9.0, color: '#ff5500', rotationY: 0 },
    
    // 1.5 NEW Colorful Props & Multi-Tier Platforms (원색 위장 사물 및 복층 발판)
    { name: 'multi_tier_platform', x: -20.0, z: -10.0, color: '#ff3333', rotationY: 0 },
    { name: 'multi_tier_platform', x: 24.5, z: -13.5, color: '#39ff14', rotationY: 0 },
    { name: 'multi_tier_platform', x: 12.0, z: 20.0, color: '#00f0ff', rotationY: 0 },
    { name: 'multi_tier_platform', x: -20.0, z: 12.0, color: '#ffea00', rotationY: 0 },

    { name: 'toy_block', x: -7.0, z: -6.0, color: '#ff3333', rotationY: 0 },
    { name: 'toy_block', x: 7.0, z: -8.0, color: '#00f0ff', rotationY: Math.PI / 2 },
    { name: 'toy_block', x: 8.0, z: 6.0, color: '#ffea00', rotationY: 0 },
    { name: 'toy_block', x: -6.0, z: -13.0, color: '#e040fb', rotationY: 0 },
    
    { name: 'toy_dice', x: -8.0, z: -4.0, color: '#39ff14', rotationY: 0 },
    { name: 'toy_dice', x: 9.0, z: -5.0, color: '#ff5252', rotationY: Math.PI / 2 },
    { name: 'toy_dice', x: -12.0, z: -7.0, color: '#ff4081', rotationY: 0 },
    
    { name: 'paint_can', x: -4.0, z: -8.0, color: '#ffea00', rotationY: 0 },
    { name: 'paint_can', x: 4.0, z: 8.0, color: '#39ff14', rotationY: 0 },
    { name: 'paint_can', x: 13.0, z: -5.0, color: '#00f0ff', rotationY: Math.PI / 2 },
    
    { name: 'giant_candy', x: -5.0, z: -11.0, color: '#ff4081', rotationY: 0 },
    { name: 'giant_candy', x: 5.0, z: -12.0, color: '#e040fb', rotationY: Math.PI / 2 },
    { name: 'giant_candy', x: 11.0, z: 5.0, color: '#ffea00', rotationY: 0 },
    
    { name: 'retro_arcade', x: -11.0, z: -13.0, color: '#39ff14', rotationY: Math.PI / 2 },
    { name: 'retro_arcade', x: 13.0, z: -13.0, color: '#e040fb', rotationY: -Math.PI / 2 },
    { name: 'retro_arcade', x: 15.0, z: -3.0, color: '#ff5252', rotationY: Math.PI },

    // 2. NW Room
    { name: 'oxygen_tank', x: -24.0, z: -20.0, color: '#00f0ff', rotationY: 0 },
    { name: 'oxygen_tank', x: -24.0, z: -28.0, color: '#00f0ff', rotationY: 0 },
    { name: 'hydroponic_pod', x: -20.0, z: -24.0, color: '#39ff14', rotationY: 0 },
    { name: 'hydroponic_pod', x: -28.0, z: -24.0, color: '#39ff14', rotationY: 0 },
    { name: 'hazmat_barrel', x: -26.0, z: -26.0, color: '#ff5500', rotationY: 0 },
    { name: 'emergency_station', x: -32.0, z: -20.0, color: '#ff5500', rotationY: Math.PI / 2 },
    { name: 'emergency_station', x: -19.0, z: -32.0, color: '#00f0ff', rotationY: -Math.PI / 2 },
    
    // 3. NE Room
    { name: 'server_rack', x: 24.0, z: -28.0, color: '#7c4dff', rotationY: 0 },
    { name: 'server_rack', x: 28.0, z: -28.0, color: '#00f0ff', rotationY: 0 },
    { name: 'vent_fan', x: 20.0, z: -20.0, color: '#eceff1', rotationY: 0 },
    { name: 'hazmat_barrel', x: 26.0, z: -22.0, color: '#ff5500', rotationY: 0 },
    { name: 'emergency_station', x: 32.0, z: -25.0, color: '#ff5500', rotationY: -Math.PI / 2 },
    
    // 4. SE Room
    { name: 'tool_cart', x: 28.0, z: 28.0, color: '#eceff1', rotationY: Math.PI },
    { name: 'tool_cart', x: 24.0, z: 28.0, color: '#ff5500', rotationY: Math.PI },
    { name: 'hydroponic_pod', x: 20.0, z: 25.0, color: '#39ff14', rotationY: 0 },
    { name: 'oxygen_tank', x: 26.0, z: 26.0, color: '#00f0ff', rotationY: 0 },
    { name: 'warning_light', x: 32.0, z: 32.0, color: '#ff3131', rotationY: 0 },
    
    // 5. SW Room
    { name: 'oxygen_tank', x: -28.0, z: 28.0, color: '#ff5500', rotationY: 0 },
    { name: 'oxygen_tank', x: -24.0, z: 28.0, color: '#00f0ff', rotationY: 0 },
    { name: 'tool_cart', x: -20.0, z: 24.0, color: '#eceff1', rotationY: 0 },
    { name: 'hazmat_barrel', x: -26.0, z: 26.0, color: '#ff5500', rotationY: 0 },
    { name: 'vent_fan', x: -30.0, z: 26.0, color: '#eceff1', rotationY: Math.PI / 4 },
    { name: 'warning_light', x: -32.0, z: 32.0, color: '#00f0ff', rotationY: 0 },
    { name: 'emergency_station', x: -19.0, z: 32.0, color: '#39ff14', rotationY: Math.PI / 2 }
  ];

  const placedProps = [];

  staticProps.forEach((p, idx) => {
    let sx = 1.0, sy = 1.2, sz = 1.0;
    const rawType = p.name;

    if (rawType === 'emergency_station') {
      sx = 1.2; sz = 0.7; sy = 2.0;
    } else if (rawType === 'ceiling_crane') {
      sx = 3.6; sz = 2.4; sy = 4.8;
    } else if (rawType === 'oxygen_tank') {
      sx = 2.2; sz = 0.9; sy = 3.6;
    } else if (rawType === 'vent_fan') {
      sx = 2.6; sz = 0.8; sy = 2.6;
    } else if (rawType === 'captain_chair') {
      sx = 2.0; sz = 2.0; sy = 2.8;
    } else if (rawType === 'vending_machine') {
      sx = 2.4; sz = 2.0; sy = 4.2;
    } else if (rawType === 'tool_cart') {
      sx = 1.9; sz = 1.4; sy = 1.9;
    } else if (rawType === 'hazmat_barrel') {
      sx = 1.5; sz = 1.5; sy = 2.4;
    } else if (rawType === 'server_rack') {
      sx = 2.2; sz = 2.0; sy = 4.6;
    } else if (rawType === 'hydroponic_pod') {
      sx = 1.7; sz = 1.7; sy = 4.2;
    } else if (rawType === 'warning_light') {
      sx = 0.9; sz = 0.9; sy = 0.9;
    } else if (rawType === 'toy_block') {
      sx = 2.8; sz = 2.0; sy = 2.0;
    } else if (rawType === 'toy_dice') {
      sx = 2.0; sz = 2.0; sy = 2.0;
    } else if (rawType === 'paint_can') {
      sx = 1.8; sz = 1.8; sy = 2.2;
    } else if (rawType === 'retro_arcade') {
      sx = 2.0; sz = 2.0; sy = 4.0;
    } else if (rawType === 'giant_candy') {
      sx = 2.4; sz = 1.6; sy = 1.6;
    } else if (rawType === 'multi_tier_platform') {
      sx = 7.2; sz = 7.2; sy = 3.6;
    }

    const testProp = {
      x: p.x,
      z: p.z,
      sx: sx,
      sz: sz
    };

    let isValid = true;
    
    // Check safety zones (Door zones)
    for (const zone of noSpawnZones) {
      const dx = testProp.x - zone.x;
      const dz = testProp.z - zone.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < zone.r) {
        isValid = false;
        break;
      }
    }

    // Exclusion Box (육각 패턴 구역 전체 면적 8.8m) 중첩 검증
    if (isValid && testProp.x >= hexZoneMinX && testProp.x <= hexZoneMaxX &&
        testProp.z >= hexZoneMinZ && testProp.z <= hexZoneMaxZ) {
      isValid = false;
    }

    // Check collision with static colliders (walls, built-in furniture) with a 0.3m margin
    if (isValid) {
      for (const collider of staticColliders) {
        if (intersects(testProp, collider, 1.2)) {
          isValid = false;
          break;
        }
      }
    }

    // Check collision with already placed props with a 1.2m margin
    if (isValid) {
      for (const placed of placedProps) {
        const margin = (p.name === 'multi_tier_platform' || placed.name === 'multi_tier_platform') ? 3.2 : 1.2;
        if (intersects(testProp, placed, margin)) {
          isValid = false;
          break;
        }
      }
    }

    // Nudge algorithm: If invalid, search for a clear spot nearby in a grid pattern
    if (!isValid) {
      let foundSpot = false;
      const searchRadiusOffsets = [1.0, 1.5, 2.0, 2.5, 3.0];
      const searchAngles = [0, Math.PI/4, Math.PI/2, 3*Math.PI/4, Math.PI, 5*Math.PI/4, 3*Math.PI/2, 7*Math.PI/4];

      for (const r of searchRadiusOffsets) {
        for (const angle of searchAngles) {
          const testX = p.x + Math.cos(angle) * r;
          const testZ = p.z + Math.sin(angle) * r;

          // Keep within map boundaries
          if (Math.abs(testX) > MAP_BOUNDS - 2.0 || Math.abs(testZ) > MAP_BOUNDS - 2.0) continue;

          testProp.x = testX;
          testProp.z = testZ;

          let testValid = true;
          // Check safety zones
          for (const zone of noSpawnZones) {
            const dx = testProp.x - zone.x;
            const dz = testProp.z - zone.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            if (dist < zone.r) {
              testValid = false;
              break;
            }
          }

          // Exclusion Box (육각 패턴 구역 전체 면적 8.8m) 중첩 검증
          if (testValid && testProp.x >= hexZoneMinX && testProp.x <= hexZoneMaxX &&
              testProp.z >= hexZoneMinZ && testProp.z <= hexZoneMaxZ) {
            testValid = false;
          }

          // Check static colliders
          if (testValid) {
            for (const collider of staticColliders) {
              if (intersects(testProp, collider, 1.2)) {
                testValid = false;
                break;
              }
            }
          }

          // Check already placed props
          if (testValid) {
            for (const placed of placedProps) {
              const margin = (p.name === 'multi_tier_platform' || placed.name === 'multi_tier_platform') ? 3.2 : 1.2;
              if (intersects(testProp, placed, margin)) {
                testValid = false;
                break;
              }
            }
          }

          if (testValid) {
            foundSpot = true;
            break;
          }
        }
        if (foundSpot) break;
      }

      if (foundSpot) {
        isValid = true;
      }
    }

    // Only add if we found a valid/nudged spot
    if (isValid) {
      placedProps.push({
        id: 'prop_' + idx,
        name: rawType,
        type: 'box',
        color: p.color,
        x: testProp.x,
        y: sy / 2,
        z: testProp.z,
        sx: sx,
        sy: sy,
        sz: sz,
        rotationY: p.rotationY
      });
    }
  });

  return placedProps;
}

io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);

  // Send current room list to newly connected socket
  socket.emit('room_list', getRoomList());

  socket.on('join_room', (data) => {
    const { roomName, nickname, preferredRole } = data;
    if (!roomName) return;

    socket.join(roomName);
    socket.roomName = roomName;

    // Initialize room if it doesn't exist
    if (!rooms[roomName]) {
      rooms[roomName] = {
        players: {},
        gameStarted: false,
        gameTimer: 120,
        gameTimerInterval: null,
        activeProps: generateProps(),
        gravityDirection: 1,
        hostId: socket.id
      };
    }

    const room = rooms[roomName];

    room.players[socket.id] = {
      id: socket.id,
      nickname: nickname ? nickname.substring(0, 12) : 'Astronaut',
      x: 0,
      y: 0.0,
      z: 0,
      rotationY: 0,
      preferredRole: preferredRole || 'NONE', 
      role: 'LOBBY',
      morphType: 'default',
      morphColor: '#ffffff',
      isDead: false,
      isLyingDown: false,
      isMoving: false,
      paintStrokes: [],
      isReady: false,
      score: 0
    };

    // If host is not set, set it
    if (!room.hostId) {
      room.hostId = socket.id;
    }

    socket.emit('init_data', {
      myId: socket.id,
      players: room.players,
      props: room.activeProps,
      gameStarted: room.gameStarted,
      timer: room.gameTimer,
      gravityDirection: room.gravityDirection,
      hostId: room.hostId,
      roomName: roomName
    });

    io.to(roomName).emit('host_changed', { hostId: room.hostId });
    socket.to(roomName).emit('player_joined', room.players[socket.id]);

    io.to(roomName).emit('lobby_status_updated', {
      players: room.players,
      hostId: room.hostId
    });

    broadcastRoomList();
  });

  socket.on('set_nickname', (data) => {
    const roomName = socket.roomName;
    const room = rooms[roomName];
    if (!room) return;

    if (room.players[socket.id] && data) {
      const name = (typeof data === 'object') ? (data.nickname || 'Astronaut') : data;
      const role = (typeof data === 'object') ? (data.preferredRole || 'CHAMELEON') : 'CHAMELEON';
      room.players[socket.id].nickname = name.substring(0, 12);
      room.players[socket.id].preferredRole = role;
      io.to(roomName).emit('player_updated', room.players[socket.id]);
      
      // Update lobby player list
      io.to(roomName).emit('lobby_status_updated', {
        players: room.players,
        hostId: room.hostId
      });
    }
  });

  socket.on('select_role', (data) => {
    const roomName = socket.roomName;
    const room = rooms[roomName];
    if (!room) return;

    if (room.players[socket.id] && data) {
      room.players[socket.id].preferredRole = data.preferredRole || 'CHAMELEON';
      io.to(roomName).emit('player_updated', room.players[socket.id]);
      io.to(roomName).emit('lobby_status_updated', {
        players: room.players,
        hostId: room.hostId
      });
    }
  });

  socket.on('toggle_ready', () => {
    const roomName = socket.roomName;
    const room = rooms[roomName];
    if (!room) return;

    if (room.players[socket.id]) {
      room.players[socket.id].isReady = !room.players[socket.id].isReady;
      io.to(roomName).emit('lobby_status_updated', {
        players: room.players,
        hostId: room.hostId
      });
    }
  });

  // Handle Movement
  socket.on('move', (data) => {
    const roomName = socket.roomName;
    const room = rooms[roomName];
    if (!room) return;

    if (room.players[socket.id] && !room.players[socket.id].isDead) {
      room.players[socket.id].x = data.x;
      room.players[socket.id].y = data.y;
      room.players[socket.id].z = data.z;
      room.players[socket.id].rotationY = data.rotationY;
      room.players[socket.id].isCrouched = data.isCrouched || false;
      room.players[socket.id].isLyingDown = data.isLyingDown || false;
      room.players[socket.id].isMoving = data.isMoving || false;
      
      socket.to(roomName).emit('player_moved', {
        id: socket.id,
        x: data.x,
        y: data.y,
        z: data.z,
        rotationY: data.rotationY,
        isCrouched: data.isCrouched || false,
        isLyingDown: data.isLyingDown || false,
        isMoving: data.isMoving || false
      });
    }
  });

  // Toggle gravity event
  socket.on('toggle_gravity', () => {
    const roomName = socket.roomName;
    const room = rooms[roomName];
    if (!room) return;

    if (room.gameStarted) {
      room.gravityDirection = room.gravityDirection === 1 ? -1 : 1;
      io.to(roomName).emit('gravity_toggled', {
        gravityDirection: room.gravityDirection,
        changerId: socket.id,
        nickname: room.players[socket.id] ? room.players[socket.id].nickname : '시스템'
      });

      io.to(roomName).emit('chat_message', {
        sender: 'SYSTEM',
        text: `🌀 중력 제어 장치 가동! 중력이 ${room.gravityDirection === 1 ? '정방향' : '역방향(천장)'}으로 전환되었습니다.`,
        color: '#ffaa00'
      });
    }
  });

  // Handle Morph
  socket.on('morph', (data) => {
    const roomName = socket.roomName;
    const room = rooms[roomName];
    if (!room) return;

    if (room.players[socket.id] && !room.players[socket.id].isDead) {
      room.players[socket.id].morphType = data.type;
      room.players[socket.id].morphColor = data.color;
      
      io.to(roomName).emit('player_morphed', {
        id: socket.id,
        type: data.type,
        color: data.color,
        paintStrokes: room.players[socket.id].paintStrokes || []
      });
    }
  });

  socket.on('shoot', (data) => {
    const roomName = socket.roomName;
    const room = rooms[roomName];
    if (!room) return;

    if (room.players[socket.id] && room.players[socket.id].role === 'HUNTER' && !room.players[socket.id].isDead) {
      socket.to(roomName).emit('hunter_shot', {
        hunterId: socket.id,
        origin: data.origin,
        direction: data.direction
      });
    }
  });

  socket.on('paint_stroke', (data) => {
    const roomName = socket.roomName;
    const room = rooms[roomName];
    if (!room) return;

    if (room.players[socket.id] && !room.players[socket.id].isDead) {
      if (!room.players[socket.id].paintStrokes) {
        room.players[socket.id].paintStrokes = [];
      }
      room.players[socket.id].paintStrokes.push({
        x: data.x,
        y: data.y,
        color: data.color,
        radius: data.radius
      });
      socket.to(roomName).emit('player_painted', {
        id: socket.id,
        x: data.x,
        y: data.y,
        color: data.color,
        radius: data.radius
      });
    }
  });

  socket.on('paint_stroke_end', () => {
    const roomName = socket.roomName;
    if (roomName) {
      socket.to(roomName).emit('player_paint_ended', { id: socket.id });
    }
  });

  socket.on('player_hit', (targetId) => {
    const roomName = socket.roomName;
    const room = rooms[roomName];
    if (!room) return;

    if (room.players[socket.id] && room.players[socket.id].role === 'HUNTER' && room.players[targetId] && room.players[targetId].role === 'CHAMELEON' && !room.players[targetId].isDead) {
      room.players[targetId].isDead = true;
      io.to(roomName).emit('player_eliminated', {
        targetId: targetId,
        hunterId: socket.id,
        nickname: room.players[targetId].nickname
      });

      io.to(roomName).emit('chat_message', {
        sender: 'SYSTEM',
        text: `🎯 술래가 ${room.players[targetId].nickname}님을 찾아내어 사살했습니다!`,
        color: '#ff3131'
      });

      checkGameStatus(roomName);
    }
  });

  socket.on('chat_message', (text) => {
    const roomName = socket.roomName;
    const room = rooms[roomName];
    if (!room) return;

    if (room.players[socket.id]) {
      const color = room.players[socket.id].role === 'HUNTER' ? '#ff3131' : (room.players[socket.id].role === 'CHAMELEON' ? '#39ff14' : '#8e9bb0');
      io.to(roomName).emit('chat_message', {
        sender: room.players[socket.id].nickname,
        text: text,
        color: color
      });
    }
  });

  socket.on('taunt', (data) => {
    const roomName = socket.roomName;
    const room = rooms[roomName];
    if (!room) return;

    const p = room.players[socket.id];
    if (p && p.role === 'CHAMELEON' && !p.isDead) {
      io.to(roomName).emit('taunt_triggered', {
        playerId: socket.id,
        x: data.x,
        y: data.y,
        z: data.z
      });
    }
  });

  socket.on('start_round', (data) => {
    const roomName = socket.roomName;
    const room = rooms[roomName];
    if (!room) return;

    if (socket.id === room.hostId && !room.gameStarted) {
      const customDuration = data ? parseInt(data.duration) : 120;
      startNewRound(roomName, customDuration);
    }
  });

  socket.on('leave_room', () => {
    handlePlayerLeave(socket);
  });

  socket.on('disconnect', () => {
    console.log(`Player disconnected: ${socket.id}`);
    handlePlayerLeave(socket);
  });
});

function handlePlayerLeave(socket) {
  const roomName = socket.roomName;
  if (!roomName) return;

  const room = rooms[roomName];
  if (!room) return;

  console.log(`Player ${socket.id} left room ${roomName}`);
  
  delete room.players[socket.id];
  socket.leave(roomName);
  socket.roomName = null;

  const activeIds = Object.keys(room.players);
  if (activeIds.length === 0) {
    if (room.gameTimerInterval) {
      clearInterval(room.gameTimerInterval);
    }
    if (room.scoreInterval) {
      clearInterval(room.scoreInterval);
    }
    delete rooms[roomName];
    console.log(`Room ${roomName} deleted`);
  } else {
    if (socket.id === room.hostId) {
      room.hostId = activeIds[0];
      io.to(roomName).emit('host_changed', { hostId: room.hostId });
    }

    io.to(roomName).emit('player_left', socket.id);
    io.to(roomName).emit('lobby_status_updated', {
      players: room.players,
      hostId: room.hostId
    });

    if (room.gameStarted) {
      checkGameStatus(roomName);
    }
  }

  broadcastRoomList();
}

function checkGameStatus(roomName) {
  const room = rooms[roomName];
  if (!room || !room.gameStarted) return;

  const activePlayers = Object.values(room.players);
  const chameleons = activePlayers.filter(p => p.role === 'CHAMELEON');
  const liveChameleons = chameleons.filter(p => !p.isDead);
  const hunters = activePlayers.filter(p => p.role === 'HUNTER');

  if (hunters.length === 0) {
    endGame(roomName, 'CHAMELEONS_WIN', '술래가 퇴장하여 작전이 조기 종료되었습니다.');
  } else if (chameleons.length === 0) {
    // wait
  } else if (liveChameleons.length === 0) {
    endGame(roomName, 'HUNTERS_WIN', '술래가 모든 위장자를 사살하고 우주선을 정화했습니다!');
  }
}

function startNewRound(roomName, customDuration) {
  const room = rooms[roomName];
  if (!room) return;

  const activeIds = Object.keys(room.players);
  if (activeIds.length < 1) return;

  room.gameStarted = true;
  room.gameTimer = customDuration || 120;
  room.gravityDirection = 1; // Start normal gravity
  room.activeProps = generateProps(); 

  let hunterIds = [];
  let chameleonIds = [];
  let teacherIds = [];

  // 0. 선생님 술래 분리 배정 (선생님 술래도 헌터 그룹에 합산)
  const requestedTeachers = activeIds.filter(id => room.players[id].preferredRole === 'TEACHER');
  teacherIds = [...requestedTeachers];
  hunterIds = [...requestedTeachers];

  // 나머지 인원들만 일반 배정
  const remainingIds = activeIds.filter(id => !teacherIds.includes(id));

  const requestedHunters = remainingIds.filter(id => room.players[id].preferredRole === 'HUNTER');
  const requestedChameleons = remainingIds.filter(id => room.players[id].preferredRole === 'CHAMELEON');
  const requestedNones = remainingIds.filter(id => room.players[id].preferredRole === 'NONE' || !room.players[id].preferredRole);

  if (remainingIds.length === 1) {
    const singleId = remainingIds[0];
    if (room.players[singleId].preferredRole === 'HUNTER') {
      hunterIds.push(singleId);
    } else {
      chameleonIds = [singleId];
    }
  } else if (remainingIds.length > 1) {
    const tempHunters = [...requestedHunters];
    const tempChameleons = [...requestedChameleons];

    if (tempHunters.length > 0 && tempChameleons.length === 0) {
      if (requestedNones.length > 0) {
        const randomChamIdx = Math.floor(Math.random() * requestedNones.length);
        const randomChamId = requestedNones[randomChamIdx];
        tempChameleons.push(randomChamId);
        
        requestedNones.forEach((id, idx) => {
          if (idx !== randomChamIdx) tempHunters.push(id);
        });
      } else {
        const forceChamIdx = Math.floor(Math.random() * tempHunters.length);
        const forceChamId = tempHunters[forceChamIdx];
        tempChameleons.push(forceChamId);
        tempHunters.splice(forceChamIdx, 1);
      }
      hunterIds = [...hunterIds, ...tempHunters];
      chameleonIds = tempChameleons;
    } else if (tempChameleons.length > 0 && tempHunters.length === 0) {
      if (requestedNones.length > 0) {
        const randomHunterIdx = Math.floor(Math.random() * requestedNones.length);
        const randomHunterId = requestedNones[randomHunterIdx];
        tempHunters.push(randomHunterId);
        
        requestedNones.forEach((id, idx) => {
          if (idx !== randomHunterIdx) tempChameleons.push(id);
        });
      } else {
        const forceHunterIdx = Math.floor(Math.random() * tempChameleons.length);
        const forceHunterId = tempChameleons[forceHunterIdx];
        tempHunters.push(forceHunterId);
        tempChameleons.splice(forceHunterIdx, 1);
      }
      hunterIds = [...hunterIds, ...tempHunters];
      chameleonIds = tempChameleons;
    } else if (tempHunters.length === 0 && tempChameleons.length === 0) {
      const forceHunterIdx = Math.floor(Math.random() * remainingIds.length);
      const forceHunterId = remainingIds[forceHunterIdx];
      tempHunters.push(forceHunterId);
      remainingIds.forEach(id => {
        if (id !== forceHunterId) tempChameleons.push(id);
      });
      hunterIds = [...hunterIds, ...tempHunters];
      chameleonIds = tempChameleons;
    } else {
      let extraHunters = [...tempHunters];
      let extraChameleons = [...tempChameleons];
      
      requestedNones.forEach(id => {
        if (extraHunters.length <= extraChameleons.length) {
          extraHunters.push(id);
        } else {
          extraChameleons.push(id);
        }
      });
      hunterIds = [...hunterIds, ...extraHunters];
      chameleonIds = extraChameleons;
    }
  }

  // 1. 피셔-예이츠 셔플로 스폰 포인트 섞기
  let shuffledPoints = [...SPAWN_POINTS];
  for (let i = shuffledPoints.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffledPoints[i], shuffledPoints[j]] = [shuffledPoints[j], shuffledPoints[i]];
  }

  const chameleonPlayers = [];
  
  // 플레이어들의 기본 역할 및 상태 초기화
  activeIds.forEach((id) => {
    room.players[id].isDead = false;
    room.players[id].morphType = 'default';
    room.players[id].morphColor = '#ffffff';
    room.players[id].paintStrokes = [];
    room.players[id].isReady = false;
    room.players[id].score = 0;
    room.players[id].isTeacher = teacherIds.includes(id);

    if (hunterIds.includes(id)) {
      room.players[id].role = 'HUNTER';
    } else {
      room.players[id].role = 'CHAMELEON';
      chameleonPlayers.push(id);
    }
  });

  // 2. 카멜레온 스폰 위치 무작위 할당 및 겹침 방지 오프셋 부여
  chameleonPlayers.forEach((id, idx) => {
    const basePoint = shuffledPoints[idx % shuffledPoints.length];
    
    // 미세한 무작위 오프셋(X, Z 축 각각 +-0.4m 이내)을 부여하여 정밀 겹침 튕김 현상 원천 차단
    const offsetX = (Math.random() - 0.5) * 0.8;
    const offsetZ = (Math.random() - 0.5) * 0.8;
    
    room.players[id].x = basePoint.x + offsetX;
    room.players[id].z = basePoint.z + offsetZ;
    room.players[id].y = 0.0;
  });

  // 3. 다중 헌터들의 스폰 위치 격리 및 겹침 방지 스폰 배정 (최소 격리거리 18m 보장)
  const MIN_DISTANCE = 18.0;
  const usedSpawnPoints = [];

  const allHunters = [...hunterIds, ...teacherIds];

  allHunters.forEach(hId => {
    if (!room.players[hId]) return;
    
    const hunterCandidates = SPAWN_POINTS.filter(point => {
      // 1) 이미 다른 헌터가 배정된 좌표는 제외
      for (const used of usedSpawnPoints) {
        if (used.x === point.x && used.z === point.z) return false;
      }
      // 2) 카멜레온들과의 최소 18m 격리
      for (const chamId of chameleonPlayers) {
        const cham = room.players[chamId];
        const dx = point.x - cham.x;
        const dz = point.z - cham.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < MIN_DISTANCE) return false;
      }
      return true;
    });

    let selectedHunterPoint = null;
    if (hunterCandidates.length > 0) {
      selectedHunterPoint = hunterCandidates[Math.floor(Math.random() * hunterCandidates.length)];
    } else {
      // Fallback: 가장 격리 거리가 먼 포인트를 차선책으로 선택 (이미 사용된 헌터 스폰 좌표 제외)
      let maxDistSum = -1;
      SPAWN_POINTS.forEach(point => {
        const isUsed = usedSpawnPoints.some(used => used.x === point.x && used.z === point.z);
        if (isUsed) return;

        let distSum = 0;
        chameleonPlayers.forEach(chamId => {
          const cham = room.players[chamId];
          const dx = point.x - cham.x;
          const dz = point.z - cham.z;
          distSum += Math.sqrt(dx * dx + dz * dz);
        });
        if (distSum > maxDistSum) {
          maxDistSum = distSum;
          selectedHunterPoint = point;
        }
      });
      
      if (!selectedHunterPoint) {
        selectedHunterPoint = SPAWN_POINTS.find(point => !usedSpawnPoints.some(used => used.x === point.x && used.z === point.z)) || SPAWN_POINTS[0];
      }
    }

    usedSpawnPoints.push(selectedHunterPoint);
    room.players[hId].x = selectedHunterPoint.x;
    room.players[hId].z = selectedHunterPoint.z;
    room.players[hId].y = 0.0;
  });

  io.to(roomName).emit('round_started', {
    players: room.players,
    props: room.activeProps,
    hunterId: allHunters[0] || null, // 하위 호환성 유지
    hunterIds: allHunters,           // 다중 헌터 목록 전송
    gravityDirection: room.gravityDirection
  });

  const hunterNames = allHunters.map(id => room.players[id] ? room.players[id].nickname : '').filter(n => n).join(', ');
  io.to(roomName).emit('chat_message', {
    sender: 'SYSTEM',
    text: `🚨 우주선 보안구역 작전 시작! [보안 술래]: ${hunterNames}`,
    color: '#00f0ff'
  });

  if (room.scoreInterval) clearInterval(room.scoreInterval);
  room.scoreInterval = setInterval(() => {
    const activePlayers = Object.values(room.players);
    const hunters = activePlayers.filter(p => (p.role === 'HUNTER' || p.role === 'TEACHER') && !p.isDead);
    const chameleons = activePlayers.filter(p => p.role === 'CHAMELEON' && !p.isDead);

    chameleons.forEach(c => {
      let minDistance = Infinity;
      if (hunters.length > 0) {
        hunters.forEach(h => {
          const dx = h.x - c.x;
          const dy = h.y - c.y;
          const dz = h.z - c.z;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (dist < minDistance) {
            minDistance = dist;
          }
        });
      }

      // 거리별 차등 점수
      let addedScore = 10;
      if (minDistance < 5) {
        addedScore = 60;
      } else if (minDistance < 15) {
        addedScore = 35;
      } else if (minDistance < 30) {
        addedScore = 20;
      }

      c.score = (c.score || 0) + addedScore;
    });

    const scoreData = activePlayers.map(p => ({
      id: p.id,
      nickname: p.nickname,
      role: p.role,
      score: p.score || 0
    }));

    io.to(roomName).emit('score_update', scoreData);
  }, 5000);

  if (room.gameTimerInterval) clearInterval(room.gameTimerInterval);
  room.gameTimerInterval = setInterval(() => {
    room.gameTimer--;
    io.to(roomName).emit('timer_update', room.gameTimer);

    // Emit player visual state sync every 1 second to ensure no state latency
    const visualStates = Object.keys(room.players).map(id => ({
      id: id,
      morphType: room.players[id].morphType,
      morphColor: room.players[id].morphColor,
      paintStrokes: room.players[id].paintStrokes || []
    }));
    io.to(roomName).emit('sync_players_visual', { players: visualStates });

    if (room.gameTimer <= 0) {
      clearInterval(room.gameTimerInterval);
      endGame(roomName, 'CHAMELEONS_WIN', '제한 시간 내에 위장자들을 소탕하지 못했습니다!');
    }
  }, 1000);

  broadcastRoomList();
}

function endGame(roomName, winner, reason) {
  const room = rooms[roomName];
  if (!room) return;

  room.gameStarted = false;
  if (room.gameTimerInterval) clearInterval(room.gameTimerInterval);
  if (room.scoreInterval) clearInterval(room.scoreInterval);

  // LOBBY로 변경하기 전에 플레이어 스냅샷을 생성하여 역할(CHAMELEON 등)을 보존
  const finalPlayersSnapshot = {};
  Object.keys(room.players).forEach(id => {
    finalPlayersSnapshot[id] = {
      id: room.players[id].id,
      nickname: room.players[id].nickname,
      role: room.players[id].role,
      score: room.players[id].score || 0
    };
  });

  Object.keys(room.players).forEach(id => {
    room.players[id].role = 'LOBBY';
  });

  io.to(roomName).emit('round_ended', {
    winner: winner,
    reason: reason,
    players: finalPlayersSnapshot
  });

  broadcastRoomList();
}

server.listen(PORT, () => {
  console.log(`Meccha Chameleon 3D Spaceship server running on http://localhost:${PORT}`);
});
