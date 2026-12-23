"use strict";
// render-pixi.js
// Drawing with PixiJS: it reads `state` and never writes to it. One small draw function per object
// type paints a Graphics; updateScene keeps one display object per game object and redraws it only
// when what it shows has changed. Things that only move are moved. Shapes are drawn at their
// collision sizes; only glows, trails and labels reach outside them.

const ELEMENT_COLORS = {
  fire: { base: '#EA580C', glow: '#fb9a52', pale: '#ffe3c4' },
  ice: { base: '#0284C7', glow: '#7dd3fc', pale: '#e6f8ff' },
  push: { base: '#7C3AED', glow: '#c4b5fd', pale: '#efe9ff' }
};
// The engine still names the old element colours on its floating texts.
const TEXT_COLORS = { '#ff7722': '#fb9a52', '#3cd7ff': '#7dd3fc', '#c060ff': '#c4b5fd' };
const UI_FACE = '"Segoe UI", system-ui, sans-serif';
const SERIF_FACE = '"Palatino Linotype", Palatino, Georgia, serif';
const TAU = Math.PI * 2;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// What the renderer remembers between frames: the room on screen, and short-lived accents.
const renderFx = { room: null, shots: new Map(), beams: new Set(), marks: [], shakeUntil: 0 };

// Draw order, bottom first. The `world` layers shake; the `ui` layers do not.
const WORLD_LAYERS = ['floor', 'plateLinks', 'lampLinks', 'plates', 'spikes', 'sunk', 'water', 'wetWalls', 'thaw',
  'inscription', 'exit', 'gates', 'woods', 'crates', 'clamps', 'lamps', 'rack', 'mirror', 'glyph', 'pending',
  'dummy', 'enemy', 'areas', 'beams', 'shots', 'marks', 'player', 'prompt'];
const UI_LAYERS = ['reticle', 'texts', 'bossStatus', 'banner'];

// Textures and text styles made once and shared; emptied by destroy().
const pixiCache = { textures: new Map(), styles: new Map(), gradients: new Map() };

async function createRenderer(canvas) {
  const width = CONFIG.CANVAS_WIDTH;
  const height = CONFIG.CANVAS_HEIGHT;
  // Text and edges stay sharp on a scaled display; above 2 the cost is not seen.
  const wantedResolution = () => Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const pixi = new PIXI.WebGLRenderer();
  await pixi.init({
    canvas, width, height,
    resolution: wantedResolution(),
    autoDensity: false,
    antialias: true,
    background: '#1a1410',
    // The game reads the mouse itself: Pixi must not touch the cursor or add its own elements.
    eventFeatures: { move: false, globalMove: false, click: false, wheel: false },
    accessibilityOptions: { enabledByDefault: false, activateOnTab: false }
  });

  const stage = new PIXI.Container();
  const scene = { world: new PIXI.Container(), layers: {} };
  const ui = new PIXI.Container();
  stage.addChild(scene.world, ui);
  for (const name of WORLD_LAYERS) scene.layers[name] = createLayer(scene.world);
  for (const name of UI_LAYERS) scene.layers[name] = createLayer(ui);
  renderFx.room = null;

  // Pixi asks for a lost context back and restores what it can upload again. The cached room was
  // painted on the GPU, so it has to be built again. Added after init, so this runs after Pixi.
  const repaintRoom = () => { renderFx.room = null; };
  canvas.addEventListener('webglcontextrestored', repaintRoom);

  return {
    stage,
    pixi,
    render(state) {
      const resolution = wantedResolution();
      if (pixi.resolution !== resolution) {
        pixi.resize(width, height, resolution);
        renderFx.room = null; // the cached room was painted for the old resolution
      }
      scene.resolution = resolution;
      updateScene(scene, state);
      pixi.render(stage);
    },
    destroy() {
      canvas.removeEventListener('webglcontextrestored', repaintRoom);
      for (const layer of Object.values(scene.layers)) sweepLayer(layer, true);
      stage.destroy({ children: true, context: true });
      for (const texture of pixiCache.textures.values()) texture.destroy(true);
      for (const gradient of pixiCache.gradients.values()) gradient.destroy();
      pixiCache.textures.clear();
      pixiCache.styles.clear();
      pixiCache.gradients.clear();
      renderFx.room = null;
      pixi.destroy();
    }
  };
}

// ---------------------------------------------------------------- retained display objects

function createLayer(parent) {
  const view = new PIXI.Container();
  parent.addChild(view);
  return { view, nodes: new Map() };
}

// The display object kept for `key`, made on first use. One not asked for in a frame is destroyed.
function useNode(layer, key, make) {
  let node = layer.nodes.get(key);
  if (!node) {
    node = make();
    layer.nodes.set(key, node);
    layer.view.addChild(node.view);
  }
  node.used = true;
  return node;
}

function sweepLayer(layer, all = false) {
  for (const [key, node] of layer.nodes) {
    if (node.used && !all) {
      node.used = false;
      continue;
    }
    // Gives the cached texture back; destroy() alone would keep it.
    if (node.view.isCachedAsTexture) node.view.cacheAsTexture(false);
    node.view.destroy({ children: true, context: true });
    layer.nodes.delete(key);
  }
}

// A node holding one Graphics.
const shape = () => ({ view: new PIXI.Graphics() });

// A node holding named parts, stacked in the order given.
function group(parts) {
  const view = new PIXI.Container();
  const node = { view };
  for (const [name, make] of Object.entries(parts)) {
    node[name] = make();
    view.addChild(node[name]);
  }
  return node;
}

const graphics = () => new PIXI.Graphics();
const textPart = () => new PIXI.Text({ text: '', roundPixels: true });

// Runs `draw` only when `signature` differs from what the Graphics shows now.
function paintOnce(g, signature, draw) {
  if (g.signature === signature) return;
  g.signature = signature;
  g.clear();
  draw(g);
}

// ---------------------------------------------------------------- one frame

function updateScene(scene, state) {
  const { layers, world } = scene;
  const room = state.rooms[state.currentRoomIndex];
  const now = performance.now();
  const time = reducedMotion.matches ? 0 : now / 1000;
  if (renderFx.room !== room) {
    for (const layer of Object.values(layers)) sweepLayer(layer, true);
  }
  updateRenderFx(state, room, now);

  const shake = renderFx.shakeUntil - now;
  world.position.set(shake > 0 ? Math.sin(now / 17) * shake / 60 : 0, shake > 0 ? Math.cos(now / 13) * shake / 60 : 0);

  const still = (name, key, draw) => paintOnce(useNode(layers[name], key, shape).view, 'still', draw);

  // Floor level
  useNode(layers.floor, room, () => buildRoomLayer(room, scene.resolution));
  if (room.plates.length) {
    const links = useNode(layers.plateLinks, 'links', shape).view;
    paintOnce(links, room.plates.map(plate => plate.isPressed).join(), g => drawPlateLinks(g, room));
  }
  if (room.lamps.length) {
    const links = useNode(layers.lampLinks, 'links', shape).view;
    paintOnce(links, room.lamps.map(lamp => lamp.isLit).join(), g => drawLampLinks(g, room));
  }
  for (const plate of room.plates) {
    paintOnce(useNode(layers.plates, plate, shape).view, plate.isPressed, g => drawPlate(g, plate));
  }
  for (const spike of room.spikes) still('spikes', spike, g => drawSpikes(g, spike));
  for (const tile of room.sunk) still('sunk', tile, g => drawSunkTile(g, tile));
  for (const water of room.waters) showWater(layers.water, water, room.waters, time);
  // A post standing in the water is painted again, or the water would hide what blocks the way.
  paintOnce(useNode(layers.wetWalls, 'walls', shape).view, room.waters.length,
    g => paintWalls(g, room.walls.filter(w => room.waters.some(tile => checkAABB(w, tile)))));
  for (const water of room.waters) {
    if (water.isFrozen && water.thawLeft <= CONFIG.ICE_WARNING) showThaw(layers.thaw, water);
  }
  if (room.inscription) still('inscription', 'mark', g => drawInscriptionMark(g, room.inscription));
  if (room.exit) showExit(layers.exit, room.exit);

  // Standing things
  for (const gate of room.gates) showGate(layers.gates, gate);
  for (const wood of room.woods) if (!wood.destroyed) still('woods', wood, g => drawWood(g, wood));
  for (const crate of room.crates) {
    const view = useNode(layers.crates, crate, shape).view;
    paintOnce(view, `${crate.width}x${crate.height}`, g => drawCrate(g, crate));
    view.position.set(crate.x, crate.y);
  }
  // Over the stone it grips, or it would read as bare stone.
  for (const wall of room.walls) if (wall.grip) showClamp(layers.clamps, wall);
  for (const lamp of room.lamps) showLamp(layers.lamps, lamp, time);
  if (room.rack) showRack(layers.rack, state, room.rack);
  showMirrorTool(layers.mirror, state, room);
  const glyph = room.glyphPickup;
  if (glyph && !state.glyphs[glyph.id].owned) showGlyphPickup(layers.glyph, glyph, time);
  for (const spell of state.pending) showPendingSpell(layers.pending, spell);
  if (room.dummy) showDummy(layers.dummy, room.dummy);
  if (room.enemy && room.enemy.kind === 'boss') showBoss(layers.enemy, room.enemy);
  else if (room.enemy && !room.enemy.isDead) showEnemy(layers.enemy, room.enemy, state.player);

  // Spells
  for (const area of state.activeAreas) showArea(layers.areas, area);
  for (const beam of state.activeBeams) showBeam(layers.beams, beam);
  for (const shot of state.projectiles) showProjectile(layers.shots, shot, time);
  for (const mark of renderFx.marks) {
    const g = useNode(layers.marks, mark, shape).view;
    g.clear();
    drawMark(g, mark, now);
  }

  showPlayer(layers.player, state.player);
  const prompt = getMirrorPrompt(state);
  if (prompt) showPrompt(layers.prompt, prompt);

  // Overlay
  showReticle(layers.reticle, state.player);
  for (const text of state.floatingTexts) showFloatingText(layers.texts, text);
  if (room.enemy && room.enemy.kind === 'boss') showBossStatus(layers.bossStatus, room.enemy);
  if (room.inscription && state.inscriptionFade > 0) showInscriptionBanner(layers.banner, state, room.inscription.text);

  for (const layer of Object.values(layers)) sweepLayer(layer);
}

