const SAVE_KEY = "veneko_salto_angel_save_v1";

const GameState = (() => {
  const defaultState = () => ({
    zone: "sala",
    joystickEnabled: true,
    player: {
      x: 340,
      y: 250,
      w: 32,
      h: 36,
      dir: "down",
      hp: 100,
      maxHp: 100,
      def: 5,
      atk: 14,
      hasKnife: false,
      knifeEquipped: false
    },
    inventory: [
      { id: "arepa_caliente", name: "Arepa Caliente", type: "heal", heal: 20, qty: 1 }
    ],
    flags: {
      gotKnife: false,
      empanadaGiven: false,
      gotPancito: false,
      gotStreetCombo: false,
      pirateTriggered: false,
      gotPirateCd: false,
      boarDefeated: false,
      uncleStoleChuleta: false,
      gotChuleta: false
    }
  });

  let state = defaultState();
  let mode = "title";
  let keys = {};
  let joyVec = { x: 0, y: 0 };
  let tapTarget = null;
  let dialogueQueue = [];
  let onDialogueDone = null;
  let camera = { x: 0, y: 0 };
  let titleTime = 0;
  let playerWalkTime = 0;
  let playerMoving = false;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hudTop = document.getElementById("hudTop");
  const missionBanner = document.getElementById("missionBanner");
  const touchControls = document.getElementById("touchControls");
  const joystickZone = document.getElementById("joystickZone");
  const titleScreen = document.getElementById("titleScreen");
  const fadeScreen = document.getElementById("fadeScreen");

  const patternCache = {};

  const fireflies = Array.from({ length: 22 }, () => ({
    x: Math.random(),
    y: 0.25 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2
  }));

  const bats = [
    { x: 0.15, y: 0.22, speed: 0.08 },
    { x: 0.72, y: 0.16, speed: 0.11 },
    { x: 0.45, y: 0.30, speed: 0.09 }
  ];

  function drawPixelArtMatrix(matrix, palette, x, y, pixelSize = 2, flipX = false) {
    const rows = matrix.length;
    const cols = matrix[0].length;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (flipX) {
      ctx.translate(cols * pixelSize, 0);
      ctx.scale(-1, 1);
    }
    for (let r = 0; r < rows; r++) {
      const row = matrix[r];
      for (let c = 0; c < cols; c++) {
        const ch = row[c];
        if (ch !== "." && palette[ch]) {
          ctx.fillStyle = palette[ch];
          ctx.fillRect(c * pixelSize, r * pixelSize, pixelSize, pixelSize);
        }
      }
    }
    ctx.restore();
  }

  function createFloorPattern(zoneId, baseColor) {
    const floorImgKey =
      zoneId === "calle" ? "floor_calle" :
      zoneId === "monte" ? "floor_monte" :
      zoneId === "ciber" ? "floor_ciber" : "floor_casa";
    const floorImg = typeof GameAssets !== "undefined" ? GameAssets.get(floorImgKey) : null;
    if (floorImg) {
      return ctx.createPattern(floorImg, "repeat");
    }
    if (patternCache[zoneId]) return patternCache[zoneId];
    const pCanvas = document.createElement("canvas");
    const pCtx = pCanvas.getContext("2d");

    if (zoneId === "calle") {
      pCanvas.width = 32;
      pCanvas.height = 32;
      pCtx.fillStyle = "#4b5563";
      pCtx.fillRect(0, 0, 32, 32);
      pCtx.fillStyle = "#374151";
      pCtx.fillRect(4, 4, 2, 2);
      pCtx.fillRect(18, 12, 2, 2);
      pCtx.fillRect(10, 24, 2, 2);
      pCtx.fillRect(26, 28, 2, 2);
      pCtx.fillStyle = "#6b7280";
      pCtx.fillRect(14, 6, 2, 2);
      pCtx.fillRect(24, 18, 2, 2);
      pCtx.fillStyle = "#9ca3af";
      pCtx.fillRect(0, 30, 32, 2);
    } else if (zoneId === "monte") {
      pCanvas.width = 32;
      pCanvas.height = 32;
      pCtx.fillStyle = "#4ade80";
      pCtx.fillRect(0, 0, 32, 32);
      pCtx.fillStyle = "#22c55e";
      pCtx.fillRect(0, 0, 16, 16);
      pCtx.fillRect(16, 16, 16, 16);
      pCtx.fillStyle = "#15803d";
      pCtx.fillRect(6, 10, 2, 4);
      pCtx.fillRect(10, 8, 2, 6);
      pCtx.fillRect(22, 24, 2, 4);
      pCtx.fillRect(26, 22, 2, 6);
      pCtx.fillStyle = "#fef08a";
      pCtx.fillRect(24, 6, 2, 2);
      pCtx.fillStyle = "#f97316";
      pCtx.fillRect(8, 24, 2, 2);
    } else if (zoneId === "ciber") {
      pCanvas.width = 32;
      pCanvas.height = 32;
      pCtx.fillStyle = "#0f172a";
      pCtx.fillRect(0, 0, 32, 32);
      pCtx.fillStyle = "#1e293b";
      pCtx.fillRect(1, 1, 14, 14);
      pCtx.fillRect(17, 17, 14, 14);
      pCtx.fillStyle = "#334155";
      pCtx.fillRect(17, 1, 14, 14);
      pCtx.fillRect(1, 17, 14, 14);
    } else {
      pCanvas.width = 32;
      pCanvas.height = 32;
      pCtx.fillStyle = baseColor || "#f5deb3";
      pCtx.fillRect(0, 0, 32, 32);
      pCtx.fillStyle = "rgba(146, 64, 14, 0.18)";
      pCtx.fillRect(0, 15, 32, 1);
      pCtx.fillRect(0, 31, 32, 1);
      pCtx.fillRect(15, 0, 1, 15);
      pCtx.fillRect(7, 16, 1, 15);
      pCtx.fillStyle = "rgba(255, 255, 255, 0.25)";
      pCtx.fillRect(2, 2, 10, 1);
      pCtx.fillRect(18, 18, 10, 1);
    }

    const pat = ctx.createPattern(pCanvas, "repeat");
    patternCache[zoneId] = pat;
    return pat;
  }

  function applyJoystickVisibility() {
    const enabled = state.joystickEnabled !== false;
    joystickZone.classList.toggle("hud-hidden", !enabled);
    const btnJoy = document.getElementById("btnToggleJoystickModal");
    if (btnJoy) {
      btnJoy.textContent = enabled ? "Joystick: Activado" : "Joystick: Desactivado";
    }
    if (!enabled) {
      joyVec.x = 0;
      joyVec.y = 0;
      const knob = document.getElementById("joystickKnob");
      if (knob) knob.style.transform = "translate(0px, 0px)";
    }
  }

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx.imageSmoothingEnabled = false;
  }

  function toast(msg) {
    const container = document.getElementById("toastContainer");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  function addItem(item) {
    const found = state.inventory.find((i) => i.id === item.id);
    if (found) {
      found.qty += item.qty || 1;
    } else {
      state.inventory.push({ ...item, qty: item.qty || 1 });
    }
  }

  function removeItem(id, qty = 1) {
    const idx = state.inventory.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    state.inventory[idx].qty -= qty;
    if (state.inventory[idx].qty <= 0) state.inventory.splice(idx, 1);
    return true;
  }

  function consumeBestHealingItem() {
    const idx = state.inventory.findIndex((i) => i.type === "heal" && i.qty > 0);
    if (idx === -1) return null;
    const item = state.inventory[idx];
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + item.heal);
    item.qty -= 1;
    if (item.qty <= 0) state.inventory.splice(idx, 1);
    return item;
  }

  function getMissionText() {
    if (!state.flags.gotKnife) {
      return "1. Ve a la Cocina y recoge el Cuchillo de Cocina.";
    }
    if (!state.flags.boarDefeated) {
      return "2. Ve a El Monte (derecha de La Calle) y derrota al Cochino Bravo.";
    }
    if (!state.flags.gotChuleta) {
      return "3. Ve a la Casa del Tío en La Calle y vence a Tío Bigotón para recuperar la Chuleta.";
    }
    return "¡Chuleta recuperada! Explora, completa encargos o guarda tu partida.";
  }

  function syncHud() {
    const z = MAPS[state.zone];
    document.getElementById("hudZone").textContent = z ? z.name : state.zone;
    const p = state.player;
    const pct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
    document.getElementById("hpFill").style.width = pct + "%";
    document.getElementById("hpText").textContent = `${p.hp}/${p.maxHp}`;
    document.getElementById("defBadge").textContent = `DEF ${p.def}`;
    document.getElementById("atkBadge").textContent = `ATK ${p.atk + (p.knifeEquipped ? 14 : 0)}`;
    document.getElementById("knifeBadge").textContent = `Cuchillo: ${p.hasKnife ? (p.knifeEquipped ? "Equipado" : "Guardado") : "No"}`;
    document.getElementById("missionText").textContent = getMissionText();
    document.getElementById("btnMuteQuick").textContent = AudioEngine.isMuted() ? "Silencio" : "Audio";
    applyJoystickVisibility();
  }

  function saveGame() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    toast("Partida guardada en localStorage.");
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      state = {
        ...defaultState(),
        ...parsed,
        joystickEnabled: parsed.joystickEnabled !== undefined ? parsed.joystickEnabled : true,
        player: { ...defaultState().player, ...parsed.player },
        flags: { ...defaultState().flags, ...parsed.flags }
      };
      return true;
    } catch {
      return false;
    }
  }

  function startSession(isNew) {
    try {
      if (typeof AudioEngine !== "undefined" && AudioEngine.unlock) {
        AudioEngine.unlock();
      }
    } catch (err) {
      console.warn("Audio unlock omitido:", err);
    }
    const prevJoy = state.joystickEnabled;
    if (isNew) {
      state = defaultState();
      state.joystickEnabled = prevJoy;
    } else if (!loadGame()) {
      state = defaultState();
      state.joystickEnabled = prevJoy;
    }
    tapTarget = null;
    titleScreen.classList.add("hidden");
    hudTop.classList.remove("hud-hidden");
    missionBanner.classList.remove("hud-hidden");
    touchControls.classList.remove("hud-hidden");
    mode = "play";
    syncHud();
    AudioEngine.setMode(MAPS[state.zone].music);
    toast(`Entraste a ${MAPS[state.zone].name}`);
  }

  function isPointBlocked(zoneObj, px, py, pw, ph) {
    const box = { x: px, y: py, w: pw, h: ph };
    return zoneObj.walls.some((w) => rectsOverlap(box, w));
  }

  function findFreeSpawn(zoneObj, tx, ty, pw, ph) {
    if (!isPointBlocked(zoneObj, tx, ty, pw, ph)) return { x: tx, y: ty };
    const offsets = [
      [0, 24], [0, 38], [-38, 24], [38, 24], [-38, 0], [38, 0], [0, -24], [0, 56]
    ];
    for (const [ox, oy] of offsets) {
      const nx = Math.max(0, Math.min(zoneObj.width - pw, tx + ox));
      const ny = Math.max(0, Math.min(zoneObj.height - ph, ty + oy));
      if (!isPointBlocked(zoneObj, nx, ny, pw, ph)) {
        return { x: nx, y: ny };
      }
    }
    return {
      x: Math.max(20, Math.min(zoneObj.width - pw - 20, tx)),
      y: Math.max(80, Math.min(zoneObj.height - ph - 20, ty + 28))
    };
  }

  function transitionZone(targetZone, tx, ty) {
    const nextMap = MAPS[targetZone];
    if (!nextMap) return;
    tapTarget = null;
    mode = "dialogue";
    fadeScreen.classList.add("active");
    setTimeout(() => {
      const safePos = findFreeSpawn(nextMap, tx, ty, state.player.w, state.player.h);
      state.zone = targetZone;
      state.player.x = safePos.x;
      state.player.y = safePos.y;
      camera.x = Math.max(0, safePos.x - canvas.width * 0.4);
      camera.y = Math.max(0, safePos.y - canvas.height * 0.35);
      syncHud();
      const nextMusic =
        targetZone === "casa_tio" && !state.flags.gotChuleta
          ? "tension"
          : nextMap.music;
      AudioEngine.setMode(nextMusic);
      fadeScreen.classList.remove("active");
      mode = "play";
      toast(nextMap.name);
    }, 240);
  }

  function showDialogue(lines, cb) {
    tapTarget = null;
    dialogueQueue = [...lines];
    onDialogueDone = cb || null;
    mode = "dialogue";
    const box = document.getElementById("dialogueBox");
    box.classList.remove("hidden");
    advanceDialogue();
  }

  function advanceDialogue() {
    if (dialogueQueue.length === 0) {
      document.getElementById("dialogueBox").classList.add("hidden");
      mode = "play";
      if (typeof onDialogueDone === "function") {
        const fn = onDialogueDone;
        onDialogueDone = null;
        fn();
      }
      return;
    }
    const line = dialogueQueue.shift();
    document.getElementById("dialogueSpeaker").textContent = line.speaker;
    document.getElementById("dialogueText").textContent = line.text;
    AudioEngine.sfx("talk");
  }

  function toggleKnife() {
    if (!state.player.hasKnife) {
      toast("Aún no tienes el Cuchillo de Cocina.");
      return;
    }
    state.player.knifeEquipped = !state.player.knifeEquipped;
    AudioEngine.sfx("pickup");
    syncHud();
    toast(state.player.knifeEquipped ? "Cuchillo equipado (+ATK)." : "Cuchillo guardado.");
  }

  function openBag() {
    const list = document.getElementById("bagList");
    list.innerHTML = "";
    if (state.inventory.length === 0) {
      list.innerHTML = "<div class='bag-item'>La mochila está vacía.</div>";
    } else {
      state.inventory.forEach((item) => {
        const row = document.createElement("div");
        row.className = "bag-item";
        const desc = item.heal ? `+${item.heal} HP` : item.def ? `+${item.def} DEF` : "Objeto";
        row.innerHTML = `<div><strong>${item.name}</strong> (x${item.qty})<br><small>${desc}</small></div>`;
        if (item.type === "heal" || item.type === "armor") {
          const btn = document.createElement("button");
          btn.className = "mini-btn";
          btn.textContent = item.type === "heal" ? "Usar" : "Equipar";
          btn.addEventListener("click", () => {
            if (item.type === "heal") {
              state.player.hp = Math.min(state.player.maxHp, state.player.hp + item.heal);
              removeItem(item.id, 1);
              AudioEngine.sfx("heal");
              toast(`Recuperaste ${item.heal} HP.`);
            } else if (item.type === "armor" && !item.used) {
              state.player.def += item.def;
              item.used = true;
              removeItem(item.id, 1);
              AudioEngine.sfx("pickup");
              toast(`Defensa aumentada +${item.def}.`);
            }
            syncHud();
            openBag();
          });
          row.appendChild(btn);
        }
        list.appendChild(row);
      });
    }
    document.getElementById("bagModal").classList.remove("hidden");
  }

  function handleInteract(obj) {
    if (obj.id === "cuchillo_cocina" && !state.flags.gotKnife) {
      state.flags.gotKnife = true;
      state.player.hasKnife = true;
      state.player.knifeEquipped = true;
      addItem({ id: "cuchillo_cocina", name: "Cuchillo de Cocina", type: "weapon", qty: 1 });
      AudioEngine.sfx("pickup");
      syncHud();
      showDialogue([
        { speaker: "Veneko", text: "Listo, agarré el Cuchillo de Cocina y lo equipé. Ahora a El Monte por ese Cochino Bravo." }
      ]);
      return;
    }

    if (obj.id === "empanadera") {
      if (!state.flags.empanadaGiven) {
        state.flags.empanadaGiven = true;
        addItem({ id: "empanada_caliente", name: "Empanada Caliente", type: "quest", qty: 1 });
        AudioEngine.sfx("pickup");
        showDialogue([
          { speaker: "Empanadera", text: "¡Oye Veneko! Llévale esta Empanada Caliente al Jugador de Cartas en la mesa." }
        ]);
      } else {
        showDialogue([
          { speaker: "Empanadera", text: "El jugador de cartas está en la mesa cerca del centro de la calle." }
        ]);
      }
      return;
    }

    if (obj.id === "jugador_cartas") {
      if (state.flags.empanadaGiven && !state.flags.gotPancito && removeItem("empanada_caliente", 1)) {
        state.flags.gotPancito = true;
        addItem({ id: "pancito_dulce", name: "Pancito Dulce", type: "heal", heal: 30, qty: 1 });
        AudioEngine.sfx("pickup");
        showDialogue([
          { speaker: "Jugador de Cartas", text: "¡Qué buena empanada! Toma este Pancito Dulce (+30 HP) para el camino." }
        ]);
      } else {
        showDialogue([
          { speaker: "Jugador de Cartas", text: "Aquí barajando y esperando que salga escalera." }
        ]);
      }
      return;
    }

    if (obj.id === "vendedor") {
      if (!state.flags.gotStreetCombo) {
        state.flags.gotStreetCombo = true;
        addItem({ id: "mcflurry", name: "McFlurry", type: "heal", heal: 35, qty: 1 });
        addItem({ id: "chaleco_antibalas", name: "Chaleco Antibalas", type: "armor", def: 10, qty: 1 });
        AudioEngine.sfx("pickup");
        showDialogue([
          { speaker: "Vendedor", text: "Toma tu McFlurry (+35 HP) y este Chaleco Antibalas (+10 DEF en tu mochila). ¡Cuídate!" }
        ]);
      } else {
        showDialogue([
          { speaker: "Vendedor", text: "Ya te di el McFlurry y el chaleco, ¡pásala fino!" }
        ]);
      }
      return;
    }

    if (obj.id === "pc_gamer_gt") {
      document.getElementById("pcPirateModal").classList.remove("hidden");
      document.getElementById("pirateBar").style.width = "0%";
      document.getElementById("pirateStatus").textContent = "GT Venezuela — Edición Pirata listo para ejecutar.";
      return;
    }

    if (obj.id === "cd_pirata" && !obj.hidden && !state.flags.gotPirateCd) {
      state.flags.gotPirateCd = true;
      obj.hidden = true;
      addItem({ id: "cd_gt_pirata", name: "CD Copia GT Venezuela", type: "quest", qty: 1 });
      AudioEngine.sfx("pickup");
      showDialogue([
        { speaker: "Veneko", text: "Recogí el CD Copia GT Venezuela del suelo antes de que me caiga el encargado." }
      ]);
      return;
    }

    if (obj.id === "cochino_bravo" && !state.flags.boarDefeated) {
      CombatSystem.start({ name: "Cochino Bravo", hp: 65, atk: 15, color: "#f43f5e" }, (res) => {
        if (res === "victory") {
          state.flags.boarDefeated = true;
          state.flags.uncleStoleChuleta = true;
          const ladron = MAPS.monte.interactables.find((i) => i.id === "tio_ladron");
          if (ladron) ladron.hidden = false;
          AudioEngine.setMode("panic");
          syncHud();
          showDialogue([
            { speaker: "Tío Bigotón", text: "¡Ja! ¡Gracias por cocinar la chuleta, me la llevo pa' mi casa!" }
          ], () => {
            if (ladron) ladron.hidden = true;
            AudioEngine.setMode("monte");
            toast("¡Tío Bigotón huyó con la chuleta hacia la Casa del Tío!");
          });
        } else {
          AudioEngine.setMode("monte");
        }
      });
      return;
    }

    if (obj.id === "tio_bigoton_boss" && !state.flags.gotChuleta) {
      CombatSystem.start({ name: "Tío Bigotón", hp: 85, atk: 18, color: "#dc2626" }, (res) => {
        if (res === "victory") {
          state.flags.gotChuleta = true;
          addItem({ id: "chuleta", name: "Chuleta", type: "heal", heal: 50, qty: 1 });
          AudioEngine.sfx("pickup");
          AudioEngine.setMode("casa");
          syncHud();
          showDialogue([
            { speaker: "Veneko", text: "¡Recuperé la Chuleta! Ya está guardada en la mochila." }
          ]);
        } else {
          AudioEngine.setMode("tension");
        }
      });
      return;
    }

    const linesById = {
      tv_sala: [{ speaker: "Televisor", text: "En la pantalla repiten una novela y un comercial de refresco." }],
      mama: [{ speaker: "Mamá", text: "No salgas sin revisar bien la cocina y ten cuidado en la calle." }],
      lavamanos: [{ speaker: "Lavamanos", text: "Agua fresca para refrescarse la cara." }],
      peinadora: [{ speaker: "Peinadora", text: "Perfumes y peines ordenados en el espejo." }],
      escritorio_veneko: [{ speaker: "Escritorio", text: "Cuadernos, controles y notas de GT Venezuela." }],
      puesto_empanadas: [{ speaker: "Puesto de Empanadas", text: "Empanadas recién hechas humeando." }],
      vecino_esquina: [{ speaker: "Vecino", text: "A la derecha queda El Monte y más allá la Casa del Tío." }],
      encargado_ciber: [{ speaker: "Encargado del Ciber", text: "¡Cuidado con los parches piratas en esa PC!" }]
    };

    showDialogue(linesById[obj.id] || [{ speaker: obj.name, text: "Todo en orden por aquí." }]);
  }

  function triggerAction() {
    if (mode === "dialogue") {
      advanceDialogue();
      return;
    }
    if (mode !== "play") return;
    const z = MAPS[state.zone];
    const p = state.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;

    for (const obj of z.interactables) {
      if (obj.hidden) continue;
      const ox = obj.x + obj.w / 2;
      const oy = obj.y + obj.h / 2;
      if (Math.hypot(cx - ox, cy - oy) < 70) {
        handleInteract(obj);
        return;
      }
    }
    toast("Nada cerca para interactuar.");
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function update(dt) {
    titleTime += dt;
    if (mode === "title") {
      bats.forEach((b) => {
        b.x += b.speed * dt;
        if (b.x > 1.1) b.x = -0.1;
      });
      return;
    }
    if (mode !== "play") { playerMoving = false; return; }

    const z = MAPS[state.zone];
    const p = state.player;
    let mx = joyVec.x;
    let my = joyVec.y;
    if (keys["ArrowLeft"] || keys["KeyA"]) mx -= 1;
    if (keys["ArrowRight"] || keys["KeyD"]) mx += 1;
    if (keys["ArrowUp"] || keys["KeyW"]) my -= 1;
    if (keys["ArrowDown"] || keys["KeyS"]) my += 1;

    const hasManualInput = Math.hypot(mx, my) > 0.05;
    if (hasManualInput) {
      tapTarget = null;
    } else if (tapTarget) {
      const pcx = p.x + p.w / 2;
      const pcy = p.y + p.h / 2;
      const dx = tapTarget.x - pcx;
      const dy = tapTarget.y - pcy;
      const dist = Math.hypot(dx, dy);
      if (dist > 7) {
        mx = dx / dist;
        my = dy / dist;
      } else {
        tapTarget = null;
      }
    }

    const mag = Math.hypot(mx, my);
    playerMoving = mag > 0.08;
    if (playerMoving) {
      const oldPlayerX = p.x;
      const oldPlayerY = p.y;
      playerWalkTime += dt * 10.5;
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      if (Math.abs(nx) > Math.abs(ny)) {
        p.dir = nx > 0 ? "right" : "left";
      } else {
        p.dir = ny > 0 ? "down" : "up";
      }
      const speed = 195;
      const nextX = Math.max(0, Math.min(z.width - p.w, p.x + nx * speed * dt));
      const nextY = Math.max(0, Math.min(z.height - p.h, p.y + ny * speed * dt));

      const testX = { x: nextX, y: p.y, w: p.w, h: p.h };
      const blockedX = z.walls.some((w) => rectsOverlap(testX, w));
      if (!blockedX) {
        p.x = nextX;
      } else if (tapTarget) {
        tapTarget = null;
      }

      const testY = { x: p.x, y: nextY, w: p.w, h: p.h };
      const blockedY = z.walls.some((w) => rectsOverlap(testY, w));
      if (!blockedY) {
        p.y = nextY;
      } else if (tapTarget) {
        tapTarget = null;
      }
      playerMoving = Math.hypot(p.x - oldPlayerX, p.y - oldPlayerY) > 0.1;

      for (const portal of z.portals) {
        if (rectsOverlap({ x: p.x, y: p.y, w: p.w, h: p.h }, portal)) {
          transitionZone(portal.target, portal.tx, portal.ty);
          break;
        }
      }
    }

    const hudEl = document.getElementById("hudTop");
    const missionEl = document.getElementById("missionBanner");
    const hudH = (hudEl && !hudEl.classList.contains("hud-hidden")) ? hudEl.offsetHeight : 0;
    const missionH = (missionEl && !missionEl.classList.contains("hud-hidden")) ? missionEl.offsetHeight : 0;
    const topOffset = Math.max(44, hudH + missionH + 10);
    const bottomOffset = 132;
    const viewW = canvas.width;
    const viewH = Math.max(160, canvas.height - topOffset - bottomOffset);
    const targetX = p.x + p.w / 2 - viewW / 2;
    const targetY = p.y + p.h / 2 - (topOffset + viewH / 2);
    const maxCamX = Math.max(0, z.width - viewW);
    const maxCamY = Math.max(0, z.height - viewH);
    const clampedX = Math.max(0, Math.min(maxCamX, targetX));
    const clampedY = Math.max(-topOffset * 0.65, Math.min(maxCamY, targetY));
    const cameraEase = 1 - Math.pow(0.001, dt);
    camera.x += (clampedX - camera.x) * cameraEase;
    camera.y += (clampedY - camera.y) * cameraEase;
  }

  function drawTitleLandscape() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#1d4ed8");
    sky.addColorStop(0.55, "#38bdf8");
    sky.addColorStop(1, "#bbf7d0");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.18, Math.min(w, h) * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#334155";
    ctx.fillRect(w * 0.16, h * 0.32, w * 0.56, h * 0.30);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(w * 0.12, h * 0.42, w * 0.08, h * 0.20);
    ctx.fillRect(w * 0.68, h * 0.40, w * 0.10, h * 0.22);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(w * 0.16, h * 0.30, w * 0.56, 10);

    const fallW = Math.max(14, Math.round(w * 0.032));
    const fallX = Math.round(w * 0.44);
    const fallTop = Math.round(h * 0.32);
    const fallBot = Math.round(h * 0.74);
    ctx.fillStyle = "#bae6fd";
    ctx.fillRect(fallX, fallTop, fallW, fallBot - fallTop);

    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 10; i++) {
      const offset = Math.round((titleTime * 150 + i * 24) % (fallBot - fallTop));
      ctx.fillRect(fallX + 2, fallTop + offset, fallW - 4, 8);
    }

    ctx.fillStyle = "#15803d";
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    ctx.fillStyle = "#166534";
    for (let tx = 0; tx < w; tx += 36) {
      ctx.fillRect(tx, h * 0.60 + (tx % 2) * 6, 28, 16);
    }

    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2.5;
    bats.forEach((b, idx) => {
      const bx = Math.round(b.x * w);
      const by = Math.round((b.y + Math.sin(titleTime * 4 + idx) * 0.015) * h);
      const wing = Math.round(Math.sin(titleTime * 16 + idx) * 5);
      ctx.fillStyle = "#111827";
      ctx.fillRect(bx - 8, by + wing, 6, 3);
      ctx.fillRect(bx - 2, by, 4, 4);
      ctx.fillRect(bx + 2, by + wing, 6, 3);
    });

    fireflies.forEach((f, i) => {
      const alpha = 0.4 + 0.6 * Math.abs(Math.sin(titleTime * 2.5 + f.phase));
      ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
      ctx.fillRect(
        Math.round((f.x + Math.sin(titleTime + i) * 0.02) * w),
        Math.round((f.y + Math.cos(titleTime * 1.3 + i) * 0.02) * h),
        4,
        4
      );
    });
  }

  const KNIFE_MATRIX = [
    "............OO..",
    "...........OSSO.",
    "..........OSSO..",
    ".........OSSO...",
    "........OSSO....",
    ".......OSSO.....",
    "......OSSO......",
    ".....OSSO.......",
    "....OGGO........",
    "...OMMO.........",
    "..OMRMO.........",
    ".OMMO...........",
    ".OMRMO..........",
    "..OOO..........."
  ];

  const KNIFE_PALETTE = {
    O: "#111827",
    S: "#f8fafc",
    G: "#94a3b8",
    M: "#78350f",
    R: "#fbbf24"
  };

  function drawPixelKnife(x, y, pixelSize = 2, flipX = false) {
    drawPixelArtMatrix(KNIFE_MATRIX, KNIFE_PALETTE, x, y, pixelSize, flipX);
  }

  function drawTexturedWall(wObj) {
    ctx.save();
    const x = Math.round(wObj.x);
    const y = Math.round(wObj.y);
    const w = Math.round(wObj.w);
    const h = Math.round(wObj.h);
    const label = wObj.label;

    const wallAssetMap = {
      "Sofá": "sofa",
      "Mesa": "mesa",
      "Mesa Cartas": "mesa",
      "Mesa Tío": "mesa",
      "Mesón": "meson",
      "Cama": "cama",
      "PC Gamer GT": "pc_gamer",
      "Piedra": "piedra"
    };
    if (label && wallAssetMap[label] && typeof GameAssets !== "undefined") {
      if (GameAssets.draw(ctx, wallAssetMap[label], x, y, w, h, false)) {
        ctx.restore();
        return;
      }
    }

    if (!label && h <= 65 && w >= 400) {
      ctx.fillStyle = wObj.color || "#92400e";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = "#111827";
      ctx.fillRect(x, y + h - 4, w, 4);
      for (let bx = x + 8; bx < x + w - 16; bx += 32) {
        ctx.fillStyle = "rgba(17, 24, 39, 0.25)";
        ctx.fillRect(bx, y + 16, 26, 2);
        ctx.fillRect(bx + 12, y + 36, 26, 2);
      }
      ctx.restore();
      return;
    }

    if (label === "Sofá") {
      ctx.fillStyle = "rgba(17,24,39,0.22)";
      ctx.fillRect(x + 2, y + h, w - 4, 4);
      ctx.fillStyle = "#111827";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#9a3412";
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.fillStyle = "#ea580c";
      const half = Math.floor((w - 22) / 2);
      ctx.fillRect(x + 9, y + 10, half, h - 16);
      ctx.fillRect(x + 13 + half, y + 10, half, h - 16);
      ctx.fillStyle = "#fdba74";
      ctx.fillRect(x + 11, y + 12, half - 4, 3);
      ctx.fillRect(x + 15 + half, y + 12, half - 4, 3);
      ctx.restore();
      return;
    }

    if (label === "Mesa" || label === "Mesa Cartas" || label === "Mesa Tío" || label === "Mesón") {
      ctx.fillStyle = "rgba(17,24,39,0.25)";
      ctx.fillRect(x + 4, y + h + 2, w - 8, 5);
      ctx.fillStyle = "#111827";
      ctx.fillRect(x + 6, y + h - 2, 10, 8);
      ctx.fillRect(x + w - 16, y + h - 2, 10, 8);
      ctx.fillStyle = "#451a03";
      ctx.fillRect(x + 8, y + h - 2, 6, 6);
      ctx.fillRect(x + w - 14, y + h - 2, 6, 6);
      ctx.fillStyle = "#111827";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#92400e";
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.fillStyle = label === "Mesón" ? "#d97706" : "#b45309";
      ctx.fillRect(x + 4, y + 4, w - 8, h - 12);
      ctx.fillStyle = "#fde68a";
      ctx.fillRect(x + 8, y + 6, w - 16, 2);
      ctx.fillStyle = "rgba(69, 26, 3, 0.35)";
      ctx.fillRect(x + 14, y + 14, Math.max(16, w * 0.35), 2);
      ctx.fillRect(x + w * 0.45, y + 22, Math.max(16, w * 0.35), 2);
      ctx.restore();
      return;
    }

    if (label === "Cama") {
      ctx.fillStyle = "#111827";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#78350f";
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + 8, y + 6, w - 16, 12);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(x + 8, y + 15, w - 16, 3);
      ctx.fillStyle = wObj.color || "#db2777";
      ctx.fillRect(x + 6, y + 20, w - 12, h - 26);
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillRect(x + 6, y + 20, w - 12, 4);
      ctx.restore();
      return;
    }

    if (label === "PC Gamer GT") {
      ctx.fillStyle = "#111827";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      ctx.fillStyle = "#0284c7";
      ctx.fillRect(x + 16, y + 6, w - 32, h - 18);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(x + 20, y + 9, 14, 4);
      ctx.fillStyle = "#64748b";
      ctx.fillRect(x + 24, y + h - 9, w - 48, 5);
      ctx.restore();
      return;
    }

    if (label === "Piedra") {
      ctx.fillStyle = "rgba(17,24,39,0.25)";
      ctx.fillRect(x + 6, y + h - 4, w - 12, 6);
      ctx.fillStyle = "#111827";
      ctx.fillRect(x + 8, y + 4, w - 16, h - 8);
      ctx.fillRect(x + 4, y + 10, w - 8, h - 20);
      ctx.fillStyle = "#64748b";
      ctx.fillRect(x + 10, y + 6, w - 20, h - 12);
      ctx.fillRect(x + 6, y + 12, w - 12, h - 24);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(x + 12, y + 8, w - 28, 6);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(x + 14, y + 10, 10, 3);
      ctx.restore();
      return;
    }

    ctx.fillStyle = "#111827";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = wObj.color;
    ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
    ctx.fillStyle = "rgba(17, 24, 39, 0.32)";
    ctx.fillRect(x + 3, y + 3, w - 6, 16);
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fillRect(x + 3, y + 19, w - 6, 3);
    ctx.fillStyle = "#111827";
    ctx.fillRect(x + 14, y + 28, 28, 24);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(x + 16, y + 30, 24, 20);
    ctx.fillStyle = "#bae6fd";
    ctx.fillRect(x + 18, y + 32, 6, 10);

    if (w >= 140) {
      ctx.fillStyle = "#111827";
      ctx.fillRect(x + w - 42, y + 28, 28, 24);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(x + w - 40, y + 30, 24, 20);
      ctx.fillStyle = "#bae6fd";
      ctx.fillRect(x + w - 38, y + 32, 6, 10);
    }

    if (label) {
      ctx.fillStyle = "#fffbeb";
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 3;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.strokeText(label, x + w / 2, y + h - 8);
      ctx.fillText(label, x + w / 2, y + h - 8);
    }
    ctx.restore();
  }

  const HUMAN_MATRIX = [
    "....OOOOOOOO....",
    "...OHHHHHHHHO...",
    "..OHHHHHHHHHHO..",
    "..OHHSSSSSSHHO..",
    "..OSSEESSESSSO..",
    "..OSSSSSSSSSSO..",
    "...OSSSSSSSSO...",
    "....OOOOOOOO....",
    "..OOTTTTTTTTOO..",
    ".OOTTTTTTTTTTOO.",
    ".OSTTTTTTTTTTSO.",
    ".OSTTTTTTTTTTSO.",
    "..OOTTTTTTTTOO..",
    "...OOPPPPPPOO...",
    "...OPP....PPO...",
    "...OPP....PPO...",
    "..OBBO....OBBO..",
    "..OOOO....OOOO.."
  ];

  const HUMAN_BACK_MATRIX = [
    "....OOOOOOOO....",
    "...OHHHHHHHHO...",
    "..OHHHHHHHHHHO..",
    "..OHHHHHHHHHHO..",
    "..OHHHHHHHHHHO..",
    "..OHHHHHHHHHHO..",
    "...OHHHHHHHHO...",
    "....OOOOOOOO....",
    "..OOTTTTTTTTOO..",
    ".OOTTTTTTTTTTOO.",
    ".OSTTTTTTTTTTSO.",
    ".OSTTTTTTTTTTSO.",
    "..OOTTTTTTTTOO..",
    "...OOPPPPPPOO...",
    "...OPP....PPO...",
    "...OPP....PPO...",
    "..OBBO....OBBO..",
    "..OOOO....OOOO.."
  ];

  const BOAR_MATRIX = [
    "......OOOOOO........",
    "....OORRRRRROO......",
    "..OORRRRRRRRRROO....",
    ".OPPRRRRRRRRRRRRO...",
    "OPPPORRRRRRRRRRRRO..",
    "OPPPORRRRRRRRRRRROO.",
    ".OWWOORRRRRRRRRRROO.",
    "..OO..OORRRRRRROOO..",
    "......OOR....ROO....",
    "......OO......OO...."
  ];


  // Personaje articulado: brazos y piernas independientes para evitar el efecto de deslizamiento.
  function drawHeroSprite(x, y, w, h, dir, moving, phase, knifeEquipped) {
    const cx = x + w / 2;
    const ground = y + h - 1;
    const stride = moving ? Math.sin(phase) : 0;
    const bounce = moving ? Math.abs(Math.cos(phase * 2)) * 1.7 : Math.sin(titleTime * 2.2) * 0.7;
    const side = dir === "left" ? -1 : 1;
    const back = dir === "up";
    const front = dir === "down";
    const bodyY = ground - 39 - bounce;
    const legSwing = stride * 0.52;
    ctx.save();
    ctx.translate(Math.round(cx), 0);
    // Sombra de contacto.
    ctx.fillStyle = "rgba(8,15,28,.28)";
    ctx.beginPath(); ctx.ellipse(0, ground - 1, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
    // Piernas articuladas y zapatos.
    const leg = (offset, angle) => {
      ctx.save(); ctx.translate(offset, bodyY + 24);
      ctx.rotate(angle);
      ctx.fillStyle = "#183b70"; ctx.beginPath(); ctx.roundRect(-4.2, 0, 8.4, 13, 3); ctx.fill();
      ctx.fillStyle = "#10294f"; ctx.beginPath(); ctx.roundRect(-4.5, 9, 9, 6, 2.5); ctx.fill();
      ctx.fillStyle = "#f8fafc"; ctx.fillRect(-3, 10, 6, 1.5);
      ctx.restore();
    };
    leg(-4.5, moving ? legSwing : 0);
    leg(4.5, moving ? -legSwing : 0);
    // Mochila/camiseta y torso.
    ctx.fillStyle = "#b7791f"; ctx.beginPath(); ctx.roundRect(-10, bodyY + 8, 20, 21, 5); ctx.fill();
    const shirt = ctx.createLinearGradient(-9, bodyY + 8, 9, bodyY + 28);
    shirt.addColorStop(0, "#ffe66b"); shirt.addColorStop(1, "#e7a916");
    ctx.fillStyle = shirt; ctx.beginPath(); ctx.roundRect(-9, bodyY + 7, 18, 21, 5); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.32)"; ctx.fillRect(-5, bodyY + 10, 3, 12);
    // Brazos con balanceo contrario a las piernas.
    const arm = (offset, angle) => {
      ctx.save(); ctx.translate(offset, bodyY + 12); ctx.rotate(angle);
      ctx.fillStyle = "#b7791f"; ctx.beginPath(); ctx.roundRect(-3.2, 0, 6.4, 14, 3); ctx.fill();
      ctx.fillStyle = "#d99a65"; ctx.beginPath(); ctx.arc(0, 14, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };
    arm(-10, moving ? -legSwing * .8 : -.08);
    arm(10, moving ? legSwing * .8 : .08);
    // Cabeza, cabello y rasgos según orientación.
    ctx.fillStyle = "#8a4b2b"; ctx.beginPath(); ctx.arc(0, bodyY + 3, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d99a65"; ctx.beginPath(); ctx.arc(0, bodyY + 4, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#202938";
    ctx.beginPath(); ctx.arc(0, bodyY + 1, 8.8, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-8, bodyY + 0, 16, 3);
    if (!back) {
      ctx.fillStyle = "#202938";
      if (dir === "left" || dir === "right") {
        ctx.fillRect(side * 3, bodyY + 4, 1.8, 2.2);
      } else {
        ctx.fillRect(-4, bodyY + 4, 1.8, 2); ctx.fillRect(2.5, bodyY + 4, 1.8, 2);
        ctx.fillStyle = "#8b3d36"; ctx.fillRect(-1, bodyY + 8, 2, 1);
      }
    }
    // Pañuelo pequeño para darle identidad visual.
    ctx.fillStyle = "#dc453e"; ctx.beginPath(); ctx.moveTo(-5, bodyY + 10); ctx.lineTo(5, bodyY + 10); ctx.lineTo(0, bodyY + 15); ctx.closePath(); ctx.fill();
    if (knifeEquipped) {
      ctx.save(); ctx.translate(side * 12, bodyY + 19); ctx.rotate(side * -.55);
      ctx.fillStyle = "#6b4427"; ctx.fillRect(-1.5, 0, 3, 7);
      ctx.fillStyle = "#dbeafe"; ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(1, 0); ctx.lineTo(0, -12); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCharacterSprite(x, y, w, h, opts) {
    const px = Math.round(x);
    const py = Math.round(y);
    const bob = Math.round(Math.sin(titleTime * 7 + (opts.seed || 0)) * 1.5);

    ctx.save();
    ctx.fillStyle = "rgba(17, 24, 39, 0.25)";
    ctx.beginPath();
    ctx.ellipse(px + w / 2, py + h - 1, w * 0.42, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (typeof GameAssets !== "undefined") {
      const flip = opts.dir === "left";
      if (opts.isPlayer) {
        drawHeroSprite(px, py, w, h, opts.dir || "down", playerMoving, playerWalkTime, opts.hasKnifeEquipped);
        ctx.restore();
        return;
      } else if (opts.objId) {
        const idToAsset = {
          cuchillo_cocina: state.flags.gotKnife ? null : "cuchillo",
          tv_sala: "tv",
          lavamanos: "lavamanos",
          peinadora: "peinadora",
          escritorio_veneko: "escritorio",
          puesto_empanadas: "puesto_empanadas",
          cd_pirata: "cd_pirata",
          mama: "mama",
          empanadera: "empanadera",
          vendedor: "vendedor",
          jugador_cartas: "jugador_cartas",
          vecino_esquina: "vecino_esquina",
          encargado_ciber: "encargado_ciber",
          cochino_bravo: "cochino_bravo",
          tio_bigoton_boss: "tio_bigoton",
          tio_ladron: "tio_bigoton"
        };
        if (opts.objId === "cuchillo_cocina" && state.flags.gotKnife) {
          ctx.restore();
          return;
        }
        const assetKey = idToAsset[opts.objId];
        if (assetKey) {
          const isNpcOrBoar = opts.kind === "person" || opts.kind === "boar";
          const isPuesto = opts.objId === "puesto_empanadas";
          const isKnife = opts.objId === "cuchillo_cocina";
          const scaleW = isNpcOrBoar ? 2.15 : (isPuesto ? 1.85 : (isKnife ? 1.55 : 1.45));
          const scaleH = isNpcOrBoar ? 2.25 : (isPuesto ? 1.85 : (isKnife ? 1.55 : 1.45));
          const drawW = Math.round(w * scaleW);
          const drawH = Math.round(h * scaleH);
          const drawX = Math.round(px + w / 2 - drawW / 2);
          const drawY = Math.round(py + h - drawH + (isNpcOrBoar ? bob : 0));
          if (GameAssets.draw(ctx, assetKey, drawX, drawY, drawW, drawH, flip)) {
            ctx.restore();
            return;
          }
        }
      }
    }

    if (opts.kind === "boar") {
      const boarPalette = {
        O: "#111827",
        R: "#e11d48",
        P: "#fda4af",
        W: "#ffffff"
      };
      drawPixelArtMatrix(BOAR_MATRIX, boarPalette, px - 2, py + 8 + bob, 2.4, false);
      ctx.restore();
      return;
    }

    if (opts.kind === "object") {
      if (opts.objId === "cuchillo_cocina") {
        if (!state.flags.gotKnife) {
          drawPixelKnife(px + 2, py + 12 + bob, 2, false);
        }
        ctx.restore();
        return;
      }

      if (opts.objId === "tv_sala") {
        ctx.fillStyle = "#111827";
        ctx.fillRect(px, py, w, h);
        ctx.fillStyle = "#374151";
        ctx.fillRect(px + 2, py + 2, w - 4, h - 4);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(px + 5, py + 5, w - 14, h - 10);
        ctx.fillStyle = "#bae6fd";
        ctx.fillRect(px + 7, py + 7, 10, 4);
        ctx.restore();
        return;
      }

      if (opts.objId === "lavamanos") {
        ctx.fillStyle = "#111827";
        ctx.fillRect(px + 4, py + 4, w - 8, h - 6);
        ctx.fillStyle = "#e0f2fe";
        ctx.fillRect(px + 6, py + 6, w - 12, h - 10);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(px + 10, py + 10, w - 20, h - 16);
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(px + w / 2 - 2, py, 4, 8);
        ctx.restore();
        return;
      }

      if (opts.objId === "peinadora" || opts.objId === "escritorio_veneko") {
        ctx.fillStyle = "#111827";
        ctx.fillRect(px, py + 4, w, h - 4);
        ctx.fillStyle = "#92400e";
        ctx.fillRect(px + 2, py + 6, w - 4, h - 8);
        ctx.fillStyle = opts.objId === "peinadora" ? "#f472b6" : "#38bdf8";
        ctx.fillRect(px + 8, py + 9, w - 16, 10);
        ctx.restore();
        return;
      }

      if (opts.objId === "puesto_empanadas") {
        ctx.fillStyle = "#111827";
        ctx.fillRect(px, py + 2, w, h - 2);
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(px + 2, py + 10, w - 4, h - 12);
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(px + 2, py + 4, w - 4, 6);
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(px + 10, py + 16, 8, 6);
        ctx.fillRect(px + 26, py + 16, 8, 6);
        ctx.fillRect(px + 42, py + 16, 8, 6);
        ctx.restore();
        return;
      }

      if (opts.objId === "cd_pirata") {
        ctx.fillStyle = "#111827";
        ctx.fillRect(px + 6, py + 4 + bob, 16, 16);
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(px + 8, py + 6 + bob, 12, 12);
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(px + 12, py + 10 + bob, 4, 4);
        ctx.restore();
        return;
      }

      ctx.fillStyle = "#111827";
      ctx.fillRect(px, py, w, h);
      ctx.fillStyle = opts.color || "#f59e0b";
      ctx.fillRect(px + 2, py + 2, w - 4, h - 4);
      ctx.restore();
      return;
    }

    const palette = {
      O: "#111827",
      H: opts.hairColor || "#1e293b",
      S: "#fde68a",
      E: "#111827",
      T: opts.shirtColor || "#facc15",
      P: opts.pantsColor || "#1d4ed8",
      B: "#334155"
    };

    const matrix = opts.dir === "up" ? HUMAN_BACK_MATRIX : HUMAN_MATRIX;
    const flip = opts.dir === "left";
    drawPixelArtMatrix(matrix, palette, px, py + bob, 2, flip);

    if (opts.mustache && opts.dir !== "up") {
      ctx.fillStyle = "#111827";
      ctx.fillRect(px + 10, py + 12 + bob, 12, 3);
    }

    if (opts.hasKnifeEquipped) {
      const knifeX = opts.dir === "left" ? px - 18 : px + w - 4;
      const knifeY = py + 4 + bob;
      drawPixelKnife(knifeX, knifeY, 1.45, opts.dir === "left");
    }

    ctx.restore();
  }

  function getSpriteStyle(obj) {
    if (obj.id === "cochino_bravo" || obj.id === "cochino") {
      return { kind: "boar", objId: obj.id, color: "#f43f5e", seed: 1 };
    }
    if (obj.id === "mama" || obj.id === "empanadera") {
      return { kind: "person", objId: obj.id, shirtColor: "#ec4899", pantsColor: "#7c3aed", hairColor: "#451a03", dir: "down", seed: 2 };
    }
    if (obj.id === "tio_bigoton_boss" || obj.id === "tio_ladron") {
      return { kind: "person", objId: obj.id, shirtColor: "#dc2626", pantsColor: "#1f2937", hairColor: "#374151", mustache: true, dir: "left", seed: 3 };
    }
    if (obj.id === "vendedor" || obj.id === "jugador_cartas" || obj.id === "vecino_esquina" || obj.id === "encargado_ciber") {
      return { kind: "person", objId: obj.id, shirtColor: obj.color || "#059669", pantsColor: "#1e293b", hairColor: "#111827", dir: "down", seed: 4 };
    }
    return { kind: "object", objId: obj.id, color: obj.color };
  }

  function drawWorld() {
    ctx.imageSmoothingEnabled = true;
    if (mode === "title") {
      drawTitleLandscape();
      return;
    }
    const z = MAPS[state.zone];
    ctx.fillStyle = z.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(-Math.round(camera.x), -Math.round(camera.y));

    ctx.fillStyle = createFloorPattern(state.zone, z.floor) || z.floor;
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 4;
    ctx.fillRect(0, 0, z.width, z.height);
    ctx.strokeRect(0, 0, z.width, z.height);

    if (tapTarget) {
      ctx.save();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2;
      ctx.strokeRect(Math.round(tapTarget.x - 8), Math.round(tapTarget.y - 8), 16, 16);
      ctx.restore();
    }

    z.portals.forEach((pt) => {
      ctx.fillStyle = "rgba(59, 130, 246, 0.35)";
      ctx.fillRect(pt.x, pt.y, pt.w, pt.h);
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2;
      ctx.strokeRect(pt.x, pt.y, pt.w, pt.h);
      ctx.fillStyle = "#111827";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillText(pt.label, pt.x + pt.w / 2, pt.y + pt.h / 2 + 4);
    });

    z.walls.forEach((w) => drawTexturedWall(w));

    z.interactables.forEach((obj) => {
      if (obj.hidden) return;
      const st = getSpriteStyle(obj);
      drawCharacterSprite(obj.x, obj.y, obj.w, obj.h, st);
      if (st.kind === "person" || st.kind === "boar") {
        ctx.fillStyle = "#111827";
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "center";
        ctx.fillText(obj.name, obj.x + obj.w / 2, obj.y - 5);
      }
    });

    const p = state.player;
    drawCharacterSprite(p.x, p.y, p.w, p.h, {
      kind: "person",
      isPlayer: true,
      shirtColor: "#facc15",
      pantsColor: "#1d4ed8",
      hairColor: "#1e293b",
      dir: p.dir,
      hasKnifeEquipped: p.knifeEquipped,
      seed: 0
    });

    ctx.restore();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    drawWorld();
    requestAnimationFrame(loop);
  }

  function setTapTargetFromClient(clientX, clientY) {
    if (mode !== "play") return;
    const z = MAPS[state.zone];
    const worldX = Math.max(0, Math.min(z.width, clientX + camera.x));
    const worldY = Math.max(0, Math.min(z.height, clientY + camera.y));
    tapTarget = { x: worldX, y: worldY };
  }

  function bindEvents() {
    window.addEventListener("resize", resize);
    resize();

    canvas.addEventListener("pointerdown", (e) => {
      AudioEngine.unlock();
      if (mode !== "play") return;
      setTapTargetFromClient(e.clientX, e.clientY);
    });

    canvas.addEventListener("pointermove", (e) => {
      if (mode !== "play" || !tapTarget) return;
      if (e.buttons === 1 || e.pointerType === "touch") {
        setTapTargetFromClient(e.clientX, e.clientY);
      }
    });

    window.addEventListener("keydown", (e) => {
      keys[e.code] = true;
      if (e.code === "KeyE" || e.code === "Space") {
        if (mode === "play" || mode === "dialogue") {
          e.preventDefault();
          triggerAction();
        }
      } else if (e.code === "KeyK") {
        toggleKnife();
      } else if (e.code === "KeyB") {
        openBag();
      } else if (e.code === "KeyM") {
        document.getElementById("optionsModal").classList.remove("hidden");
      }
    });

    window.addEventListener("keyup", (e) => {
      keys[e.code] = false;
    });

    const knob = document.getElementById("joystickKnob");
    let activePointerId = null;

    function updateJoyFromClient(clientX, clientY) {
      const rect = joystickZone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = 34;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      joyVec.x = dx / maxR;
      joyVec.y = dy / maxR;
    }

    joystickZone.addEventListener("touchstart", (e) => {
      e.preventDefault();
      e.stopPropagation();
      AudioEngine.unlock();
      if (state.joystickEnabled === false) return;
      const t = e.changedTouches[0];
      activePointerId = t.identifier;
      updateJoyFromClient(t.clientX, t.clientY);
    }, { passive: false });

    joystickZone.addEventListener("touchmove", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (state.joystickEnabled === false) return;
      for (const t of e.changedTouches) {
        if (t.identifier === activePointerId) {
          updateJoyFromClient(t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: false });

    joystickZone.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      AudioEngine.unlock();
      if (state.joystickEnabled === false || e.pointerType === "touch") return;
      activePointerId = e.pointerId;
      joystickZone.setPointerCapture(e.pointerId);
      updateJoyFromClient(e.clientX, e.clientY);
    });

    joystickZone.addEventListener("pointermove", (e) => {
      e.stopPropagation();
      if (e.pointerId !== activePointerId || state.joystickEnabled === false || e.pointerType === "touch") return;
      updateJoyFromClient(e.clientX, e.clientY);
    });

    const resetJoy = (e) => {
      if (e) e.stopPropagation();
      activePointerId = null;
      joyVec.x = 0;
      joyVec.y = 0;
      knob.style.transform = "translate(0px, 0px)";
    };
    joystickZone.addEventListener("touchend", resetJoy);
    joystickZone.addEventListener("touchcancel", resetJoy);
    joystickZone.addEventListener("pointerup", resetJoy);
    joystickZone.addEventListener("pointercancel", resetJoy);

    document.getElementById("btnContinue").addEventListener("click", () => startSession(false));
    document.getElementById("btnNewGame").addEventListener("click", () => startSession(true));
    document.getElementById("btnOptionsTitle").addEventListener("click", () => {
      AudioEngine.unlock();
      applyJoystickVisibility();
      document.getElementById("optionsModal").classList.remove("hidden");
    });
    document.getElementById("btnExitTitle").addEventListener("click", () => {
      toast("Puedes cerrar la pestaña cuando quieras.");
    });

    document.getElementById("btnAction").addEventListener("click", triggerAction);
    document.getElementById("btnKnifeToggle").addEventListener("click", toggleKnife);
    document.getElementById("btnBagToggle").addEventListener("click", openBag);
    document.getElementById("btnCloseBag").addEventListener("click", () => {
      document.getElementById("bagModal").classList.add("hidden");
    });

    document.getElementById("btnMissionToggle").addEventListener("click", () => {
      missionBanner.classList.toggle("hud-hidden");
    });
    document.getElementById("btnSaveQuick").addEventListener("click", saveGame);
    document.getElementById("btnMuteQuick").addEventListener("click", () => {
      AudioEngine.unlock();
      AudioEngine.toggleMute();
      syncHud();
    });
    document.getElementById("btnMenuQuick").addEventListener("click", () => {
      applyJoystickVisibility();
      document.getElementById("optionsModal").classList.remove("hidden");
    });

    document.getElementById("btnCloseOptions").addEventListener("click", () => {
      document.getElementById("optionsModal").classList.add("hidden");
    });
    document.getElementById("volumeSlider").addEventListener("input", (e) => {
      AudioEngine.unlock();
      AudioEngine.setVolume(Number(e.target.value) / 100);
    });
    document.getElementById("btnToggleJoystickModal").addEventListener("click", () => {
      AudioEngine.unlock();
      state.joystickEnabled = state.joystickEnabled === false ? true : false;
      applyJoystickVisibility();
      toast(state.joystickEnabled ? "Joystick activado." : "Joystick ocultado.");
    });
    document.getElementById("btnToggleMuteModal").addEventListener("click", () => {
      AudioEngine.unlock();
      AudioEngine.toggleMute();
      syncHud();
      toast(AudioEngine.isMuted() ? "Audio silenciado." : "Audio activado.");
    });
    document.getElementById("btnSaveModal").addEventListener("click", saveGame);
    document.getElementById("btnToTitleModal").addEventListener("click", () => {
      document.getElementById("optionsModal").classList.add("hidden");
      hudTop.classList.add("hud-hidden");
      missionBanner.classList.add("hud-hidden");
      touchControls.classList.add("hud-hidden");
      titleScreen.classList.remove("hidden");
      mode = "title";
      AudioEngine.setMode("title");
    });

    document.getElementById("btnDialogueNext").addEventListener("click", advanceDialogue);

    document.getElementById("btnClosePirate").addEventListener("click", () => {
      document.getElementById("pcPirateModal").classList.add("hidden");
    });
    document.getElementById("btnLaunchPirate").addEventListener("click", () => {
      const bar = document.getElementById("pirateBar");
      const status = document.getElementById("pirateStatus");
      bar.style.width = "100%";
      status.textContent = "¡ERROR CRÍTICO! Sobrecarga en GT Venezuela — Edición Pirata...";
      AudioEngine.sfx("boom");
      AudioEngine.setMode("panic");
      setTimeout(() => {
        document.getElementById("pcPirateModal").classList.add("hidden");
        const cd = MAPS.ciber.interactables.find((i) => i.id === "cd_pirata");
        if (cd && !state.flags.gotPirateCd) cd.hidden = false;
        showDialogue([
          { speaker: "PC Gamer GT", text: "¡BOOM! Chispas y temblor por todo el ciber. ¡Un CD Copia GT Venezuela cayó al suelo!" }
        ]);
      }, 650);
    });
  }

  try {
    bindEvents();
  } catch (err) {
    console.error("Error en bindEvents:", err);
  }
  requestAnimationFrame(loop);

  return {
    get player() { return state.player; },
    get inventory() { return state.inventory; },
    consumeBestHealingItem,
    syncHud
  };
})();
