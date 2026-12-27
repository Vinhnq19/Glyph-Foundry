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
const renderFx = { room: null, shots: new Map(), beams: new Set(), marks: [], shakeUntil: 0, cores: null,
  // The room the accents below belong to, which a repaint does not change; ice seen last frame and
  // the steam puffs where fire took it.
  kept: null, ice: new Map(), puffs: [], straws: new Set(), dark: 0, darkFadeStart: null };

// Draw order, bottom first. The `world` layers shake; the `ui` layers do not.
const WORLD_LAYERS = ['floor', 'mural', 'ambient', 'plateLinks', 'lampLinks', 'plates', 'spikes', 'sunk', 'water', 'wetWalls', 'thaw',
  'inscription', 'exit', 'gates', 'woods', 'rubble', 'crates', 'clamps', 'lamps', 'rack', 'mirror', 'glyph', 'pickups', 'pending',
  'dummy', 'enemy', 'areas', 'beams', 'shots', 'marks', 'steam', 'player', 'cores', 'prompt'];
const UI_LAYERS = ['dark', 'trail', 'banner', 'keys', 'reticle', 'texts', 'bossStatus', 'intro'];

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
  if (room.mural) showMural(layers.mural, room.mural);
  showAmbient(layers.ambient, room, time);
  if (room.plates.length) {
    const links = useNode(layers.plateLinks, 'links', shape).view;
    paintOnce(links, room.plates.map(plate => plate.isPressed).join(), g => drawPlateLinks(g, room));
  }
  if (room.lamps.length) {
    const links = useNode(layers.lampLinks, 'links', shape).view;
    paintOnce(links, room.lamps.map(lamp => lamp.isLit).join(), g => drawLampLinks(g, room));
  }
  if (room.checkpoint) {
    const reached = state.checkpoint?.roomIndex === state.currentRoomIndex;
    paintOnce(useNode(layers.plateLinks, 'checkpoint', shape).view, reached, g => drawCheckpoint(g, room.checkpoint, reached));
  }
  if (room.craftSpots?.length) {
    const near = getCraftSpot(state);
    for (const spot of room.craftSpots) {
      const isNear = spot === near;
      const view = useNode(layers.plateLinks, spot, shape).view;
      paintOnce(view, isNear, g => drawCraftSpot(g, isNear));
      view.position.set(spot.x, spot.y);
    }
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
  for (const wood of room.woods) {
    if (!wood.destroyed) still('woods', wood, g => (wood.straw ? drawStraw(g, wood) : drawWood(g, wood)));
  }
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
  for (const pickup of room.pickups || []) showPickup(layers.pickups, { ...pickup, id: pickup.id.replace('glyph_', '') });
  for (const spell of state.pending) showPendingSpell(layers.pending, spell);
  if (room.dummy) showDummy(layers.dummy, room.dummy);
  if (room.enemy && room.enemy.kind === 'boss') showBoss(layers.enemy, room.enemy);
  else if (room.enemy && !room.enemy.isDead) showEnemy(layers.enemy, room.enemy, state.player);
  else if (room.enemy) showRubble(layers.rubble, room, room.enemy);

  // Spells
  for (const area of state.activeAreas) showArea(layers.areas, area);
  for (const beam of state.activeBeams) showBeam(layers.beams, beam);
  for (const shot of state.projectiles) showProjectile(layers.shots, shot, time);
  for (const mark of renderFx.marks) {
    const g = useNode(layers.marks, mark, shape).view;
    g.clear();
    drawMark(g, mark, now);
  }

  for (const puff of renderFx.puffs) showSteam(layers.steam, puff, now);
  showPlayer(layers.player, state.player);
  showCores(layers.cores, room, now);
  const prompt = getMirrorPrompt(state);
  if (prompt) showPrompt(layers.prompt, prompt);

  // Overlay
  showDark(layers.dark, state, room);
  for (const pickup of room.pickups || []) showPickupGlow(layers.trail, { ...pickup, id: pickup.id.replace('glyph_', '') }, time);
  showTrail(layers.trail, state, time);
  showKeyCaps(layers.keys, state);
  showReticle(layers.reticle, state.player);
  for (const text of state.floatingTexts) showFloatingText(layers.texts, text);
  if (room.enemy && room.enemy.kind === 'boss') showBossStatus(layers.bossStatus, room.enemy);
  if (state.intro) showIntro(layers.intro, state.intro);
  else if (room.inscription && state.inscriptionFade > 0) showInscriptionBanner(layers.banner, state, room.inscription.text);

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
  // A repaint (lost context, new resolution) sets `room` to null; these outlast it.
  if (renderFx.kept !== room) {
    renderFx.kept = room;
    renderFx.cores = null;
    renderFx.ice.clear();
    renderFx.puffs = [];
    renderFx.straws.clear();
    renderFx.dark = room.dark && !state.unlocks?.casting ? 1 : 0;
    renderFx.darkFadeStart = null;
  }
  if (room.dark) {
    if (!state.unlocks?.casting) {
      renderFx.dark = 1;
      renderFx.darkFadeStart = null;
    } else if (renderFx.dark > 0) {
      if (renderFx.darkFadeStart === null) renderFx.darkFadeStart = now;
      renderFx.dark = Math.max(0, 1 - (now - renderFx.darkFadeStart) / 1000);
    }
  } else {
    renderFx.dark = 0;
    renderFx.darkFadeStart = null;
  }
  for (const wood of room.woods) {
    if (!wood.straw) continue;
    if (!wood.destroyed) {
      renderFx.straws.add(wood);
    } else if (renderFx.straws.delete(wood)) {
      const cx = wood.x + wood.width / 2, cy = wood.y + wood.height / 2;
      const count = Math.max(1, Math.min(4, Math.round(Math.max(wood.width, wood.height) / 45)));
      for (let i = 0; i < count; i++) {
        const k = count === 1 ? 0.5 : (i + 0.5) / count;
        renderFx.marks.push({
          x: wood.width >= wood.height ? wood.x + wood.width * k : cx,
          y: wood.height > wood.width ? wood.y + wood.height * k : cy,
          dirX: 1, dirY: 0, effect: 'fire', spent: false, straw: true, start: now, life: 520
        });
      }
    }
  }
  for (const tile of room.waters) {
    noteIce(tile, tile.isFrozen, tile.thawLeft, tile.x + tile.width / 2, tile.y + tile.height / 2, now);
  }
  const foe = room.enemy;
  if (foe) noteIce(foe, foe.isFrozen, foe.freezeTimer, foe.x, foe.y, now);
  renderFx.puffs = renderFx.puffs.filter(puff => now - puff.start < STEAM_LIFE);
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

// Ice that goes while its clock still had time to run was taken by fire: it leaves a puff of steam.
// Ice that runs out was last seen within one frame of zero.
const STEAM_LIFE = 900;

function noteIce(key, frozen, left = Infinity, x, y, now) {
  if (frozen) {
    renderFx.ice.set(key, left);
    return;
  }
  if (renderFx.ice.get(key) > 0.15) renderFx.puffs.push({ x, y, start: now });
  renderFx.ice.delete(key);
}

function showSteam(layer, puff, now) {
  const view = useNode(layer, puff, shape).view;
  paintOnce(view, 'still', drawSteam);
  const k = Math.max(0, Math.min(1, (now - puff.start) / STEAM_LIFE));
  const move = reducedMotion.matches ? 0 : k;
  view.position.set(puff.x, puff.y - move * 24);
  view.scale.set(0.8 + move * 0.7);
  view.alpha = 1 - k;
}

function drawSteam(g) {
  for (const [x, y, r] of [[-9, 3, 9], [8, 4, 8], [0, -4, 11], [-5, -13, 7], [7, -10, 6]]) {
    paintDisc(g, x, y, r, 'rgba(232, 242, 244, 0.42)');
  }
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
  paintDamp(node.floor, room, box);
  paintCracks(node.floor, room, box);
  node.vignette.position.set(box.x, box.y);
  paintWalls(node.walls, room.walls);
  paintDeepStone(node.walls, room.walls, box);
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

// A lit top face of broken blocks and a darker front edge along the bottom, all inside the
// collision rectangle, with moss and roots that have taken the joints.
function paintWalls(g, walls) {
  const sorted = [...walls].sort((a, b) => a.y - b.y);
  for (const w of sorted) paintRect(g, w.x + 2, w.y + 4, w.width, w.height, 'rgba(6, 4, 2, 0.35)');
  for (const w of sorted) strokeBox(g, w.x, w.y, w.width, w.height, '#0f0b07', 3);
  for (const w of sorted) paintRect(g, w.x, w.y, w.width, w.height, '#3f3125');
  for (const w of sorted) {
    const lip = Math.min(9, Math.floor(w.height * 0.3));
    const top = w.height - lip;
    // Where another wall carries on below, there is no front edge to show.
    const carried = [];
    for (const other of walls) {
      if (other === w || other.y > w.y + w.height || other.y + other.height <= w.y + w.height) continue;
      const left = Math.max(w.x, other.x);
      const width = Math.min(w.x + w.width, other.x + other.width) - left;
      if (width > 0) carried.push({ x: left, y: w.y + top, width, height: lip });
    }
    for (const face of [{ x: w.x, y: w.y, width: w.width, height: top }, ...carried]) paintMasonry(g, face);
    paintLines(g, [[w.x + 1, w.y + 1, w.x + w.width - 1, w.y + 1]], '#a68e70', 1.5);
    // Slivers that make a slit, and the jaws of a clamp, stay bare.
    if (!w.grip && w.width >= 16 && top >= 14) paintOvergrowth(g, w, top);
  }
}

// Courses of uneven blocks, set out from the room and not from each wall, so that walls that meet
// share their courses. A few have lost a corner or split.
function paintMasonry(g, { x, y, width, height }) {
  const right = x + width, bottom = y + height;
  paintRect(g, x, y, width, height, '#705f4b');
  const tones = ['#746350', '#6e5e4b', '#72624f', '#6b5c4a', '#776652'];
  const COURSE = 26;
  for (let row = Math.floor(y / COURSE) * COURSE; row < bottom; row += COURSE) {
    const top = Math.max(y, row), low = Math.min(bottom, row + COURSE);
    let col = Math.floor(x / 120) * 120 - Math.floor(hashAt(row, 17) * 40);
    while (col < right) {
      const length = 28 + Math.floor(hashAt(col, row) * 4) * 10;
      const left = Math.max(x, col), end = Math.min(right, col + length);
      if (end > left && low > top) {
        const tone = hashAt(row + 5, col);
        paintRect(g, left, top, end - left, low - top, tones[Math.floor(tone * tones.length)]);
        const joints = [];
        if (col > x) joints.push([col, top, col, low]);
        if (row > y) joints.push([left, row, end, row]);
        if (joints.length) paintLines(g, joints, 'rgba(28, 19, 11, 0.45)', 1.5);
        const roomy = end - left > 16 && low - top > 14;
        if (roomy && tone > 0.86) {
          paintPoly(g, [[end - 1, top + 1], [end - 11, top + 1], [end - 6, top + 5], [end - 1, top + 11]], '#4b3d2f');
        } else if (roomy && tone < 0.1) {
          const cx = left + 6 + hashAt(col, row + 9) * (end - left - 12);
          tracePoly(g, [[cx, top + 1], [cx + 4, top + 7], [cx + 1, top + 11], [cx + 5, low - 2]], false)
            .stroke({ color: 'rgba(22, 14, 8, 0.6)', width: 1.2 });
        }
      }
      col += length;
    }
  }
}

// Clumps of moss on the edges and a few roots crawling in from them.
function paintOvergrowth(g, w, top) {
  const long = w.width >= top;
  const length = long ? w.width : top, depth = long ? top : w.width;
  // (along, across) on the wall's top face.
  const at = (a, d) => (long ? [w.x + a, w.y + d] : [w.x + d, w.y + a]);
  for (let step = 0; step * 70 < length - 20; step++) {
    const seed = hashAt(w.x + step * 13, w.y + step * 7);
    const size = 2.5 + hashAt(w.y + step, w.x) * 3;
    const along = Math.min(length - size * 2.2, step * 70 + 8 + hashAt(step, w.x + w.y) * 50);
    const far = hashAt(w.x, step + w.y) > 0.5;
    const across = far ? depth - size * 1.6 : size * 1.4;
    if (seed < 0.55 && along > size * 1.6 && depth > size * 3.2) {
      for (const [da, dd, k] of [[0, 0, 1], [size * 0.9, 1, 0.65], [-size * 0.8, 0.5, 0.55]]) {
        const [mx, my] = at(along + da, across + dd);
        paintDisc(g, mx, my, size * k, '#525f37');
      }
      const [hx, hy] = at(along - 1, across - 1);
      paintDisc(g, hx, hy, size * 0.45, '#66763f');
    } else if (seed > 0.8 && depth >= 16 && along < length - 30) {
      const reach = Math.min(depth - 4, 10 + seed * 26);
      const from = far ? depth - 1 : 1, turn = far ? -1 : 1;
      const points = [at(along, from), at(along + 6, from + turn * reach * 0.35), at(along + 4, from + turn * reach * 0.65),
        at(along + 13, from + turn * reach)];
      tracePoly(g, points, false).stroke({ color: '#4b3823', width: 2, cap: 'round', join: 'round' });
      tracePoly(g, [points[1], at(along + 15, from + turn * reach * 0.4)], false).stroke({ color: '#4b3823', width: 1.2, cap: 'round' });
    }
  }
}

// Deep inside a thick mass the blocks fade into dark, plain stone: the stonework stays on the band
// next to open floor, where it marks the edge, and a large mass does not compete with the play.
function paintDeepStone(g, walls, box) {
  const CELL = 8, BAND = 36, FADE = 28, STEPS = 6;
  const cols = Math.ceil((box.right - box.x) / CELL), rows = Math.ceil((box.bottom - box.y) / CELL);
  // Distance in pixels from each cell to open floor: two chamfer passes over the grid.
  const far = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = box.x + i * CELL + CELL / 2, y = box.y + j * CELL + CELL / 2;
      far[j * cols + i] = walls.some(w => x >= w.x && x < w.x + w.width && y >= w.y && y < w.y + w.height) ? 1e6 : 0;
    }
  }
  for (const turn of [1, -1]) {
    for (let n = 0; n < far.length; n++) {
      const at = turn > 0 ? n : far.length - 1 - n;
      const i = at % cols, j = (at - i) / cols;
      for (const [di, dj] of [[-turn, 0], [0, -turn], [-turn, -turn], [turn, -turn]]) {
        const a = i + di, b = j + dj;
        if (a < 0 || b < 0 || a >= cols || b >= rows) continue;
        far[at] = Math.min(far[at], far[b * cols + a] + CELL * (di && dj ? Math.SQRT2 : 1));
      }
    }
  }
  const shade = at => Math.round(Math.max(0, Math.min(1, (far[at] - BAND) / FADE)) * STEPS);
  for (let j = 0; j < rows; j++) {
    for (let i = 0, end; i < cols; i = end) {
      const level = shade(j * cols + i);
      for (end = i + 1; end < cols && shade(j * cols + end) === level; end++);
      if (!level) continue;
      const left = box.x + i * CELL, top = box.y + j * CELL;
      paintRect(g, left, top, Math.min(box.right, box.x + end * CELL) - left, Math.min(box.bottom, top + CELL) - top,
        `rgba(70, 58, 45, ${0.94 * level / STEPS})`);
    }
  }
}