// New room: forget the accents. Otherwise note where shots ended.
function updateRenderFx(state, room, now) {
  if (renderFx.room !== room) {
    renderFx.room = room;
    renderFx.shots.clear();
    renderFx.beams.clear();
    renderFx.marks = [];
    renderFx.shakeUntil = 0;
  }
  if (!reducedMotion.matches && state.events.some(name => name === 'hurt' || name === 'knock' || name === 'hit')) {
    renderFx.shakeUntil = now + 180;
  }

  const flying = new Set();
  for (const shot of state.projectiles) {
    flying.add(shot.id);
    renderFx.shots.set(shot.id, { x: shot.x, y: shot.y, dirX: shot.dirX, dirY: shot.dirY, effect: shot.effect,
      spent: shot.traveled >= shot.maxRange - 30 });
  }
  for (const [id, last] of renderFx.shots) {
    if (flying.has(id)) continue;
    renderFx.marks.push({ ...last, start: now, life: last.spent ? 500 : 220 });
    renderFx.shots.delete(id);
  }

  for (const beam of state.activeBeams) {
    if (renderFx.beams.has(beam.castId)) continue;
    renderFx.beams.add(beam.castId);
    const tail = beam.path[beam.path.length - 1];
    const reach = beam.path.reduce((sum, seg) => sum + seg.length, 0);
    const spent = reach >= CONFIG.BEAM_RANGE - 0.5;
    renderFx.marks.push({
      x: tail.ox + tail.dirX * tail.length, y: tail.oy + tail.dirY * tail.length,
      dirX: tail.dirX, dirY: tail.dirY, effect: beam.effect, spent, start: now, life: spent ? 700 : 240
    });
  }
  renderFx.marks = renderFx.marks.filter(mark => now - mark.start < mark.life);
}

// ---------------------------------------------------------------- shared shapes

// Points along an arc, fine enough to look round. Pixi's own arcs are coarse on small discs.
function arcPoints(x, y, radius, from, to) {
  const full = Math.max(16, Math.ceil(radius * 1.2));
  const steps = Math.max(2, Math.ceil(full * Math.abs(to - from) / TAU));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (to - from) * i / steps;
    return [x + Math.cos(a) * radius, y + Math.sin(a) * radius];
  });
}

function tracePoly(g, points, closed = true) {
  g.beginPath();
  points.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
  if (closed) g.closePath();
  return g;
}

function paintPoly(g, points, fill, stroke, width = 2, join = 'miter') {
  tracePoly(g, points);
  if (fill) g.fill(fill);
  if (stroke) g.stroke({ color: stroke, width, join });
}

function paintDisc(g, x, y, radius, fill, stroke, width = 2) {
  paintPoly(g, arcPoints(x, y, radius, 0, TAU).slice(1), fill, stroke, width);
}

function paintArc(g, x, y, radius, from, to, color, width) {
  tracePoly(g, arcPoints(x, y, radius, from, to), false).stroke({ color, width });
}

function paintRect(g, x, y, width, height, fill) {
  g.beginPath();
  g.rect(x, y, width, height).fill(fill);
}

function strokeBox(g, x, y, width, height, color, lineWidth) {
  g.beginPath();
  g.rect(x, y, width, height).stroke({ color, width: lineWidth });
}

function paintLines(g, segments, color, width, cap = 'butt') {
  g.beginPath();
  for (const [x1, y1, x2, y2] of segments) {
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
  }
  g.stroke({ color, width, cap });
}

// A dashed line through `points`; the pattern runs on round the corners.
function paintDashes(g, points, [on, off], color, width, cap = 'butt') {
  g.beginPath();
  let drawing = true;
  let left = on;
  g.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) {
    let [x, y] = points[i - 1];
    const [tx, ty] = points[i];
    let rest = Math.hypot(tx - x, ty - y);
    while (rest > left) {
      x += (tx - x) * left / rest;
      y += (ty - y) * left / rest;
      rest -= left;
      g[drawing ? 'lineTo' : 'moveTo'](x, y);
      drawing = !drawing;
      left = drawing ? on : off;
    }
    left -= rest;
    if (drawing) g.lineTo(tx, ty);
  }
  g.stroke({ color, width, cap });
}

const rectPoints = (x, y, width, height) => [[x, y], [x + width, y], [x + width, y + height], [x, y + height], [x, y]];

// A soft round light: a shared texture, sized and faded by the sprite.
function glowSprite(rgb, radius = 1) {
  const sprite = new PIXI.Sprite(cachedTexture(`glow ${rgb}`, 256, 256, ctx => {
    const glow = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    glow.addColorStop(0, `rgba(${rgb}, 1)`);
    glow.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 256, 256);
  }));
  sprite.anchor.set(0.5);
  sprite.width = sprite.height = radius * 2;
  return sprite;
}

// Gradients that Graphics cannot give smoothly are painted once into a texture.
function cachedTexture(key, width, height, paint) {
  let texture = pixiCache.textures.get(key);
  if (!texture) {
    const source = document.createElement('canvas');
    source.width = width;
    source.height = height;
    paint(source.getContext('2d'));
    texture = PIXI.Texture.from(source, true);
    pixiCache.textures.set(key, texture);
  }
  return texture;
}

// Linear gradient across the shape it fills, from (0, 0) to `end` in its bounding box.
function cachedGradient(key, end, colorStops) {
  let gradient = pixiCache.gradients.get(key);
  if (!gradient) {
    gradient = new PIXI.FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end, colorStops, textureSpace: 'local' });
    pixiCache.gradients.set(key, gradient);
  }
  return gradient;
}

// ---------------------------------------------------------------- text

function textStyle(font, color, edge = false) {
  const key = `${font}|${color}|${edge}`;
  let style = pixiCache.styles.get(key);
  if (!style) {
    const [, italic, weight, size, family] = /^(italic )?(\d+ )?(\d+)px (.+)$/.exec(font);
    style = new PIXI.TextStyle({
      fontFamily: family, fontSize: Number(size),
      fontStyle: italic ? 'italic' : 'normal', fontWeight: weight ? weight.trim() : 'normal',
      fill: color,
      ...(edge ? { stroke: { color: 'rgba(14, 10, 6, 0.92)', width: 4, join: 'round' } } : {})
    });
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = font;
    const alphabetic = probe.measureText('H').fontBoundingBoxAscent;
    probe.textBaseline = 'middle';
    // Pixi places a line by its top; the game places it by its baseline or its middle.
    style.ascent = PIXI.CanvasTextMetrics.measureFont(style._fontString).ascent + (edge ? 2 : 0);
    style.middle = alphabetic - probe.measureText('H').fontBoundingBoxAscent;
    pixiCache.styles.set(key, style);
  }
  return style;
}

// Width of the glyphs alone, as a canvas measures them.
function textWidth(text, style) {
  return PIXI.CanvasTextMetrics.measureText(text, style).width - (style.stroke ? style.stroke.width : 0);
}

// Writes `content` with its baseline at y. `align` is the anchor across: 0 left, 0.5 centre.
function setText(part, content, x, y, style, align = 0.5) {
  if (part.style !== style) part.style = style;
  if (part.text !== content) part.text = content;
  part.anchor.set(align, 0);
  part.position.set(x, y - style.ascent);
}

// Text with a dark edge, readable on any floor.
function paintLabel(part, text, x, y, color = '#f6ead2', size = 15) {
  setText(part, text, x, y, textStyle(`700 ${size}px ${UI_FACE}`, color, true));
}

// Each element has its own shape, pointing along `angle`: a flame, a snow crystal, chevrons.
function paintElement(g, effect, x, y, size, angle, color) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const at = (px, py) => [x + px * cos - py * sin, y + px * sin + py * cos];
  const lines = segments => segments.map(([x1, y1, x2, y2]) => [...at(x1, y1), ...at(x2, y2)]);
  if (effect === 'fire') {
    g.beginPath();
    g.moveTo(...at(size * 1.3, 0));
    g.bezierCurveTo(...at(size * 0.2, -size * 0.2), ...at(size * 0.2, -size), ...at(-size * 0.4, -size * 0.8));
    g.bezierCurveTo(...at(-size * 1.2, -size * 0.4), ...at(-size * 1.2, size * 0.4), ...at(-size * 0.4, size * 0.8));
    g.bezierCurveTo(...at(size * 0.1, size), ...at(size * 0.3, size * 0.4), ...at(size * 1.3, 0));
    g.fill(color);
  } else if (effect === 'ice') {
    const spokes = [];
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const ax = Math.cos(a), ay = Math.sin(a);
      spokes.push([0, 0, ax * size, ay * size]);
      for (const side of [-0.7, 0.7]) {
        spokes.push([ax * size * 0.55, ay * size * 0.55,
          ax * size * 0.55 + Math.cos(a + side) * size * 0.4, ay * size * 0.55 + Math.sin(a + side) * size * 0.4]);
      }
    }
    paintLines(g, lines(spokes), color, Math.max(1.5, size * 0.18), 'round');
  } else {
    const chevrons = [];
    for (const dx of [-size * 0.55, size * 0.35]) {
      chevrons.push([dx, -size, dx + size * 0.65, 0], [dx + size * 0.65, 0, dx, size]);
    }
    paintLines(g, lines(chevrons), color, Math.max(2, size * 0.3), 'round');
  }
}

// ---------------------------------------------------------------- floor and walls (built once)

