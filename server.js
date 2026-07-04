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

app.use(express.static(__dirname));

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

// Generate spaceship-themed props
function generateProps() {
  const staticProps = [
    // 1. Central Lobby & Reactor Ring Corridor Props (x: -15 to 15, z: -15 to 15)
    { name: 'warning_light', x: -5.0, z: -5.0, color: '#00f0ff', rotationY: 0 },
    { name: 'warning_light', x: 5.0, z: 5.0, color: '#ff5500', rotationY: 0 },
    { name: 'warning_light', x: -5.0, z: 5.0, color: '#39ff14', rotationY: 0 },
    { name: 'warning_light', x: 5.0, z: -5.0, color: '#7c4dff', rotationY: 0 },
    { name: 'vending_machine', x: -12.0, z: -2.0, color: '#eceff1', rotationY: 0 },
    { name: 'vending_machine', x: -12.0, z: 2.0, color: '#ff5500', rotationY: 0 },
    { name: 'server_rack', x: 12.0, z: -2.0, color: '#7c4dff', rotationY: 0 },
    { name: 'server_rack', x: 12.0, z: 2.0, color: '#00f0ff', rotationY: 0 },
    { name: 'tool_cart', x: 0.0, z: 12.0, color: '#ff5500', rotationY: Math.PI / 2 },
    { name: 'tool_cart', x: 0.0, z: -12.0, color: '#39ff14', rotationY: -Math.PI / 2 },
    { name: 'hazmat_barrel', x: -9.0, z: -9.0, color: '#ff5500', rotationY: 0 },
    { name: 'hazmat_barrel', x: 9.0, z: 9.0, color: '#ff5500', rotationY: 0 },
    
    // 2. NW Room (North-West Engine/Lab Area: x: -34 to -18, z: -34 to -18)
    { name: 'oxygen_tank', x: -24.0, z: -20.0, color: '#00f0ff', rotationY: 0 },
    { name: 'oxygen_tank', x: -24.0, z: -28.0, color: '#00f0ff', rotationY: 0 },
    { name: 'hydroponic_pod', x: -20.0, z: -24.0, color: '#39ff14', rotationY: 0 },
    { name: 'hydroponic_pod', x: -28.0, z: -24.0, color: '#39ff14', rotationY: 0 },
    { name: 'hazmat_barrel', x: -26.0, z: -26.0, color: '#ff5500', rotationY: 0 },
    { name: 'emergency_station', x: -32.0, z: -20.0, color: '#ff5500', rotationY: Math.PI / 2 },
    { name: 'emergency_station', x: -19.0, z: -32.0, color: '#00f0ff', rotationY: -Math.PI / 2 },
    
    // 3. NE Room (North-East Research Lab: x: 18 to 34, z: -34 to -18)
    { name: 'server_rack', x: 24.0, z: -28.0, color: '#7c4dff', rotationY: 0 },
    { name: 'server_rack', x: 28.0, z: -28.0, color: '#00f0ff', rotationY: 0 },
    { name: 'vent_fan', x: 20.0, z: -20.0, color: '#eceff1', rotationY: 0 },
    { name: 'hazmat_barrel', x: 26.0, z: -22.0, color: '#ff5500', rotationY: 0 },
    { name: 'emergency_station', x: 32.0, z: -25.0, color: '#ff5500', rotationY: -Math.PI / 2 },
    
    // 4. SE Room (South-East Lounge Rest Area: x: 18 to 34, z: 18 to 34)
    { name: 'tool_cart', x: 28.0, z: 28.0, color: '#eceff1', rotationY: Math.PI },
    { name: 'tool_cart', x: 24.0, z: 28.0, color: '#ff5500', rotationY: Math.PI },
    { name: 'hydroponic_pod', x: 20.0, z: 25.0, color: '#39ff14', rotationY: 0 },
    { name: 'oxygen_tank', x: 26.0, z: 26.0, color: '#00f0ff', rotationY: 0 },
    { name: 'warning_light', x: 32.0, z: 32.0, color: '#ff3131', rotationY: 0 },
    
    // 5. SW Room (South-West Crew Quarters: x: -34 to -18, z: 18 to 34)
    { name: 'oxygen_tank', x: -28.0, z: 28.0, color: '#ff5500', rotationY: 0 },
    { name: 'oxygen_tank', x: -24.0, z: 28.0, color: '#00f0ff', rotationY: 0 },
    { name: 'tool_cart', x: -20.0, z: 24.0, color: '#eceff1', rotationY: 0 },
    { name: 'hazmat_barrel', x: -26.0, z: 26.0, color: '#ff5500', rotationY: 0 },
    { name: 'vent_fan', x: -30.0, z: 26.0, color: '#eceff1', rotationY: Math.PI / 4 },
    { name: 'warning_light', x: -32.0, z: 32.0, color: '#00f0ff', rotationY: 0 },
    { name: 'emergency_station', x: -19.0, z: 32.0, color: '#39ff14', rotationY: Math.PI / 2 }
  ];

  const props = [];
  staticProps.forEach((p, i) => {
    let sx = 1.0, sy = 1.2, sz = 1.0;
    const rawType = p.name;

    if (rawType === 'emergency_station') {
      sx = 0.6; sz = 0.35; sy = 1.0;
    } else if (rawType === 'ceiling_crane') {
      sx = 1.8; sz = 1.2; sy = 2.4;
    } else if (rawType === 'oxygen_tank') {
      sx = 1.1; sz = 0.45; sy = 1.8;
    } else if (rawType === 'vent_fan') {
      sx = 1.3; sz = 0.4; sy = 1.3;
    } else if (rawType === 'captain_chair') {
      sx = 1.0; sz = 1.0; sy = 1.4;
    } else if (rawType === 'vending_machine') {
      sx = 1.2; sz = 1.0; sy = 2.1;
    } else if (rawType === 'tool_cart') {
      sx = 0.95; sz = 0.7; sy = 0.95;
    } else if (rawType === 'hazmat_barrel') {
      sx = 0.75; sz = 0.75; sy = 1.2;
    } else if (rawType === 'server_rack') {
      sx = 1.1; sz = 1.0; sy = 2.3;
    } else if (rawType === 'hydroponic_pod') {
      sx = 0.85; sz = 0.85; sy = 2.1;
    } else if (rawType === 'warning_light') {
      sx = 0.45; sz = 0.45; sy = 0.45;
    }

    props.push({
      id: 'prop_' + i,
      name: rawType,
      type: 'box',
      color: p.color,
      x: p.x,
      y: sy / 2,
      z: p.z,
      sx: sx,
      sy: sy,
      sz: sz,
      rotationY: p.rotationY
    });
  });

  return props;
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
      y: 1.4,
      z: 0,
      rotationY: 0,
      preferredRole: preferredRole || 'CHAMELEON', 
      role: 'LOBBY',
      morphType: 'default',
      morphColor: '#ffffff',
      isDead: false,
      paintStrokes: [],
      isReady: false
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
      
      socket.to(roomName).emit('player_moved', {
        id: socket.id,
        x: data.x,
        y: data.y,
        z: data.z,
        rotationY: data.rotationY,
        isCrouched: data.isCrouched || false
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
        color: data.color
      });
      socket.to(roomName).emit('player_painted', {
        id: socket.id,
        x: data.x,
        y: data.y,
        color: data.color
      });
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

  let hunterId = null;

  if (activeIds.length === 1) {
    const singleId = activeIds[0];
    if (room.players[singleId].preferredRole === 'HUNTER') {
      hunterId = singleId;
    }
  } else {
    const requestedHunters = activeIds.filter(id => room.players[id].preferredRole === 'HUNTER');
    if (requestedHunters.length > 0) {
      hunterId = requestedHunters[Math.floor(Math.random() * requestedHunters.length)];
    } else {
      hunterId = activeIds[Math.floor(Math.random() * activeIds.length)];
    }
  }

  activeIds.forEach((id) => {
    room.players[id].isDead = false;
    room.players[id].morphType = 'default';
    room.players[id].morphColor = '#ffffff';
    room.players[id].paintStrokes = [];
    room.players[id].isReady = false;

    if (id === hunterId) {
      room.players[id].role = 'HUNTER';
      room.players[id].x = 30;
      room.players[id].z = 30;
      room.players[id].y = 1.4; 
    } else {
      room.players[id].role = 'CHAMELEON';
      room.players[id].x = (Math.random() - 0.5) * 20;
      room.players[id].z = (Math.random() - 0.5) * 20;
      room.players[id].y = 1.4;
    }
  });

  io.to(roomName).emit('round_started', {
    players: room.players,
    props: room.activeProps,
    hunterId: hunterId,
    gravityDirection: room.gravityDirection
  });

  const hunterName = (hunterId && room.players[hunterId]) ? room.players[hunterId].nickname : '없음 (싱글 테스트)';
  io.to(roomName).emit('chat_message', {
    sender: 'SYSTEM',
    text: `🚨 우주선 보안구역 작전 시작! [보안 술래]: ${hunterName}`,
    color: '#00f0ff'
  });

  if (room.gameTimerInterval) clearInterval(room.gameTimerInterval);
  room.gameTimerInterval = setInterval(() => {
    room.gameTimer--;
    io.to(roomName).emit('timer_update', room.gameTimer);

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

  Object.keys(room.players).forEach(id => {
    room.players[id].role = 'LOBBY';
  });

  io.to(roomName).emit('round_ended', {
    winner: winner,
    reason: reason,
    players: room.players
  });

  broadcastRoomList();
}

server.listen(PORT, () => {
  console.log(`Meccha Chameleon 3D Spaceship server running on http://localhost:${PORT}`);
});
