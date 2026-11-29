const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, '/')));

const rooms = {};

function generateRoomCode() {
    return Math.random().toString(36).substring(2, 7).toUpperCase();
}

const mapSize = { width: 3200, height: 2400 };

const roomsMap = [
    { name: 'CAFETERÍA', x: 1220, y: 140, w: 760, h: 620 },
    { name: 'ELECTRICIDAD', x: 160, y: 180, w: 780, h: 660 },
    { name: 'REACTOR', x: 160, y: 1460, w: 820, h: 740 },
    { name: 'SEGURIDAD', x: 1240, y: 1480, w: 720, h: 720 },
    { name: 'NAVEGACIÓN', x: 2260, y: 180, w: 760, h: 680 },
    { name: 'ALMACÉN', x: 2240, y: 1460, w: 780, h: 740 }
];

const walls = [
    { x: 0, y: 0, w: mapSize.width, h: 24 }, { x: 0, y: 0, w: 24, h: mapSize.height },
    { x: 0, y: mapSize.height - 24, w: mapSize.width, h: 24 }, { x: 0, y: 0, w: 0, h: 0 },
    { x: mapSize.width - 24, y: 0, w: 24, h: mapSize.height },
    { x: 1220, y: 140, w: 760, h: 24 }, { x: 1220, y: 140, w: 24, h: 230 }, { x: 1220, y: 510, w: 24, h: 250 },
    { x: 1956, y: 140, w: 24, h: 230 }, { x: 1956, y: 510, w: 24, h: 250 }, { x: 1220, y: 736, w: 280, h: 24 }, { x: 1700, y: 736, w: 280, h: 24 },
    { x: 160, y: 180, w: 780, h: 24 }, { x: 160, y: 180, w: 24, h: 660 }, { x: 916, y: 180, w: 24, h: 240 },
    { x: 916, y: 560, w: 24, h: 280 }, { x: 160, y: 816, w: 300, h: 24 }, { x: 600, y: 816, w: 340, h: 24 },
    { x: 160, y: 1460, w: 300, h: 24 }, { x: 600, y: 1460, w: 380, h: 24 }, { x: 160, y: 1460, w: 24, h: 740 },
    { x: 956, y: 1460, w: 24, h: 260 }, { x: 956, y: 1860, w: 24, h: 340 }, { x: 160, y: 2176, w: 820, h: 24 },
    { x: 1240, y: 1480, w: 260, h: 24 }, { x: 1700, y: 1480, w: 260, h: 24 }, { x: 1240, y: 1480, w: 24, h: 250 },
    { x: 1240, y: 1870, w: 24, h: 330 }, { x: 1936, y: 1480, w: 24, h: 250 }, { x: 1936, y: 1870, w: 24, h: 330 }, { x: 1240, y: 2176, w: 720, h: 24 },
    { x: 2260, y: 180, w: 760, h: 24 }, { x: 2260, y: 180, w: 24, h: 240 }, { x: 2260, y: 560, w: 24, h: 300 },
    { x: 2996, y: 180, w: 24, h: 680 }, { x: 2260, y: 836, w: 300, h: 24 }, { x: 2700, y: 836, w: 320, h: 24 },
    { x: 2240, y: 1460, w: 320, h: 24 }, { x: 2700, y: 1460, w: 320, h: 24 }, { x: 2240, y: 1460, w: 24, h: 260 },
    { x: 2240, y: 1860, w: 24, h: 340 }, { x: 2996, y: 1460, w: 24, h: 740 }, { x: 2240, y: 2176, w: 780, h: 24 },
    { x: 1060, y: 980, w: 1080, h: 24 }, { x: 1060, y: 1340, w: 1080, h: 24 }, { x: 1060, y: 980, w: 24, h: 120 },
    { x: 1060, y: 1240, w: 24, h: 124 }, { x: 2116, y: 980, w: 24, h: 120 }, { x: 2116, y: 1240, w: 24, h: 124 }
];