// A fixed pseudo-random 0..1 from a position, so the stones never flicker.
function hashAt(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

// Floor and walls are flattened into one texture, so a frame costs one quad for all of them.
function buildRoomLayer(room, resolution) {
  const box = {
    x: Math.min(...room.walls.map(w => w.x)),
    y: Math.min(...room.walls.map(w => w.y)),
    right: Math.max(...room.walls.map(w => w.x + w.width)),
    bottom: Math.max(...room.walls.map(w => w.y + w.height))
  };
  const node = group({ floor: graphics, vignette: () => new PIXI.Sprite(vignetteTexture(box)), walls: graphics });
  paintFloor(node.floor, box);
  node.vignette.position.set(box.x, box.y);
  paintWalls(node.walls, room.walls);
  node.view.cacheAsTexture({ resolution, antialias: true });
  return node;
}

function vignetteTexture({ x, y, right, bottom }) {
  const width = right - x, height = bottom - y;
  return cachedTexture(`vignette ${width}x${height}`, width, height, ctx => {
    const vignette = ctx.createRadialGradient(width / 2, height / 2, height * 0.3, width / 2, height / 2, width * 0.6);
    vignette.addColorStop(0, 'rgba(255, 200, 130, 0.04)');
    vignette.addColorStop(1, 'rgba(8, 5, 2, 0.45)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  });
}

// Stone flags in staggered rows, cut off at the walls' outer edge.
function paintFloor(g, { x, y, right, bottom }) {
  const rect = (left, top, width, height, color) => {
    const w = Math.min(right, left + width) - Math.max(x, left);
    const h = Math.min(bottom, top + height) - Math.max(y, top);
    if (w > 0 && h > 0) paintRect(g, Math.max(x, left), Math.max(y, top), w, h, color);
  };
  rect(x, y, right - x, bottom - y, '#1f1914');
  for (let row = y; row < bottom; row += 40) {
    let col = x - (hashAt(row, 3) > 0.5 ? 40 : 0);
    while (col < right) {
      const width = hashAt(col, row) > 0.45 ? 80 : 40;
      const tone = hashAt(row, col);
      rect(col + 1, row + 1, width - 2, 38, `hsl(${27 + tone * 8}, ${13 + tone * 5}%, ${15.5 + hashAt(col + 7, row) * 3}%)`);
      rect(col + 2, row + 1, width - 4, 1, 'rgba(255, 226, 180, 0.05)');
      if (tone > 0.82) {
        const cx = col + 8 + hashAt(col, row + 5) * (width - 24);
        if (cx >= x && cx + 7 <= right && row + 27 <= bottom) {
          paintLines(g, [[cx, row + 8, cx + 7, row + 17], [cx + 7, row + 17, cx + 5, row + 27]], 'rgba(10, 7, 4, 0.45)', 1);
        }
      } else if (tone < 0.2) {
        for (let i = 0; i < 4; i++) {
          rect(col + 4 + hashAt(i, col + row) * (width - 10), row + 5 + hashAt(row + i, col) * 30, 2, 2, 'rgba(10, 7, 4, 0.35)');
        }
      }
      col += width;
    }
  }
}

// A lit top face and a darker front edge along the bottom, all inside the collision rectangle.
function paintWalls(g, walls) {
  const sorted = [...walls].sort((a, b) => a.y - b.y);
  for (const w of sorted) paintRect(g, w.x + 2, w.y + 4, w.width, w.height, 'rgba(6, 4, 2, 0.35)');
  for (const w of sorted) strokeBox(g, w.x, w.y, w.width, w.height, '#0f0b07', 3);
  for (const w of sorted) paintRect(g, w.x, w.y, w.width, w.height, '#3f3125');
  for (const w of sorted) {
    const lip = Math.min(9, Math.floor(w.height * 0.3));
    const top = w.height - lip;
    paintRect(g, w.x, w.y, w.width, top, '#7a6650');
    // Where another wall carries on below, there is no front edge to show.
    for (const other of walls) {
      if (other === w || other.y > w.y + w.height || other.y + other.height <= w.y + w.height) continue;
      const left = Math.max(w.x, other.x);
      const width = Math.min(w.x + w.width, other.x + other.width) - left;
      if (width > 0) paintRect(g, left, w.y + top, width, lip, '#7a6650');
    }
    const joints = [];
    if (w.width >= w.height) {
      for (let x = w.x + 40; x < w.x + w.width - 8; x += 40) joints.push([x, w.y + 1, x, w.y + top]);
    } else {
      for (let y = w.y + 40; y < w.y + top - 8; y += 40) joints.push([w.x + 1, y, w.x + w.width - 1, y]);
    }
    if (joints.length) paintLines(g, joints, 'rgba(30, 20, 12, 0.55)', 1.5);
    paintLines(g, [[w.x + 1, w.y + 1, w.x + w.width - 1, w.y + 1]], '#a68e70', 1.5);
  }
}

// ---------------------------------------------------------------- floor objects

// A bronze inlay from each plate to its gate.
function drawPlateLinks(g, room) {
  for (const plate of room.plates) {
    const gate = room.gates.find(other => other.id === plate.linkedGateId);
    if (!gate) continue;
    paintDashes(g, [[plate.x + plate.width / 2, plate.y + plate.height / 2], [gate.x + gate.width / 2, gate.y + gate.height / 2]],
      [8, 8], plate.isPressed ? '#ffd27f' : 'rgba(198, 150, 82, 0.45)', plate.isPressed ? 3 : 2);
  }
}

// The floor chain: beads from lamp to lamp of one group, and from the group on to the gate it
// opens. Beads, so it is not taken for the dashed line of a plate.
function drawLampLinks(g, room) {
  const middle = r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const gateId of new Set(room.lamps.map(lamp => lamp.linkedGateId))) {
    const lamps = getLampGroup(room, gateId);
    const points = lamps.map(middle);
    // Round the group, closing the ring from three lamps on.
    const links = points.slice(1).map((p, i) => [points[i], p]);
    if (points.length > 2) links.push([points.at(-1), points[0]]);
    const gate = room.gates.find(other => other.id === gateId);
    if (gate) {
      const end = middle(gate);
      links.push([points.reduce((a, b) => (distance(b, end) < distance(a, end) ? b : a)), end]);
    }
    const lit = lamps.every(lamp => lamp.isLit);
    for (const [a, b] of links) {
      const steps = Math.max(1, Math.round(distance(a, b) / 12));
      for (let i = 1; i < steps; i++) {
        paintDisc(g, a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps, i % 2 ? 3 : 1.8,
          lit ? '#ffd679' : null, lit ? null : 'rgba(214, 190, 150, 0.6)', 1.5);
      }
    }
  }
}

// A bronze bowl on a three-footed stand. The shapes tell the states apart, not the colour: unlit,
// an empty bowl with a bare wick; flaring, a small flame inside a broken ring that runs down;
// lit, a tall flame with rays.
function showLamp(layer, lamp, time) {
  const node = useNode(layer, lamp, () => group({ stand: graphics, flame: graphics, over: graphics }));
  const { x, width, isLit, flare } = lamp;
  const burning = isLit || flare > 0;
  paintOnce(node.stand, burning, g => drawLamp(g, lamp, burning));
  node.flame.visible = burning;
  node.over.visible = burning;
  if (!burning) return;
  // Heights in quarter pixels and the ring in degrees: finer steps are not seen.
  const height = Math.round(((isLit ? 30 : 12) + Math.sin(time * 9 + x) * 2) * 4) / 4;
  const left = isLit ? 0 : reducedMotion.matches ? 360 : Math.round(flare / CONFIG.LAMP_FLARE * 360);
  paintOnce(node.flame, height, g => drawLampFlame(g, lamp, x + width / 2, height));
  paintOnce(node.over, isLit ? 'rays' : left, g => drawLampGlow(g, lamp, x + width / 2, left / 360));
}

function drawLamp(g, { x, y, width }, burning) {
  const cx = x + width / 2;
  paintPoly(g, [[x + 6, y + 39], [x + 13, y + 39], [cx - 2, y + 31], [cx + 2, y + 31], [x + 27, y + 39], [x + 34, y + 39], [cx + 6, y + 26], [cx - 6, y + 26]], '#6b4d2a', '#171310', 2);
  paintPoly(g, [[x + 2, y + 18], [x + 38, y + 18], [x + 31, y + 28], [x + 9, y + 28]], burning ? '#c99a52' : '#7d5f38', '#171310', 2);
  paintLines(g, [[x + 2, y + 18, x + 38, y + 18]], burning ? '#fff0c8' : '#c39a5c', 3);
  if (!burning) paintLines(g, [[cx, y + 18, cx, y + 9], [cx, y + 9, cx + 4, y + 6]], '#c3bcae', 2.5);
}

function drawLampFlame(g, { y }, cx, h) {
  paintPoly(g, [[cx, y + 16 - h], [cx + 5, y + 12 - h / 3], [cx + 9, y + 11], [cx + 5, y + 16], [cx - 5, y + 16], [cx - 9, y + 11], [cx - 3, y + 10 - h / 3]], '#ff9a33', '#5a2408', 2);
  paintPoly(g, [[cx, y + 13 - h / 3], [cx + 4, y + 12], [cx, y + 15], [cx - 4, y + 12]], '#fff3cf');
}

// Rays when lit; while flaring, the broken ring with `left` of it still to run.
function drawLampGlow(g, { y, isLit }, cx, left) {
  if (isLit) {
    const rays = [-155, -125, -55, -25].map(d => d * Math.PI / 180)
      .map(a => [cx + Math.cos(a) * 18, y + 10 + Math.sin(a) * 18, cx + Math.cos(a) * 30, y + 10 + Math.sin(a) * 30]);
    paintLines(g, rays, '#ffd679', 3);
  } else if (left > 0) {
    paintDashes(g, arcPoints(cx, y + 20, 26, -Math.PI / 2, -Math.PI / 2 + TAU * left), [5, 4], '#f6ead2', 2);
  }
}

// An inset ring: hollow while free, sunk and lit when pressed.
function drawPlate(g, { x, y, width, height, isPressed }) {
  const cx = x + width / 2, cy = y + height / 2;
  const r = Math.min(width, height) / 2;
  paintRect(g, x, y, width, height, isPressed ? '#6b4d1f' : '#40352a');
  strokeBox(g, x + 1.5, y + 1.5, width - 3, height - 3, isPressed ? '#ffd679' : '#a98452', 3);
  if (isPressed) {
    paintDisc(g, cx, cy, r * 0.68, '#f2c46b', '#fff3cf', 3);
    paintPoly(g, [[cx, cy - 8], [cx + 8, cy], [cx, cy + 8], [cx - 8, cy]], '#6b4d1f');
  } else {
    paintDisc(g, cx, cy, r * 0.68, '#2a2219', '#c39a5c', 3);
    paintDisc(g, cx, cy, r * 0.3, null, '#8a6b3e', 2);
  }
}

// Steel points in a dark pit.
function drawSpikes(g, { x, y, width, height }) {
  paintRect(g, x, y, width, height, '#0f0b08');
  strokeBox(g, x + 1, y + 1, width - 2, height - 2, '#6f675c', 2);
  const cols = Math.max(1, Math.round(width / 20));
  const rows = Math.max(1, Math.round(height / 20));
  const w = (width - 4) / cols, h = (height - 4) / rows;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const left = x + 2 + col * w, top = y + 2 + row * h;
      const tip = [left + w / 2, top + 1];
      paintPoly(g, [[left + 3, top + h - 2], tip, [left + w / 2, top + h - 2]], '#e4e8ea');
      paintPoly(g, [[left + w / 2, top + h - 2], tip, [left + w - 3, top + h - 2]], '#868f96');
    }
  }
}

// Liquid water ripples inside a stone rim; frozen it is pale, faceted and cracked. The ripples are
// two shapes that only slide.
function showWater(layer, water, waters, time) {
  const node = useNode(layer, water, () => group({ base: graphics, ripple0: graphics, ripple1: graphics, rim: graphics }));
  const { x, y, width, height, isFrozen } = water;
  // The rim only where no water lies next to this tile.
  const joined = (dx, dy) => waters.some(o => o !== water && o.isFrozen === isFrozen &&
    o.x < x + width + dx && o.x + o.width > x + dx && o.y < y + height + dy && o.y + o.height > y + dy);
  const open = [joined(0, -2), joined(0, 2), joined(-2, 0), joined(2, 0)];
  paintOnce(node.base, isFrozen, g => drawWater(g, water));
  paintOnce(node.rim, `${isFrozen}${open}`, g => drawWaterRim(g, water, open));
  [node.ripple0, node.ripple1].forEach((ripple, i) => {
    ripple.visible = !isFrozen;
    paintOnce(ripple, 'still', drawRipple);
    const sway = Math.sin(time * 1.4 + hashAt(x, y + i) * TAU) * 3;
    ripple.position.set(x + width * (0.3 + hashAt(y, x + i) * 0.4) + sway, y + height * (0.33 + i * 0.36));
  });
}

function drawWater(g, { x, y, width, height, isFrozen }) {
  paintRect(g, x, y, width, height, isFrozen ? '#b9dbe4' : '#1d4753');
  if (!isFrozen) return;
  paintPoly(g, [[x, y], [x + width * 0.6, y], [x + width * 0.3, y + height * 0.45], [x, y + height * 0.6]], '#e3f4f8');
  paintPoly(g, [[x + width, y + height * 0.3], [x + width, y + height], [x + width * 0.45, y + height], [x + width * 0.7, y + height * 0.55]], '#93c1ce');
  const mx = x + width * (0.35 + hashAt(x, y) * 0.3), my = y + height * 0.5;
  paintLines(g, [[mx, my, x + 5, y + height - 7], [mx, my, x + width - 6, y + 9], [mx, my, x + width * 0.6, y + height - 4],
    [mx, my, x + 8, y + 7]], '#ffffff', 1.5);
}

function drawRipple(g) {
  g.beginPath();
  g.moveTo(-11, 0);
  g.quadraticCurveTo(-5, -5, 0, 0);
  g.quadraticCurveTo(5, 5, 11, 0);
  g.stroke({ color: '#6fb0b8', width: 2, cap: 'round' });
}

function drawWaterRim(g, { x, y, width, height, isFrozen }, [above, below, before, after]) {
  const rim = [];
  if (!above) rim.push([x, y + 2, x + width, y + 2]);
  if (!below) rim.push([x, y + height - 2, x + width, y + height - 2]);
  if (!before) rim.push([x + 2, y, x + 2, y + height]);
  if (!after) rim.push([x + width - 2, y, x + width - 2, y + height]);
  if (rim.length) paintLines(g, rim, isFrozen ? '#eefbff' : '#877660', 4, isFrozen ? 'butt' : 'round');
}

// Ice about to give way: cracks that spread from the middle and a dashed dark rim, both read
// without colour, and a slow wash of open water (2 Hz, held still under reduced motion). The
// clock is the ice's own, so it stops behind panels.
function showThaw(layer, water) {
  const node = useNode(layer, water, () => group({ wash: graphics, cracks: graphics }));
  const { x, y, width, height, thawLeft } = water;
  const worn = 1 - thawLeft / CONFIG.ICE_WARNING;
  paintOnce(node.wash, 'still', g => paintRect(g, x, y, width, height, '#1d4753'));
  node.wash.alpha = reducedMotion.matches ? 0.25 : 0.25 - 0.2 * Math.cos(thawLeft * TAU * 2);
  const count = 2 + Math.floor(worn * 5);
  paintOnce(node.cracks, count, g => drawThaw(g, water, count));
}

function drawThaw(g, { x, y, width, height }, count) {
  const cx = x + width / 2, cy = y + height / 2;
  const ends = [[0.05, 0.1], [0.95, 0.85], [0.9, 0.08], [0.12, 0.92], [0.5, 0.02], [0.55, 0.98]];
  const cracks = [];
  for (const [u, v] of ends.slice(0, count)) {
    const ex = x + u * width, ey = y + v * height;
    const bx = (cx + ex) / 2 + (hashAt(ex, ey) - 0.5) * 12, by = (cy + ey) / 2 + (hashAt(ey, ex) - 0.5) * 12;
    cracks.push([cx, cy, bx, by], [bx, by, ex, ey]);
  }
  paintLines(g, cracks, '#0d2630', 2);
  paintDashes(g, rectPoints(x + 4, y + 4, width - 8, height - 8), [6, 4], '#0d2630', 2);
}

// A tile that a stone has filled: floor again, the stone's top level with it.
function drawSunkTile(g, { x, y, width, height }) {
  paintRect(g, x, y, width, height, '#2b241d');
  const inset = 5;
  const left = x + inset, top = y + inset, right = x + width - inset, bottom = y + height - inset;
  paintPoly(g, [[left + 5, top], [right - 5, top], [right, top + 5], [right, bottom - 5], [right - 5, bottom],
    [left + 5, bottom], [left, bottom - 5], [left, top + 5]], '#4f473c', '#1c1712', 2);
  const cx = x + width / 2, cy = y + height / 2;
  paintLines(g, [[cx, cy - 9, cx, cy + 9], [cx, cy - 9, cx + 7, cy - 3], [cx + 7, cy - 3, cx, cy + 2], [cx, cy + 2, cx - 7, cy + 9]],
    '#2b241d', 2.5);
}

// The carved stone tablet on the wall.
function drawInscriptionMark(g, { x, y }) {
  paintPoly(g, [[x - 13, y + 14], ...arcPoints(x, y - 4, 13, Math.PI, TAU), [x + 13, y + 14]], '#8d8066', '#e4d3a4', 2);
  paintLines(g, [[x - 7, y - 5, x + 7, y - 5], [x - 7, y + 1, x + 2, y + 1], [x - 7, y + 7, x + 7, y + 7]], '#2e261b', 2);
}

// The way out: a lit archway, or the door out of Khu 1. Both stand in their own light.
function showExit(layer, exit) {
  const radius = exit.isDoor ? 170 : exit.height;
  const node = useNode(layer, exit, () => group({
    light: () => glowSprite(exit.isDoor ? '255, 232, 165' : '255, 214, 140', radius),
    arch: graphics
  }));
  node.light.position.set(exit.x + exit.width / 2, exit.y + exit.height / 2);
  node.light.alpha = exit.isDoor ? 0.45 : 0.26;
  paintOnce(node.arch, 'still', g => (exit.isDoor ? drawDoor : drawExit)(g, exit));
}

// A lit archway out of the room.
function drawExit(g, { x, y, width, height }) {
  const cx = x + width / 2;
  const arch = inset => [[x + inset, y + height], ...arcPoints(cx, y + width / 2, width / 2 - inset, Math.PI, TAU),
    [x + width - inset, y + height]];
  paintPoly(g, arch(0), '#8a7357', '#d9bd86', 2);
  tracePoly(g, arch(6)).fill(cachedGradient('exit', { x: 0, y: 1 }, [{ offset: 0, color: '#fff6d6' }, { offset: 1, color: '#d59a45' }]));
  // Steps up into the light.
  paintLines(g, [[x + 8, y + height - 8, x + width - 8, y + height - 8], [x + 10, y + height - 18, x + width - 10, y + height - 18],
    [x + 12, y + height - 27, x + width - 12, y + height - 27]], 'rgba(110, 70, 25, 0.6)', 2);
}

// The door out of Khu 1: an arched double door with one leaf swung in and light behind it.
function drawDoor(g, { x, y, width, height }) {
  const cx = x + width / 2;
  const cy = y + width / 2;
  const arch = inset => [[x + inset, y + height - inset / 2], ...arcPoints(cx, cy, width / 2 - inset, Math.PI, TAU),
    [x + width - inset, y + height - inset / 2]];
  paintPoly(g, arch(0), '#8a7357', '#e8cf98', 2);
  paintPoly(g, arch(7), '#fff1c2');
  // The left leaf is still shut: everything on it is cut to the inner arch.
  const radius = width / 2 - 7;
  const foot = y + height - 3.5;
  paintPoly(g, [[x + 7, foot], ...arcPoints(cx, cy, radius, Math.PI, Math.PI * 1.5), [cx, foot]], '#6a4a25');
  paintLines(g, [18, 28].map(dx => [x + dx, cy - Math.sqrt(Math.max(0, radius * radius - (cx - x - dx) ** 2)), x + dx, foot]),
    '#3f2a12', 2);
  paintLines(g, [[x + 7, y + 40, cx, y + 40], [x + 7, y + height - 22, cx, y + height - 22]], '#d8a457', 4);
  paintDisc(g, cx - 7, y + height * 0.6, 3.5, '#f2c46b');
  // The right leaf stands open against its jamb.
  paintPoly(g, [[x + width - 7, y + 25], [x + width - 19, y + 40], [x + width - 19, y + height - 16], [x + width - 7, y + height - 4]],
    '#54391c', '#d8a457', 2);
}

// ---------------------------------------------------------------- standing objects

// Gates and fences are drawn upright; one lying flat is mirrored across the diagonal.
function placeUpright(view, { x, y, width, height }) {
  view.position.set(x, y);
  if (height >= width) return;
  view.rotation = Math.PI / 2;
  view.scale.set(1, -1);
}

function showGate(layer, gate) {
  const view = useNode(layer, gate, shape).view;
  paintOnce(view, gate.isOpen, g => drawGate(g, gate));
  placeUpright(view, gate);
}

// A portcullis. Shut it fills the gap with bars; open only the stubs remain in the posts.
function drawGate(g, { width, height, isOpen }) {
  const tall = height >= width;
  const length = tall ? height : width, thick = tall ? width : height;
  const rails = [thick * 0.3, thick * 0.7];
  if (isOpen) {
    for (const rx of [2, thick - 2]) paintDashes(g, [[rx, 0], [rx, length]], [3, 5], '#c9a86e', 1.5);
    paintLines(g, rails.flatMap(rx => [[rx, 0, rx, 11], [rx, length, rx, length - 11]]), '#d8b06a', 4);
  } else {
    paintRect(g, 0, 0, thick, length, '#140f0a');
    const rungs = [];
    const count = Math.max(2, Math.round(length / 16));
    for (let i = 1; i < count; i++) rungs.push([1, i * length / count, thick - 1, i * length / count]);
    paintLines(g, rungs, '#a8813f', 4);
    paintLines(g, rails.map(rx => [rx, 0, rx, length]), '#e2b566', 4);
    strokeBox(g, 1, 1, thick - 2, length - 2, '#f0c97e', 2);
  }
  for (const py of [0, length - 7]) {
    paintRect(g, 0, py, thick, 7, '#c4a06a');
    paintRect(g, 0, py + 5, thick, 2, '#6b5332');
  }
}

// A plank fence: planks along the long side, two braces with nails across.
function drawWood(g, wood) {
  const { width, height } = wood;
  const tall = height >= width;
  const length = tall ? height : width, thick = tall ? width : height;
  placeUpright(g, wood);
  const planks = Math.max(2, Math.round(thick / 12));
  const w = thick / planks;
  for (let i = 0; i < planks; i++) {
    paintRect(g, i * w, 0, w, length, ['#96602f', '#85512a', '#a06a37'][i % 3]);
    const grain = i * w + w * 0.55;
    paintLines(g, [[grain, 5, grain - 1.5, length * 0.38], [grain - 2, length * 0.55, grain + 1, length - 7]], '#5c3516', 1);
    paintLines(g, [[i * w + 2, 1, i * w + 2, length - 1]], '#c58d52', 1);
    if (i) paintLines(g, [[i * w, 0, i * w, length]], '#2b1808', 2);
  }
  const brace = Math.min(9, length / 5);
  for (const at of [length * 0.18, length * 0.82 - brace]) {
    paintRect(g, 0, at, thick, brace, '#5a3516');
    paintLines(g, [[0, at + 1, thick, at + 1]], '#b07a42', 1);
    for (let i = 0; i < planks; i++) paintDisc(g, i * w + w / 2, at + brace / 2, 2, '#e8ddc8');
  }
  strokeBox(g, 1, 1, thick - 2, length - 2, '#231306', 2);
}

// A carved boulder block with a rune, drawn at the origin.
function drawCrate(g, { width, height }) {
  const cut = 8;
  const outline = [[cut, 0], [width - cut, 0], [width, cut], [width, height - cut], [width - cut, height],
    [cut, height], [0, height - cut], [0, cut]];
  paintPoly(g, outline, '#6f685d');
  paintPoly(g, [[cut, 0], [width - cut, 0], [width, cut], [width - 6, 7], [6, 7], [0, cut]], '#c3bcae');
  paintPoly(g, [[6, 7], [width - 6, 7], [width - 6, height - 9], [6, height - 9]], '#989082');
  paintPoly(g, outline, null, '#171310', 2);
  const cx = width / 2, cy = height / 2 - 1;
  paintLines(g, [[cx, cy - 9, cx, cy + 9], [cx, cy - 9, cx + 7, cy - 3], [cx + 7, cy - 3, cx, cy + 2], [cx, cy + 2, cx - 7, cy + 9]],
    '#362e24', 2.5);
}

function showClamp(layer, wall) {
  const view = useNode(layer, wall, shape).view;
  const { x, y, width, height, grip: [sx, sy] } = wall;
  paintOnce(view, 'still', drawClamp);
  view.position.set(sx > 0 ? x + width : x, sy > 0 ? y : y + height);
  view.scale.set(sx, sy);
}

// An iron jaw, far larger than the sliver of wall it stands for: bolted into the alcove's wall and
// hooked over the corner of the stone it holds. `grip` points from the wall into that stone.
function drawClamp(g) {
  paintPoly(g, [[-9, -13], [7, -13], [7, -2], [-9, -2]], '#2b2f36', '#0b0c0e', 2);
  paintPoly(g, [[-5, -4], [17, -4], [17, 5], [5, 5], [5, 17], [-5, 17]], '#2b2f36', '#0b0c0e', 2);
  for (const [bx, by] of [[-1, -8], [0, 1]]) paintDisc(g, bx, by, 2.5, '#6b737f');
}

// The wooden stand that keeps the mirror at the entrance of a room, with its name over it.
function showRack(layer, state, rack) {
  const node = useNode(layer, rack, () => group({
    back: graphics, mirror: graphics, slot: graphics, frame: graphics, label: textPart
  }));
  const { x, y } = rack;
  const size = CELL_SIZE;
  const full = state.mirror.owned && !state.mirror.held && state.mirror.x === null;
  paintOnce(node.back, 'still', g => paintRect(g, x, y, size, size, '#2a1c0e'));
  node.mirror.visible = full;
  if (full) paintOnce(node.mirror, state.mirror.facing, g => drawMirror(g, x, y, state.mirror.facing));
  node.slot.visible = !full;
  // An empty slot, waiting for the mirror.
  paintOnce(node.slot, 'still', g => paintDashes(g, rectPoints(x + 7, y + 7, size - 14, size - 14), [4, 4], '#d8b06a', 2));
  paintOnce(node.frame, 'still', g => drawRack(g, rack));
  paintLabel(node.label, 'GIÁ GƯƠNG', x + size / 2, y - 11, '#fff1cf');
}

function drawRack(g, { x, y }) {
  const size = CELL_SIZE;
  const frame = [[x, y - 2, x, y + size], [x + size, y - 2, x + size, y + size], [x - 3, y + size, x + size + 3, y + size]];
  paintLines(g, frame, '#1f1206', 7);
  paintLines(g, frame, '#b98348', 4);
  for (const px of [x, x + size]) paintDisc(g, px, y - 2, 3.5, '#e8c27a');
}

// The pedestal, the mirror where it lies, and where F would put a carried one.
function showMirrorTool(layer, state, room) {
  const pedestal = room.mirrorPedestal;
  if (pedestal) {
    paintOnce(useNode(layer, 'pedestal', shape).view, 'still', g => {
      const cx = pedestal.x + CELL_SIZE / 2, cy = pedestal.y + CELL_SIZE / 2;
      paintDisc(g, cx, cy, CELL_SIZE / 2 - 1, '#6f604c', '#b8a07a', 2);
      paintDisc(g, cx, cy, CELL_SIZE / 2 - 8, '#463a2c', '#2a2118', 2);
    });
  }
  const cell = getMirrorCell(state);
  if (cell) {
    const view = useNode(layer, 'mirror', shape).view;
    paintOnce(view, cell.facing, g => drawMirror(g, 0, 0, cell.facing));
    view.position.set(cell.x, cell.y);
  }
  if (!state.mirror.held) return;
  const spot = getPlacementCell(state, state.player.aimX, state.player.aimY);
  const node = useNode(layer, 'preview', () => group({ ghost: graphics, edge: graphics }));
  node.view.position.set(spot.x, spot.y);
  node.ghost.visible = spot.valid;
  node.ghost.alpha = 0.45;
  if (spot.valid) paintOnce(node.ghost, state.mirror.facing, g => drawMirror(g, 0, 0, state.mirror.facing));
  paintOnce(node.edge, spot.valid, g => {
    paintDashes(g, rectPoints(1, 1, CELL_SIZE - 2, CELL_SIZE - 2), [5, 4], spot.valid ? '#ffd679' : '#ff6a5a', 2);
    // A cross as well as red, for a spot that will not take it.
    if (!spot.valid) {
      paintDashes(g, [[13, 13], [27, 27]], [5, 4], '#ff6a5a', 3);
      paintDashes(g, [[27, 13], [13, 27]], [5, 4], '#ff6a5a', 3);
    }
  });
}

// A polished bronze tile with one bright blade of reflection: '/' or '\\'.
function drawMirror(g, x, y, facing) {
  const s = CELL_SIZE;
  const rising = facing === '/';
  paintRect(g, x + 1, y + 1, s - 2, s - 2, cachedGradient('bronze', { x: 1, y: 1 },
    [{ offset: 0, color: '#d9a552' }, { offset: 0.5, color: '#8c5d26' }, { offset: 1, color: '#5e3d17' }]));
  strokeBox(g, x + 2, y + 2, s - 4, s - 4, '#f2c878', 2);
  for (const [dx, dy] of rising ? [[9, 9], [s - 9, s - 9]] : [[s - 9, 9], [9, s - 9]]) paintDisc(g, x + dx, y + dy, 2.5, '#f7dca0');
  const blade = [[x + 6, y + (rising ? s - 6 : 6), x + s - 6, y + (rising ? 6 : s - 6)]];
  paintLines(g, blade, '#3a230b', 10, 'round');
  paintLines(g, blade, '#fff6dd', 6, 'round');
}

// The strange glyph lying on the floor: an hourglass in a pale halo.
function showGlyphPickup(layer, { id, x, y }, time) {
  const r = CONFIG.GLYPH_RADIUS;
  const node = useNode(layer, id, () => group({ halo: () => glowSprite('255, 232, 170', r * 2.6), mark: graphics }));
  node.view.position.set(x, y);
  node.halo.alpha = 0.35 + Math.sin(time * 3) * 0.1;
  paintOnce(node.mark, 'still', drawGlyphPickup);
}

function drawGlyphPickup(g) {
  paintDisc(g, 0, 0, CONFIG.GLYPH_RADIUS, '#33281a', '#ffe2a0', 2);
  paintPoly(g, [[-6, -8], [6, -8], [-6, 8], [6, 8]], null, '#fff3d0', 2);
}

function showDummy(layer, dummy) {
  const view = useNode(layer, dummy, shape).view;
  paintOnce(view, dummy.radius, g => drawDummy(g, dummy.radius));
  view.position.set(dummy.x, dummy.y);
}

// A straw target on a cross of sticks.
function drawDummy(g, r) {
  paintLines(g, [[-r - 3, 0, r + 3, 0]], '#6a4520', 5, 'round');
  paintDisc(g, 0, 0, r, '#cfa95c', '#5f4518', 2);
  const straw = [];
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16 + 0.1;
    straw.push([Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66, Math.cos(a + 0.12) * (r - 1), Math.sin(a + 0.12) * (r - 1)]);
  }
  paintLines(g, straw, '#f6dc97', 1.5, 'round');
  paintDisc(g, 0, 0, r * 0.6, '#8f2f2a');
  paintDisc(g, 0, 0, r * 0.38, '#f1e3c2');
  paintDisc(g, 0, 0, r * 0.17, '#8f2f2a');
}

