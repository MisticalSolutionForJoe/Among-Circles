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

const mapSize = { width: 4600, height: 3400 };
const MAX_PLAYERS = 16;
const BASE_PLAYER_SPEED = 4.2;
const SPRINT_MULTIPLIER = 1.45;
const STAMINA_DRAIN_PER_SEC = 34;
const STAMINA_REGEN_PER_SEC = 22;
const TASKS_PER_CREWMATE = 4;
const SABOTAGE_COOLDOWN_MS = 20000;
const INITIAL_AMMO = 2;
const MELEE_KILL_RANGE = 76;
const MELEE_COOLDOWN_MS = 700;
const BOT_DISGUISE_PROX_RADIUS = 310;
const BOT_FOLLOW_PROX_RADIUS = 290;
const BOT_FOLLOW_CHANCE_PER_SEC = 0.06;
const BOT_FOLLOW_COOLDOWN_MS = 18000;
const BOT_TASK_VISIT_CHANCE = 0.35;

const roomsMap = [
    {
        name: 'PUENTE DE MANDO',
        lit: true,
        labelX: 2300,
        labelY: 340,
        points: [
            { x: 1860, y: 240 },
            { x: 2740, y: 240 },
            { x: 2740, y: 880 },
            { x: 1860, y: 880 }
        ]
    },
    {
        name: 'LABORATORIO',
        lit: false,
        labelX: 680,
        labelY: 340,
        points: [
            { x: 240, y: 260 },
            { x: 1120, y: 260 },
            { x: 1120, y: 1020 },
            { x: 240, y: 1020 }
        ]
    },
    {
        name: 'HANGAR',
        lit: false,
        labelX: 3890,
        labelY: 340,
        points: [
            { x: 3440, y: 260 },
            { x: 4340, y: 260 },
            { x: 4340, y: 1040 },
            { x: 3440, y: 1040 }
        ]
    },
    {
        name: 'COMEDOR',
        lit: true,
        labelX: 1460,
        labelY: 1240,
        points: [
            { x: 1120, y: 1180 },
            { x: 1800, y: 1180 },
            { x: 1800, y: 1780 },
            { x: 1120, y: 1780 }
        ]
    },
    {
        name: 'ARMERÍA',
        lit: false,
        labelX: 3140,
        labelY: 1240,
        points: [
            { x: 2800, y: 1180 },
            { x: 3480, y: 1180 },
            { x: 3480, y: 1780 },
            { x: 2800, y: 1780 }
        ]
    },
    {
        name: 'SALA DE MÁQUINAS',
        lit: false,
        labelX: 650,
        labelY: 2220,
        points: [
            { x: 220, y: 2140 },
            { x: 1080, y: 2140 },
            { x: 1080, y: 3080 },
            { x: 220, y: 3080 }
        ]
    },
    {
        name: 'COMUNICACIONES',
        lit: false,
        labelX: 2300,
        labelY: 2250,
        points: [
            { x: 1860, y: 2180 },
            { x: 2740, y: 2180 },
            { x: 2740, y: 3080 },
            { x: 1860, y: 3080 }
        ]
    },
    {
        name: 'ENFERMERÍA',
        lit: true,
        labelX: 3890,
        labelY: 2240,
        points: [
            { x: 3460, y: 2160 },
            { x: 4320, y: 2160 },
            { x: 4320, y: 3080 },
            { x: 3460, y: 3080 }
        ]
    },
    {
        name: 'BÓVEDA',
        lit: false,
        labelX: 2300,
        labelY: 1380,
        points: [
            { x: 2040, y: 1320 },
            { x: 2560, y: 1320 },
            { x: 2560, y: 1680 },
            { x: 2040, y: 1680 }
        ]
    }
];

const walls = [
    // Bordes exteriores del mapa
    { x: 0, y: 0, w: mapSize.width, h: 28 },
    { x: 0, y: mapSize.height - 28, w: mapSize.width, h: 28 },
    { x: 0, y: 0, w: 28, h: mapSize.height },
    { x: mapSize.width - 28, y: 0, w: 28, h: mapSize.height },

    // --- HABITACIONES CERRADAS CON 1 A 3 ENTRADAS ---
    // 1. Puente de Mando (2 entradas abajo: x 2020..2180 y x 2420..2580)
    { x: 1860, y: 240, w: 880, h: 28 },
    { x: 1860, y: 240, w: 28, h: 640 },
    { x: 2712, y: 240, w: 28, h: 640 },
    { x: 1860, y: 852, w: 160, h: 28 },
    { x: 2180, y: 852, w: 240, h: 28 },
    { x: 2580, y: 852, w: 160, h: 28 },

    // 2. Laboratorio (2 entradas: derecha y 560..720, abajo x 600..760)
    { x: 240, y: 260, w: 880, h: 28 },
    { x: 240, y: 260, w: 28, h: 760 },
    { x: 1092, y: 260, w: 28, h: 300 },
    { x: 1092, y: 720, w: 28, h: 300 },
    { x: 240, y: 992, w: 360, h: 28 },
    { x: 760, y: 992, w: 360, h: 28 },

    // 3. Hangar (2 entradas: izquierda y 560..720, abajo x 3820..3980)
    { x: 3440, y: 260, w: 900, h: 28 },
    { x: 4312, y: 260, w: 28, h: 780 },
    { x: 3440, y: 260, w: 28, h: 300 },
    { x: 3440, y: 720, w: 28, h: 320 },
    { x: 3440, y: 1012, w: 380, h: 28 },
    { x: 3980, y: 1012, w: 360, h: 28 },

    // 4. Comedor (3 entradas: arriba x 1380..1540, derecha y 1400..1560, abajo x 1380..1540)
    { x: 1120, y: 1180, w: 260, h: 28 },
    { x: 1540, y: 1180, w: 260, h: 28 },
    { x: 1120, y: 1180, w: 28, h: 600 },
    { x: 1772, y: 1180, w: 28, h: 220 },
    { x: 1772, y: 1560, w: 28, h: 220 },
    { x: 1120, y: 1752, w: 260, h: 28 },
    { x: 1540, y: 1752, w: 260, h: 28 },

    // 5. Armería (3 entradas: arriba x 3060..3220, izquierda y 1400..1560, abajo x 3060..3220)
    { x: 2800, y: 1180, w: 260, h: 28 },
    { x: 3220, y: 1180, w: 260, h: 28 },
    { x: 3452, y: 1180, w: 28, h: 600 },
    { x: 2800, y: 1180, w: 28, h: 220 },
    { x: 2800, y: 1560, w: 28, h: 220 },
    { x: 2800, y: 1752, w: 260, h: 28 },
    { x: 3220, y: 1752, w: 260, h: 28 },

    // 6. Sala de Máquinas (2 entradas: arriba x 600..760, derecha y 2520..2680)
    { x: 220, y: 2140, w: 380, h: 28 },
    { x: 760, y: 2140, w: 320, h: 28 },
    { x: 220, y: 2140, w: 28, h: 940 },
    { x: 220, y: 3052, w: 860, h: 28 },
    { x: 1052, y: 2140, w: 28, h: 380 },
    { x: 1052, y: 2680, w: 28, h: 400 },

    // 7. Comunicaciones (2 entradas: arriba x 2220..2380, izquierda y 2520..2680)
    { x: 1860, y: 2180, w: 360, h: 28 },
    { x: 2380, y: 2180, w: 360, h: 28 },
    { x: 2712, y: 2180, w: 28, h: 900 },
    { x: 1860, y: 3052, w: 880, h: 28 },
    { x: 1860, y: 2180, w: 28, h: 340 },
    { x: 1860, y: 2680, w: 28, h: 400 },

    // 8. Enfermería (2 entradas: arriba x 3820..3980, izquierda y 2520..2680)
    { x: 3460, y: 2160, w: 360, h: 28 },
    { x: 3980, y: 2160, w: 340, h: 28 },
    { x: 4292, y: 2160, w: 28, h: 920 },
    { x: 3460, y: 3052, w: 860, h: 28 },
    { x: 3460, y: 2160, w: 28, h: 360 },
    { x: 3460, y: 2680, w: 28, h: 400 },

    // 9. Bóveda (1 entrada: abajo x 2220..2380)
    { x: 2040, y: 1320, w: 520, h: 28 },
    { x: 2040, y: 1320, w: 28, h: 360 },
    { x: 2532, y: 1320, w: 28, h: 360 },
    { x: 2040, y: 1652, w: 180, h: 28 },
    { x: 2380, y: 1652, w: 180, h: 28 },

    // --- PAREDES DIVISORIAS EN PASILLOS ---
    { x: 1380, y: 920, w: 32, h: 170 },
    { x: 3180, y: 920, w: 32, h: 170 },
    { x: 2060, y: 1020, w: 480, h: 32 },
    { x: 2060, y: 1920, w: 480, h: 32 },
    { x: 1380, y: 1980, w: 32, h: 180 },
    { x: 3180, y: 1980, w: 32, h: 180 }
];