// ---------------------------------------------------------------- age on the floor

// Damp patches and the faint sheen of a film of water: irregular, rimless and dim, nothing like a
// pool.
function paintDamp(g, room, box) {
  const seed = (room.id + 1) * 97;
  const spot = (i, salt) => [box.x + 30 + hashAt(seed + i, salt) * (box.right - box.x - 60),
    box.y + 30 + hashAt(salt, seed + i) * (box.bottom - box.y - 60)];
  for (let i = 0; i < 11; i++) {
    const [x, y] = spot(i, 3);
    const size = 20 + hashAt(i, seed) * 32;
    paintPoly(g, stonePoints(x, y, size, size * 0.6, seed + i * 5, 13), 'rgba(12, 17, 13, 0.12)');
    paintPoly(g, stonePoints(x + size * 0.15, y, size * 0.55, size * 0.35, seed + i * 9, 10), 'rgba(12, 17, 13, 0.1)');
  }
  for (let i = 0; i < 6; i++) {
    const [x, y] = spot(i, 29);
    const size = 7 + hashAt(seed, i) * 6;
    paintPoly(g, stonePoints(x, y, size, size * 0.55, seed + i * 11, 11), 'rgba(116, 138, 128, 0.13)');
    paintLines(g, [[x - size * 0.5, y - size * 0.12, x - size * 0.05, y - size * 0.25],
      [x + size * 0.2, y + size * 0.2, x + size * 0.38, y + size * 0.15]], 'rgba(214, 230, 214, 0.22)', 1, 'round');
  }
}

// Glowing hairline cracks, more of them from segment 6 on, all running towards the boss's hall,
// where they gather.
const CRACKS_BY_SEGMENT = { 6: 3, 7: 6, 8: 10, 9: 18 };

function paintCracks(g, room, box) {
  const count = CRACKS_BY_SEGMENT[room.id + 1] || 0;
  const hall = room.enemy && room.enemy.kind === 'boss' ? { x: room.enemy.x, y: room.enemy.y } : null;
  const inWall = (x, y) => room.walls.some(w => x >= w.x && x <= w.x + w.width && y >= w.y && y <= w.y + w.height);
  const seed = (room.id + 1) * 53;
  for (let made = 0, attempt = 0; made < count && attempt < count * 12; attempt++) {
    let x = box.x + 40 + hashAt(seed + attempt, 1) * (box.right - box.x - 80);
    let y = box.y + 40 + hashAt(1, seed + attempt) * (box.bottom - box.y - 80);
    if (inWall(x, y)) continue;
    const heading = hall ? Math.atan2(hall.y - y, hall.x - x) : (hashAt(attempt, seed) - 0.5) * 0.9;
    const line = [[x, y]];
    const steps = 6 + Math.floor(hashAt(seed, attempt) * 6);
    for (let i = 0; i < steps; i++) {
      // Sharp turns one way and the other: stone splits, it does not wander.
      const a = heading + (i % 2 ? 1 : -1) * (0.25 + hashAt(seed + i, attempt) * 0.85);
      const step = 5 + hashAt(attempt + i, seed) * 9;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      if (inWall(x, y)) break;
      line.push([x, y]);
    }
    if (line.length < 5) continue;
    made++;
    const [bx, by] = line[2];
    const turn = heading + (hashAt(attempt, 7) > 0.5 ? 1 : -1) * 1.1;
    const branch = [[bx, by], [bx + Math.cos(turn) * 8, by + Math.sin(turn) * 8],
      [bx + Math.cos(turn - 0.6) * 15, by + Math.sin(turn - 0.6) * 15]];
    // A faint light round a dark split with a bright thread in it, thinning towards its end.
    const half = line.slice(0, Math.ceil(line.length * 0.6));
    for (const [points, color, width] of [[line, 'rgba(255, 214, 130, 0.08)', 5], [line, 'rgba(12, 8, 4, 0.6)', 1.6],
      [half, 'rgba(12, 8, 4, 0.6)', 2.6], [line, 'rgba(255, 236, 180, 0.45)', 0.7], [half, 'rgba(255, 236, 180, 0.6)', 1.1],
      [branch, 'rgba(12, 8, 4, 0.6)', 1.4], [branch, 'rgba(255, 236, 180, 0.45)', 0.7]]) {
      tracePoly(g, points, false).stroke({ color, width, cap: 'butt', join: 'miter' });
    }
  }
}

// ---------------------------------------------------------------- air in the dark corners

// By segment: fireflies where it is mossy (1-4), dust and more gloom where it is dry (5-7), little
// but the glowing cracks near the boss (8-9), and calm after him (10). `pace` slows it all.
function getAir(segment) {
  if (segment <= 4) return { flies: 11, dust: 0, gloom: 0, pace: 1 };
  if (segment <= 7) return { flies: 3, dust: 22, gloom: 0.16, pace: 1 };
  if (segment <= 9) return { flies: 1, dust: 8, gloom: 0.06, pace: 1 };
  return { flies: 3, dust: 5, gloom: 0, pace: 0.45 };
}

// Made once a room and afterwards only moved. It lies under everything that is played with.
function buildAmbient(room) {
  const air = getAir(room.id + 1);
  const left = Math.min(...room.walls.map(w => w.x)), top = Math.min(...room.walls.map(w => w.y));
  const right = Math.max(...room.walls.map(w => w.x + w.width)), bottom = Math.max(...room.walls.map(w => w.y + w.height));
  const node = { view: new PIXI.Container(), motes: [], pace: air.pace };
  if (air.gloom) {
    node.view.addChild(new PIXI.Graphics().rect(left, top, right - left, bottom - top).fill(`rgba(8, 5, 2, ${air.gloom})`));
  }
  const seed = (room.id + 1) * 131;
  for (let i = 0; i < air.flies + air.dust; i++) {
    const fly = i < air.flies;
    const sprite = fly ? glowSprite('190, 232, 112', 7) : glowSprite('214, 196, 164', 2.5);
    // Corner by corner, from 50 to 210 px in.
    const x = i % 2 ? right - 50 - hashAt(seed + i, 1) * 160 : left + 50 + hashAt(seed + i, 1) * 160;
    const y = i % 4 > 1 ? bottom - 50 - hashAt(1, seed + i) * 130 : top + 50 + hashAt(1, seed + i) * 130;
    node.view.addChild(sprite);
    node.motes.push({ sprite, x, y, fly, phase: hashAt(i, seed) * TAU });
  }
  return node;
}