// ---------------------------------------------------------------- enemies

function showEnemy(layer, enemy, player) {
  const node = useNode(layer, enemy, () => group({
    shadow: graphics, body: graphics, frost: graphics, shield: graphics, label: textPart
  }));
  const { x, y, radius: r } = enemy;
  const shielded = hasShield(enemy);
  const face = enemy.facing || { x: player.x - x, y: player.y - y };
  paintOnce(node.shadow, r, g => paintDisc(g, 0, 0, r, 'rgba(6, 4, 2, 0.4)'));
  node.shadow.position.set(x + 2, y + 4);
  paintOnce(node.body, shielded, g => drawEnemy(g, r, shielded));
  node.body.position.set(x, y);
  node.body.rotation = Math.atan2(face.y, face.x);
  node.frost.visible = Boolean(enemy.isFrozen);
  if (enemy.isFrozen) paintOnce(node.frost, r, g => drawFrost(g, r));
  node.frost.position.set(x, y);
  node.shield.visible = shielded;
  if (shielded) showShield(node.shield, enemy);

  const stuck = shielded && enemy.isFrozen ? ' · khiên kẹt' : '';
  const status = enemy.isFrozen ? ' · BĂNG' : ` · ${enemy.hp}/${enemy.maxHp}`;
  paintLabel(node.label, getEnemyName(enemy) + status + stuck, x, y + r + 29, enemy.isFrozen ? '#bfecff' : '#f6ead2');
}