const initialPropsTemplate = [
    // Interior de habitaciones
    { id: 1, type: 'table', x: 2120, y: 480, w: 140, h: 48, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 2, type: 'table', x: 2360, y: 480, w: 140, h: 48, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 3, type: 'table', x: 1320, y: 1440, w: 140, h: 48, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 4, type: 'table', x: 1540, y: 1440, w: 140, h: 48, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 5, type: 'box', x: 520, y: 620, w: 92, h: 92, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 6, type: 'table', x: 820, y: 740, w: 150, h: 46, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 7, type: 'box', x: 3740, y: 620, w: 100, h: 100, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 8, type: 'box', x: 3980, y: 760, w: 92, h: 92, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 9, type: 'box', x: 3040, y: 1440, w: 84, h: 84, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 10, type: 'box', x: 3240, y: 1440, w: 84, h: 84, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 11, type: 'box', x: 460, y: 2540, w: 96, h: 96, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 12, type: 'box', x: 820, y: 2680, w: 96, h: 96, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 13, type: 'table', x: 2140, y: 2620, w: 140, h: 48, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 14, type: 'table', x: 2360, y: 2820, w: 140, h: 48, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 15, type: 'box', x: 3760, y: 2540, w: 92, h: 92, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 16, type: 'table', x: 3980, y: 2740, w: 140, h: 48, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 17, type: 'box', x: 2260, y: 1480, w: 76, h: 76, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },

    // Más obstáculos en pasillos y zonas exteriores
    { id: 18, type: 'box', x: 1480, y: 460, w: 92, h: 92, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 19, type: 'box', x: 3040, y: 460, w: 92, h: 92, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 20, type: 'table', x: 1460, y: 2020, w: 150, h: 48, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 21, type: 'table', x: 2980, y: 2020, w: 150, h: 48, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 22, type: 'box', x: 760, y: 1440, w: 88, h: 88, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 23, type: 'box', x: 3740, y: 1440, w: 88, h: 88, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 24, type: 'box', x: 1880, y: 1460, w: 82, h: 82, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 25, type: 'box', x: 2620, y: 1460, w: 82, h: 82, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 26, type: 'box', x: 1460, y: 2680, w: 92, h: 92, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 27, type: 'box', x: 3020, y: 2680, w: 92, h: 92, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 28, type: 'table', x: 2220, y: 1120, w: 156, h: 46, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 },
    { id: 29, type: 'table', x: 2220, y: 1800, w: 156, h: 46, hp: 5, maxHp: 5, hitFlash: 0, angle: 0 }
].filter(prop => !(prop.x >= 1860 && prop.x <= 2740 && prop.y >= 240 && prop.y <= 880));

const tasksPoolTemplate = [
    { id: 1, x: 2620, y: 340, name: 'Trazar Ruta Estelar', room: 'Puente de Mando', radius: 25 },
    { id: 2, x: 1960, y: 780, name: 'Revisar Sensores', room: 'Puente de Mando', radius: 25 },
    { id: 3, x: 380, y: 380, name: 'Analizar Muestras', room: 'Laboratorio', radius: 25 },
    { id: 4, x: 960, y: 920, name: 'Calibrar Centrífuga', room: 'Laboratorio', radius: 25 },
    { id: 5, x: 4180, y: 380, name: 'Inspeccionar Compuerta', room: 'Hangar', radius: 25 },
    { id: 6, x: 3560, y: 920, name: 'Cargar Combustible', room: 'Hangar', radius: 25 },
    { id: 7, x: 1220, y: 1640, name: 'Limpiar Mesas', room: 'Comedor', radius: 25 },
    { id: 8, x: 1700, y: 1280, name: 'Preparar Raciones', room: 'Comedor', radius: 25 },
    { id: 9, x: 2900, y: 1640, name: 'Contar Munición', room: 'Armería', radius: 25 },
    { id: 10, x: 3380, y: 1280, name: 'Alinear Miras', room: 'Armería', radius: 25 },
    { id: 11, x: 380, y: 2960, name: 'Regular Turbinas', room: 'Sala de Máquinas', radius: 25 },
    { id: 12, x: 960, y: 2240, name: 'Purgar Vapor', room: 'Sala de Máquinas', radius: 25 },
    { id: 13, x: 2300, y: 2940, name: 'Transmitir Registro', room: 'Comunicaciones', radius: 25 },
    { id: 14, x: 1960, y: 2320, name: 'Ajustar Antena', room: 'Comunicaciones', radius: 25 },
    { id: 15, x: 4180, y: 2940, name: 'Reponer Botiquines', room: 'Enfermería', radius: 25 },
    { id: 16, x: 3560, y: 2300, name: 'Esterilizar Camillas', room: 'Enfermería', radius: 25 },
    { id: 17, x: 2140, y: 1560, name: 'Verificar Cierre', room: 'Bóveda', radius: 25 }
];

// Escala general del escenario: mapa más amplio, con más espacio entre sectores.
const MAP_SCALE = 1.5;
mapSize.width *= MAP_SCALE;
mapSize.height *= MAP_SCALE;
roomsMap.forEach(room => {
    room.labelX *= MAP_SCALE;
    room.labelY *= MAP_SCALE;
    room.points.forEach(point => { point.x *= MAP_SCALE; point.y *= MAP_SCALE; });
});
walls.forEach(wall => {
    wall.x *= MAP_SCALE; wall.y *= MAP_SCALE;
    wall.w *= MAP_SCALE; wall.h *= MAP_SCALE;
});
initialPropsTemplate.forEach(prop => {
    prop.x *= MAP_SCALE; prop.y *= MAP_SCALE;
    prop.w *= MAP_SCALE; prop.h *= MAP_SCALE;
});
tasksPoolTemplate.forEach(task => {
    task.x *= MAP_SCALE; task.y *= MAP_SCALE; task.radius *= MAP_SCALE;
});

// Pasillos/puentes diagonales. Cada par de paredes deja un corredor transitable.
const diagonalBridges = [
    // Puente diagonal noroeste: paredes paralelas, separadas perpendicularmente.
    { x: 1439.3, y: 1589.3, w: 1180, h: 30, angle: -Math.PI / 4 },
    { x: 1580.7, y: 1730.7, w: 1180, h: 30, angle: -Math.PI / 4 },
    // Puente diagonal sudeste.
    { x: 4139.3, y: 3269.3, w: 1180, h: 30, angle: -Math.PI / 4 },
    { x: 4280.7, y: 3410.7, w: 1180, h: 30, angle: -Math.PI / 4 },
    // Pasillo diagonal suroeste.
    { x: 1550.7, y: 3479.3, w: 1050, h: 30, angle: Math.PI / 4 },
    { x: 1409.3, y: 3620.7, w: 1050, h: 30, angle: Math.PI / 4 },
    // Pasillo diagonal noreste.
    { x: 4340.7, y: 1464.3, w: 1050, h: 30, angle: Math.PI / 4 },
    { x: 4199.3, y: 1605.7, w: 1050, h: 30, angle: Math.PI / 4 }
]
walls.push(...diagonalBridges);
// El área central (3450, 2550) queda libre y amplia para el spawn.


const vents = [
    { id: 0, x: 1920, y: 320 },
    { id: 1, x: 1040, y: 340 },
    { id: 2, x: 3520, y: 340 },
    { id: 3, x: 1000, y: 2960 },
    { id: 4, x: 2640, y: 2960 },
    { id: 5, x: 3540, y: 2960 },
    { id: 6, x: 2460, y: 1400 }
];

const repairPoints = {
    lights: { x: 680, y: 540, radius: 36, label: 'Reparar Luces (Laboratorio)' },
    comms: { x: 2300, y: 2520, radius: 36, label: 'Reparar Comunicaciones (Comunicaciones)' }
};

const emergencyButton = { x: 3450, y: 840, radius: 38 };

function randomBetween(min, max) {
    return min + Math.random() * (max - min);
}