function showAmbient(layer, room, time) {
  const node = useNode(layer, room, () => buildAmbient(room));
  const t = time * node.pace;
  for (const { sprite, x, y, fly, phase } of node.motes) {
    if (fly) {
      sprite.position.set(x + Math.sin(t * 0.5 + phase) * 16 + Math.sin(t * 1.3 + phase * 3) * 5,
        y + Math.cos(t * 0.4 + phase * 2) * 12);
      sprite.alpha = 0.3 + 0.6 * Math.max(0, Math.sin(t * 1.1 + phase * 2));
    } else {
      sprite.position.set(x + Math.sin(t * 0.17 + phase) * 24, y + Math.sin(t * 0.11 + phase * 2) * 18);
      sprite.alpha = 0.4;
    }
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

// A seam of flat stones across the floor, pale once the mark is kept.
function drawCheckpoint(g, { x, y, width, height }, reached) {
  const upright = height >= width;
  const length = upright ? height : width;
  const count = Math.max(1, Math.round(length / 24));
  const step = length / count;
  for (let i = 0; i < count; i++) {
    const [bx, by, w, h] = upright ? [x, y + i * step + 2, width, step - 4] : [x + i * step + 2, y, step - 4, height];
    if (reached) paintRect(g, bx - 3, by - 2, w + 6, h + 4, 'rgba(191,232,200,0.22)');
    paintRect(g, bx, by, w, h, reached ? '#bfe8c8' : '#6f675c');
  }
}

// A flat carved stone set in the floor where spells are shaped.
function drawCraftSpot(g, isNear) {
  const rune = isNear ? '#ffe2a0' : '#8a7c66';
  if (isNear) paintDisc(g, 0, 0, 38, 'rgba(255,226,160,0.14)');
  paintDisc(g, 0, 0, 30, '#33281a', '#6f675c', 2);
  paintDisc(g, 0, 0, 22, null, isNear ? '#ffe2a0' : '#564e44', 1.5);
  paintDisc(g, -9, 0, 2.5, rune);
  paintLines(g, [[0, -7, 0, 7]], rune, 2, 'round');
  paintDisc(g, 9, 0, 4, null, rune, 2);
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

// A long piece of water is drawn as about 40 px slices along its longer side, so the ice art is not
// stretched. A 40x40 piece is one slice: itself.
function waterCells({ x, y, width, height }, n = Math.max(1, Math.round(Math.max(width, height) / 40))) {
  return Array.from({ length: n }, (_, i) => height >= width
    ? { x, y: y + i * height / n, width, height: height / n }
    : { x: x + i * width / n, y, width: width / n, height });
}

// Liquid water ripples inside a stone rim; frozen it is pale, faceted and cracked. The ripples are
// two shapes that only slide.
function showWater(layer, water, waters, time) {
  const { x, y, width, height, isFrozen } = water;
  // One fish or leaf to about five slices of a long piece.
  const homes = waterCells(water, Math.max(1, Math.round(Math.max(width, height) / 200)));
  const node = useNode(layer, water, () => group({ base: graphics,
    ...Object.fromEntries(homes.flatMap((_, i) => [['fish' + i, graphics], ['ring' + i, graphics], ['leaf' + i, graphics]])),
    ripple0: graphics, ripple1: graphics, rim: graphics }));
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
  if (!isFrozen && node.seen !== undefined) node.clock = (node.clock || 0) + Math.max(0, Math.min(0.1, time - node.seen));
  node.seen = time;
  homes.forEach((home, i) => showWaterLife(node, i, home, isFrozen, node.clock || 0));
}

// Life in the water, which tells liquid from ice: a fish shadow or a drifting leaf on alternate
// tiles and a faint spreading ring. Each tile keeps its own clock, which stops while it is frozen,
// so the fish stand still under the ice and swim on from there.
function showWaterLife(node, i, { x, y, width, height }, isFrozen, clock) {
  const fish = node['fish' + i], ring = node['ring' + i], leaf = node['leaf' + i];
  const phase = hashAt(x, y) * TAU;
  const cx = x + width / 2, cy = y + height / 2;
  const hasFish = (Math.floor(x / 40) + (i ? i : Math.floor(y / 40))) % 2 === 0;
  fish.visible = hasFish;
  leaf.visible = !hasFish && hashAt(y, x) > 0.25;
  ring.visible = !isFrozen;
  if (hasFish) {
    paintOnce(fish, 'still', drawFish);
    const a = clock * 0.8 + phase, turn = hashAt(y, x + 3) > 0.5 ? 1 : -1;
    const rx = width / 2 - 11, ry = height / 2 - 12;
    fish.position.set(cx + Math.cos(a) * rx, cy + Math.sin(a * turn) * ry);
    fish.rotation = Math.atan2(Math.cos(a * turn) * turn * ry, -Math.sin(a) * rx);
    fish.alpha = isFrozen ? 0.4 : 0.8;
  } else if (leaf.visible) {
    paintOnce(leaf, 'still', drawLeaf);
    leaf.position.set(cx + Math.sin(clock * 0.35 + phase) * (width / 2 - 12), cy + Math.sin(clock * 0.23 + phase * 2) * (height / 2 - 12));
    leaf.rotation = phase + Math.sin(clock * 0.3) * 0.8;
  }
  if (!isFrozen) {
    paintOnce(ring, 'still', g => paintArc(g, 0, 0, 10, 0, TAU, '#9fd0d4', 1));
    const t = (clock * 0.3 + hashAt(y, x)) % 1;
    ring.position.set(x + 12 + hashAt(x, 5) * (width - 24), y + 10 + hashAt(5, y) * (height - 20));
    ring.scale.set(0.25 + t * 0.9, (0.25 + t * 0.9) * 0.55);
    ring.alpha = (1 - t) * 0.55;
  }
}

// A shadow seen through the water, facing right.
function drawFish(g) {
  paintPoly(g, [[9, 0], [5, -3], [-1, -3.5], [-6, -1], [-11, -4], [-9.5, 0], [-11, 4], [-6, 1], [-1, 3.5], [5, 3]], '#061218', null);
}

function drawLeaf(g) {
  paintPoly(g, [[-8, 0], [-3, -4], [3, -3.5], [8, 0], [3, 3.5], [-3, 4]], '#7f8f3e', '#2c3514', 1);
  paintLines(g, [[-10, 0, 5, 0]], '#c9c27a', 1);
}

function drawWater(g, water) {
  const { x, y, width, height, isFrozen } = water;
  paintRect(g, x, y, width, height, isFrozen ? '#b9dbe4' : '#1d4753');
  if (isFrozen) waterCells(water).forEach((cell, i) => drawIceCell(g, cell, i));
}

// Every slice after the first may be mirrored and cracked from another height.
function drawIceCell(g, { x, y, width, height }, i) {
  const flip = i > 0 && hashAt(y, x) > 0.5;
  const at = (u, v) => [x + width * (flip ? 1 - u : u), y + height * v];
  paintPoly(g, [at(0, 0), at(0.6, 0), at(0.3, 0.45), at(0, 0.6)], '#e3f4f8');
  paintPoly(g, [at(1, 0.3), at(1, 1), at(0.45, 1), at(0.7, 0.55)], '#93c1ce');
  const mx = x + width * (0.35 + hashAt(x, y) * 0.3), my = y + height * (i ? 0.3 + hashAt(y, x + 7) * 0.4 : 0.5);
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

function drawThaw(g, water, count) {
  const ends = [[0.05, 0.1], [0.95, 0.85], [0.9, 0.08], [0.12, 0.92], [0.5, 0.02], [0.55, 0.98]];
  const cracks = [];
  for (const { x, y, width, height } of waterCells(water)) {
    const cx = x + width / 2, cy = y + height / 2;
    for (const [u, v] of ends.slice(0, count)) {
      const ex = x + u * width, ey = y + v * height;
      const bx = (cx + ex) / 2 + (hashAt(ex, ey) - 0.5) * 12, by = (cy + ey) / 2 + (hashAt(ey, ex) - 0.5) * 12;
      cracks.push([cx, cy, bx, by], [bx, by, ex, ey]);
    }
  }
  paintLines(g, cracks, '#0d2630', 2);
  const { x, y, width, height } = water;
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

// A thicket of tree roots, the same cords as on the stone guards: a solid dark mass filling the
// whole collision box, with twisted cords along it and others binding them across.
function drawWood(g, wood) {
  const { width, height } = wood;
  const tall = height >= width;
  const length = tall ? height : width, thick = tall ? width : height;
  placeUpright(g, wood);
  paintRect(g, 0, 0, thick, length, '#3b2814');
  const count = Math.max(2, Math.round(thick / 11));
  const w = thick / count;
  const seed = wood.x * 7 + wood.y;
  const inside = u => Math.max(w / 2 + 1, Math.min(thick - w / 2 - 1, u));
  const end = w / 2 + 1;
  const steps = Math.max(1, Math.round(length / 34));
  const step = (length - end * 2) / steps;
  for (let i = 0; i < count; i++) {
    const mid = (i + 0.5) * w;
    let from = mid;
    for (let n = 0; n < steps; n++) {
      const to = inside(mid + (hashAt(seed + i, n) - 0.5) * w * 0.7);
      const bend = inside(mid + (n + i) % 2 * w * 1.6 - w * 0.8);
      paintRoot(g, [from, end + n * step, bend, end + (n + 0.5) * step, to, end + (n + 1) * step], w * 0.72,
        '#8a5e2e', '#c99a58');
      from = to;
    }
  }
  const ties = Math.max(1, Math.round(length / 28));
  for (let i = 0; i < ties; i++) {
    const at = (i + 0.5) * length / ties, lean = (i % 2 ? 1 : -1) * Math.min(9, length / ties / 3);
    paintRoot(g, [3.5, at - lean, thick / 2, at + (hashAt(i, seed) - 0.5) * 10, thick - 3.5, at + lean], 4, '#9c6c36', '#dcb06a');
  }
  for (let i = 0; i < ties; i += 2) {
    paintMoss(g, 6 + hashAt(seed, i) * (thick - 14), (i + 0.9) * length / ties - 3, 3);
  }
  strokeBox(g, 1, 1, thick - 2, length - 2, STONE_EDGE, 2);
  strokeBox(g, 2.5, 2.5, thick - 5, length - 5, '#b98a4c', 1);
}

// Dry straw tufts filling the wood collision box, tied like a flammable bundle.
function drawStraw(g, wood) {
  const { width, height } = wood;
  const tall = height >= width;
  const length = tall ? height : width, thick = tall ? width : height;
  const seed = wood.x * 11 + wood.y;
  placeUpright(g, wood);
  paintRect(g, 0, 0, thick, length, '#3b2b12');
  const rows = Math.max(2, Math.round(length / 26));
  const step = length / rows;
  for (let i = 0; i < rows; i++) {
    const cy = (i + 0.5) * step;
    const cx = thick / 2 + (hashAt(seed, i) - 0.5) * 4;
    for (let j = 0; j < 7; j++) {
      const spread = (hashAt(seed + i, j) - 0.5) * (thick - 6);
      const tilt = (hashAt(j, seed + i) - 0.5) * 14;
      const reach = step * (0.42 + hashAt(i + j, seed) * 0.2);
      const seg = [[cx + spread * 0.65 - tilt * 0.3, cy - reach, cx + spread + tilt * 0.3, cy + reach]];
      paintLines(g, seg, '#5c4318', 4.5, 'round');
      paintLines(g, seg, j % 2 ? '#c9a24b' : '#dfc16f', 2.6, 'round');
      if (j % 3 === 0) paintLines(g, seg, '#f3dfa0', 1, 'round');
    }
    paintLines(g, [[2, cy, thick - 2, cy]], '#6b4a27', 3.5, 'round');
    paintLines(g, [[3, cy - 0.5, thick - 3, cy - 0.5]], '#b98a4c', 1.2, 'round');
  }
  strokeBox(g, 1, 1, thick - 2, length - 2, '#6b4d22', 1.5);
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

const PICKUP_GLOW = {
  wand: { rgb: '255, 224, 150', radius: 56, alpha: 0.68 },
  beam: { rgb: '255, 232, 170', radius: 38, alpha: 0.42 },
  area: { rgb: '255, 232, 170', radius: 38, alpha: 0.42 },
  ice: { rgb: '125, 211, 252', radius: 38, alpha: 0.46 },
  push: { rgb: '196, 181, 253', radius: 38, alpha: 0.46 }
};

function showPickup(layer, { id, x, y }) {
  const view = useNode(layer, id, shape).view;
  paintOnce(view, id, g => drawPickup(g, id));
  view.position.set(x, y);
}

// Drawn on the trail layer so the light shines above the room's darkness.
function showPickupGlow(layer, { id, x, y }, time) {
  const style = PICKUP_GLOW[id] || PICKUP_GLOW.beam;
  const node = useNode(layer, `pickup-glow-${id}`, () => ({ view: glowSprite(style.rgb, style.radius) }));
  node.view.position.set(x, y);
  node.view.alpha = style.alpha + Math.sin(time * 3 + x * 0.05) * (id === 'wand' ? 0.14 : 0.1);
}

function drawPickup(g, id) {
  const r = CONFIG.GLYPH_RADIUS;
  if (id === 'wand') {
    const shaft = [[-10, 10, 8, -8]];
    paintLines(g, shaft, '#1a120a', 7, 'round');
    paintLines(g, shaft, '#8a5e2e', 4.5, 'round');
    paintLines(g, [[-8, 8, 6, -6]], '#c99a58', 1.5, 'round');
    paintDisc(g, 9, -9, 4.5, '#ffd27f', '#fff6d6', 1.5);
  } else if (id === 'beam') {
    paintDisc(g, 0, 0, r, '#33281a', '#ffe2a0', 2);
    paintLines(g, [[-8, 0, 8, 0]], '#fff3d0', 3, 'round');
    paintPoly(g, [[4, -4], [9, 0], [4, 4]], '#fff3d0');
  } else if (id === 'area') {
    paintDisc(g, 0, 0, r, '#33281a', '#ffe2a0', 2);
    paintDisc(g, 0, 0, 8, null, '#fff3d0', 2);
    paintDisc(g, 0, 0, 2.5, '#fff3d0');
  } else if (id === 'ice' || id === 'push') {
    const c = ELEMENT_COLORS[id];
    paintDisc(g, 0, 0, r, id === 'ice' ? '#163242' : '#2a1d42', c.glow, 2);
    paintElement(g, id, 0, 0, id === 'ice' ? 9 : 7, 0, c.pale);
  } else {
    paintDisc(g, 0, 0, r, '#33281a', '#ffe2a0', 2);
    paintPoly(g, [[0, -6], [6, 0], [0, 6], [-6, 0]], '#fff3d0');
  }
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

// River stones bound with roots. Every rule an enemy lives by shows on the body.
const STONE_EDGE = '#23271f';
const CORE_COLORS = ['#fb923c', '#7dd3fc', '#c4b5fd']; // fire, ice, force: lit in this order
const CORE_SPOTS = [[-6, -4], [6, -4], [0, 7]];
const FROZEN_TINT = 0xbfe4f4;

// An irregular stone: the same seed always gives the same outline.
function stonePoints(cx, cy, rx, ry, seed, sides = 8) {
  return Array.from({ length: sides }, (_, i) => {
    const a = i * TAU / sides + (hashAt(seed, i) - 0.5) * 0.35;
    const k = 0.86 + hashAt(i, seed) * 0.2;
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
  });
}

// One stone with its dark outline and a lit facet.
function paintStone(g, cx, cy, rx, ry, color, seed, width = 2) {
  paintPoly(g, stonePoints(cx, cy, rx, ry, seed), color, STONE_EDGE, width, 'round');
  paintPoly(g, stonePoints(cx - rx * 0.14, cy - ry * 0.18, rx * 0.5, ry * 0.45, seed + 3, 6), 'rgba(255, 255, 238, 0.13)');
}

// A root cord through (start, bend, end): dark-edged bark with a thin highlight.
function paintRoot(g, [ax, ay, bx, by, cx, cy], width = 3, bark = '#6b4a27', shine = '#a67c46') {
  for (const [color, w] of [[STONE_EDGE, width + 1.6], [bark, width], [shine, 1]]) {
    g.beginPath();
    g.moveTo(ax, ay);
    g.quadraticCurveTo(bx, by, cx, cy);
    g.stroke({ color, width: w, cap: 'round' });
  }
}

// A cord burnt through: two black ends curling apart.
function paintBurntRoot(g, [ax, ay, bx, by, cx, cy]) {
  const at = t => [(1 - t) * (1 - t) * ax + 2 * (1 - t) * t * bx + t * t * cx,
    (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * by + t * t * cy];
  for (const [from, to] of [[0, 0.24], [1, 0.76]]) {
    const [x1, y1] = at(from), [x2, y2] = at(to);
    paintLines(g, [[x1, y1, x2, y2]], '#120c07', 3.6, 'round');
    paintDisc(g, x2, y2, 1.3, '#e8743a');
  }
}

function paintMoss(g, x, y, size) {
  paintDisc(g, x, y, size, '#56732f');
  paintDisc(g, x + size * 0.8, y + size * 0.4, size * 0.65, '#64853c');
  paintDisc(g, x - size * 0.5, y + size * 0.55, size * 0.5, '#64853c');
  paintDisc(g, x - size * 0.15, y - size * 0.2, size * 0.4, '#83a550');
}

function drawWindup(g, r, share) {
  paintDisc(g, 0, 0, r + 9, null, 'rgba(10,7,4,0.6)', 6);
  if (share > 0) paintArc(g, 0, 0, r + 9, -Math.PI / 2, -Math.PI / 2 + share * TAU, '#ffb347', 4);
}

function showEnemy(layer, enemy, player) {
  const node = useNode(layer, enemy, () => group({
    shadow: graphics, body: graphics, frost: graphics, shield: graphics, label: textPart, warn: graphics
  }));
  const { x, y, radius: r } = enemy;
  const shielded = hasShield(enemy);
  const face = enemy.facing || { x: player.x - x, y: player.y - y };
  const hurt = enemy.maxHp - enemy.hp;
  const windup = enemy.windup || 0;
  const share = Math.min(1, windup / CONFIG.STRIKE_WINDUP);
  const lean = windup > 0 && !reducedMotion.matches ? -4 + 8 * share : 0;
  const faceLen = Math.hypot(face.x, face.y) || 1;
  const ox = face.x / faceLen * lean;
  const oy = face.y / faceLen * lean;
  paintOnce(node.shadow, `${r} ${hurt}`, g => drawGuardShadow(g, r, hurt));
  node.shadow.position.set(x + 2 + ox, y + 4 + oy);
  paintOnce(node.body, `${r} ${hurt}`, g => drawStoneGuard(g, r, hurt));
  node.body.position.set(x + ox, y + oy);
  node.body.tint = enemy.isFrozen ? FROZEN_TINT : 0xffffff;
  // A heavy rocking walk. The shield is left still: its arc is the rule.
  const walking = node.last !== undefined && (node.last.x !== x || node.last.y !== y);
  node.last = { x, y };
  const rock = walking && !enemy.isFrozen && !reducedMotion.matches ? Math.sin(performance.now() / 110) * 0.11 : 0;
  node.body.rotation = Math.atan2(face.y, face.x) + rock;
  node.shadow.rotation = node.body.rotation;
  node.frost.visible = Boolean(enemy.isFrozen);
  if (enemy.isFrozen) paintOnce(node.frost, r, g => drawFrost(g, r + 1));
  node.frost.position.set(x, y);
  node.shield.visible = shielded;
  if (shielded) showShield(node.shield, enemy);
  node.warn.visible = windup > 0;
  if (windup > 0) {
    const step = Math.round(share * 24) / 24;
    paintOnce(node.warn, `${r} ${step}`, g => drawWindup(g, r, step));
    node.warn.position.set(x, y);
  }

  const stuck = shielded && enemy.isFrozen ? ' · khiên kẹt' : '';
  const status = enemy.isFrozen ? ' · BĂNG' : ` · ${enemy.hp}/${enemy.maxHp}`;
  paintLabel(node.label, getEnemyName(enemy) + status + stuck, x, y + r + 29, enemy.isFrozen ? '#bfecff' : '#f6ead2');
}

// The mossy stone guard, drawn facing right at the origin: a back stone, two shoulders and a small
// head with amber eyes, tied by three cords. Each wound burns a shoulder off, so the health shows
// in the outline alone, and leaves its cord ends smouldering.
function drawStoneGuard(g, r, hurt) {
  paintStone(g, -r * 0.48, 0, r * 0.6, r * 0.66, '#6f766a', 11);
  if (hurt < 1) paintStone(g, -r * 0.02, -r * 0.57, r * 0.52, r * 0.45, '#858d7d', 23);
  if (hurt < 2) paintStone(g, -r * 0.02, r * 0.57, r * 0.52, r * 0.45, '#7b8374', 37);
  const across = [-r * 0.25, -r * 0.8, r * 0.3, 0, -r * 0.25, r * 0.8];
  const upper = [-r * 0.95, -r * 0.25, -r * 0.3, -r * 0.05, r * 0.2, -r * 0.62];
  const lower = [-r * 0.92, r * 0.3, -r * 0.35, r * 0.1, r * 0.22, r * 0.62];
  if (hurt < 1) for (const cord of [across, upper, lower]) paintRoot(g, cord, 2.2);
  else if (hurt < 2) paintRoot(g, lower, 2.2);
  paintMoss(g, -r * 0.66, -r * 0.12, r * 0.17);
  if (hurt < 2) paintMoss(g, -r * 0.12, r * 0.68, r * 0.15);
  if (hurt < 1) paintMoss(g, -r * 0.2, -r * 0.55, r * 0.11);
  if (hurt > 0) {
    // The heart of it laid open, paler the nearer it is to falling apart.
    paintDisc(g, -r * 0.12, 0, r * 0.34, hurt > 1 ? '#ffb45c' : '#b4501c', '#1a0f07', 1.5);
    paintDisc(g, -r * 0.12, 0, r * 0.15, hurt > 1 ? '#fff0c4' : '#ff9a45');
    for (const side of hurt > 1 ? [-1, 1] : [-1]) {
      for (const [ex, ey] of [[r * 0.12, side * r * 0.56], [-r * 0.5, side * r * 0.72]]) {
        paintLines(g, [[-r * 0.2, side * r * 0.3, ex, ey]], '#120c07', 3, 'round');
        paintDisc(g, ex, ey, 4.2, 'rgba(251, 146, 60, 0.35)');
        paintDisc(g, ex, ey, 2.2, '#ff8c2e');
        paintDisc(g, ex, ey, 0.9, '#fff0c4');
      }
    }
  }
  paintStone(g, r * 0.55, 0, r * 0.43, r * 0.45, '#9aa190', 41);
  for (const side of [-1, 1]) paintDisc(g, r * 0.7, side * r * 0.18, 2.4, '#ffd36b', '#3a2a0c', 1);
}

// The shadow of the stones still on it: a round one would hide what has been lost.
function drawGuardShadow(g, r, hurt) {
  const stones = [[-0.48, 0, 0.66, 0.72], [0.55, 0, 0.48, 0.5]];
  if (hurt < 1) stones.push([-0.02, -0.57, 0.57, 0.5]);
  if (hurt < 2) stones.push([-0.02, 0.57, 0.57, 0.5]);
  for (const [u, v, a, b] of stones) paintPoly(g, stonePoints(u * r, v * r, a * r, b * r, 13), 'rgba(6, 4, 2, 0.28)');
}

// A dead guard's stones, fallen flat: low, muted and broken up, so that it is not taken for a
// stone block. Left out wherever a heap would hide or imitate something that is played with.
function showRubble(layer, room, enemy) {
  const r = enemy.radius;
  const box = { x: enemy.x - r - 4, y: enemy.y - r - 4, width: (r + 4) * 2, height: (r + 4) * 2 };
  const doorways = room.gates.map(gate => ({ x: gate.x - 14, y: gate.y - 14, width: gate.width + 28, height: gate.height + 28 }));
  const taken = [...room.plates, ...room.waters, ...room.spikes, ...room.lamps, ...doorways,
    ...room.woods.filter(wood => !wood.destroyed), ...(room.exit ? [room.exit] : [])];
  // The tablet has no size of its own: the box round what drawInscriptionMark paints.
  if (room.inscription) taken.push({ x: room.inscription.x - 15, y: room.inscription.y - 18, width: 30, height: 34 });
  if (taken.some(other => checkAABB(box, other))) return;
  const view = useNode(layer, enemy, shape).view;
  paintOnce(view, 'still', g => drawRubble(g, r, hasShield(enemy)));
  view.position.set(enemy.x, enemy.y);
}

function drawRubble(g, r, shielded) {
  paintPoly(g, stonePoints(0, r * 0.1, r * 1.1, r * 0.85, 5, 10), 'rgba(6, 4, 2, 0.25)');
  const stones = [[-0.55, -0.2, 0.34, '#5f665b'], [0.05, -0.45, 0.28, '#6b7265'], [0.5, -0.05, 0.3, '#767e6e'],
    [-0.2, 0.35, 0.36, '#656c5f'], [0.4, 0.5, 0.22, '#5f665b'], [-0.75, 0.42, 0.17, '#6b7265'], [0.02, 0, 0.24, '#737a6b']];
  stones.forEach(([u, v, size, color], i) =>
    paintPoly(g, stonePoints(u * r, v * r, size * r, size * r * 0.75, 50 + i, 6), color, STONE_EDGE, 1, 'round'));
  paintLines(g, [[-r * 0.8, r * 0.05, -r * 0.35, r * 0.22], [r * 0.15, r * 0.2, r * 0.45, r * 0.28]], '#5a4024', 2, 'round');
  paintMoss(g, -r * 0.35, -r * 0.15, r * 0.13);
  paintMoss(g, r * 0.3, r * 0.25, r * 0.11);
  // The door it carried lies broken beside it.
  if (shielded) paintPoly(g, [[r * 0.55, -r * 0.6], [r * 1.05, -r * 0.35], [r * 0.95, r * 0.15], [r * 0.7, -r * 0.05]],
    '#8a8069', '#3a3427', 1, 'round');
}

// An ice shell over a frozen body. `marked` puts a crystal in the middle; the keeper's chest is
// left clear so that its cores stay in sight.
function drawFrost(g, r, marked = true) {
  const shell = Array.from({ length: 6 }, (_, i) => [Math.cos(i * Math.PI / 3) * r, Math.sin(i * Math.PI / 3) * r]);
  paintPoly(g, shell, 'rgba(178, 228, 244, 0.3)', '#eefbff', 2.5);
  paintLines(g, shell.map(([x, y]) => [x * 0.96, y * 0.96, x * 0.72, y * 0.72]), '#ffffff', 1.5);
  if (marked) paintElement(g, 'ice', -r * 0.3, -r * 0.35, r * 0.32, Math.PI / 6, '#ffffff');
}

// Kẻ Giữ Vết Nứt: warm grey stones round three cores, one yellow eye on the player, the whole
// door as its shield. What has happened to it is read off the body.
function showBoss(layer, boss) {
  const node = useNode(layer, boss, () => group({
    shadow: graphics, haze: () => glowSprite('196, 236, 255', boss.radius * 2.3), mist: graphics, body: graphics,
    glows: () => new PIXI.Container(), cores: graphics, knot: graphics, frost: graphics,
    light: () => glowSprite('255, 223, 122', 13), eye: graphics, stars: graphics, shield: graphics,
    label: textPart, known: textPart, immune: textPart, warn: graphics
  }));
  const { x, y, radius: r } = boss;
  const facing = boss.facing || { x: 0, y: 1 };
  const down = Boolean(boss.isDefeated);
  const stunned = !down && boss.stunTimer > 0;
  const immune = !down && boss.immuneTimer > 0;
  const wounds = boss.maxHp - boss.hp;
  const windup = down ? 0 : (boss.windup || 0);
  const share = Math.min(1, windup / CONFIG.STRIKE_WINDUP);
  const lean = windup > 0 && !reducedMotion.matches ? -4 + 8 * share : 0;
  const faceLen = Math.hypot(facing.x, facing.y) || 1;
  const ox = facing.x / faceLen * lean;
  const oy = facing.y / faceLen * lean;
  // Only a kneel that is watched sends the cores out.
  if (node.wasDown === false && down) {
    renderFx.cores = { start: performance.now(), x, y, door: null };
  }
  node.wasDown = down;

  paintOnce(node.body, `${down} ${wounds}`, g => (down ? drawKneeling(g, r) : drawKeeper(g, r, wounds)));
  node.body.position.set(x + ox, y + oy);
  node.body.rotation = Math.atan2(facing.y, facing.x);
  node.body.tint = boss.isFrozen ? FROZEN_TINT : 0xffffff;
  for (const part of [node.shadow, node.cores, node.glows, node.light, node.eye, node.shield]) part.visible = !down;
  node.stars.visible = stunned;
  node.haze.visible = node.mist.visible = immune;
  node.knot.visible = !down && Boolean(boss.lastWound);
  node.known.visible = !down && Boolean(boss.lastWound);
  node.immune.visible = immune;
  node.frost.visible = !down && Boolean(boss.isFrozen);
  node.warn.visible = windup > 0;
  if (down) {
    paintLabel(node.label, `${getEnemyName(boss)} · quỳ`, x, y + r + 29, '#ffdf7a');
    return;
  }

  paintOnce(node.shadow, r, g => paintDisc(g, 0, 0, r, 'rgba(6, 4, 2, 0.45)'));
  node.shadow.position.set(x + 3 + ox, y + 5 + oy);
  node.haze.position.set(x, y);
  node.haze.alpha = 0.6;
  if (immune) paintOnce(node.mist, r, g => drawColdMist(g, r));
  node.mist.position.set(x, y);
  node.mist.rotation = reducedMotion.matches ? 0 : performance.now() / 1400;

  // Stunned, the lit cores stutter; under reduced motion they hold steady.
  const clock = reducedMotion.matches ? 0 : performance.now() / 70;
  const bright = CORE_SPOTS.map((_, i) => i < wounds && (!stunned || reducedMotion.matches || Math.sin(clock + i * 2.3) > -0.15));
  paintOnce(node.cores, `${wounds} ${bright}`, g => drawCores(g, wounds, bright));
  node.cores.position.set(x, y);
  node.glows.position.set(x, y);
  while (node.glows.children.length < wounds) {
    const i = node.glows.children.length;
    const glow = glowSprite(['251, 146, 60', '125, 211, 252', '196, 181, 253'][i], 12);
    glow.position.set(...CORE_SPOTS[i]);
    node.glows.addChild(glow);
  }
  node.glows.children.forEach((glow, i) => { glow.alpha = bright[i] ? 0.75 : 0.1; });

  if (boss.lastWound) {
    paintOnce(node.knot, boss.lastWound, g => drawKnot(g, boss.lastWound));
    node.knot.position.set(x - facing.x * (r + 1), y - facing.y * (r + 1));
  }
  if (boss.isFrozen) paintOnce(node.frost, r, g => drawFrost(g, r + 3, false));
  node.frost.position.set(x, y);

  const eyeX = x + facing.x * r * 0.74, eyeY = y + facing.y * r * 0.74;
  node.light.position.set(eyeX, eyeY);
  node.light.alpha = 0.7;
  node.eye.position.set(eyeX, eyeY);
  paintOnce(node.eye, 'still', g => paintDisc(g, 0, 0, 4.5, '#ffe68f', '#4a2f08', 1.5));
  if (stunned) {
    paintOnce(node.stars, r, g => {
      for (const dx of [-16, 0, 16]) paintPoly(g, [[dx, -r - 14], [dx + 3, -r - 9], [dx, -r - 4], [dx - 3, -r - 9]], '#fff2b0');
    });
    node.stars.position.set(x, y);
  }
  showShield(node.shield, boss);
  if (windup > 0) {
    const step = Math.round(share * 24) / 24;
    paintOnce(node.warn, `${r} ${step}`, g => drawWindup(g, r, step));
    node.warn.position.set(x, y);
  }

  const status = boss.isFrozen ? ' · BĂNG · khiên kẹt' : stunned ? ' · choáng' : '';
  paintLabel(node.label, getEnemyName(boss) + status, x, y + r + 31, boss.isFrozen ? '#bfecff' : '#f6ead2');
  let below = y + r + 49;
  if (boss.lastWound) {
    paintLabel(node.known, `đã quen: ${BOSS_METHODS[boss.lastWound].tag}`, x, below, '#ffb46a');
    below += 18;
  }
  if (immune) paintLabel(node.immune, `miễn băng ${Math.ceil(boss.immuneTimer)}s`, x, below, '#bfecff');
}

// Drawn facing right at the origin. The three outer plates fall away one wound at a time, leaving
// the torn roots that held them.
function drawKeeper(g, r, wounds) {
  paintStone(g, -r * 0.42, -r * 0.45, r * 0.6, r * 0.55, '#6d665a', 61);
  paintStone(g, -r * 0.42, r * 0.45, r * 0.6, r * 0.55, '#6d665a', 67);
  paintStone(g, r * 0.14, -r * 0.6, r * 0.55, r * 0.46, '#867d6d', 71);
  paintStone(g, r * 0.14, r * 0.6, r * 0.55, r * 0.46, '#867d6d', 79);
  const plates = [
    [0, -r * 1.02, r * 0.64, r * 0.4, 83],
    [0, r * 1.02, r * 0.64, r * 0.4, 89],
    [-r * 1.02, 0, r * 0.4, r * 0.64, 97]
  ];
  plates.forEach(([px, py, rx, ry, seed], i) => {
    if (i >= wounds) {
      paintStone(g, px, py, rx, ry, '#b4a88e', seed, 2.5);
      return;
    }
    paintLines(g, [[px * 0.7, py * 0.7, px - rx * 0.4, py - ry * 0.1], [px * 0.7, py * 0.7, px + rx * 0.3, py + ry * 0.2]],
      '#c0915a', 2.5, 'round');
  });
  paintStone(g, r * 0.72, 0, r * 0.34, r * 0.4, '#a0957f', 101);
  paintDisc(g, 0, 0, r * 0.58, '#4a4339', STONE_EDGE, 2);
  paintRoot(g, [-r * 0.95, -r * 0.4, -r * 0.45, -r * 0.1, -r * 0.1, -r * 0.82], 3.5);
  paintRoot(g, [-r * 0.95, r * 0.4, -r * 0.45, r * 0.1, -r * 0.1, r * 0.82], 3.5);
  paintMoss(g, -r * 0.7, -r * 0.52, r * 0.14);
  paintMoss(g, r * 0.32, r * 0.7, r * 0.12);
  paintMoss(g, -r * 0.58, r * 0.55, r * 0.1);
}

// The three cores in the chest, upright whatever way it faces. Sealed, a dull stone under crossed
// roots; woken, its roots broken and its colour out.
function drawCores(g, wounds, bright) {
  CORE_SPOTS.forEach(([cx, cy], i) => {
    if (i >= wounds) {
      paintDisc(g, cx, cy, 4.8, '#27221d', '#8d836f', 1.2);
      paintLines(g, [[cx - 4.2, cy - 4.2, cx + 4.2, cy + 4.2], [cx + 4.2, cy - 4.2, cx - 4.2, cy + 4.2]], '#a67c46', 1.8, 'round');
      return;
    }
    paintDisc(g, cx, cy, 5.4, bright[i] ? CORE_COLORS[i] : '#4d4438', '#14100b', 1.5);
    if (bright[i]) paintDisc(g, cx - 1.2, cy - 1.4, 1.9, '#ffffff');
  });
}

// Roots grown thick over the way that last got through, with that way's sign on them.
function drawKnot(g, method) {
  paintDisc(g, 0, 0, 9, '#24170b', '#14100b', 5);
  paintDisc(g, 0, 0, 9, null, '#8a6337', 3);
  paintLines(g, [[-11, 4, -6, 7], [11, -4, 6, -7], [-5, -11, -8, -6], [5, 11, 8, 6]], '#a67c46', 2.5, 'round');
  const ink = '#ffeac2';
  if (method === 'delay') {
    paintPoly(g, [[-4, -5.5], [4, -5.5], [-4, 5.5], [4, 5.5]], null, ink, 1.8, 'round');
  } else if (method === 'mirror') {
    paintPoly(g, [[-5, -5], [5, -5], [5, 5], [-5, 5]], null, ink, 1.4);
    paintLines(g, [[-3.5, 3.5, 3.5, -3.5]], '#ffffff', 2.8, 'round');
  } else {
    paintElement(g, 'ice', 0, 0, 6, 0, ink);
  }
}

// Cold leaking round a body that will not freeze again yet: broken curls, not the ice shell.
function drawColdMist(g, r) {
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5;
    paintArc(g, 0, 0, r + 6 + (i % 2) * 4, a, a + 0.75, 'rgba(214, 243, 255, 0.85)', 2.5);
    paintDisc(g, Math.cos(a + 1) * (r + 9), Math.sin(a + 1) * (r + 9), 1.6, 'rgba(230, 248, 255, 0.9)');
  }
}

// On its knees: the door laid down before it, the chest parted in two halves round an empty hollow.
function drawKneeling(g, r) {
  paintPoly(g, stonePoints(0, 0, r * 1.35, r * 1.35, 7, 12), 'rgba(6, 4, 2, 0.3)');
  paintSlab(g, r + 8, r + 20, '#958a72', true);
  for (const side of [-1, 1]) paintStone(g, r * 0.55, side * r * 0.95, r * 0.4, r * 0.3, '#6d665a', 110 + side);
  // The hollow between the halves, still warm.
  paintPoly(g, [[-r * 0.9, -r * 0.34], [r * 0.55, -r * 0.34], [r * 0.55, r * 0.34], [-r * 0.9, r * 0.34]], '#120e0a');
  paintDisc(g, -r * 0.15, 0, r * 0.26, 'rgba(255, 236, 176, 0.22)');
  for (const side of [-1, 1]) {
    paintPoly(g, [[-r * 0.95, side * r * 0.34], [-r * 0.82, side * r * 0.85], [-r * 0.15, side * r * 1.12],
      [r * 0.55, side * r * 0.82], [r * 0.6, side * r * 0.34]], side < 0 ? '#867d6d' : '#7b7364', STONE_EDGE, 2, 'round');
    paintLines(g, [[-r * 0.9, side * r * 0.38, r * 0.55, side * r * 0.38]], '#c4b79c', 1.5);
    paintRoot(g, [-r * 0.75, side * r * 0.55, -r * 0.35, side * r * 0.85, r * 0.1, side * r * 0.6], 2.5);
    // A torn cord end hanging into the hollow.
    paintLines(g, [[-r * 0.35 * side, side * r * 0.36, -r * 0.2 * side, side * r * 0.12]], '#a67c46', 2, 'round');
  }
  // The head bowed low over the door, its eye shut.
  paintStone(g, r * 0.9, 0, r * 0.3, r * 0.36, '#a0957f', 101);
  paintLines(g, [[r * 0.98, -r * 0.14, r * 0.98, r * 0.14]], '#3a2a0c', 2, 'round');
  paintMoss(g, -r * 0.55, -r * 0.68, r * 0.14);
  paintMoss(g, r * 0.12, r * 0.82, r * 0.12);
}

// The three cores leaving the chest: they rise, join for two seconds as one white-gold ring, part
// and fly to the east door. Seen on the renderer's clock only; the game goes on under it.
function showCores(layer, room, now) {
  const rise = renderFx.cores;
  if (!rise) return;
  const age = now - rise.start;
  const still = reducedMotion.matches;
  if (age > (still ? 2600 : 4700)) {
    renderFx.cores = null;
    return;
  }
  const node = useNode(layer, rise, () => group({
    light: () => glowSprite('255, 238, 180', 70), ring: graphics, balls: graphics
  }));
  const cx = rise.x, cy = Math.max(100, rise.y - 46);
  const RING = 17;
  const ease = t => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
  // How far the three are one ring: in from 0.7 s, out from 2.7 s.
  const joined = still ? 1 : ease((age - 700) / 300) * (1 - ease((age - 2700) / 300));
  node.ring.position.set(cx, cy);
  node.light.position.set(cx, cy);
  paintOnce(node.ring, 'still', g => {
    paintDisc(g, 0, 0, RING, null, 'rgba(255, 214, 120, 0.45)', 11);
    paintDisc(g, 0, 0, RING, null, '#ffedb0', 5);
    paintDisc(g, 0, 0, RING, null, '#ffffff', 2);
  });
  const fade = still ? Math.max(0, Math.min(1, (2600 - age) / 1200)) : 1;
  node.ring.alpha = joined * fade;
  node.light.alpha = joined * fade * 0.8;
  node.balls.clear();
  if (still) return;
  const door = room.exit ? { x: room.exit.x + room.exit.width / 2, y: room.exit.y + room.exit.height / 2 }
    : { x: CONFIG.CANVAS_WIDTH - 40, y: cy };
  CORE_SPOTS.forEach(([sx, sy], i) => {
    const a = Math.atan2(sy, sx) + Math.max(0, age - 700) / 420;
    const spread = RING + 14 * ease((age - 2700) / 350);
    const out = ease(age / 700);
    const ringX = cx + Math.cos(a) * spread, ringY = cy + Math.sin(a) * spread;
    let x = rise.x + sx + (ringX - rise.x - sx) * out;
    let y = rise.y + sy + (ringY - rise.y - sy) * out;
    const flight = (age - 3150 - i * 140) / 1150;
    if (flight >= 1) return;
    if (flight > 0) {
      // A tail of fading motes along the arc already flown.
      const along = t => {
        const k = t * t;
        return [ringX + (door.x - ringX) * k, ringY + (door.y - ringY) * k - Math.sin(k * Math.PI) * (50 - i * 22)];
      };
      for (let n = 5; n > 0; n--) {
        const [tx, ty] = along(Math.max(0, flight - n * 0.035));
        paintDisc(node.balls, tx, ty, 5 - n * 0.7, CORE_COLORS[i]);
      }
      [x, y] = along(flight);
    }
    if (joined > 0.99) paintDisc(node.balls, x, y, 4, '#fff6d6');
    else {
      paintDisc(node.balls, x, y, 9, `rgba(${['251, 146, 60', '125, 211, 252', '196, 181, 253'][i]}, 0.35)`);
      paintDisc(node.balls, x, y, 5.5, CORE_COLORS[i], '#ffffff', 1.2);
    }
  });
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
  paintOnce(g, `${enemy.isFrozen} ${enemy.radius}`, shield => drawShield(shield, enemy));
  g.position.set(enemy.x, enemy.y);
  g.rotation = Math.atan2(facing.y, facing.x);
}

// A curved stone door slab from `inner` to `outer`, over exactly the arc the shield covers, with
// its block joints.
function paintSlab(g, inner, outer, fill, joints) {
  const half = CONFIG.SHIELD_HALF_ANGLE;
  const points = [...arcPoints(0, 0, outer, -half, half), ...arcPoints(0, 0, inner, half, -half)];
  paintPoly(g, points, fill, '#2f2a1f', 2, 'round');
  if (!joints) return;
  paintArc(g, 0, 0, outer - 2.5, -half + 0.08, half - 0.08, 'rgba(255, 248, 226, 0.5)', 1.5);
  paintLines(g, [-half * 0.55, half * 0.55].map(a => [Math.cos(a) * inner, Math.sin(a) * inner,
    Math.cos(a) * outer, Math.sin(a) * outer]), '#6f6552', 2);
}

// The door it carries. The shield guard's half of it bears half a circle; the keeper has the whole
// door and the whole circle, split down the middle. Frozen, it turns to ice pinned at both ends.
function drawShield(g, enemy) {
  const inner = enemy.radius + 5.5, outer = enemy.radius + 17;
  const half = CONFIG.SHIELD_HALF_ANGLE;
  const frozen = enemy.isFrozen;
  paintSlab(g, inner, outer, frozen ? '#cfeaf6' : '#b6aa90', true);
  const whole = enemy.kind === 'boss';
  const cx = inner + (whole ? 5.8 : 2.5);
  const sign = whole ? arcPoints(cx, 0, 6, 0, TAU) : arcPoints(cx, 0, 7.5, -Math.PI / 2, Math.PI / 2);
  paintDisc(g, inner + 6, 0, 9.5, 'rgba(255, 223, 122, 0.22)');
  paintPoly(g, sign, '#4f4128', '#ffdf7a', 1.8, 'round');
  if (whole) paintLines(g, [[cx, -6, cx, 6]], '#ffdf7a', 1.5);
  if (!frozen) return;
  paintDashes(g, arcPoints(0, 0, outer, -half, half), [6, 4], '#ffffff', 3);
  paintDashes(g, arcPoints(0, 0, inner, -half, half), [6, 4], '#3f8fb5', 2);
  paintLines(g, [-half, half].map(a => [Math.cos(a) * (inner - 6), Math.sin(a) * (inner - 6),
    Math.cos(a) * (outer + 5), Math.sin(a) * (outer + 5)]), '#eefbff', 3);
}

// ---------------------------------------------------------------- the carved wall of segment 10

// A round, weathered relief: three lit cells side by side and not touching, empty sockets round
// them, one bearing the Delay glyph faintly. Flat and broken-rimmed, so it is not taken for a plate.
function showMural(layer, mural) {
  const node = useNode(layer, 'mural', () => group({ stone: graphics, lights: () => new PIXI.Container(), cells: graphics }));
  const { x, y, radius } = mural;
  node.view.position.set(x, y);
  const lit = muralSpots(radius).lit;
  paintOnce(node.stone, radius, g => drawMuralStone(g, radius));
  paintOnce(node.cells, radius, g => drawMuralCells(g, radius));
  if (node.radius === radius) return;
  node.radius = radius;
  for (const old of node.lights.removeChildren()) old.destroy();
  lit.forEach(([lx, ly], i) => {
    const glow = glowSprite(['251, 146, 60', '125, 211, 252', '196, 181, 253'][i], radius * 0.36);
    glow.position.set(lx, ly);
    glow.alpha = 0.4;
    node.lights.addChild(glow);
  });
}

function muralSpots(radius) {
  const round = (count, distance, turn) => Array.from({ length: count }, (_, i) => {
    const a = turn + i * TAU / count;
    return [Math.cos(a) * radius * distance, Math.sin(a) * radius * distance];
  });
  // Fire top left, ice top right, force below: as the cores sit in the keeper's chest.
  return { lit: round(3, 0.29, -Math.PI * 5 / 6), empty: round(6, 0.69, -Math.PI / 2) };
}

function drawMuralStone(g, radius) {
  paintPoly(g, stonePoints(3, 5, radius * 0.98, radius * 0.98, 131, 22), 'rgba(6, 4, 2, 0.35)');
  paintPoly(g, stonePoints(0, 0, radius * 0.98, radius * 0.98, 131, 22), '#5b5245', '#2a2218', 2.5, 'round');
  paintDisc(g, 0, 0, radius * 0.9, '#484035', '#776c59', 2);
  paintDisc(g, 0, 0, radius * 0.5, null, '#2f291f', 2);
  const crack = [[-0.95, -0.2], [-0.72, -0.12], [-0.6, 0.06], [-0.42, 0.12]].map(([u, v]) => [u * radius, v * radius]);
  tracePoly(g, crack, false).stroke({ color: '#221c14', width: 1.5 });
  paintMoss(g, radius * 0.72, radius * 0.66, radius * 0.07);
  paintMoss(g, -radius * 0.6, -radius * 0.76, radius * 0.05);
}

function drawMuralCells(g, radius) {
  const { lit, empty } = muralSpots(radius);
  empty.forEach(([x, y]) => {
    paintDisc(g, x, y, radius * 0.15, '#2c261e', '#8a7f69', 1.5);
    paintArc(g, x, y, radius * 0.11, Math.PI * 0.95, Math.PI * 1.7, 'rgba(6, 4, 2, 0.6)', 2);
  });
  const [dx, dy] = empty[1];
  const s = radius * 0.065;
  paintPoly(g, [[dx - s, dy - s * 1.35], [dx + s, dy - s * 1.35], [dx - s, dy + s * 1.35], [dx + s, dy + s * 1.35]],
    null, 'rgba(255, 238, 196, 0.5)', 1.5, 'round');
  ['fire', 'ice', 'push'].forEach((effect, i) => {
    const [x, y] = lit[i];
    paintDisc(g, x, y, radius * 0.19, ELEMENT_COLORS[effect].base, ELEMENT_COLORS[effect].glow, 2);
    paintElement(g, effect, x, y, radius * (effect === 'ice' ? 0.13 : 0.09), effect === 'fire' ? -Math.PI / 2 : 0,
      ELEMENT_COLORS[effect].pale);
  });
}

// ---------------------------------------------------------------- spells

// The floor ring of a waiting spell: it pulses until cast again, with its slot number,
// in the element's colour, and an arrow along the aim.
function showPendingSpell(layer, spell) {
  const node = useNode(layer, spell, () => group({
    reach: graphics, track: graphics, ring: graphics, arrow: graphics, element: graphics, label: textPart
  }));
  const { ox, oy, slot } = spell;
  const { glow, pale } = ELEMENT_COLORS[spell.effect];
  const radius = 24;
  paintOnce(node.reach, 'still', g => drawPendingReach(g, spell));
  paintOnce(node.track, 'still', g => paintDisc(g, ox, oy, radius, null, 'rgba(10, 7, 4, 0.75)', 9));
  paintOnce(node.ring, 'still', g => drawPendingSpell(g, spell, radius));
  node.ring.alpha = reducedMotion.matches ? 1 : 0.775 + 0.225 * Math.sin((performance.now() / 1600) * TAU);
  paintOnce(node.arrow, 'still', g => drawPendingArrow(g, spell, radius));
  paintOnce(node.element, 'still', g =>
    paintElement(g, spell.effect, ox - 19, oy - radius - 16, 8, spell.effect === 'fire' ? -Math.PI / 2 : 0, glow));
  paintLabel(node.label, String(slot + 1), ox + 8, oy - radius - 10, pale);
}

// A wave fills a circle from here: shown faintly while it waits, so that its reach can be judged
// before walking away from it.
function drawPendingReach(g, { form, effect, ox, oy }) {
  if (form !== 'area') return;
  g.alpha = 0.4;
  paintDashes(g, arcPoints(ox, oy, CONFIG.AREA_RADIUS, 0, TAU), [8, 10], ELEMENT_COLORS[effect].base, 2);
}

// The full ring around a waiting spell.
function drawPendingSpell(g, { effect, ox, oy }, radius) {
  const { base, pale } = ELEMENT_COLORS[effect];
  const from = -Math.PI / 2;
  paintArc(g, ox, oy, radius, from, from + TAU, base, 5);
  paintArc(g, ox, oy, radius, from, from + TAU, pale, 1.5);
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
    if (mark.straw) {
      const spread = reducedMotion.matches ? 10 : age * 26;
      paintDisc(g, x, y, 10 + spread * 0.7, null, glow, Math.max(1, 3 * (1 - age)));
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8 + 0.2;
        const d = 8 + spread * (0.7 + (i % 2) * 0.45);
        paintDisc(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 2.2 + (i % 2), i % 2 ? pale : glow);
      }
    }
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

// ---------------------------------------------------------------- prologue overlay

const DARK_HOLE_RADIUS = 110;
const DARK_HOLE_HALF = 160;
const DARK_SHADE = 'rgba(10, 7, 4, 1)';
const DARK_ALPHA = 0.92;

function darkSolidSprite() {
  return new PIXI.Sprite(cachedTexture('darkSolid', 4, 4, ctx => {
    ctx.fillStyle = DARK_SHADE;
    ctx.fillRect(0, 0, 4, 4);
  }));
}

function darkHoleTexture() {
  const size = DARK_HOLE_HALF * 2;
  return cachedTexture(`darkHole ${DARK_HOLE_RADIUS}`, size, size, ctx => {
    const hole = ctx.createRadialGradient(DARK_HOLE_HALF, DARK_HOLE_HALF, DARK_HOLE_RADIUS * 0.5,
      DARK_HOLE_HALF, DARK_HOLE_HALF, DARK_HOLE_HALF - 2);
    hole.addColorStop(0, 'rgba(10, 7, 4, 0)');
    hole.addColorStop(0.5, 'rgba(10, 7, 4, 0.45)');
    hole.addColorStop(0.82, 'rgba(10, 7, 4, 0.88)');
    hole.addColorStop(1, DARK_SHADE);
    ctx.fillStyle = hole;
    ctx.fillRect(0, 0, size, size);
  });
}

// Four non-overlapping edge panels around a cached soft-hole texture, snapped to pixels so alpha shows no seam.
function showDark(layer, state, room) {
  if (!room.dark || renderFx.dark <= 0) return;
  const node = useNode(layer, 'dark', () => group({
    top: darkSolidSprite,
    bottom: darkSolidSprite,
    left: darkSolidSprite,
    right: darkSolidSprite,
    hole: () => {
      const sprite = new PIXI.Sprite(darkHoleTexture());
      sprite.anchor.set(0.5);
      return sprite;
    }
  }));
  const W = CONFIG.CANVAS_WIDTH, H = CONFIG.CANVAS_HEIGHT;
  const cx = Math.round(state.player.x), cy = Math.round(state.player.y);
  const h = DARK_HOLE_HALF;
  const topY = Math.max(0, cy - h), botY = Math.min(H, cy + h);
  const leftX = Math.max(0, cx - h), rightX = Math.min(W, cx + h);
  const setBox = (sprite, x, y, w, ht) => {
    sprite.visible = w > 0 && ht > 0;
    if (!sprite.visible) return;
    sprite.position.set(x, y);
    sprite.width = w;
    sprite.height = ht;
  };
  setBox(node.top, 0, 0, W, topY);
  setBox(node.bottom, 0, botY, W, H - botY);
  setBox(node.left, 0, topY, leftX, botY - topY);
  setBox(node.right, rightX, topY, W - rightX, botY - topY);
  node.hole.position.set(cx, cy);
  node.view.alpha = DARK_ALPHA * renderFx.dark;
}

function pointOnPolyline(points, lengths, total, fraction) {
  let target = Math.max(0, Math.min(1, fraction)) * total;
  for (let i = 0; i < lengths.length; i++) {
    const len = lengths[i];
    if (target <= len || i === lengths.length - 1) {
      const k = len > 0 ? target / len : 0;
      const [ax, ay] = points[i];
      const [bx, by] = points[i + 1];
      return [ax + (bx - ax) * k, ay + (by - ay) * k];
    }
    target -= len;
  }
  return points[points.length - 1];
}

function showMote(layer, index, x, y, vong, alpha) {
  const node = useNode(layer, `mote-${index}`, () => group({
    glow: () => glowSprite(vong ? '255, 232, 168' : '255, 220, 145', vong ? 32 : 16),
    core: graphics
  }));
  paintOnce(node.core, vong, g => {
    if (vong) paintDisc(g, 0, 0, 5.5, '#fff8de', '#ffd87a', 1.5);
    else paintDisc(g, 0, 0, Math.max(2, 3.5 - index * 0.12), '#ffeec2');
  });
  node.view.position.set(x, y);
  node.glow.alpha = (vong ? 0.68 : 0.45) * alpha;
  node.core.alpha = alpha;
}

function showTrail(layer, state, time) {
  if (!state.guide?.on) return;
  const pts = getGuideTrail(state);
  if (Array.isArray(pts) && pts.length >= 2) {
    const lengths = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      lengths.push(len);
      total += len;
    }
    if (total > 0) {
      const still = reducedMotion.matches;
      const t = still ? 0 : (state.stats?.time || 0);
      for (let i = 0; i < 12; i++) {
        const vong = i === 0;
        const u = (((0.92 - i * 0.075) + t * 0.26) % 1 + 1) % 1;
        const [bx, by] = pointOnPolyline(pts, lengths, total, u);
        const edge = still ? 1 : Math.min(1, Math.min(u, 1 - u) / 0.06);
        const bob = still ? 0 : Math.sin(time * 2.4 + i * 0.9) * (vong ? 3 : 2);
        const fade = vong ? edge : edge * (1 - (i / 12) * 0.45);
        showMote(layer, i, bx, by + bob, vong, fade);
      }
      return;
    }
  }
  if (state.guide.line) {
    const bob = reducedMotion.matches ? 0 : Math.sin(time * 2.8) * 3;
    showMote(layer, 0, state.player.x - 24, state.player.y - 24 + bob, true, 1);
  }
}

function showKeyCaps(layer, state) {
  if (!state.guide?.on || state.isCraftingOpen || state.isNotebookOpen) return;
  // With a glyph to try, its table is marked from anywhere in the room.
  const task = getCraftTask(state);
  const spot = task ? task.spot : canCraft(state) ? getCraftSpot(state) : null;
  if (spot) showKeyCap(layer, 'key-E', spot.x, spot.y - 44, 'E');
  if (task) showDownArrow(layer, task.spot.x, task.spot.y - 62);
  const lineKeys = state.guide.keys || [];
  const caps = [];
  if (lineKeys.includes('WASD') || (state.rooms[state.currentRoomIndex].key === 'p1' && state.guide.idle >= 1.5 && (state.guide.walked || 0) < 80)) {
    caps.push({ id: 'WASD', width: 66 });
  }
  if (lineKeys.includes('mouse')) caps.push({ id: 'mouse', width: 26 });
  if (lineKeys.includes('F')) caps.push({ id: 'F', width: 24 });
  if (lineKeys.includes('Q')) caps.push({ id: 'Q', width: 24 });
  if (!caps.length) return;
  const gap = 8;
  const totalWidth = caps.reduce((sum, cap) => sum + cap.width, 0) + gap * (caps.length - 1);
  const px = state.player.x, py = state.player.y;
  const rightSide = px + 30 + totalWidth <= CONFIG.CANVAS_WIDTH - 20;
  let x = rightSide ? px + 30 : Math.max(20, px - 30 - totalWidth);
  const y = Math.max(30, Math.min(CONFIG.CANVAS_HEIGHT - 30, py));
  for (const cap of caps) {
    const cx = x + cap.width / 2;
    if (cap.id === 'WASD') showWasdCap(layer, cx, y);
    else if (cap.id === 'mouse') showMouseCap(layer, cx, y);
    else showKeyCap(layer, `key-${cap.id}`, cx, y, cap.id);
    x += cap.width + gap;
  }
}

// A gold arrow whose tip bobs just above (x, y).
function showDownArrow(layer, x, y) {
  const view = useNode(layer, 'craft-arrow', shape).view;
  paintOnce(view, 'still', g => paintPoly(g,
    [[-5, -26], [5, -26], [5, -13], [12, -13], [0, 0], [-12, -13], [-5, -13]], '#f2c46b', '#120d09', 1.5, 'round'));
  const bob = reducedMotion.matches ? 0 : Math.sin(performance.now() / 160) * 4;
  view.position.set(x, y + bob);
}

function drawKeySquare(g, cx, cy, size) {
  const half = size / 2;
  paintRect(g, cx - half, cy - half + 2, size, size, '#120d09');
  paintRect(g, cx - half, cy - half, size, size - 1, '#2d2319');
  strokeBox(g, cx - half, cy - half, size, size - 1, '#d8b46c', 1.5);
}

function showKeyCap(layer, key, x, y, label) {
  const node = useNode(layer, key, () => group({ plate: graphics, letter: textPart }));
  const style = textStyle(`700 13px ${UI_FACE}`, '#fff1cf');
  paintOnce(node.plate, 'still', g => drawKeySquare(g, 0, 0, 24));
  node.plate.position.set(x, y);
  setText(node.letter, label, x, y - 0.5 + style.middle, style);
}

function showWasdCap(layer, x, y) {
  const node = useNode(layer, 'key-WASD', () => group({
    plate: graphics, w: textPart, a: textPart, s: textPart, d: textPart
  }));
  const style = textStyle(`700 11px ${UI_FACE}`, '#fff1cf');
  const keys = [['w', 'W', 0, -11], ['a', 'A', -22, 11], ['s', 'S', 0, 11], ['d', 'D', 22, 11]];
  paintOnce(node.plate, 'still', g => {
    for (const [, , dx, dy] of keys) drawKeySquare(g, dx, dy, 20);
  });
  node.plate.position.set(x, y);
  for (const [part, label, dx, dy] of keys) setText(node[part], label, x + dx, y + dy - 0.5 + style.middle, style);
}

function showMouseCap(layer, x, y) {
  const view = useNode(layer, 'key-mouse', shape).view;
  paintOnce(view, 'still', drawMouseCap);
  view.position.set(x, y);
}

function drawMouseCap(g) {
  const body = [...arcPoints(0, -5, 10, Math.PI, TAU), ...arcPoints(0, 4, 10, 0, Math.PI)];
  const leftBtn = [...arcPoints(0, -5, 10, Math.PI, Math.PI * 1.5), [0, -2], [-10, -2]];
  paintPoly(g, body, '#2d2319', '#d8b46c', 1.5, 'round');
  paintPoly(g, leftBtn, '#ffd679', '#d8b46c', 1.5, 'round');
  paintLines(g, [[-10, -2, 10, -2], [0, -15, 0, -2]], '#d8b46c', 1.5);
  paintLines(g, [[0, -11, 0, -6]], '#1a130c', 2, 'round');
}

function wrapBannerLines(text, style, maxWidth = 900) {
  if (textWidth(text, style) <= maxWidth) return [text];
  const words = text.split(' ');
  if (words.length < 2) return [text];
  let best = Math.ceil(words.length / 2);
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const diff = Math.abs(textWidth(words.slice(0, i).join(' '), style) - textWidth(words.slice(i).join(' '), style));
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

// The inscription of the stone nearby: one slim line below the room's bottom wall.
function showInscriptionBanner(layer, state, text) {
  const node = useNode(layer, 'banner', () => group({ plate: graphics, line: textPart }));
  const style = textStyle(`italic 18px ${SERIF_FACE}`, '#fff1cf');
  const words = `“${text}”`;
  const width = textWidth(words, style) + 40;
  const x = CONFIG.CANVAS_WIDTH / 2;
  const y = 700;
  node.view.alpha = state.inscriptionFade;
  paintOnce(node.plate, `${width}`, g => drawInscriptionBanner(g, width, 30));
  node.plate.position.set(x, y);
  setText(node.line, words, x, y + style.middle, style);
}

// The room's inscription over a dimmed screen, as the room is entered.
function showIntro(layer, intro) {
  const node = useNode(layer, 'intro', () => group({ shade: graphics, title: textPart, line1: textPart, line2: textPart }));
  const { title, text, left, total } = intro;
  const x = CONFIG.CANVAS_WIDTH / 2;
  const y = CONFIG.CANVAS_HEIGHT / 2;
  node.view.alpha = Math.max(0, Math.min(1, (total - left) / 0.35, left / 0.6));
  paintOnce(node.shade, 'still', g =>
    paintRect(g, 0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT, 'rgba(0, 0, 0, 0.72)'));
  const titleStyle = textStyle(`700 18px ${SERIF_FACE}`, '#f2c46b');
  const style = textStyle(`italic 27px ${SERIF_FACE}`, '#fff1cf');
  const lines = wrapBannerLines(`“${text}”`, style, 900);
  const top = lines.length > 1 ? y - 8 : y + 10;
  setText(node.title, title || '', x, top - 42, titleStyle);
  setText(node.line1, lines[0], x, top + style.middle, style);
  node.line2.visible = lines.length > 1;
  if (lines.length > 1) setText(node.line2, lines[1], x, top + 38 + style.middle, style);
}

function drawInscriptionBanner(g, width, height) {
  paintRect(g, -width / 2, -height / 2, width, height, 'rgba(31, 24, 18, 0.95)');
  strokeBox(g, -width / 2, -height / 2, width, height, '#a98452', 2);
  strokeBox(g, -width / 2 + 5, -height / 2 + 5, width - 10, height - 10, '#56432c', 2);
}