const initialPropsTemplate = [
    { id: 1, type: 'table', x: 1420, y: 310, w: 120, h: 50, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 2, type: 'table', x: 1680, y: 310, w: 120, h: 50, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 3, type: 'table', x: 1420, y: 530, w: 120, h: 50, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 4, type: 'table', x: 1680, y: 530, w: 120, h: 50, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 5, type: 'table', x: 340, y: 360, w: 150, h: 46, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 6, type: 'table', x: 620, y: 520, w: 140, h: 46, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 7, type: 'box', x: 360, y: 1650, w: 80, h: 80, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 8, type: 'box', x: 680, y: 1820, w: 80, h: 80, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 9, type: 'table', x: 1420, y: 1680, w: 130, h: 46, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 10, type: 'table', x: 1660, y: 1880, w: 130, h: 46, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 11, type: 'box', x: 2480, y: 380, w: 90, h: 90, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 12, type: 'table', x: 2740, y: 560, w: 120, h: 46, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 13, type: 'box', x: 2420, y: 1640, w: 84, h: 84, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 14, type: 'box', x: 2720, y: 1640, w: 84, h: 84, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 15, type: 'box', x: 2560, y: 1920, w: 90, h: 84, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 16, type: 'box', x: 1380, y: 1140, w: 66, h: 66, hp: 5, maxHp: 5, hitFlash: 0 },
    { id: 17, type: 'box', x: 1760, y: 1140, w: 66, h: 66, hp: 5, maxHp: 5, hitFlash: 0 }
];

const tasksTemplate = [
    { id: 1, x: 1860, y: 240, name: 'Limpiar Filtro de Aire', room: 'Cafetería', completed: false, radius: 25 },
    { id: 2, x: 260, y: 280, name: 'Desviar Energía', room: 'Electricidad', completed: false, radius: 25 },
    { id: 3, x: 260, y: 2060, name: 'Calibrar Motor', room: 'Reactor', completed: false, radius: 25 },
    { id: 4, x: 2880, y: 280, name: 'Establecer RUMBO', room: 'Navegación', completed: false, radius: 25 },
    { id: 5, x: 1600, y: 2060, name: 'Descargar Datos', room: 'Seguridad', completed: false, radius: 25 },
    { id: 6, x: 2880, y: 2060, name: 'Ordenar Suministros', room: 'Almacén', completed: false, radius: 25 }
];

const vents = [
    { id: 0, x: 1300, y: 220 }, { id: 1, x: 820, y: 260 }, { id: 2, x: 860, y: 2080 },
    { id: 3, x: 1860, y: 2080 }, { id: 4, x: 2340, y: 260 }, { id: 5, x: 2340, y: 2080 }
];

const emergencyButton = { x: 1600, y: 440, radius: 38 };

function checkWallCollision(x, y, radius, propsList) {
    const hitWall = walls.some(w => x + radius > w.x && x - radius < w.x + w.w && y + radius > w.y && y - radius < w.y + w.h);
    if (hitWall) return true;
    return propsList.some(p => {
        const closestX = Math.max(p.x, Math.min(x, p.x + p.w));
        const closestY = Math.max(p.y, Math.min(y, p.y + p.h));
        const dx = x - closestX;
        const dy = y - closestY;
        return (dx * dx + dy * dy) < (radius * radius);
    });
}

function findSafeSpawn(propsList) {
    for (let attempt = 0; attempt < 50; attempt++) {
        const x = 120 + Math.random() * (mapSize.width - 240);
        const y = 120 + Math.random() * (mapSize.height - 240);
        if (!checkWallCollision(x, y, 26, propsList)) return { x, y };
    }
    return { x: 1600, y: 1170 };
}

function checkWinCondition(room) {
    if (!room || !room.started || room.gameOver) return;

    const allPlayers = Object.values(room.players);
    const alivePlayers = allPlayers.filter(p => !p.isDead);
    const aliveImpostors = alivePlayers.filter(p => p.role === 'impostor');
    const aliveInnocents = alivePlayers.filter(p => p.role !== 'impostor');
    const allTasksDone = room.tasks.length > 0 && room.tasks.every(t => t.completed);

    let winner = null; // 'crew' | 'impostor'
    let reason = '';

    if (allTasksDone) {
        winner = 'crew';
        reason = '¡Se completaron todas las tareas de la nave!';
    } else if (aliveImpostors.length === 0) {
        winner = 'crew';
        reason = '¡El Impostor fue eliminado!';
    } else if (aliveImpostors.length >= aliveInnocents.length) {
        winner = 'impostor';
        reason = '¡Los Impostores superan o igualan a los tripulantes!';
    }

    if (!winner) return;

    room.gameOver = true;
    allPlayers.forEach(p => {
        if (p.isBot) return;
        const playerWon = (p.role === 'impostor' && winner === 'impostor') || (p.role !== 'impostor' && winner === 'crew');
        io.to(p.id).emit('gameOver', {
            won: playerWon,
            winner,
            reason,
            isHost: p.id === room.hostId
        });
    });
}