function normalizeAngle(angle) {
    let a = angle;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

function worldToPropLocal(x, y, prop) {
    const cx = prop.x + prop.w / 2;
    const cy = prop.y + prop.h / 2;
    const angle = prop.angle || 0;
    const dx = x - cx;
    const dy = y - cy;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
}

function closestPointOnPropLocal(x, y, prop) {
    const local = worldToPropLocal(x, y, prop);
    return {
        x: Math.max(-prop.w / 2, Math.min(local.x, prop.w / 2)),
        y: Math.max(-prop.h / 2, Math.min(local.y, prop.h / 2))
    };
}

function segmentIntersectsRect(x1, y1, x2, y2, r) {
    if (r.angle) {
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        const c = Math.cos(r.angle), sn = Math.sin(r.angle);
        const toLocal = (x, y) => {
            const dx = x - cx, dy = y - cy;
            return { x: dx * c + dy * sn, y: -dx * sn + dy * c };
        };
        const a = toLocal(x1, y1), b = toLocal(x2, y2);
        return segmentIntersectsRect(a.x, a.y, b.x, b.y,
            { x: -r.w / 2, y: -r.h / 2, w: r.w, h: r.h });
    }

    if (r.angle) {
        const a = worldToPropLocal(x1, y1, r);
        const b = worldToPropLocal(x2, y2, r);
        return segmentIntersectsRect(a.x, a.y, b.x, b.y, {
            x: -r.w / 2, y: -r.h / 2, w: r.w, h: r.h
        });
    }
    let t0 = 0, t1 = 1;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const checks = [
        [-dx, x1 - r.x],
        [dx, r.x + r.w - x1],
        [-dy, y1 - r.y],
        [dy, r.y + r.h - y1]
    ];
    for (const [p, q] of checks) {
        if (Math.abs(p) < 1e-8) {
            if (q < 0) return false;
        } else {
            const t = q / p;
            if (p < 0) {
                if (t > t1) return false;
                if (t > t0) t0 = t;
            } else {
                if (t < t0) return false;
                if (t < t1) t1 = t;
            }
        }
    }
    return t0 <= t1;
}

function hasLineOfSight(x1, y1, x2, y2, propsList) {
    if (walls.some(w => w.w > 0 && w.h > 0 && segmentIntersectsRect(x1, y1, x2, y2, w))) {
        return false;
    }
    if (propsList.some(p => segmentIntersectsRect(x1, y1, x2, y2, p))) {
        return false;
    }
    return true;
}

function canCarryAmmo(role) {
    return role === 'impostor' || role === 'detective';
}

function dropAmmoAt(room, x, y, isBot = false) {
    if (isBot) return;

    room.droppedAmmo.push({
        id: `ammo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        x,
        y,
        radius: 14
    });
}

function killPlayer(room, victim, killer = null) {
    if (!victim || victim.isDead) return;
    victim.isDead = true;
    victim.hasGunDrawn = false;
    victim.carriedPropId = null;
    victim.isSprinting = false;

    dropAmmoAt(room, victim.x, victim.y, victim.isBot);

    if (killer && killer.role === 'detective' && killer.id !== victim.id) {
        if (victim.role !== 'impostor') {
            killer.innocentKills = (killer.innocentKills || 0) + 1;

            if (killer.innocentKills >= 2) {
                room.gameOver = true;
                const reason = '¡El Detective eliminó a 2 inocentes! Los tripulantes pierden.';
                Object.values(room.players).forEach(p => {
                    if (p.isBot) return;
                    io.to(p.id).emit('gameOver', {
                        won: p.role === 'impostor',
                        winner: 'impostor',
                        reason,
                        isHost: p.id === room.hostId
                    });
                });
                return;
            }

            // El detective conserva la vida tras su primer error; el segundo
            // inocente eliminado provoca la derrota de toda la tripulación.
        }
    }

    checkWinCondition(room);
}

function getRoleLimitsForCount(playerCount) {
    if (playerCount <= 2) {
        return { maxImpostors: 1, maxDetectives: 0 };
    }
    const maxImpostors = Math.max(1, Math.min(5, Math.floor((playerCount - 1) / 2)));
    const maxDetectives = Math.max(0, Math.min(4, Math.floor((playerCount - 2) / 2)));
    return { maxImpostors, maxDetectives };
}

function createDefaultSabotage() {
    return {
        activeType: null,
        endsAt: 0,
        lastTriggeredAt: 0,
        nextKindIndex: 0
    };
}

function getPublicSabotageState(room, now = Date.now()) {
    const sab = room.sabotage || createDefaultSabotage();
    const activeType = sab.activeType && now < sab.endsAt ? sab.activeType : null;
    const remainingSec = activeType ? Math.max(0, Math.ceil((sab.endsAt - now) / 1000)) : 0;
    const cooldownRemainingSec = Math.max(0, Math.ceil((sab.lastTriggeredAt + SABOTAGE_COOLDOWN_MS - now) / 1000));
    return {
        activeType,
        remainingSec,
        cooldownRemainingSec,
        repairPoint: activeType ? repairPoints[activeType] : null
    };
}

function getLobbyPayload(room) {
    const players = Object.values(room.players);
    // Los NPC/bots ocupan lugar en la sala, pero nunca reciben roles especiales.
    // Por eso los límites de roles deben calcularse usando solo jugadores humanos.
    const humanCount = players.filter(p => !p.isBot).length;
    const { maxImpostors, maxDetectives } = getRoleLimitsForCount(humanCount);

    // Siempre hay exactamente un impostor y se elige exclusivamente entre humanos.
    // Con 1 humano, ese jugador tiene 100%; con 2, 50%; con N, 1/N.
    let impostorCount = humanCount >= 1 ? 1 : 0;
    let detectiveCount = Math.max(0, Math.min(Number(room.detectiveCount) || 0, maxDetectives));

    // Reservar al menos un tripulante humano sin rol especial.
    while (impostorCount + detectiveCount > Math.max(0, humanCount - 1)) {
        if (detectiveCount > 0) detectiveCount--;
        else if (impostorCount > 1) impostorCount--;
        else break;
    }

    room.impostorCount = impostorCount;
    room.detectiveCount = detectiveCount;

    return {
        players,
        impostorCount,
        detectiveCount,
        maxImpostors,
        maxDetectives,
        maxPlayers: MAX_PLAYERS
    };
}

function pickRandomTasksForPlayer(count = TASKS_PER_CREWMATE) {
    const shuffled = [...tasksPoolTemplate].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.min(count, shuffled.length)).map(t => ({
        ...t,
        completed: false
    }));
}

function getTaskProgressStats(room) {
    const crewPlayers = Object.values(room.players).filter(p => !p.isBot && p.role !== 'impostor');
    let total = 0;
    let completed = 0;
    crewPlayers.forEach(p => {
        const list = p.tasks || [];
        total += list.length;
        completed += list.filter(t => t.completed).length;
    });
    return { total, completed };
}

function createHumanPlayer(id, name, color, isHost) {
    return {
        id, name, color, x: 2300, y: 760, radius: 22, speed: BASE_PLAYER_SPEED,
        role: 'crewmate', isDead: false, inVent: false, isHost, isBot: false,
        angle: -Math.PI / 2, hasGunDrawn: false, ammo: 0, innocentKills: 0, lastShotTime: 0, lastMeleeTime: 0,
        carriedPropId: null, stamina: 100, isSprinting: false,
        moveDx: 0, moveDy: 0, wantsSprint: false, tasks: []
    };
}

function checkWallCollision(x, y, radius, propsList) {
    const hitWall = walls.some(w => {
        if (!w.angle) {
            return x + radius > w.x && x - radius < w.x + w.w &&
                   y + radius > w.y && y - radius < w.y + w.h;
        }
        const cx = w.x + w.w / 2, cy = w.y + w.h / 2;
        const dx = x - cx, dy = y - cy;
        const c = Math.cos(w.angle), sn = Math.sin(w.angle);
        const lx = dx * c + dy * sn, ly = -dx * sn + dy * c;
        const qx = Math.max(-w.w / 2, Math.min(lx, w.w / 2));
        const qy = Math.max(-w.h / 2, Math.min(ly, w.h / 2));
        return (lx - qx) ** 2 + (ly - qy) ** 2 < radius ** 2;
    });
    if (hitWall) return true;
    return propsList.some(p => {
        const closest = closestPointOnPropLocal(x, y, p);
        const local = worldToPropLocal(x, y, p);
        const dx = local.x - closest.x;
        const dy = local.y - closest.y;
        return (dx * dx + dy * dy) < (radius * radius);
    });
}

function findSafeSpawn(propsList, clearanceRadius = 34) {
    for (let attempt = 0; attempt < 110; attempt++) {
        const x = 180 + Math.random() * (mapSize.width - 360);
        const y = 180 + Math.random() * (mapSize.height - 360);
        if (!checkWallCollision(x, y, clearanceRadius, propsList)) return { x, y };
    }
    return { x: mapSize.width / 2, y: mapSize.height / 2 };
}

function findCenterSpawn(propsList, occupied = [], radius = 22) {
    const centerX = emergencyButton.x;
    const centerY = emergencyButton.y;
    const spacing = radius * 2 + 8;

    // Buscar posiciones en anillos alrededor del centro para que todos aparezcan juntos,
    // sin quedar dentro de obstáculos ni superpuestos entre sí.
    for (let ring = 0; ring <= 12; ring++) {
        const steps = ring === 0 ? 1 : ring * 8;
        for (let i = 0; i < steps; i++) {
            const angle = ring === 0 ? 0 : (Math.PI * 2 * i) / steps;
            const x = centerX + Math.cos(angle) * ring * spacing;
            const y = centerY + Math.sin(angle) * ring * spacing;
            if (checkWallCollision(x, y, radius + 2, propsList)) continue;
            const overlapsPlayer = occupied.some(other =>
                Math.hypot(other.x - x, other.y - y) < radius + (other.radius || radius) + 6
            );
            if (!overlapsPlayer) return { x, y };
        }
    }
    // Fallback muy cercano al centro, conservando la seguridad frente a paredes/props.
    return findSafeSpawn(propsList, radius + 2);
}

function pickBotNextRoamTarget(bot, propsList) {
    if (Math.random() < BOT_TASK_VISIT_CHANCE && tasksPoolTemplate.length > 0) {
        const task = tasksPoolTemplate[Math.floor(Math.random() * tasksPoolTemplate.length)];
        const angle = randomBetween(0, Math.PI * 2);
        const offsetDist = randomBetween(18, 42);
        const tx = Math.max(90, Math.min(mapSize.width - 90, task.x + Math.cos(angle) * offsetDist));
        const ty = Math.max(90, Math.min(mapSize.height - 90, task.y + Math.sin(angle) * offsetDist));
        if (!checkWallCollision(tx, ty, 28, propsList)) {
            bot.targetIsTask = true;
            bot.taskFocusX = task.x;
            bot.taskFocusY = task.y;
            return { x: tx, y: ty };
        }
    }
    bot.targetIsTask = false;
    bot.taskFocusX = null;
    bot.taskFocusY = null;
    return findSafeSpawn(propsList, 34);
}

function pickDisguiseAwayAngle(bot, targetPlayer) {
    const toPlayer = Math.atan2(targetPlayer.y - bot.y, targetPlayer.x - bot.x);
    const side = Math.random() < 0.5 ? -1 : 1;
    const offset = side * randomBetween(1.15, 2.35);
    return normalizeAngle(toPlayer + offset);
}

function moveEntitySmooth(entity, vx, vy, propsList) {
    const totalDist = Math.hypot(vx, vy);
    if (totalDist < 1e-5) return false;
    const steps = Math.max(1, Math.ceil(totalDist / 2.2));
    const sx = vx / steps;
    const sy = vy / steps;
    let anyMoved = false;

    for (let i = 0; i < steps; i++) {
        if (!checkWallCollision(entity.x + sx, entity.y, entity.radius, propsList)) {
            entity.x += sx;
            anyMoved = true;
        }
        if (!checkWallCollision(entity.x, entity.y + sy, entity.radius, propsList)) {
            entity.y += sy;
            anyMoved = true;
        }
    }
    return anyMoved;
}

function updateBotBehavior(bot, room, now, dt) {
    if (bot.isDead) return;
    bot.speed = BASE_PLAYER_SPEED;

    let nearestAlive = null;
    let nearestDist = BOT_DISGUISE_PROX_RADIUS;
    Object.values(room.players).forEach(other => {
        if (other.id === bot.id || other.isBot || other.isDead || other.inVent) return;
        const d = Math.hypot(other.x - bot.x, other.y - bot.y);
        if (d <= nearestDist && hasLineOfSight(bot.x, bot.y, other.x, other.y, room.props)) {
            nearestDist = d;
            nearestAlive = other;
        }
    });

    // Probabilidad baja de seguirte de 3 a 8 segundos si estás cerca
    if (bot.followingPlayerId) {
        const followed = room.players[bot.followingPlayerId];
        if (!followed || followed.isDead || followed.inVent || now >= (bot.followUntil || 0)) {
            bot.followingPlayerId = null;
            bot.followUntil = 0;
            bot.followCooldownUntil = now + BOT_FOLLOW_COOLDOWN_MS;
            bot.followJitterAngle = 0;
            bot.followJitterUntil = 0;
        }
    } else if (
        nearestAlive &&
        nearestDist <= BOT_FOLLOW_PROX_RADIUS &&
        now >= (bot.followCooldownUntil || 0) &&
        Math.random() < BOT_FOLLOW_CHANCE_PER_SEC * dt
    ) {
        bot.followingPlayerId = nearestAlive.id;
        bot.followUntil = now + randomBetween(3000, 8000);
        bot.followDesiredDist = randomBetween(160, 230);
        bot.followJitterAngle = randomBetween(-1.05, 1.05);
        bot.followJitterUntil = now + randomBetween(240, 720);
    }

    // Reacción de giro rápido de cámara si te mantienes mirándolo de frente cerca
    if (nearestAlive && nearestDist <= 310) {
        const playerToBot = Math.atan2(bot.y - nearestAlive.y, bot.x - nearestAlive.x);
        const stareDiff = Math.abs(normalizeAngle(playerToBot - (nearestAlive.angle ?? 0)));
        if (stareDiff <= 0.68) {
            bot.stareAccumSec = (bot.stareAccumSec || 0) + dt;
            if (bot.stareAccumSec >= 0.45 && now >= (bot.snapCooldownUntil || 0)) {
                const baseToPlayer = Math.atan2(nearestAlive.y - bot.y, nearestAlive.x - bot.x);
                const dir = Math.random() < 0.5 ? 1 : -1;
                bot.snapTurnUntil = now + randomBetween(360, 680);
                bot.snapCooldownUntil = now + 2600;
                bot.snapTargetAngle = normalizeAngle(baseToPlayer + dir * randomBetween(1.6, 2.9));
                bot.snapSweepAngle = normalizeAngle(bot.snapTargetAngle + dir * randomBetween(0.7, 1.35));
                bot.snapPhaseAt = now + 180;
                bot.stareAccumSec = 0;
            }
        } else {
            bot.stareAccumSec = Math.max(0, (bot.stareAccumSec || 0) - dt * 0.5);
        }
    } else {
        bot.stareAccumSec = 0;
    }

    if (nearestAlive) {
        if (!bot.gazeMode) {
            bot.gazeMode = 'away';
            bot.gazeUntil = now + randomBetween(900, 2200);
            bot.disguiseAngle = pickDisguiseAwayAngle(bot, nearestAlive);
        } else if (now >= (bot.gazeUntil || 0)) {
            if (bot.gazeMode === 'looking') {
                bot.gazeMode = 'away';
                bot.gazeUntil = now + randomBetween(950, 2500);
                bot.disguiseAngle = pickDisguiseAwayAngle(bot, nearestAlive);
            } else {
                bot.gazeMode = 'looking';
                bot.gazeUntil = now + randomBetween(450, 1150);
            }
        }
    } else {
        bot.gazeMode = null;
        bot.gazeUntil = 0;
    }

    const followedPlayer = bot.followingPlayerId ? room.players[bot.followingPlayerId] : null;
    const isSnappingCamera = Boolean(bot.snapTurnUntil && now < bot.snapTurnUntil);

    if (!followedPlayer && !isSnappingCamera && bot.pauseUntil && now < bot.pauseUntil) {
        if (bot.taskFocusX !== null && bot.taskFocusY !== null && !nearestAlive) {
            const taskAng = Math.atan2(bot.taskFocusY - bot.y, bot.taskFocusX - bot.x);
            bot.angle = normalizeAngle(bot.angle + normalizeAngle(taskAng - bot.angle) * Math.min(1, dt * 8));
        } else if (nearestAlive && bot.gazeMode === 'looking') {
            const lookAng = Math.atan2(nearestAlive.y - bot.y, nearestAlive.x - bot.x);
            bot.angle = normalizeAngle(bot.angle + normalizeAngle(lookAng - bot.angle) * Math.min(1, dt * 10));
        } else if (nearestAlive && bot.gazeMode === 'away') {
            const awayAng = bot.disguiseAngle ?? bot.angle;
            bot.angle = normalizeAngle(bot.angle + normalizeAngle(awayAng - bot.angle) * Math.min(1, dt * 8));
        }
        return;
    }

    let dx, dy, dist, goalAngle;
    if (followedPlayer) {
        if (now >= (bot.followJitterUntil || 0)) {
            bot.followJitterAngle = randomBetween(-1.2, 1.2);
            bot.followJitterUntil = now + randomBetween(240, 720);
            if (Math.random() < 0.25) {
                bot.followStrafeSign = Math.random() < 0.5 ? -1 : 1;
            }
        }

        dx = followedPlayer.x - bot.x;
        dy = followedPlayer.y - bot.y;
        dist = Math.hypot(dx, dy);
        const desiredDist = bot.followDesiredDist || 190;
        const toPlayerAngle = Math.atan2(dy, dx);
        const strafe = (bot.followStrafeSign || 1) * 0.85;

        if (dist > desiredDist + 35) {
            goalAngle = normalizeAngle(toPlayerAngle + (bot.followJitterAngle || 0) * 0.65);
        } else if (dist < desiredDist - 35) {
            goalAngle = normalizeAngle(toPlayerAngle + Math.PI + (bot.followJitterAngle || 0) * 0.5);
        } else {
            goalAngle = normalizeAngle(toPlayerAngle + Math.PI / 2 * strafe + (bot.followJitterAngle || 0) * 0.5);
        }
    } else {
        if (!bot.targetX || !bot.targetY || (bot.stuckTimer || 0) > 0.85) {
            const nextTarget = pickBotNextRoamTarget(bot, room.props);
            bot.targetX = nextTarget.x;
            bot.targetY = nextTarget.y;
            bot.stuckTimer = 0;
            bot.preferredSteer = Math.random() < 0.5 ? -1 : 1;
        }

        dx = bot.targetX - bot.x;
        dy = bot.targetY - bot.y;
        dist = Math.hypot(dx, dy);
        goalAngle = Math.atan2(dy, dx);

        const arrivalRadius = bot.targetIsTask ? 34 : 26;
        if (dist < arrivalRadius) {
            const wasTask = Boolean(bot.targetIsTask);
            const nextTarget = pickBotNextRoamTarget(bot, room.props);
            bot.targetX = nextTarget.x;
            bot.targetY = nextTarget.y;
            bot.stuckTimer = 0;

            if (wasTask) {
                bot.pauseUntil = now + randomBetween(3000, 5000);
                return;
            }
            if (!nearestAlive && Math.random() < 0.35) {
                bot.pauseUntil = now + randomBetween(350, 850);
                return;
            }
        }
    }

    const speed = followedPlayer ? bot.speed * randomBetween(0.75, 1.08) : bot.speed;
    const steerSign = bot.preferredSteer || 1;
    const candidateOffsets = [
        0,
        steerSign * 0.4,
        -steerSign * 0.4,
        steerSign * 0.8,
        -steerSign * 0.8,
        steerSign * 1.25,
        -steerSign * 1.25,
        steerSign * 1.75,
        -steerSign * 1.75
    ];

    let chosenAngle = null;
    for (const off of candidateOffsets) {
        const testAng = normalizeAngle(goalAngle + off);
        const testX = bot.x + Math.cos(testAng) * (speed * 2.6);
        const testY = bot.y + Math.sin(testAng) * (speed * 2.6);
        if (!checkWallCollision(testX, testY, bot.radius + 4, room.props)) {
            chosenAngle = testAng;
            break;
        }
    }

    if (chosenAngle !== null) {
        if (bot.smoothMoveAngle === undefined || bot.smoothMoveAngle === null) {
            bot.smoothMoveAngle = chosenAngle;
        } else {
            const turnRate = followedPlayer ? 18 : 13;
            bot.smoothMoveAngle = normalizeAngle(
                bot.smoothMoveAngle + normalizeAngle(chosenAngle - bot.smoothMoveAngle) * Math.min(1, dt * turnRate)
            );
        }
        const moved = moveEntitySmooth(
            bot,
            Math.cos(bot.smoothMoveAngle) * speed,
            Math.sin(bot.smoothMoveAngle) * speed,
            room.props
        );
        if (moved) {
            bot.stuckTimer = Math.max(0, (bot.stuckTimer || 0) - dt * 0.9);
        } else {
            bot.stuckTimer = (bot.stuckTimer || 0) + dt * 1.6;
        }
    } else {
        bot.stuckTimer = (bot.stuckTimer || 0) + dt * 1.6;
    }

    if (isSnappingCamera) {
        const snapTarget = now >= (bot.snapPhaseAt || 0)
            ? (bot.snapSweepAngle ?? bot.snapTargetAngle ?? goalAngle)
            : (bot.snapTargetAngle ?? goalAngle);
        bot.angle = snapTarget;
    } else if (followedPlayer) {
        const toPlayerAng = Math.atan2(followedPlayer.y - bot.y, followedPlayer.x - bot.x);
        const erraticLook = normalizeAngle(toPlayerAng + (bot.followJitterAngle || 0) * 0.85);
        bot.angle = normalizeAngle(bot.angle + normalizeAngle(erraticLook - bot.angle) * Math.min(1, dt * 16));
    } else {
        let desiredFacing = bot.smoothMoveAngle ?? goalAngle;
        if (nearestAlive && bot.gazeMode === 'looking') {
            desiredFacing = Math.atan2(nearestAlive.y - bot.y, nearestAlive.x - bot.x);
        } else if (nearestAlive && bot.gazeMode === 'away') {
            desiredFacing = bot.disguiseAngle ?? desiredFacing;
        }
        bot.angle = normalizeAngle(bot.angle + normalizeAngle(desiredFacing - bot.angle) * Math.min(1, dt * 9));
    }
}

function startMeeting(room, reason = 'Reunión convocada') {
    if (!room || room.meetingActive || room.gameOver) return;

    room.meetingActive = true;
    room.votes = {};
    const alivePlayers = Object.values(room.players).filter(p => !p.isDead);
    const centerX = emergencyButton.x;
    const centerY = emergencyButton.y;
    const radius = 175;

    alivePlayers.forEach((p, index) => {
        const angle = (Math.PI * 2 * index) / Math.max(1, alivePlayers.length) - Math.PI / 2;
        p.x = centerX + Math.cos(angle) * radius;
        p.y = centerY + Math.sin(angle) * radius;
        p.moveDx = 0;
        p.moveDy = 0;
        p.wantsSprint = false;
        p.isSprinting = false;
        p.inVent = false;
        p.carriedPropId = null;
        p.hasGunDrawn = false;
        if (p.isBot) {
            p.targetX = p.x;
            p.targetY = p.y;
            p.targetIsTask = false;
            p.followingPlayerId = null;
        }
    });

    // Solo los jugadores reales votan; los NPC siguen siendo candidatos a expulsión.

    io.to(room.code).emit('emergencyMeeting', {
        reason,
        candidates: alivePlayers.map(p => ({
            id: p.id,
            color: p.color,
            name: p.name || (p.isBot ? 'NPC' : 'Jugador'),
            isBot: Boolean(p.isBot)
        }))
    });
}

function checkWinCondition(room) {
    if (!room || !room.started || room.gameOver) return;

    const allPlayers = Object.values(room.players);
    const alivePlayers = allPlayers.filter(p => !p.isDead);
    const aliveImpostors = alivePlayers.filter(p => p.role === 'impostor');
    const aliveInnocents = alivePlayers.filter(p => p.role !== 'impostor');
    const { total, completed } = getTaskProgressStats(room);
    const allTasksDone = total > 0 && completed >= total;

    let winner = null;
    let reason = '';

    if (allTasksDone) {
        winner = 'crew';
        reason = '¡Se completaron todas las tareas individuales de la tripulación!';
    } else if ((room.impostorsAtStart || 0) > 0 && aliveImpostors.length === 0) {
        // Solo se gana por eliminar a todos los impostores si la partida
        // comenzó con al menos uno. En partidas de un humano contra NPCs
        // no hay impostores: expulsar a un bot no debe terminar la partida.
        winner = 'crew';
        reason = '¡Todos los Impostores fueron eliminados!';
    } else if ((room.impostorsAtStart || 0) > 0 && aliveImpostors.length >= aliveInnocents.length) {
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
    room.droppedAmmo = [];
    room.votes = {};
    room.meetingActive = false;
    room.sabotage = createDefaultSabotage();
    room.props = initialPropsTemplate.map(p => ({ ...p }));

    Object.values(room.players).forEach((p, idx) => {
        p.role = 'crewmate';
        p.isDead = false;
        p.inVent = false;
        p.hasGunDrawn = false;
        p.ammo = 0;
        p.innocentKills = 0;
        p.carriedPropId = null;
        p.stamina = 100;
        p.isSprinting = false;
        p.moveDx = 0;
        p.moveDy = 0;
        p.wantsSprint = false;
        p.tasks = [];
        p.gazeMode = null;
        p.gazeUntil = 0;
        p.pauseUntil = 0;
        p.stuckTimer = 0;
        p.smoothMoveAngle = null;
        p.targetIsTask = false;
        p.taskFocusX = null;
        p.taskFocusY = null;
        p.followingPlayerId = null;
        p.followUntil = 0;
        p.followCooldownUntil = 0;
        p.stareAccumSec = 0;
        p.snapTurnUntil = 0;
        p.snapCooldownUntil = 0;
        p.snapTargetAngle = 0;
        p.speed = BASE_PLAYER_SPEED;
        p.x = 2140 + (idx % 6) * 55;
        p.y = 720 + Math.floor(idx / 6) * 55;
    });

    io.to(room.code).emit('returnedToLobby', getLobbyPayload(room));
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
            droppedAmmo: [],
            votes: {},
            botCount: 0,
            impostorCount: 1,
            detectiveCount: 0,
            sabotage: createDefaultSabotage(),
            props: initialPropsTemplate.map(p => ({ ...p }))
        };

        rooms[code].players[socket.id] = createHumanPlayer(socket.id, name, color, true);

        socket.join(code);
        currentRoom = code;
        socket.emit('roomJoined', { code, isHost: true, myId: socket.id, maxPlayers: MAX_PLAYERS });
        io.to(code).emit('lobbyUpdate', getLobbyPayload(rooms[code]));
    });

    socket.on('joinRoom', ({ code, name, color }) => {
        const room = rooms[code];
        if (!room) return socket.emit('notification', 'La sala no existe.');
        if (room.started) return socket.emit('notification', 'La partida ya comenzó.');
        if (Object.keys(room.players).length >= MAX_PLAYERS) {
            return socket.emit('notification', `La sala está llena (máximo ${MAX_PLAYERS} jugadores).`);
        }

        room.players[socket.id] = createHumanPlayer(socket.id, name, color, false);

        socket.join(code);
        currentRoom = code;
        socket.emit('roomJoined', { code, isHost: false, myId: socket.id, maxPlayers: MAX_PLAYERS });
        io.to(code).emit('lobbyUpdate', getLobbyPayload(room));
    });

    socket.on('setImpostorCount', (desired) => {
        const room = rooms[currentRoom];
        if (!room || room.hostId !== socket.id || room.started) return;
        const count = Object.values(room.players).filter(p => !p.isBot).length;
        const { maxImpostors } = getRoleLimitsForCount(count);
        const targetVal = Number(desired);
        if (targetVal < 1) {
            socket.emit('notification', 'Debe haber al menos 1 impostor.');
        } else if (targetVal > maxImpostors) {
            socket.emit('notification', `Máximo ${maxImpostors} impostor(es) para ${count} jugador(es).`);
        }
        room.impostorCount = count >= 1 ? 1 : 0;
        io.to(currentRoom).emit('lobbyUpdate', getLobbyPayload(room));
    });

    socket.on('setDetectiveCount', (desired) => {
        const room = rooms[currentRoom];
        if (!room || room.hostId !== socket.id || room.started) return;
        const count = Object.keys(room.players).length;
        const { maxDetectives } = getRoleLimitsForCount(count);
        const targetVal = Number(desired);
        if (targetVal > maxDetectives) {
            socket.emit('notification', `Máximo ${maxDetectives} detective(s) para ${count} jugador(es).`);
        }
        room.detectiveCount = Math.max(0, Math.min(Number.isNaN(targetVal) ? 0 : targetVal, maxDetectives));
        io.to(currentRoom).emit('lobbyUpdate', getLobbyPayload(room));
    });

    socket.on('addBot', () => {
        const room = rooms[currentRoom];
        if (!room || room.hostId !== socket.id || room.started) return;
        if (Object.keys(room.players).length >= MAX_PLAYERS) {
            return socket.emit('notification', `Máximo de ${MAX_PLAYERS} jugadores alcanzado.`);
        }

        const botId = `bot_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const botNames = [
            'mayoneseitor', 'antiperonidas', 'franputo', 'nesquick', 'moñovioladito',
            'polnitorico', 'elsacatanga', 'enzo', 'papoi', 'prepuciolover', 'julgay',
            'gilletepromax', 'chatshipiti', 'el pepe', 'grantef auto', 'dragon bolseta', 'riber'
        ];
        const usedBotNames = new Set(Object.values(room.players).filter(p => p.isBot).map(p => p.name));
        const availableBotNames = botNames.filter(name => !usedBotNames.has(name));
        const botName = availableBotNames.length
            ? availableBotNames[Math.floor(Math.random() * availableBotNames.length)]
            : botNames[Math.floor(Math.random() * botNames.length)];
        const botColors = [
            '#ef4444', '#10b981', '#f59e0b', '#a855f7', '#f97316', '#ec4899', '#06b6d4',
            '#84cc16', '#fb7185', '#14b8a6', '#8b5cf6', '#eab308', '#94a3b8', '#6366f1', '#059669'
        ];
        const spawn = findSafeSpawn(room.props, 34);
        const target = findSafeSpawn(room.props, 34);

        room.players[botId] = {
            id: botId,
            name: botName,
            color: botColors[room.botCount % botColors.length],
            x: spawn.x, y: spawn.y, radius: 22, speed: BASE_PLAYER_SPEED,
            targetX: target.x, targetY: target.y, role: 'crewmate', isDead: false, inVent: false,
            isHost: false, isBot: true, angle: 0, hasGunDrawn: false, ammo: 0, innocentKills: 0,
            carriedPropId: null, stamina: 100, isSprinting: false, tasks: [],
            gazeMode: null, gazeUntil: 0, pauseUntil: 0, disguiseAngle: 0,
            stuckTimer: 0, preferredSteer: Math.random() < 0.5 ? -1 : 1, smoothMoveAngle: null,
            targetIsTask: false, taskFocusX: null, taskFocusY: null,
            followingPlayerId: null, followUntil: 0, followCooldownUntil: 0,
            stareAccumSec: 0, snapTurnUntil: 0, snapCooldownUntil: 0, snapTargetAngle: 0
        };

        room.botCount++;
        io.to(currentRoom).emit('lobbyUpdate', getLobbyPayload(room));
    });

    socket.on('removeBot', () => {
        const room = rooms[currentRoom];
        if (!room || room.hostId !== socket.id || room.started) return;

        const botIds = Object.keys(room.players).filter(id => room.players[id].isBot);
        if (botIds.length > 0) {
            delete room.players[botIds[botIds.length - 1]];
            io.to(currentRoom).emit('lobbyUpdate', getLobbyPayload(room));
        }
    });

    socket.on('startGame', () => {
        const room = rooms[currentRoom];
        if (!room || room.hostId !== socket.id) return;

        room.started = true;
        room.gameOver = false;
        room.bullets = [];
        room.droppedAmmo = [];
        room.votes = {};
        room.meetingActive = false;
        room.sabotage = createDefaultSabotage();
        room.props = initialPropsTemplate.map(p => ({ ...p }));

        const playerList = Object.values(room.players);
        const occupiedSpawns = [];
        playerList.forEach(p => {
            p.role = 'crewmate';
            p.isDead = false;
            p.inVent = false;
            p.hasGunDrawn = false;
            p.ammo = 0;
            p.innocentKills = 0;
            p.meleeBlockedUntil = 0;
            p.carriedPropId = null;
            const spawn = findCenterSpawn(room.props, occupiedSpawns, p.radius || 22);
            p.x = spawn.x;
            p.y = spawn.y;
            occupiedSpawns.push({ x: p.x, y: p.y, radius: p.radius || 22 });
            p.stamina = 100;
            p.isSprinting = false;
            p.moveDx = 0;
            p.moveDy = 0;
            p.wantsSprint = false;
            p.tasks = [];
            p.gazeMode = null;
            p.gazeUntil = 0;
            p.pauseUntil = 0;
            p.stuckTimer = 0;
            p.smoothMoveAngle = null;
            p.targetIsTask = false;
            p.taskFocusX = null;
            p.taskFocusY = null;
            p.followingPlayerId = null;
            p.followUntil = 0;
            p.followCooldownUntil = 0;
            p.stareAccumSec = 0;
            p.snapTurnUntil = 0;
            p.snapCooldownUntil = 0;
            p.snapTargetAngle = 0;
            p.speed = BASE_PLAYER_SPEED;
            if (p.isBot) {
                const tg = findSafeSpawn(room.props, 34);
                p.targetX = tg.x;
                p.targetY = tg.y;
                p.meleeBlockedUntil = 0;
            }
        });

        const humanPlayers = playerList.filter(p => !p.isBot);
        const { impostorCount: configuredImpostors, detectiveCount: configuredDetectives } = getLobbyPayload(room);
        const indices = humanPlayers.map((_, idx) => idx).sort(() => Math.random() - 0.5);
        // Si hay al menos dos jugadores reales, siempre debe existir al menos un impostor real.
        const numImpostors = humanPlayers.length >= 1 ? 1 : 0;
        // Guardar cuántos impostores tuvo la partida al comenzar, para que
        // el chequeo de victoria no confunda una partida sin impostores con
        // una partida donde ya fueron eliminados.
        room.impostorsAtStart = numImpostors;
        const impostorIndices = new Set(indices.slice(0, numImpostors));
        impostorIndices.forEach(idx => {
            const player = humanPlayers[idx];
            player.role = 'impostor';
            player.ammo = INITIAL_AMMO;
            player.meleeBlockedUntil = Date.now() + 3000;
        });

        const innocentIndices = indices.filter(idx => !impostorIndices.has(idx));
        const actualDetectives = Math.min(configuredDetectives, Math.max(0, innocentIndices.length - 1));
        for (let i = 0; i < actualDetectives; i++) {
            const detIdx = innocentIndices[i];
            const player = humanPlayers[detIdx];
            player.role = 'detective';
            player.ammo = INITIAL_AMMO;
            player.speed = BASE_PLAYER_SPEED;
        }

        playerList.forEach(p => {
            p.tasks = (p.isBot || p.role === 'impostor') ? [] : pickRandomTasksForPlayer(TASKS_PER_CREWMATE);
        });

        const stats = getTaskProgressStats(room);
        const sabState = getPublicSabotageState(room);

        playerList.forEach(p => {
            if (p.isBot) return;
            io.to(p.id).emit('gameStarted', {
                players: room.players,
                mapSize,
                walls,
                roomsMap,
                props: room.props,
                myTasks: p.tasks,
                taskStats: stats,
                sabotage: sabState,
                droppedAmmo: room.droppedAmmo,
                vents,
                emergencyButton
            });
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
        if (room.meetingActive || p.inVent) {
            p.moveDx = 0;
            p.moveDy = 0;
            p.wantsSprint = false;
            return;
        }

        if (data.angle !== undefined) p.angle = data.angle;
        if (data.dx !== undefined) p.moveDx = Number(data.dx) || 0;
        if (data.dy !== undefined) p.moveDy = Number(data.dy) || 0;
        if (data.sprinting !== undefined) p.wantsSprint = Boolean(data.sprinting) && !p.isDead;

        // Los espectros solo pueden enviar movimiento y orientación.
        if (p.isDead) {
            p.hasGunDrawn = false;
            p.carriedPropId = null;
            return;
        }

        if (data.gunDrawn !== undefined && canCarryAmmo(p.role)) {
            p.hasGunDrawn = Boolean(data.gunDrawn);
        }
    });

    socket.on('triggerSabotage', () => {
        const room = rooms[currentRoom];
        if (!room || !room.started || room.gameOver || room.meetingActive || !room.players[socket.id]) return;
        const p = room.players[socket.id];
        if (p.role !== 'impostor' || p.isDead) return;

        const now = Date.now();
        const sab = room.sabotage || createDefaultSabotage();
        room.sabotage = sab;

        if (sab.activeType && now < sab.endsAt) {
            return socket.emit('notification', 'Ya hay un sabotaje activo.');
        }
        if (now - sab.lastTriggeredAt < SABOTAGE_COOLDOWN_MS) {
            const waitSec = Math.ceil((sab.lastTriggeredAt + SABOTAGE_COOLDOWN_MS - now) / 1000);
            return socket.emit('notification', `Sabotaje en enfriamiento (${waitSec}s).`);
        }

        const kinds = ['lights', 'comms'];
        const chosen = kinds[sab.nextKindIndex % kinds.length];
        sab.nextKindIndex += 1;
        sab.activeType = chosen;

        const durationMs = chosen === 'lights' ? 20000 : 10000;
        sab.endsAt = now + durationMs;
        sab.lastTriggeredAt = now;

        const sabPublic = getPublicSabotageState(room, now);
        io.to(room.code).emit('sabotageUpdate', sabPublic);

        if (chosen === 'lights') {
            io.to(room.code).emit('notification', '¡SABOTAJE (20s)! Se apagaron las zonas iluminadas.');
        } else {
            io.to(room.code).emit('notification', '¡SABOTAJE (10s)! Comunicaciones caídas: colores iguales.');
        }
    });

    socket.on('shoot', () => {
        const room = rooms[currentRoom];
        if (!room || !room.started || room.gameOver || room.meetingActive || !room.players[socket.id]) return;
        const p = room.players[socket.id];

        if (p.isDead || p.inVent || !canCarryAmmo(p.role)) return;

        const now = Date.now();

        if (p.role === 'impostor' && (!p.hasGunDrawn || (p.ammo || 0) <= 0)) {
            if (now < (p.meleeBlockedUntil || 0)) {
                socket.emit('notification', `No puedes apuñalar todavía. Espera ${Math.ceil((p.meleeBlockedUntil - now) / 1000)} segundos.`);
                return;
            }
            if (now - (p.lastMeleeTime || 0) < MELEE_COOLDOWN_MS) return;

            let closestVictim = null;
            let bestDist = MELEE_KILL_RANGE;
            Object.values(room.players).forEach(other => {
                if (other.id === p.id || other.isDead || other.inVent || other.role === 'impostor') return;
                const d = Math.hypot(other.x - p.x, other.y - p.y);
                if (d <= bestDist + (other.radius || 22)) {
                    bestDist = d;
                    closestVictim = other;
                }
            });

            if (closestVictim) {
                p.lastMeleeTime = now;
                killPlayer(room, closestVictim, p);
                const extraMsg = closestVictim.isBot ? ' (Era un Bot: no cayó munición)' : ' (Cayó 1 bala)';
                socket.emit('notification', `¡Eliminación cuerpo a cuerpo exitosa!${extraMsg}`);
            } else if ((p.ammo || 0) <= 0) {
                socket.emit('notification', 'Sin balas. Acércate a un tripulante para matar o recoge una bala.');
            } else {
                socket.emit('notification', 'Saca la pistola con F para disparar o acércate a un objetivo.');
            }
            return;
        }

        if (!p.hasGunDrawn) {
            return socket.emit('notification', 'Pulsa F para desenfundar la pistola.');
        }
        if ((p.ammo || 0) <= 0) {
            return socket.emit('notification', '¡Sin balas! Recoge una bala caída para recargar.');
        }
        if (now - p.lastShotTime < 300) return;

        p.lastShotTime = now;
        p.ammo -= 1;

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
        if (!room || !room.started || room.gameOver || room.meetingActive || !room.players[socket.id]) return;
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
                p.isSprinting = false;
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
        if (!room || !room.started || room.gameOver || room.meetingActive || !room.players[socket.id]) return;
        const p = room.players[socket.id];
        if (p.role === 'impostor') return;

        const task = (p.tasks || []).find(t => t.id === taskId && !t.completed);
        if (!task) return;
        if (Math.hypot(p.x - task.x, p.y - task.y) > task.radius + p.radius + 45) return;

        task.completed = true;
        const stats = getTaskProgressStats(room);

        socket.emit('myTasksUpdate', { myTasks: p.tasks, taskStats: stats });
        io.to(room.code).emit('teamTaskProgress', stats);
        socket.emit('notification', `¡Completaste "${task.name}"!`);
        checkWinCondition(room);
    });

    socket.on('rotateCarriedProp', () => {
        const room = rooms[currentRoom];
        if (!room || !room.started || room.gameOver || room.meetingActive || !room.players[socket.id]) return;
        const p = room.players[socket.id];
        if (p.isDead || p.inVent || !p.carriedPropId) return;
        const carried = room.props.find(pr => pr.id === p.carriedPropId);
        if (!carried) {
            p.carriedPropId = null;
            return;
        }
        // Giro de 15 grados por pulsación; la hitbox utiliza el mismo ángulo.
        carried.angle = normalizeAngle((carried.angle || 0) + Math.PI / 12);
    });

    socket.on('actionPress', () => {
        const room = rooms[currentRoom];
        if (!room || !room.started || room.gameOver || room.meetingActive || !room.players[socket.id]) return;
        const p = room.players[socket.id];
        if (p.inVent) return;

        // Los espectros solo pueden abrir una de sus tareas pendientes.
        if (p.isDead) {
            if (p.role !== 'impostor') {
                const ghostTask = (p.tasks || []).find(t => !t.completed && Math.hypot(p.x - t.x, p.y - t.y) < t.radius + p.radius + 30);
                if (ghostTask) socket.emit('openTask', ghostTask);
            }
            return;
        }

        // Reportar un cadáver cercano con la misma tecla/botón de acción (E).
        const nearbyBody = Object.values(room.players).find(other =>
            other.isDead &&
            Math.hypot(p.x - other.x, p.y - other.y) <= p.radius + (other.radius || 22) + 42
        );
        if (nearbyBody) {
            startMeeting(room, 'Cadáver reportado');
            return;
        }

        if (p.role === 'impostor') {
            const now = Date.now();
            if (now < (p.meleeBlockedUntil || 0)) {
                socket.emit('notification', `No puedes apuñalar todavía. Espera ${Math.ceil((p.meleeBlockedUntil - now) / 1000)} segundos.`);
                return;
            }
            if (now - (p.lastMeleeTime || 0) >= MELEE_COOLDOWN_MS) {
                let nearVictim = null;
                let bestD = MELEE_KILL_RANGE;
                Object.values(room.players).forEach(other => {
                    if (other.id === p.id || other.isDead || other.inVent || other.role === 'impostor') return;
                    const d = Math.hypot(other.x - p.x, other.y - p.y);
                    if (d <= bestD + (other.radius || 22)) {
                        bestD = d;
                        nearVictim = other;
                    }
                });
                if (nearVictim) {
                    p.lastMeleeTime = now;
                    killPlayer(room, nearVictim, p);
                    const extraMsg = nearVictim.isBot ? ' (Era un Bot: no cayó munición)' : ' (Cayó 1 bala)';
                    socket.emit('notification', `¡Eliminación cuerpo a cuerpo exitosa!${extraMsg}`);
                    return;
                }
            }
        }

        if (canCarryAmmo(p.role)) {
            const ammoIdx = (room.droppedAmmo || []).findIndex(
                a => Math.hypot(p.x - a.x, p.y - a.y) <= p.radius + (a.radius || 14) + 22
            );
            if (ammoIdx !== -1) {
                room.droppedAmmo.splice(ammoIdx, 1);
                p.ammo = (p.ammo || 0) + 1;
                socket.emit('notification', `¡Recogiste 1 bala! Tienes ${p.ammo}.`);
                return;
            }
        }

        const now = Date.now();
        const sab = room.sabotage || createDefaultSabotage();
        if (sab.activeType && now < sab.endsAt) {
            const rp = repairPoints[sab.activeType];
            if (rp && Math.hypot(p.x - rp.x, p.y - rp.y) < rp.radius + p.radius + 30) {
                sab.activeType = null;
                sab.endsAt = 0;
                io.to(room.code).emit('sabotageUpdate', getPublicSabotageState(room, now));
                io.to(room.code).emit('notification', '¡Sabotaje reparado!');
                return;
            }
        }

        if (p.carriedPropId) {
            const carried = room.props.find(pr => pr.id === p.carriedPropId);
            if (carried) {
                // Fija la posición y orientación definitivas antes de liberar el objeto.
                const holdDist = p.radius + Math.max(carried.w, carried.h) * 0.55 + 8;
                carried.x = p.x + Math.cos(p.angle) * holdDist - carried.w / 2;
                carried.y = p.y + Math.sin(p.angle) * holdDist - carried.h / 2;
            }
            p.carriedPropId = null;
            socket.emit('notification', 'Soltaste el obstáculo.');
            return;
        }

        let nearestProp = null;
        let minDist = 68;
        room.props.forEach(pr => {
            const local = worldToPropLocal(p.x, p.y, pr);
            const closestX = Math.max(-pr.w / 2, Math.min(local.x, pr.w / 2));
            const closestY = Math.max(-pr.h / 2, Math.min(local.y, pr.h / 2));
            const d = Math.hypot(local.x - closestX, local.y - closestY);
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
            startMeeting(room, 'Reunión de emergencia');
            return;
        }

        if (p.role !== 'impostor') {
            const task = (p.tasks || []).find(t => !t.completed && Math.hypot(p.x - t.x, p.y - t.y) < t.radius + p.radius + 30);
            if (task) {
                socket.emit('openTask', task);
            }
        }
    });

    socket.on('castVote', ({ targetId }) => {
        const room = rooms[currentRoom];
        if (!room || !room.started || room.gameOver || !room.players[socket.id]) return;
        const voter = room.players[socket.id];
        if (voter.isDead || voter.isBot || !room.meetingActive || room.votes[socket.id] !== undefined) return;

        const selectedTarget = targetId || 'skip';
        if (selectedTarget !== 'skip' && (!room.players[selectedTarget] || room.players[selectedTarget].isDead)) return;
        room.votes[socket.id] = selectedTarget;
        // La votación termina cuando todos los jugadores reales vivos ya votaron.
        const aliveHumanVoters = Object.values(room.players).filter(pl => !pl.isBot && !pl.isDead);

        if (Object.keys(room.votes).length >= aliveHumanVoters.length) {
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
                dropAmmoAt(room, ejected.x, ejected.y, ejected.isBot);
                message = `¡${ejected.name || 'Un jugador'} fue expulsado por votación!`;
            }

            room.votes = {};
            room.meetingActive = false;
            const meetingEndTime = Date.now();
            Object.values(room.players).forEach(pl => {
                if (!pl.isDead && pl.role === 'impostor') {
                    pl.meleeBlockedUntil = meetingEndTime + 3000;
                }
                pl.moveDx = 0;
                pl.moveDy = 0;
                pl.wantsSprint = false;
                if (pl.isBot) pl.pauseUntil = Date.now() + 800;
            });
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

            io.to(currentRoom).emit('lobbyUpdate', getLobbyPayload(room));
            if (room.started && !room.gameOver) {
                io.to(currentRoom).emit('teamTaskProgress', getTaskProgressStats(room));
            }
            checkWinCondition(room);
        }
    });
});

const FPS = 60;
const DT = 1 / FPS;

setInterval(() => {
    const now = Date.now();
    Object.values(rooms).forEach(room => {
        if (!room.started || room.gameOver) return;

        const sab = room.sabotage || createDefaultSabotage();
        if (sab.activeType && now >= sab.endsAt) {
            sab.activeType = null;
            sab.endsAt = 0;
            io.to(room.code).emit('sabotageUpdate', getPublicSabotageState(room, now));
            io.to(room.code).emit('notification', 'El sabotaje terminó por tiempo.');
        }

        Object.values(room.players).forEach(p => {
            if (room.meetingActive) {
                p.moveDx = 0; p.moveDy = 0; p.wantsSprint = false; p.isSprinting = false;
                return;
            }
            if (p.isBot) {
                updateBotBehavior(p, room, now, DT);
                return;
            }

            if (p.inVent) {
                p.isSprinting = false;
                return;
            }
            if (p.isDead) {
                p.isSprinting = false;
                p.wantsSprint = false;
            }

            const mag = Math.hypot(p.moveDx || 0, p.moveDy || 0);
            const isMoving = mag > 0.01;
            const canSprint = !p.isDead && Boolean(p.wantsSprint) && isMoving && !p.carriedPropId && (p.stamina ?? 100) > 0;

            if (canSprint) {
                p.isSprinting = true;
                p.stamina = Math.max(0, (p.stamina ?? 100) - STAMINA_DRAIN_PER_SEC * DT);
            } else {
                p.isSprinting = false;
                p.stamina = Math.min(100, (p.stamina ?? 100) + STAMINA_REGEN_PER_SEC * DT);
            }

            const carryFactor = p.carriedPropId ? 0.82 : 1.0;
            const sprintFactor = p.isSprinting ? SPRINT_MULTIPLIER : 1.0;
            const currentSpeed = BASE_PLAYER_SPEED * carryFactor * sprintFactor;

            if (isMoving) {
                const nextX = p.x + (p.moveDx / mag) * currentSpeed;
                const nextY = p.y + (p.moveDy / mag) * currentSpeed;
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
            } else if (p.carriedPropId) {
                const carried = room.props.find(pr => pr.id === p.carriedPropId);
                if (carried) {
                    const holdDist = p.radius + Math.max(carried.w, carried.h) * 0.55 + 8;
                    carried.x = p.x + Math.cos(p.angle) * holdDist - carried.w / 2;
                    carried.y = p.y + Math.sin(p.angle) * holdDist - carried.h / 2;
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
                        room.bullets.splice(i, 1);
                        killPlayer(room, target, shooter);
                        break;
                    }
                }
            }
        }

        const sanitizedPlayers = {};
        Object.values(room.players).forEach(pl => {
            sanitizedPlayers[pl.id] = {
                id: pl.id, color: pl.color, x: pl.x, y: pl.y,
                radius: pl.radius, role: pl.role, isDead: pl.isDead, inVent: pl.inVent,
                isHost: pl.isHost, isBot: pl.isBot, angle: pl.angle, hasGunDrawn: pl.hasGunDrawn,
                ammo: pl.ammo ?? 0, innocentKills: pl.innocentKills ?? 0,
                stamina: pl.stamina, isSprinting: pl.isSprinting
            };
        });

        io.to(room.code).emit('gameState', {
            players: sanitizedPlayers,
            bullets: room.bullets,
            droppedAmmo: room.droppedAmmo || [],
            props: room.props,
            sabotage: getPublicSabotageState(room, now)
        });
    });
}, 1000 / FPS);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Servidor ejecutándose en http://localhost:${PORT}`));