// A guard in a horned helmet; the shield guard is broader, iron-clad, with a slit visor. Drawn
// facing right at the origin.
function drawEnemy(g, r, shielded) {
  if (shielded) {
    paintPoly(g, [[r * 0.5, -r], [r, -r * 0.3], [r, r * 0.3], [r * 0.5, r], [-r * 0.6, r * 0.85], [-r, 0], [-r * 0.6, -r * 0.85]],
      '#737a68', '#e3dcc4', 2, 'round');
    paintDisc(g, -r * 0.1, 0, r * 0.55, '#b8b7ab', '#2f2f28', 2);
    paintLines(g, [[r * 0.2, -r * 0.34, r * 0.2, r * 0.34]], '#14120e', 3.5);
    paintLines(g, [[-r * 0.55, 0, r * 0.1, 0]], '#56564a', 3);
  } else {
    for (const side of [-1, 1]) paintPoly(g, [[-r * 0.3, side * r * 0.7], [r * 0.35, side * r], [r * 0.1, side * r * 0.4]], '#efe2c2', '#3a2a17', 1.5, 'round');
    paintDisc(g, 0, 0, r * 0.95, '#9a352c', '#f0b7a4', 2);
    paintPoly(g, [[r * 0.6, 0], [0, -r * 0.55], [-r * 0.65, 0], [0, r * 0.55]], '#5a1c17', '#2a0d0a', 1.5, 'round');
    for (const side of [-1, 1]) paintDisc(g, r * 0.55, side * r * 0.3, 2.5, '#ffe08a');
  }
}

