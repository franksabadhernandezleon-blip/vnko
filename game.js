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
  let mode = "title"; // title | play | dialogue
  let keys = {};
  let joyVec = { x: 0, y: 0 };
  let tapTarget = null;
  let dialogueQueue = [];
  let onDialogueDone = null;
  let camera = { x: 0, y: 0 };
  let titleTime = 0;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hudTop = document.getElementById("hudTop");
  const missionBanner = document.getElementById("missionBanner");
  const touchControls = document.getElementById("touchControls");
  const joystickZone = document.getElementById("joystickZone");
  const titleScreen = document.getElementById("titleScreen");
  const fadeScreen = document.getElementById("fadeScreen");

  const patternCache = {};

  const fireflies = Array.from({ length: 18 }, () => ({
    x: Math.random(),
    y: 0.25 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2
  }));

  const bats = [
    { x: 0.15, y: 0.22, speed: 0.08 },
    { x: 0.72, y: 0.16, speed: 0.11 },
    { x: 0.45, y: 0.30, speed: 0.09 }
  ];

  function createFloorPattern(zoneId, baseColor) {
    if (patternCache[zoneId]) return patternCache[zoneId];
    const pCanvas = document.createElement("canvas");
    const pCtx = pCanvas.getContext("2d");

    if (zoneId === "calle") {
      pCanvas.width = 48;
      pCanvas.height = 48;
      pCtx.fillStyle = "#9ca3af";
      pCtx.fillRect(0, 0, 48, 48);
      pCtx.fillStyle = "#6b7280";
      pCtx.fillRect(4, 6, 10, 4);
      pCtx.fillRect(26, 22, 12, 4);
      pCtx.fillRect(12, 36, 9, 4);
      pCtx.fillStyle = "#d1d5db";
      pCtx.fillRect(0, 44, 48, 4);
    } else if (zoneId === "monte") {
      pCanvas.width = 48;
      pCanvas.height = 48;
      pCtx.fillStyle = "#22c55e";
      pCtx.fillRect(0, 0, 48, 48);
      pCtx.strokeStyle = "#15803d";
      pCtx.lineWidth = 2;
      pCtx.beginPath();
      pCtx.moveTo(10, 18); pCtx.lineTo(8, 10); pCtx.lineTo(13, 14);
      pCtx.moveTo(32, 36); pCtx.lineTo(30, 27); pCtx.lineTo(36, 32);
      pCtx.stroke();
    } else if (zoneId === "ciber") {
      pCanvas.width = 40;
      pCanvas.height = 40;
      pCtx.fillStyle = "#1e293b";
      pCtx.fillRect(0, 0, 40, 40);
      pCtx.strokeStyle = "#334155";
      pCtx.lineWidth = 2;
      pCtx.strokeRect(1, 1, 18, 18);
      pCtx.strokeRect(21, 1, 18, 18);
      pCtx.strokeRect(1, 21, 18, 18);
      pCtx.strokeRect(21, 21, 18, 18);
    } else {
      pCanvas.width = 48;
      pCanvas.height = 36;
      pCtx.fillStyle = baseColor || "#fef3c7";
      pCtx.fillRect(0, 0, 48, 36);
      pCtx.strokeStyle = "rgba(120, 53, 15, 0.24)";
      pCtx.lineWidth = 1.5;
      pCtx.strokeRect(0, 0, 24, 18);
      pCtx.strokeRect(24, 0, 24, 18);
      pCtx.strokeRect(12, 18, 24, 18);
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
    AudioEngine.unlock();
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
      if (Math.hypot(cx - ox, cy - oy) < 66) {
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
    if (mode !== "play") return;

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
    if (mag > 0.08) {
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
    // Centramos la cámara respecto a la zona visible debajo de la cabecera para que el jugador no quede oculto tras ella
    const targetX = p.x + p.w / 2 - viewW / 2;
    const targetY = p.y + p.h / 2 - (topOffset + viewH / 2);
    const maxCamX = Math.max(0, z.width - viewW);
    const maxCamY = Math.max(0, z.height - viewH);
    const clampedX = Math.max(0, Math.min(maxCamX, targetX));
    const clampedY = Math.max(-topOffset * 0.65, Math.min(maxCamY, targetY));
    camera.x += (clampedX - camera.x) * 0.18;
    camera.y += (clampedY - camera.y) * 0.18;
  }

  function drawTitleLandscape() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#38bdf8");
    sky.addColorStop(0.65, "#bae6fd");
    sky.addColorStop(1, "#86efac");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#fde047";
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.18, Math.min(w, h) * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.moveTo(w * 0.12, h * 0.62);
    ctx.lineTo(w * 0.22, h * 0.32);
    ctx.lineTo(w * 0.66, h * 0.32);
    ctx.lineTo(w * 0.78, h * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const fallW = Math.max(14, w * 0.032);
    const fallX = w * 0.44;
    const fallTop = h * 0.32;
    const fallBot = h * 0.74;
    ctx.fillStyle = "#e0f2fe";
    ctx.fillRect(fallX, fallTop, fallW, fallBot - fallTop);

    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 8; i++) {
      const offset = ((titleTime * 140 + i * 28) % (fallBot - fallTop));
      ctx.fillRect(fallX + 2, fallTop + offset, fallW - 4, 10);
    }

    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2.5;
    bats.forEach((b, idx) => {
      const bx = b.x * w;
      const by = (b.y + Math.sin(titleTime * 4 + idx) * 0.015) * h;
      const wing = Math.sin(titleTime * 16 + idx) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 10, by + wing);
      ctx.quadraticCurveTo(bx - 4, by - 6, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 6, bx + 10, by + wing);
      ctx.stroke();
    });

    fireflies.forEach((f, i) => {
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(titleTime * 2.5 + f.phase));
      ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
      ctx.beginPath();
      ctx.arc(
        (f.x + Math.sin(titleTime + i) * 0.02) * w,
        (f.y + Math.cos(titleTime * 1.3 + i) * 0.02) * h,
        4,
        0,
        Math.PI * 2
      );
      ctx.fill();
    });
  }

  function drawKnifeProp(cx, cy, scale = 1, angle = -0.15) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2.4;

    // Mango de madera con remaches
    ctx.fillStyle = "#78350f";
    ctx.beginPath();
    ctx.roundRect(-24, -4, 16, 8, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(-19, 0, 1.5, 0, Math.PI * 2);
    ctx.arc(-12, 0, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Guarda metálica
    ctx.fillStyle = "#9ca3af";
    ctx.fillRect(-8, -5, 3, 10);
    ctx.strokeRect(-8, -5, 3, 10);

    // Hoja de acero brillante
    ctx.fillStyle = "#f1f5f9";
    ctx.beginPath();
    ctx.moveTo(-5, -4.5);
    ctx.lineTo(24, -4.5);
    ctx.quadraticCurveTo(28, 1, 24, 5);
    ctx.lineTo(-5, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Filo metálico
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, 3);
    ctx.lineTo(23, 3.5);
    ctx.stroke();

    ctx.restore();
  }

  function drawTexturedWall(wObj) {
    ctx.save();
    const { x, y, w, h, label } = wObj;

    // Pared superior continua
    if (!label && h <= 65 && w >= 400) {
      ctx.fillStyle = wObj.color || "#b45309";
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 3;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.strokeStyle = "rgba(17, 24, 39, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.45);
      ctx.lineTo(x + w, y + h * 0.45);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (label === "Sofá") {
      ctx.fillStyle = "#7c2d12";
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();
      ctx.stroke();
      // Cojines
      ctx.fillStyle = "#ea580c";
      const padW = (w - 28) / 2;
      ctx.beginPath();
      ctx.roundRect(x + 10, y + 10, padW, h - 18, 6);
      ctx.roundRect(x + 18 + padW, y + 10, padW, h - 18, 6);
      ctx.fill();
      ctx.stroke();
      // Brazos
      ctx.fillStyle = "#9a3412";
      ctx.fillRect(x, y + 4, 10, h - 4);
      ctx.strokeRect(x, y + 4, 10, h - 4);
      ctx.fillRect(x + w - 10, y + 4, 10, h - 4);
      ctx.strokeRect(x + w - 10, y + 4, 10, h - 4);
      ctx.restore();
      return;
    }

    if (label === "Mesa" || label === "Mesa Cartas" || label === "Mesa Tío") {
      // Patas
      ctx.fillStyle = "#78350f";
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2.5;
      ctx.fillRect(x + 6, y + h - 4, 8, 8);
      ctx.strokeRect(x + 6, y + h - 4, 8, 8);
      ctx.fillRect(x + w - 14, y + h - 4, 8, 8);
      ctx.strokeRect(x + w - 14, y + h - 4, 8, 8);
      // Tablero de madera
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 251, 235, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
      ctx.restore();
      return;
    }

    if (label === "Mesón") {
      // Patas de madera
      ctx.fillStyle = "#5c2d0c";
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2.6;
      ctx.fillRect(x + 8, y + h - 2, 10, 10);
      ctx.strokeRect(x + 8, y + h - 2, 10, 10);
      ctx.fillRect(x + w - 18, y + h - 2, 10, 10);
      ctx.strokeRect(x + w - 18, y + h - 2, 10, 10);
      // Superficie del mesón de cocina
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#d97706";
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 3, w - 8, h * 0.52, 5);
      ctx.fill();
      ctx.stroke();
      // Si aún no se ha recogido el cuchillo, se muestra bien visible sobre el mesón
      if (!state.flags.gotKnife) {
        drawKnifeProp(x + w * 0.52, y + h * 0.45, 1.05, -0.12);
      }
      ctx.restore();
      return;
    }

    if (label === "Cama") {
      ctx.fillStyle = "#78350f";
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();
      // Almohada
      ctx.fillStyle = "#fffbeb";
      ctx.beginPath();
      ctx.roundRect(x + 8, y + 6, w - 16, 14, 5);
      ctx.fill();
      ctx.stroke();
      // Cobija
      ctx.fillStyle = wObj.color || "#db2777";
      ctx.beginPath();
      ctx.roundRect(x + 6, y + 22, w - 12, h - 28, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (label === "PC Gamer GT") {
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 6);
      ctx.fill();
      ctx.stroke();
      // Monitor con brillo cyan
      ctx.fillStyle = "#0ea5e9";
      ctx.fillRect(x + 14, y + 6, w - 28, h - 18);
      ctx.strokeRect(x + 14, y + 6, w - 28, h - 18);
      // Teclado
      ctx.fillStyle = "#475569";
      ctx.fillRect(x + 22, y + h - 9, w - 44, 6);
      ctx.restore();
      return;
    }

    if (label === "Piedra") {
      ctx.fillStyle = "#64748b";
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w * 0.48, h * 0.42, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.ellipse(x + w * 0.38, y + h * 0.36, w * 0.18, h * 0.12, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Fachadas en La Calle
    ctx.fillStyle = wObj.color;
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // Techo inclinado / franja superior de fachada
    ctx.fillStyle = "rgba(17, 24, 39, 0.25)";
    ctx.fillRect(x + 3, y + 3, w - 6, 16);

    // Ventanas o vitrina
    ctx.fillStyle = "#bae6fd";
    ctx.fillRect(x + 16, y + 32, 26, 22);
    ctx.strokeRect(x + 16, y + 32, 26, 22);
    if (w >= 140) {
      ctx.fillRect(x + w - 42, y + 32, 26, 22);
      ctx.strokeRect(x + w - 42, y + 32, 26, 22);
    }

    if (label) {
      ctx.fillStyle = "#fffbeb";
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 3;
      ctx.font = "bold 11px Arial";
      ctx.textAlign = "center";
      ctx.strokeText(label, x + w / 2, y + h - 10);
      ctx.fillText(label, x + w / 2, y + h - 10);
    }
    ctx.restore();
  }

  function drawCharacterSprite(x, y, w, h, opts) {
    const cx = x + w / 2;
    const bottomY = y + h;
    const bob = Math.sin(titleTime * 6 + (opts.seed || 0)) * 1.5;

    ctx.save();
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2.6;

    ctx.fillStyle = "rgba(17, 24, 39, 0.22)";
    ctx.beginPath();
    ctx.ellipse(cx, bottomY, w * 0.42, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (opts.kind === "boar") {
      ctx.fillStyle = opts.color || "#f43f5e";
      ctx.beginPath();
      ctx.ellipse(cx, y + h * 0.58 + bob * 0.5, w * 0.52, h * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fda4af";
      ctx.beginPath();
      ctx.ellipse(x + w * 0.16, y + h * 0.56 + bob * 0.5, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fffbeb";
      ctx.beginPath();
      ctx.moveTo(x + w * 0.14, y + h * 0.62 + bob * 0.5);
      ctx.lineTo(x + w * 0.06, y + h * 0.48 + bob * 0.5);
      ctx.lineTo(x + w * 0.2, y + h * 0.58 + bob * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.arc(x + w * 0.32, y + h * 0.46 + bob * 0.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (opts.kind === "object") {
      if (opts.objId === "cuchillo_cocina") {
        if (!state.flags.gotKnife) {
          drawKnifeProp(cx, y + h * 0.55 + bob * 0.4, 0.95, -0.2);
        }
        ctx.restore();
        return;
      }

      if (opts.objId === "tv_sala") {
        ctx.fillStyle = "#1f2937";
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(x + 5, y + 4, w - 14, h - 8);
        ctx.strokeRect(x + 5, y + 4, w - 14, h - 8);
        ctx.fillStyle = "#9ca3af";
        ctx.fillRect(x + w - 7, y + 7, 4, 4);
        ctx.fillRect(x + w - 7, y + 14, 4, 4);
        ctx.restore();
        return;
      }

      if (opts.objId === "lavamanos") {
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath();
        ctx.roundRect(x + 4, y + 4, w - 8, h - 6, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(cx - 2, y, 4, 8);
        ctx.strokeRect(cx - 2, y, 4, 8);
        ctx.restore();
        return;
      }

      if (opts.objId === "peinadora" || opts.objId === "escritorio_veneko") {
        ctx.fillStyle = "#92400e";
        ctx.beginPath();
        ctx.roundRect(x, y + 4, w, h - 4, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = opts.objId === "peinadora" ? "#f472b6" : "#38bdf8";
        ctx.fillRect(x + 8, y + 8, w - 16, 10);
        ctx.strokeRect(x + 8, y + 8, w - 16, 10);
        ctx.restore();
        return;
      }

      if (opts.objId === "puesto_empanadas") {
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.roundRect(x, y + 6, w, h - 6, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(x + 2, y + 2, w - 4, 8);
        ctx.strokeRect(x + 2, y + 2, w - 4, 8);
        // Empanaditas doradas
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(x + 18, y + 22, 5, 0, Math.PI * 2);
        ctx.arc(x + 34, y + 22, 5, 0, Math.PI * 2);
        ctx.arc(x + 48, y + 22, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        return;
      }

      if (opts.objId === "cd_pirata") {
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.arc(cx, cy + bob * 0.4, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(cx, cy + bob * 0.4, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        return;
      }

      ctx.fillStyle = opts.color || "#f59e0b";
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 7);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.fillStyle = opts.pantsColor || "#1e3a8a";
    ctx.fillRect(cx - 8, bottomY - 10, 6, 9);
    ctx.strokeRect(cx - 8, bottomY - 10, 6, 9);
    ctx.fillRect(cx + 2, bottomY - 10, 6, 9);
    ctx.strokeRect(cx + 2, bottomY - 10, 6, 9);

    ctx.fillStyle = opts.shirtColor || "#f59e0b";
    ctx.beginPath();
    ctx.roundRect(cx - 10, y + 13 + bob * 0.5, 20, 14, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fcd34d";
    ctx.beginPath();
    ctx.arc(cx, y + 8 + bob, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = opts.hairColor || "#111827";
    ctx.beginPath();
    ctx.arc(cx, y + 6 + bob, 9.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (opts.mustache) {
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.roundRect(cx - 7, y + 9 + bob, 14, 4, 2);
      ctx.fill();
    }

    const lookX = opts.dir === "left" ? -3 : opts.dir === "right" ? 3 : 0;
    if (opts.dir !== "up") {
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.arc(cx - 3 + lookX, y + 8.5 + bob, 1.7, 0, Math.PI * 2);
      ctx.arc(cx + 3 + lookX, y + 8.5 + bob, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    if (opts.hasKnifeEquipped) {
      ctx.fillStyle = "#e5e7eb";
      ctx.beginPath();
      ctx.roundRect(x + w - 2, y + 16 + bob * 0.5, 13, 5, 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function getSpriteStyle(obj) {
    if (obj.id === "cochino_bravo" || obj.id === "cochino") {
      return { kind: "boar", color: "#f43f5e", seed: 1 };
    }
    if (obj.id === "mama" || obj.id === "empanadera") {
      return { kind: "person", shirtColor: "#ec4899", pantsColor: "#7c3aed", hairColor: "#451a03", dir: "down", seed: 2 };
    }
    if (obj.id === "tio_bigoton_boss" || obj.id === "tio_ladron") {
      return { kind: "person", shirtColor: "#dc2626", pantsColor: "#1f2937", hairColor: "#374151", mustache: true, dir: "left", seed: 3 };
    }
    if (obj.id === "vendedor" || obj.id === "jugador_cartas" || obj.id === "vecino_esquina" || obj.id === "encargado_ciber") {
      return { kind: "person", shirtColor: obj.color || "#059669", pantsColor: "#1e293b", hairColor: "#111827", dir: "down", seed: 4 };
    }
    return { kind: "object", objId: obj.id, color: obj.color };
  }

  function drawWorld() {
    if (mode === "title") {
      drawTitleLandscape();
      return;
    }
    const z = MAPS[state.zone];
    ctx.fillStyle = z.bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    ctx.fillStyle = createFloorPattern(state.zone, z.floor) || z.floor;
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3;
    ctx.fillRect(0, 0, z.width, z.height);
    ctx.strokeRect(0, 0, z.width, z.height);

    if (tapTarget) {
      ctx.save();
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(tapTarget.x, tapTarget.y, 9 + Math.sin(titleTime * 10) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    z.portals.forEach((pt) => {
      ctx.fillStyle = "rgba(59, 130, 246, 0.35)";
      ctx.fillRect(pt.x, pt.y, pt.w, pt.h);
      ctx.strokeRect(pt.x, pt.y, pt.w, pt.h);
      ctx.fillStyle = "#111827";
      ctx.font = "bold 11px Arial";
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
        ctx.font = "bold 11px Arial";
        ctx.textAlign = "center";
        ctx.fillText(obj.name, obj.x + obj.w / 2, obj.y - 6);
      }
    });

    const p = state.player;
    drawCharacterSprite(p.x, p.y, p.w, p.h, {
      kind: "person",
      shirtColor: "#f59e0b",
      pantsColor: "#1d4ed8",
      hairColor: "#111827",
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

  bindEvents();
  requestAnimationFrame(loop);

  return {
    get player() { return state.player; },
    get inventory() { return state.inventory; },
    consumeBestHealingItem,
    syncHud
  };
})();