function resetRoomToLobby(room) {
    room.started = false;
    room.gameOver = false;
    room.bullets = [];
    room.votes = {};
    room.props = initialPropsTemplate.map(p => ({ ...p }));
    room.tasks = tasksTemplate.map(t => ({ ...t }));

    Object.values(room.players).forEach((p, idx) => {
        p.role = 'crewmate';
        p.isDead = false;
        p.inVent = false;
        p.hasGunDrawn = false;
        p.carriedPropId = null;
        p.x = 1520 + (idx % 5) * 40;
        p.y = 500 + Math.floor(idx / 5) * 40;
    });

    io.to(room.code).emit('returnedToLobby', { players: Object.values(room.players) });
}

io.on('connection', (socket) => {
    let currentRoom = null;

    socket.on('createRoom', ({ name, color }) => {
        const code = generateRoomCode();
        rooms[code] = {
            code,
            hostId: socket.id,
            started: false,
            gameOver: false,
            players: {},
            bullets: [],
            votes: {},
            botCount: 0,
            props: initialPropsTemplate.map(p => ({ ...p })),
            tasks: tasksTemplate.map(t => ({ ...t }))
        };

        rooms[code].players[socket.id] = {
            id: socket.id, name, color, x: 1600, y: 520, radius: 22, speed: 4.2,
            role: 'crewmate', isDead: false, inVent: false, isHost: true, isBot: false,
            angle: 0, hasGunDrawn: false, lastShotTime: 0, carriedPropId: null
        };

        socket.join(code);
        currentRoom = code;
        socket.emit('roomJoined', { code, isHost: true, myId: socket.id });
        io.to(code).emit('lobbyUpdate', { players: Object.values(rooms[code].players) });
    });

    socket.on('joinRoom', ({ code, name, color }) => {
        const room = rooms[code];
        if (!room) return socket.emit('notification', 'La sala no existe.');
        if (room.started) return socket.emit('notification', 'La partida ya comenzó.');

        room.players[socket.id] = {
            id: socket.id, name, color, x: 1600, y: 520, radius: 22, speed: 4.2,
            role: 'crewmate', isDead: false, inVent: false, isHost: false, isBot: false,
            angle: 0, hasGunDrawn: false, lastShotTime: 0, carriedPropId: null
        };

        socket.join(code);
        currentRoom = code;
        socket.emit('roomJoined', { code, isHost: false, myId: socket.id });
        io.to(code).emit('lobbyUpdate', { players: Object.values(room.players) });
    });

    socket.on('addBot', () => {
        const room = rooms[currentRoom];
        if (!room || room.hostId !== socket.id || room.started) return;

        const botId = `bot_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const botNames = ['Rojo', 'Verde', 'Amarillo', 'Morado', 'Naranja', 'Rosa', 'Cian'];
        const botColors = ['#ef4444', '#10b981', '#f59e0b', '#a855f7', '#f97316', '#ec4899', '#06b6d4'];
        const spawn = findSafeSpawn(room.props);
        const target = findSafeSpawn(room.props);

        room.players[botId] = {
            id: botId, name: botNames[room.botCount % botNames.length], color: botColors[room.botCount % botColors.length],
            x: spawn.x, y: spawn.y, radius: 22, speed: 2.3,
            targetX: target.x, targetY: target.y, role: 'crewmate', isDead: false, inVent: false,
            isHost: false, isBot: true, angle: 0, hasGunDrawn: false, carriedPropId: null
        };

        room.botCount++;
        io.to(currentRoom).emit('lobbyUpdate', { players: Object.values(room.players) });
    });

    socket.on('removeBot', () => {
        const room = rooms[currentRoom];
        if (!room || room.hostId !== socket.id || room.started) return;

        const botIds = Object.keys(room.players).filter(id => room.players[id].isBot);
        if (botIds.length > 0) {
            delete room.players[botIds[botIds.length - 1]];
            io.to(currentRoom).emit('lobbyUpdate', { players: Object.values(room.players) });
        }
    });

    socket.on('startGame', () => {
        const room = rooms[currentRoom];
        if (!room || room.hostId !== socket.id) return;

        room.started = true;
        room.gameOver = false;
        room.bullets = [];
        room.votes = {};
        room.props = initialPropsTemplate.map(p => ({ ...p }));
        room.tasks = tasksTemplate.map(t => ({ ...t }));

        const playerList = Object.values(room.players);
        playerList.forEach(p => {
            p.role = 'crewmate';
            p.isDead = false;
            p.inVent = false;
            p.hasGunDrawn = false;
            p.carriedPropId = null;
        });

        const impIdx = Math.floor(Math.random() * playerList.length);
        playerList[impIdx].role = 'impostor';

        if (playerList.length > 2) {
            const detIdx = (impIdx + 1) % playerList.length;
            playerList[detIdx].role = 'detective';
        }

        io.to(currentRoom).emit('gameStarted', {
            players: room.players,
            walls, roomsMap, props: room.props, tasks: room.tasks, vents, emergencyButton
        });
    });

    socket.on('backToLobby', () => {
        const room = rooms[currentRoom];
        if (!room || room.hostId !== socket.id) return;
        resetRoomToLobby(room);
    });

    socket.on('playerInput', (data) => {
        const room = rooms[currentRoom];
        if (!room || !room.started || room.gameOver || !room.players[socket.id]) return;

        const p = room.players[socket.id];
        if (p.isDead || p.inVent) return;

        if (data.angle !== undefined) p.angle = data.angle;

        if (data.dx !== undefined && data.dy !== undefined) {
            const speed = p.speed * (p.carriedPropId ? 0.82 : 1.0);
            const nextX = p.x + data.dx * speed;
            const nextY = p.y + data.dy * speed;

            if (!checkWallCollision(nextX, p.y, p.radius, room.props)) p.x = nextX;
            if (!checkWallCollision(p.x, nextY, p.radius, room.props)) p.y = nextY;

            if (p.carriedPropId) {
                const carried = room.props.find(pr => pr.id === p.carriedPropId);
                if (carried) {
                    const holdDist = p.radius + Math.max(carried.w, carried.h) * 0.55 + 8;
                    carried.x = p.x + Math.cos(p.angle) * holdDist - carried.w / 2;
                    carried.y = p.y + Math.sin(p.angle) * holdDist - carried.h / 2;
                }
            }
        }

        if (data.gunDrawn !== undefined && (p.role === 'impostor' || p.role === 'detective')) {
            p.hasGunDrawn = Boolean(data.gunDrawn);
        }
    });

    socket.on('shoot', () => {
        const room = rooms[currentRoom];
        if (!room || !room.started || room.gameOver || !room.players[socket.id]) return;
        const p = room.players[socket.id];

        if (p.isDead || p.inVent || !p.hasGunDrawn || (p.role !== 'impostor' && p.role !== 'detective')) return;

        const now = Date.now();
        if (now - p.lastShotTime < 300) return;
        p.lastShotTime = now;

        const muzzleDist = p.radius + 18;
        room.bullets.push({
            id: `${Date.now()}_${Math.random()}`,
            x: p.x + Math.cos(p.angle) * muzzleDist,
            y: p.y + Math.sin(p.angle) * muzzleDist,
            vx: Math.cos(p.angle) * 28,
            vy: Math.sin(p.angle) * 28,
            radius: 4,
            life: 65,
            ownerId: p.id,
            ownerRole: p.role
        });
    });

    socket.on('toggleVent', () => {
        const room = rooms[currentRoom];
        if (!room || !room.started || room.gameOver || !room.players[socket.id]) return;
        const p = room.players[socket.id];
        if (p.role !== 'impostor' || p.isDead) return;

        if (p.inVent) {
            p.inVent = false;
            socket.emit('notification', 'Has salido de la alcantarilla.');
        } else {
            const idx = vents.findIndex(v => Math.hypot(p.x - v.x, p.y - v.y) < p.radius + 34);
            if (idx !== -1) {
                p.inVent = true;
                p.hasGunDrawn = false;
                p.carriedPropId = null;
                const next = vents[(idx + 1) % vents.length];
                p.x = next.x;
                p.y = next.y;
                socket.emit('notification', 'Te has movido por los conductos.');
            } else {
                socket.emit('notification', 'No estás cerca de una alcantarilla.');
            }
        }
    });

    socket.on('completeTask', (taskId) => {
        const room = rooms[currentRoom];
        if (!room || !room.started || room.gameOver || !room.players[socket.id]) return;
        const p = room.players[socket.id];
        if (p.isDead || p.role === 'impostor') return;

        const task = room.tasks.find(t => t.id === taskId && !t.completed);
        if (!task) return;
        if (Math.hypot(p.x - task.x, p.y - task.y) > task.radius + p.radius + 35) return;

        task.completed = true;
        io.to(room.code).emit('tasksUpdate', room.tasks);
        io.to(room.code).emit('notification', `¡Tarea "${task.name}" completada!`);
        checkWinCondition(room);
    });

    socket.on('actionPress', () => {
        const room = rooms[currentRoom];
        if (!room || !room.started || room.gameOver || !room.players[socket.id]) return;
        const p = room.players[socket.id];
        if (p.isDead) return;

        if (p.carriedPropId) {
            p.carriedPropId = null;
            socket.emit('notification', 'Soltaste el obstáculo.');
            return;
        }

        let nearestProp = null;
        let minDist = 68;
        room.props.forEach(pr => {
            const closestX = Math.max(pr.x, Math.min(p.x, pr.x + pr.w));
            const closestY = Math.max(pr.y, Math.min(p.y, pr.y + pr.h));
            const d = Math.hypot(p.x - closestX, p.y - closestY);
            if (d < minDist) { minDist = d; nearestProp = pr; }
        });

        if (nearestProp) {
            if (p.role === 'impostor') {
                nearestProp.hp -= 1;
                nearestProp.hitFlash = 8;
                if (nearestProp.hp <= 0) {
                    room.props = room.props.filter(pr => pr.id !== nearestProp.id);
                    io.to(room.code).emit('notification', '¡Un obstáculo ha sido destruido!');
                } else {
                    socket.emit('notification', `Golpeaste el obstáculo (${nearestProp.maxHp - nearestProp.hp}/${nearestProp.maxHp} daño).`);
                }
            } else {
                p.carriedPropId = nearestProp.id;
                socket.emit('notification', 'Llevando obstáculo. Pulsa E para soltar.');
            }
            return;
        }

        if (Math.hypot(p.x - emergencyButton.x, p.y - emergencyButton.y) < emergencyButton.radius + p.radius + 24) {
            room.votes = {};
            const aliveList = Object.values(room.players).filter(pl => !pl.isDead);
            io.to(room.code).emit('emergencyMeeting', {
                callerName: p.name,
                candidates: aliveList.map(pl => ({ id: pl.id, name: pl.name, color: pl.color }))
            });
            return;
        }

        if (p.role !== 'impostor') {
            const task = room.tasks.find(t => !t.completed && Math.hypot(p.x - t.x, p.y - t.y) < t.radius + p.radius + 20);
            if (task) {
                socket.emit('openTask', task);
            }
        }
    });

    socket.on('castVote', ({ targetId }) => {
        const room = rooms[currentRoom];
        if (!room || !room.started || room.gameOver || !room.players[socket.id]) return;
        const voter = room.players[socket.id];
        if (voter.isDead) return;

        room.votes[socket.id] = targetId || 'skip';
        const aliveHumans = Object.values(room.players).filter(pl => !pl.isDead && !pl.isBot);

        if (Object.keys(room.votes).length >= aliveHumans.length) {
            const counts = {};
            Object.values(room.votes).forEach(v => {
                counts[v] = (counts[v] || 0) + 1;
            });

            let topChoice = 'skip';
            let maxVotes = 0;
            let tie = false;

            for (const [choice, cnt] of Object.entries(counts)) {
                if (cnt > maxVotes) {
                    maxVotes = cnt;
                    topChoice = choice;
                    tie = false;
                } else if (cnt === maxVotes) {
                    tie = true;
                }
            }

            let message = 'Se saltó la votación. Nadie fue eliminado.';
            if (!tie && topChoice !== 'skip' && room.players[topChoice]) {
                const ejected = room.players[topChoice];
                ejected.isDead = true;
                ejected.hasGunDrawn = false;
                ejected.carriedPropId = null;
                message = `¡${ejected.name} fue eliminado por votación!`;
            }

            room.votes = {};
            io.to(room.code).emit('meetingEnded', { message });
            checkWinCondition(room);
        }
    });

    socket.on('disconnect', () => {
        if (currentRoom && rooms[currentRoom]) {
            const room = rooms[currentRoom];
            const wasHost = room.hostId === socket.id;
            delete room.players[socket.id];
            delete room.votes[socket.id];

            const remaining = Object.values(room.players);
            if (remaining.length === 0) {
                delete rooms[currentRoom];
                return;
            }

            if (wasHost) {
                const nextHost = remaining.find(p => !p.isBot) || remaining[0];
                room.hostId = nextHost.id;
                nextHost.isHost = true;
            }

            io.to(currentRoom).emit('lobbyUpdate', { players: remaining });
            checkWinCondition(room);
        }
    });
});

setInterval(() => {
    Object.values(rooms).forEach(room => {
        if (!room.started || room.gameOver) return;

        Object.values(room.players).forEach(p => {
            if (p.isBot && !p.isDead) {
                const dx = p.targetX - p.x;
                const dy = p.targetY - p.y;
                const dist = Math.hypot(dx, dy);
                if (dist < 14) {
                    const nextTarget = findSafeSpawn(room.props);
                    p.targetX = nextTarget.x;
                    p.targetY = nextTarget.y;
                } else {
                    p.angle = Math.atan2(dy, dx);
                    const nextX = p.x + (dx / dist) * p.speed;
                    const nextY = p.y + (dy / dist) * p.speed;
                    const movedX = !checkWallCollision(nextX, p.y, p.radius, room.props);
                    const movedY = !checkWallCollision(p.x, nextY, p.radius, room.props);
                    if (movedX) p.x = nextX;
                    if (movedY) p.y = nextY;
                    if (!movedX && !movedY) {
                        const nextTarget = findSafeSpawn(room.props);
                        p.targetX = nextTarget.x;
                        p.targetY = nextTarget.y;
                    }
                }
            }
        });

        for (let i = room.bullets.length - 1; i >= 0; i--) {
            const b = room.bullets[i];
            b.x += b.vx;
            b.y += b.vy;
            b.life--;

            const hitWall = checkWallCollision(b.x, b.y, b.radius, room.props);
            if (b.life <= 0 || hitWall) {
                room.bullets.splice(i, 1);
                continue;
            }

            for (const target of Object.values(room.players)) {
                if (target.id !== b.ownerId && !target.isDead && !target.inVent) {
                    if (Math.hypot(b.x - target.x, b.y - target.y) <= b.radius + target.radius) {
                        const shooter = room.players[b.ownerId];
                        target.isDead = true;
                        target.hasGunDrawn = false;
                        target.carriedPropId = null;
                        room.bullets.splice(i, 1);

                        if (shooter && shooter.role === 'detective' && target.role !== 'impostor') {
                            shooter.isDead = true;
                            shooter.hasGunDrawn = false;
                            shooter.carriedPropId = null;
                            io.to(room.code).emit('notification', `¡${shooter.name} disparó a un inocente (${target.name}) y cayó!`);
                        } else {
                            io.to(room.code).emit('notification', `¡${target.name} fue eliminado de un disparo!`);
                        }
                        checkWinCondition(room);
                        break;
                    }
                }
            }
        }

        io.to(room.code).emit('gameState', {
            players: room.players,
            bullets: room.bullets,
            props: room.props
        });
    });
}, 1000 / 60);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Servidor ejecutándose en http://localhost:${PORT}`));