// An ice shell over a frozen body.
function drawFrost(g, r) {
  const shell = Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r]);
  paintPoly(g, shell, 'rgba(178, 228, 244, 0.45)', '#eefbff', 2.5);
  paintElement(g, 'ice', 0, -r * 0.15, r * 0.45, Math.PI / 6, '#ffffff');
}

// Người Gác Đền: its body, one eye on the player, the stars of a daze, shield and labels.
function showBoss(layer, boss) {
  const node = useNode(layer, boss, () => group({
    shadow: graphics, body: graphics, light: () => glowSprite('255, 223, 122', 15), eye: graphics,
    stars: graphics, shield: graphics, label: textPart, known: textPart, immune: textPart
  }));
  const { x, y, radius: r } = boss;
  const facing = boss.facing || { x: 0, y: 1 };
  const down = Boolean(boss.isDefeated);
  const stunned = boss.stunTimer > 0;
  paintOnce(node.body, `${down}${boss.isFrozen}${stunned}`, g => drawBoss(g, boss));
  node.body.position.set(x, y);
  for (const part of [node.shadow, node.light, node.eye, node.shield]) part.visible = !down;
  node.stars.visible = !down && stunned;
  node.known.visible = !down && Boolean(boss.lastWound);
  node.immune.visible = !down && boss.immuneTimer > 0;
  if (down) {
    paintLabel(node.label, `${getEnemyName(boss)} · quỳ`, x, y + r + 21, '#ffdf7a');
    return;
  }

  paintOnce(node.shadow, r, g => paintDisc(g, 0, 0, r, 'rgba(6, 4, 2, 0.45)'));
  node.shadow.position.set(x + 3, y + 5);
  const eyeX = x + facing.x * r * 0.42, eyeY = y + facing.y * r * 0.42;
  node.light.position.set(eyeX, eyeY);
  node.light.alpha = 0.7;
  node.eye.position.set(eyeX, eyeY);
  paintOnce(node.eye, 'still', g => paintDisc(g, 0, 0, 5.5, '#ffe68f', '#4a2f08', 1.5));
  if (stunned) {
    paintOnce(node.stars, r, g => {
      for (const dx of [-16, 0, 16]) paintPoly(g, [[dx, -r - 14], [dx + 3, -r - 9], [dx, -r - 4], [dx - 3, -r - 9]], '#fff2b0');
    });
    node.stars.position.set(x, y);
  }
  showShield(node.shield, boss);

  const status = boss.isFrozen ? ' · BĂNG · khiên kẹt' : stunned ? ' · choáng' : '';
  paintLabel(node.label, getEnemyName(boss) + status, x, y + r + 29, boss.isFrozen ? '#bfecff' : '#f6ead2');
  let below = y + r + 47;
  if (boss.lastWound) {
    paintLabel(node.known, `đã quen: ${BOSS_METHODS[boss.lastWound].tag}`, x, below, '#ffb46a');
    below += 18;
  }
  if (boss.immuneTimer > 0) paintLabel(node.immune, `miễn băng ${Math.ceil(boss.immuneTimer)}s`, x, below, '#bfecff');
}

// A horned stone octagon, larger than the guards, drawn at the origin. Beaten, it sinks into a low
// heap with its head bowed.
function drawBoss(g, boss) {
  const r = boss.radius;
  const part = (points, fill, stroke) => paintPoly(g, points, fill, stroke, 3, 'round');

  if (boss.isDefeated) {
    part([[-r - 6, r], [-r * 0.7, -r * 0.1], [r * 0.7, -r * 0.1], [r + 6, r]], '#6c6252', '#c8b894');
    // The bowed head, horns to the floor.
    part([[-10, -r * 0.1], [-7, -r * 0.6], [7, -r * 0.6], [10, -r * 0.1], [0, r * 0.45]], '#857a66', '#d8c8a0');
    for (const side of [-1, 1]) part([[side * 7, -r * 0.55], [side * r * 0.95, r * 0.75], [side * 12, -r * 0.1]], '#d8c8a0', '#4a4030');
    return;
  }

  const body = boss.isFrozen ? '#8ccfe4' : boss.stunTimer > 0 ? '#8f7c55' : '#5e4a43';
  const edge = boss.isFrozen ? '#eefbff' : '#e7b04a';
  for (const side of [-1, 1]) part([[side * r * 0.85, -r * 0.4], [side * r * 1.15, -r * 1.35], [side * r * 0.3, -r * 0.85]], '#e9dcbc', '#4a3820');
  const octagon = k => Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI / 8 + i * Math.PI / 4;
    return [Math.cos(a) * r * k, Math.sin(a) * r * k];
  });
  part(octagon(1), body, edge);
  part(octagon(0.68), boss.isFrozen ? '#b9e6f2' : '#3d2f2b', 'rgba(20, 12, 8, 0.6)');
  paintLines(g, octagon(1).map(([px, py]) => [px * 0.72, py * 0.72, px * 0.94, py * 0.94]), '#c79a48', 1.5);
}

// Its hearts and phase, in the strip above the hall.
function showBossStatus(layer, boss) {
  const node = useNode(layer, boss, () => group({ name: textPart, hearts: graphics, phase: textPart, known: textPart }));
  const phase = boss.isDefeated ? 'đã quỳ xuống' : `Giai đoạn ${boss.maxHp - boss.hp + 1}/${boss.maxHp}`;
  const name = getEnemyName(boss).toUpperCase();
  // The method it now refuses, so that the next hit can be planned.
  const known = !boss.isDefeated && boss.lastWound ? `đã quen: ${BOSS_METHODS[boss.lastWound].tag}` : '';
  const style = textStyle(`700 19px ${SERIF_FACE}`, '#ffdf7a');
  const hearts = boss.maxHp * 26;
  const nameWidth = textWidth(name, style);
  const phaseWidth = textWidth(phase, style);
  const knownWidth = known ? textWidth(known, style) + 36 : 0;
  const x = (CONFIG.CANVAS_WIDTH - nameWidth - phaseWidth - hearts - 48 - knownWidth) / 2;
  const start = x + nameWidth + 24;
  setText(node.name, name, x, 23 + style.middle, style, 0);
  setText(node.phase, phase, start + hearts + 24, 23 + style.middle, style, 0);
  node.known.visible = Boolean(known);
  if (known) {
    const warning = textStyle(`700 19px ${SERIF_FACE}`, '#ffb46a');
    setText(node.known, known, start + hearts + 60 + phaseWidth, 23 + warning.middle, warning, 0);
  }
  paintOnce(node.hearts, `${boss.hp}/${boss.maxHp}`, g => {
    for (let i = 0; i < boss.maxHp; i++) drawBossHeart(g, 11 + i * 26, 22, i < boss.hp);
  });
  node.hearts.position.set(start, 0);
}

function drawBossHeart(g, x, y, full) {
  g.beginPath();
  g.moveTo(x, y + 9);
  g.bezierCurveTo(x - 17, y - 2, x - 7, y - 15, x, y - 5);
  g.bezierCurveTo(x + 7, y - 15, x + 17, y - 2, x, y + 9);
  g.fill(full ? '#e8564a' : '#1a1410');
  g.stroke({ color: full ? '#ffb0a0' : '#8f7a62', width: 2 });
}

// The shield turns with the facing: drawn facing right, then rotated.
function showShield(g, enemy) {
  const facing = enemy.facing || { x: 0, y: 1 };
  paintOnce(g, `${enemy.isFrozen}${enemy.radius}`, shield => drawShield(shield, enemy));
  g.position.set(enemy.x, enemy.y);
  g.rotation = Math.atan2(facing.y, facing.x);
}

// The arc the shield covers. Frozen, it turns to dashed ice pinned at both ends.
function drawShield(g, enemy) {
  // Far enough out to stand clear of the body.
  const radius = enemy.radius + 11;
  const ends = [-CONFIG.SHIELD_HALF_ANGLE, CONFIG.SHIELD_HALF_ANGLE];
  const points = arcPoints(0, 0, radius, ...ends);
  const arc = (color, width) => {
    if (enemy.isFrozen) paintDashes(g, points, [6, 4], color, width);
    else paintArc(g, 0, 0, radius, ...ends, color, width);
  };
  arc('#14100b', 10);
  arc(enemy.isFrozen ? '#d9f5ff' : '#e9dfc0', 6);
  if (enemy.isFrozen) {
    paintLines(g, ends.map(a => [Math.cos(a) * (radius - 6), Math.sin(a) * (radius - 6),
      Math.cos(a) * (radius + 8), Math.sin(a) * (radius + 8)]), '#eefbff', 3);
  } else {
    for (const a of [ends[0], 0, ends[1]]) paintDisc(g, Math.cos(a) * radius, Math.sin(a) * radius, 3, '#7a5a2c');
  }
}

// ---------------------------------------------------------------- spells

// The floor ring of a waiting spell: it empties as the time runs out, with the seconds left,
// in the element's colour, and an arrow along the aim.
function showPendingSpell(layer, spell) {
  const node = useNode(layer, spell, () => group({
    reach: graphics, track: graphics, ring: graphics, arrow: graphics, element: graphics, label: textPart
  }));
  const { ox, oy, left } = spell;
  const { glow, pale } = ELEMENT_COLORS[spell.effect];
  const radius = 24;
  // In degrees: the ring is redrawn only when it has visibly moved.
  const sweep = Math.round(360 * Math.max(0, left / CONFIG.DELAY_TIME));
  paintOnce(node.reach, 'still', g => drawPendingReach(g, spell));
  paintOnce(node.track, 'still', g => paintDisc(g, ox, oy, radius, null, 'rgba(10, 7, 4, 0.75)', 9));
  paintOnce(node.ring, sweep, g => drawPendingSpell(g, spell, radius, sweep / 360));
  paintOnce(node.arrow, 'still', g => drawPendingArrow(g, spell, radius));
  paintOnce(node.element, 'still', g =>
    paintElement(g, spell.effect, ox - 19, oy - radius - 16, 8, spell.effect === 'fire' ? -Math.PI / 2 : 0, glow));
  paintLabel(node.label, `${left.toFixed(1)}s`, ox + 8, oy - radius - 10, pale);
}

// A wave fills a circle from here: shown faintly while it waits, so that its reach can be judged
// before walking away from it.
function drawPendingReach(g, { form, effect, ox, oy }) {
  if (form !== 'area') return;
  g.alpha = 0.4;
  paintDashes(g, arcPoints(ox, oy, CONFIG.AREA_RADIUS, 0, TAU), [8, 10], ELEMENT_COLORS[effect].base, 2);
}

// What is left of the ring, from the top; `share` is of a full turn.
function drawPendingSpell(g, { effect, ox, oy }, radius, share) {
  if (share <= 0) return;
  const { base, pale } = ELEMENT_COLORS[effect];
  const from = -Math.PI / 2;
  paintArc(g, ox, oy, radius, from, from + TAU * share, base, 5);
  paintArc(g, ox, oy, radius, from, from + TAU * share, pale, 1.5);
}

function drawPendingArrow(g, { effect, ox, oy, dirX, dirY }, radius) {
  const { glow } = ELEMENT_COLORS[effect];
  const tipX = ox + dirX * (radius + 32), tipY = oy + dirY * (radius + 32);
  paintLines(g, [[ox + dirX * (radius + 5), oy + dirY * (radius + 5), tipX, tipY]], glow, 3);
  paintPoly(g, [[tipX + dirX * 10, tipY + dirY * 10], [tipX - dirY * 7, tipY + dirX * 7], [tipX + dirY * 7, tipY - dirX * 7]], glow);
}

// An arrow-like shot with the element's own shape; a flash where it leaves.
function showProjectile(layer, shot, time) {
  const node = useNode(layer, shot, () => group({ flash: graphics, body: graphics, crystal: graphics }));
  const { x, y, radius: r, dirX, dirY, effect, traveled } = shot;
  const { pale } = ELEMENT_COLORS[effect];
  const angle = Math.atan2(dirY, dirX);
  node.flash.visible = traveled < 36;
  if (traveled < 36) {
    node.flash.alpha = 1 - traveled / 36;
    paintOnce(node.flash, Math.round(traveled), g => paintDisc(g, 0, 0, 12 + traveled / 2, null, pale, 3));
    node.flash.position.set(shot.fromX, shot.fromY);
  }
  paintOnce(node.body, effect, g => drawProjectile(g, effect, r));
  node.body.position.set(x, y);
  node.body.rotation = angle;
  node.crystal.visible = effect === 'ice';
  if (effect === 'ice') {
    paintOnce(node.crystal, 'still', g => paintElement(g, 'ice', 0, 0, r * 0.85, 0, pale));
    node.crystal.position.set(x, y);
    node.crystal.rotation = angle + time * 4;
  }
}

// Drawn flying right, at the origin.
function drawProjectile(g, effect, r) {
  const { base, glow, pale } = ELEMENT_COLORS[effect];
  if (effect === 'fire') {
    paintPoly(g, [[0, -r], [-r * 2.2, -r * 0.7], [-r * 1.6, -r * 0.1], [-r * 3.4, r * 0.1], [-r * 1.5, r * 0.4], [-r * 2.3, r * 0.9], [0, r]], base);
    paintDisc(g, 0, 0, r, base);
    paintElement(g, 'fire', 0, 0, r * 0.65, Math.PI, pale);
  } else if (effect === 'ice') {
    paintLines(g, [[-r * 3, 0, -r, 0], [-r * 2.2, -r * 0.7, -r, -r * 0.5], [-r * 2.2, r * 0.7, -r, r * 0.5]], glow, 2);
    paintPoly(g, [[r * 1.3, 0], [r * 0.3, -r], [-r, -r * 0.6], [-r, r * 0.6], [r * 0.3, r]], base, pale, 1.5);
  } else {
    for (let i = 2; i >= 0; i--) {
      const at = -i * r * 1.1;
      const chevron = [[at - r * 0.3, -r], [at + r, 0], [at - r * 0.3, r]];
      tracePoly(g, chevron, false).stroke({ color: base, width: 6, alpha: 1 - i * 0.28 });
      tracePoly(g, chevron, false).stroke({ color: pale, width: 2, alpha: 1 - i * 0.28 });
    }
  }
}

function showBeam(layer, beam) {
  const view = useNode(layer, beam, shape).view;
  paintOnce(view, 'still', g => drawBeam(g, beam));
  view.alpha = Math.max(0, Math.min(1, beam.timer * 6));
}

// A thick ray along the traced path, studded with the element's shape.
function drawBeam(g, beam) {
  const { base, glow, pale } = ELEMENT_COLORS[beam.effect];
  const points = getPathPoints(beam.path);
  const line = points.map(p => [p.x, p.y]);
  for (const [color, width] of [[base, beam.width], [glow, beam.width / 2]]) {
    tracePoly(g, line, false).stroke({ color, width, cap: 'round', join: 'round' });
  }
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    for (let at = 26; at < length - 8; at += 34) {
      const x = a.x + (b.x - a.x) * at / length, y = a.y + (b.y - a.y) * at / length;
      // Flames lick out sideways, crystals and chevrons sit on the ray.
      if (beam.effect === 'fire') {
        const side = Math.round((at - 26) / 34) % 2 ? 1 : -1;
        paintElement(g, 'fire', x - Math.sin(angle) * side * 8, y + Math.cos(angle) * side * 8, 7, angle + side * 2.3, glow);
        paintDisc(g, x, y, 2.5, pale);
      } else {
        paintElement(g, beam.effect, x, y, beam.effect === 'ice' ? 11 : 8, angle, pale);
      }
    }
  }
  // Muzzle, then a bright dot at each bend.
  paintDisc(g, points[0].x, points[0].y, beam.width * 0.75, glow, pale, 2);
  for (const seg of beam.path.slice(1)) paintDisc(g, seg.ox, seg.oy, beam.width * 0.6, pale);
}

function showArea(layer, area) {
  const node = useNode(layer, area, () => group({ fill: graphics, ring: graphics }));
  const fade = Math.max(0, Math.min(1, area.timer * 5));
  paintOnce(node.fill, 'still', g => paintDisc(g, area.ox, area.oy, area.radius, ELEMENT_COLORS[area.effect].base));
  paintOnce(node.ring, 'still', g => drawArea(g, area));
  node.fill.alpha = 0.12 * fade;
  node.ring.alpha = fade;
}

// The ring is the exact reach; the shapes ride inside it and the fill stays faint.
function drawArea(g, area) {
  const { base, glow, pale } = ELEMENT_COLORS[area.effect];
  const { ox, oy, radius } = area;
  paintDisc(g, ox, oy, radius - 3, null, base, 6);
  paintDisc(g, ox, oy, radius - 1, null, pale, 1.5);
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    paintElement(g, area.effect, ox + Math.cos(a) * (radius - 18), oy + Math.sin(a) * (radius - 18), 9, a, glow);
  }
}

// Where a shot ended: a burst when it struck something, a broken end when it ran out of range.
function drawMark(g, mark, now) {
  const { x, y, dirX, dirY, effect, spent } = mark;
  const { glow, pale } = ELEMENT_COLORS[effect];
  const age = (now - mark.start) / mark.life;
  g.alpha = Math.max(0, 1 - age * age);
  if (spent) {
    // Three short dashes fanning out past a bar across the line: out of range.
    const nx = -dirY, ny = dirX;
    paintLines(g, [[x + nx * 11, y + ny * 11, x - nx * 11, y - ny * 11]], '#14100b', 7, 'round');
    paintLines(g, [[x + nx * 11, y + ny * 11, x - nx * 11, y - ny * 11]], pale, 3, 'round');
    paintLines(g, [-0.7, 0, 0.7].map(turn => {
      const cos = Math.cos(turn), sin = Math.sin(turn);
      const dx = dirX * cos - dirY * sin, dy = dirX * sin + dirY * cos;
      const near = 7 + age * 6;
      return [x + dx * near, y + dy * near, x + dx * (near + 7), y + dy * (near + 7)];
    }), glow, 3, 'round');
  } else {
    const rays = [];
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + 0.4;
      const near = 7 + age * 10, far = near + 8;
      rays.push([x + Math.cos(a) * near, y + Math.sin(a) * near, x + Math.cos(a) * far, y + Math.sin(a) * far]);
    }
    paintLines(g, rays, pale, 2.5, 'round');
    paintElement(g, effect, x, y, 8, -Math.PI / 2, glow);
  }
}

// ---------------------------------------------------------------- player and overlay

function showPlayer(layer, player) {
  const node = useNode(layer, 'player', () => group({ shadow: graphics, aim: graphics, body: graphics }));
  const { x, y, radius: r, aimX, aimY } = player;
  const aim = Math.hypot(aimX - x, aimY - y);
  const angle = aim > 1e-3 ? Math.atan2(aimY - y, aimX - x) : 0;
  node.view.alpha = player.graceTimer > 0 && Math.floor(Date.now() / 100) % 2 === 0 ? 0.5 : 1;
  paintOnce(node.shadow, r, g => paintDisc(g, 0, 0, r, 'rgba(6, 4, 2, 0.45)'));
  node.shadow.position.set(x + 2, y + 4);
  paintOnce(node.aim, r, g => paintLines(g, [[r, 0, 22, 0]], '#ffe09a', 3, 'round'));
  node.aim.visible = aim > 1e-3;
  paintOnce(node.body, r, g => drawPlayer(g, r));
  for (const part of [node.aim, node.body]) {
    part.position.set(x, y);
    part.rotation = angle;
  }
}

// The hooded smith: cloak and hood pointed behind, a face turned to the aim, a hammer at the side.
function drawPlayer(g, r) {
  // Shoulders under the cloak.
  paintDisc(g, 0, 0, r, '#27605d', '#f6d488', 2);
  // The hood: round at the brow, drawn out to a point behind.
  g.beginPath();
  g.moveTo(-r, 0);
  g.quadraticCurveTo(-r * 0.45, -r * 0.8, r * 0.15, -r * 0.74);
  g.bezierCurveTo(r * 1.05, -r * 0.66, r * 1.05, r * 0.66, r * 0.15, r * 0.74);
  g.quadraticCurveTo(-r * 0.45, r * 0.8, -r, 0);
  g.fill('#58ada0');
  g.stroke({ color: '#123130', width: 1.5, join: 'round' });
  paintLines(g, [[-r * 0.85, 0, -r * 0.1, 0]], '#1f5450', 1.5, 'round');
  // The shadowed opening at the front, with two ember eyes.
  g.beginPath();
  g.ellipse(r * 0.5, 0, r * 0.32, r * 0.52).fill('#120d09');
  for (const side of [-1, 1]) paintDisc(g, r * 0.58, side * r * 0.2, 1.7, '#ffd27a');
  paintLines(g, [[-r * 0.3, r * 0.86, r * 0.45, r * 0.86]], '#e0b070', 2.5, 'round');
  paintPoly(g, [[r * 0.36, r * 0.62], [r * 0.68, r * 0.62], [r * 0.68, r * 1.1], [r * 0.36, r * 1.1]], '#c9ced3', '#1a130c', 1, 'round');
}

function showReticle(layer, { aimX, aimY }) {
  const view = useNode(layer, 'reticle', shape).view;
  paintOnce(view, 'still', drawReticle);
  view.position.set(aimX, aimY);
}

function drawReticle(g) {
  const ticks = [[-12, 0, -5, 0], [5, 0, 12, 0], [0, -12, 0, -5], [0, 5, 0, 12]];
  paintLines(g, ticks, '#14100b', 4);
  paintLines(g, ticks, '#ffe6a8', 2);
  paintDisc(g, 0, 0, 2, '#ffe6a8');
}

function showFloatingText(layer, floating) {
  const node = useNode(layer, floating, () => ({ view: textPart() }));
  const { text, x, y, color } = floating;
  // Kept inside the canvas: the text is centred, and near an edge it would lose letters.
  const half = textWidth(text, textStyle(`700 16px ${UI_FACE}`, TEXT_COLORS[color] || color, true)) / 2 + 4;
  const cx = Math.max(half, Math.min(x, CONFIG.CANVAS_WIDTH - half));
  paintLabel(node.view, text, cx, y, TEXT_COLORS[color] || color, 16);
}

// A short line on a dark plate, centred on (x, y) and kept on the canvas.
function showPrompt(layer, { x, y, text }) {
  const node = useNode(layer, 'prompt', () => group({ plate: graphics, line: textPart }));
  const style = textStyle(`700 16px ${UI_FACE}`, '#ffd679');
  const half = textWidth(text, style) / 2 + 10;
  const cx = Math.max(half, Math.min(x, CONFIG.CANVAS_WIDTH - half));
  const cy = Math.max(13, y - 8);
  paintOnce(node.plate, half, g => drawPrompt(g, half));
  node.plate.position.set(cx, cy);
  setText(node.line, text, cx, cy + style.middle, style);
}

function drawPrompt(g, half) {
  paintRect(g, -half, -13, half * 2, 26, 'rgba(26, 19, 13, 0.95)');
  strokeBox(g, -half, -13, half * 2, 26, '#a98452', 1.5);
}

// The words, large, in the half of the screen away from the player.
function showInscriptionBanner(layer, state, text) {
  const node = useNode(layer, 'banner', () => group({ plate: graphics, line: textPart }));
  const line = `“${text}”`;
  const style = textStyle(`italic 27px ${SERIF_FACE}`, '#fff1cf');
  const width = textWidth(line, style) + 64;
  const x = CONFIG.CANVAS_WIDTH / 2;
  const y = state.inscriptionAtBottom ? CONFIG.CANVAS_HEIGHT - 103 : 103;
  node.view.alpha = state.inscriptionFade;
  paintOnce(node.plate, width, g => drawInscriptionBanner(g, width));
  node.plate.position.set(x, y);
  setText(node.line, line, x, y + style.middle, style);
}

function drawInscriptionBanner(g, width) {
  paintRect(g, -width / 2, -32, width, 64, 'rgba(31, 24, 18, 0.95)');
  strokeBox(g, -width / 2, -32, width, 64, '#a98452', 2);
  strokeBox(g, -width / 2 + 5, -27, width - 10, 54, '#56432c', 2);
}
