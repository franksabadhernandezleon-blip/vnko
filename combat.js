const CombatSystem = (() => {
  let active = false;
  let enemy = null;
  let onFinish = null;
  let playerAnim = { x: 0, y: 0, shake: 0 };
  let enemyAnim = { x: 0, y: 0, shake: 0 };
  let sparks = [];
  let lockInput = false;
  let animTime = 0;

  const overlay = document.getElementById("combatOverlay");
  const canvas = document.getElementById("combatCanvas");
  const ctx = canvas.getContext("2d");
  const enemyNameEl = document.getElementById("combatEnemyName");
  const playerHpFill = document.getElementById("combatPlayerHpFill");
  const playerHpText = document.getElementById("combatPlayerHpText");
  const enemyHpFill = document.getElementById("combatEnemyHpFill");
  const enemyHpText = document.getElementById("combatEnemyHpText");
  const logEl = document.getElementById("combatLog");

  function spawnSparks(x, y, color = "#facc15") {
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
      const spd = 2.5 + Math.random() * 4.5;
      sparks.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 24,
        color
      });
    }
  }

  function updateBars() {
    const p = GameState.player;
    const pPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
    playerHpFill.style.width = pPct + "%";
    playerHpText.textContent = `${p.hp}/${p.maxHp} HP`;

    const ePct = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
    enemyHpFill.style.width = ePct + "%";
    enemyHpText.textContent = `${enemy.hp}/${enemy.maxHp} HP`;
  }

  function start(enemyConfig, callback) {
    active = true;
    lockInput = false;
    onFinish = callback;
    enemy = {
      name: enemyConfig.name,
      hp: enemyConfig.hp,
      maxHp: enemyConfig.hp,
      atk: enemyConfig.atk,
      color: enemyConfig.color || "#ef4444"
    };
    enemyNameEl.textContent = enemy.name;
    logEl.textContent = `¡${enemy.name} se interpone en el camino!`;
    updateBars();
    overlay.classList.remove("hidden");
    if (typeof AudioEngine !== "undefined") AudioEngine.setMode("battle");
    requestAnimationFrame(renderLoop);
  }

  function closeCombat(result) {
    active = false;
    overlay.classList.add("hidden");
    if (typeof onFinish === "function") {
      onFinish(result);
    }
  }

  function playerAttack() {
    if (!active || lockInput) return;
    lockInput = true;
    const p = GameState.player;
    const knifeBonus = p.knifeEquipped ? 14 : 0;
    const dmg = Math.max(5, p.atk + knifeBonus + Math.floor(Math.random() * 6));
    enemy.hp = Math.max(0, enemy.hp - dmg);
    playerAnim.x = 42;
    enemyAnim.shake = 12;
    spawnSparks(465, 145, p.knifeEquipped ? "#fbbf24" : "#fb7185");
    if (typeof AudioEngine !== "undefined") AudioEngine.sfx("hit");
    logEl.textContent = `Veneko ataca${p.knifeEquipped ? " con el Cuchillo" : ""} y causa ${dmg} de daño.`;
    updateBars();

    setTimeout(() => {
      playerAnim.x = 0;
      if (enemy.hp <= 0) {
        logEl.textContent = `¡Derrotaste a ${enemy.name}!`;
        setTimeout(() => closeCombat("victory"), 650);
        return;
      }
      enemyTurn();
    }, 340);
  }

  function enemyTurn() {
    const p = GameState.player;
    const raw = Math.max(4, enemy.atk - Math.floor(p.def * 0.45));
    p.hp = Math.max(0, p.hp - raw);
    enemyAnim.x = -42;
    playerAnim.shake = 12;
    spawnSparks(175, 145, "#f87171");
    if (typeof AudioEngine !== "undefined") AudioEngine.sfx("hit");
    logEl.textContent = `${enemy.name} golpea a Veneko por ${raw} de daño.`;
    updateBars();
    GameState.syncHud();

    setTimeout(() => {
      enemyAnim.x = 0;
      if (p.hp <= 0) {
        p.hp = 40;
        logEl.textContent = "Veneko cayó pero logró reponerse con 40 HP...";
        GameState.syncHud();
        setTimeout(() => closeCombat("defeat"), 750);
        return;
      }
      lockInput = false;
    }, 360);
  }

  function healAction() {
    if (!active || lockInput) return;
    const used = GameState.consumeBestHealingItem();
    if (!used) {
      logEl.textContent = "No tienes consumibles curativos en la mochila.";
      return;
    }
    lockInput = true;
    if (typeof AudioEngine !== "undefined") AudioEngine.sfx("heal");
    updateBars();
    GameState.syncHud();
    logEl.textContent = `Usaste ${used.name} (+${used.heal} HP).`;
    setTimeout(() => enemyTurn(), 450);
  }

  function fleeAction() {
    if (!active || lockInput) return;
    lockInput = true;
    if (typeof AudioEngine !== "undefined") AudioEngine.sfx("step");
    playerAnim.x = -75;
    logEl.textContent = "Veneko escapa a toda velocidad...";
    setTimeout(() => {
      playerAnim.x = 0;
      closeCombat("fled");
    }, 420);
  }

  function drawCombatBackground() {
    const w = canvas.width;
    const h = canvas.height;

    // Cielo degradado
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
    sky.addColorStop(0, "#7dd3fc");
    sky.addColorStop(1, "#e0f2fe");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.68);

    // Nubes estilo cómic
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    const drawCloud = (cx, cy, s) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 16 * s, 0, Math.PI * 2);
      ctx.arc(cx + 15 * s, cy - 5 * s, 19 * s, 0, Math.PI * 2);
      ctx.arc(cx + 32 * s, cy, 15 * s, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCloud(90, 42, 0.9);
    drawCloud(500, 36, 1.05);

    // Montañas y tepuyes al fondo
    ctx.fillStyle = "#86efac";
    ctx.beginPath();
    ctx.moveTo(0, 175);
    ctx.lineTo(110, 95);
    ctx.lineTo(240, 145);
    ctx.lineTo(360, 88);
    ctx.lineTo(500, 140);
    ctx.lineTo(640, 92);
    ctx.lineTo(640, 175);
    ctx.closePath();
    ctx.fill();

    // Colinas medias
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.moveTo(0, 175);
    ctx.quadraticCurveTo(180, 128, 360, 165);
    ctx.quadraticCurveTo(510, 132, 640, 162);
    ctx.lineTo(640, 175);
    ctx.closePath();
    ctx.fill();

    // Suelo de hierba con textura
    const grass = ctx.createLinearGradient(0, 172, 0, h);
    grass.addColorStop(0, "#84cc16");
    grass.addColorStop(1, "#4d7c0f");
    ctx.fillStyle = grass;
    ctx.fillRect(0, 172, w, h - 172);

    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 172);
    ctx.lineTo(w, 172);
    ctx.stroke();

    // Briznas de hierba y tierra
    ctx.strokeStyle = "#365314";
    ctx.lineWidth = 2;
    for (let gx = 24; gx < w; gx += 46) {
      ctx.beginPath();
      ctx.moveTo(gx, 205); ctx.lineTo(gx - 4, 195);
      ctx.moveTo(gx, 205); ctx.lineTo(gx + 3, 194);
      ctx.moveTo(gx + 18, 232); ctx.lineTo(gx + 15, 223);
      ctx.stroke();
    }
  }

  function drawVenekoBattle(x, y, hasKnife) {
    const bob = Math.sin(animTime * 5) * 2.5;
    ctx.save();
    ctx.translate(x, y);

    // Sombra en el suelo
    ctx.fillStyle = "rgba(17, 24, 39, 0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 48, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3;

    // Piernas y zapatos
    ctx.fillStyle = "#1d4ed8";
    ctx.beginPath();
    ctx.roundRect(-18, 16, 14, 24, 5);
    ctx.roundRect(4, 16, 14, 24, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.roundRect(-21, 36, 18, 9, 4);
    ctx.roundRect(4, 36, 19, 9, 4);
    ctx.fill();
    ctx.stroke();

    // Brazo izquierdo (atrás)
    ctx.fillStyle = "#fcd34d";
    ctx.beginPath();
    ctx.roundRect(-28, -8 + bob, 12, 20, 6);
    ctx.fill();
    ctx.stroke();

    // Torso (camisa amarilla)
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.roundRect(-20, -14 + bob, 40, 34, 10);
    ctx.fill();
    ctx.stroke();

    // Brazo derecho adelante con cuchillo si está equipado
    ctx.fillStyle = "#fcd34d";
    ctx.beginPath();
    ctx.roundRect(14, -4 + bob, 18, 12, 6);
    ctx.fill();
    ctx.stroke();

    if (hasKnife) {
      ctx.save();
      ctx.translate(32, -2 + bob);
      ctx.rotate(-0.65);
      // Mango
      ctx.fillStyle = "#78350f";
      ctx.beginPath();
      ctx.roundRect(-6, -4, 16, 8, 3);
      ctx.fill();
      ctx.stroke();
      // Hoja afilada
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(10, -5);
      ctx.lineTo(44, -2);
      ctx.lineTo(48, 3);
      ctx.lineTo(10, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Cabeza estilo cómic/anime
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(0, -34 + bob, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cabello negro despeinado
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(0, -38 + bob, 23, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(24, -30 + bob);
    ctx.lineTo(15, -36 + bob);
    ctx.lineTo(6, -29 + bob);
    ctx.lineTo(-4, -36 + bob);
    ctx.lineTo(-14, -30 + bob);
    ctx.lineTo(-24, -32 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ojos expresivos y cejas de combate
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(-5, -32 + bob, 4.5, 5.5, 0, 0, Math.PI * 2);
    ctx.ellipse(9, -32 + bob, 4.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(-4, -32 + bob, 2.3, 0, Math.PI * 2);
    ctx.arc(10, -32 + bob, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Cejas fruncidas y boca decidida
    ctx.beginPath();
    ctx.moveTo(-10, -39 + bob); ctx.lineTo(-1, -36 + bob);
    ctx.moveTo(14, -39 + bob); ctx.lineTo(5, -36 + bob);
    ctx.moveTo(-2, -21 + bob); ctx.lineTo(8, -22 + bob);
    ctx.stroke();

    // Etiqueta con borde oscuro debajo
    ctx.font = "900 14px Arial";
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#111827";
    ctx.strokeText("VENEKO", 0, 66);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("VENEKO", 0, 66);

    ctx.restore();
  }

  function drawBoarBattle(x, y) {
    const bob = Math.sin(animTime * 6 + 1) * 2.5;
    ctx.save();
    ctx.translate(x, y);

    // Sombra
    ctx.fillStyle = "rgba(17, 24, 39, 0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 48, 44, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3;

    // Patas
    ctx.fillStyle = "#9f1239";
    ctx.beginPath();
    ctx.roundRect(-28, 18, 12, 24, 4);
    ctx.roundRect(-8, 20, 12, 24, 4);
    ctx.roundRect(16, 18, 12, 24, 4);
    ctx.fill();
    ctx.stroke();

    // Cola enroscada
    ctx.beginPath();
    ctx.moveTo(42, -4 + bob);
    ctx.quadraticCurveTo(56, -16 + bob, 48, -24 + bob);
    ctx.stroke();

    // Cuerpo robusto del Cochino Bravo
    ctx.fillStyle = "#e11d48";
    ctx.beginPath();
    ctx.ellipse(6, 0 + bob, 42, 28, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cresta dorsal
    ctx.fillStyle = "#881337";
    ctx.beginPath();
    ctx.moveTo(-18, -24 + bob);
    ctx.lineTo(-8, -36 + bob);
    ctx.lineTo(2, -26 + bob);
    ctx.lineTo(12, -35 + bob);
    ctx.lineTo(22, -24 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cabeza y oreja
    ctx.fillStyle = "#f43f5e";
    ctx.beginPath();
    ctx.arc(-26, -4 + bob, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#be123c";
    ctx.beginPath();
    ctx.moveTo(-16, -22 + bob);
    ctx.lineTo(-8, -36 + bob);
    ctx.lineTo(-4, -18 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hocico y fosas nasales
    ctx.fillStyle = "#fda4af";
    ctx.beginPath();
    ctx.ellipse(-45, 2 + bob, 11, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(-48, 1 + bob, 2, 0, Math.PI * 2);
    ctx.arc(-42, 1 + bob, 2, 0, Math.PI * 2);
    ctx.fill();

    // Colmillos blancos curvos
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-42, 8 + bob);
    ctx.quadraticCurveTo(-56, 4 + bob, -52, -10 + bob);
    ctx.quadraticCurveTo(-45, 0 + bob, -37, 6 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ojo furioso
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(-30, -10 + bob, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(-31, -10 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-36, -16 + bob);
    ctx.lineTo(-24, -12 + bob);
    ctx.stroke();

    ctx.font = "900 14px Arial";
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#111827";
    ctx.strokeText(enemy.name, 0, 66);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(enemy.name, 0, 66);

    ctx.restore();
  }

  function drawUncleBattle(x, y) {
    const bob = Math.sin(animTime * 5 + 2) * 2.5;
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = "rgba(17, 24, 39, 0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 48, 36, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3;

    // Piernas
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.roundRect(-18, 16, 14, 26, 5);
    ctx.roundRect(4, 16, 14, 26, 5);
    ctx.fill();
    ctx.stroke();

    // Torso camisa roja
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.roundRect(-22, -16 + bob, 44, 36, 10);
    ctx.fill();
    ctx.stroke();

    // Cabeza
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(0, -35 + bob, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sombrero / cabello
    ctx.fillStyle = "#374151";
    ctx.beginPath();
    ctx.arc(0, -39 + bob, 22, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bigote frondoso
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.roundRect(-16, -30 + bob, 32, 9, 4);
    ctx.fill();

    // Ojos
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-8, -36 + bob, 4, 0, Math.PI * 2);
    ctx.arc(6, -36 + bob, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(-9, -36 + bob, 2, 0, Math.PI * 2);
    ctx.arc(5, -36 + bob, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = "900 14px Arial";
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#111827";
    ctx.strokeText(enemy.name, 0, 66);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(enemy.name, 0, 66);

    ctx.restore();
  }

  function renderLoop() {
    if (!active) return;
    animTime += 0.05;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawCombatBackground();

    const pShakeX = playerAnim.shake > 0 ? (Math.random() - 0.5) * 12 : 0;
    const eShakeX = enemyAnim.shake > 0 ? (Math.random() - 0.5) * 12 : 0;
    if (playerAnim.shake > 0) playerAnim.shake--;
    if (enemyAnim.shake > 0) enemyAnim.shake--;

    const p = GameState.player;
    drawVenekoBattle(175 + playerAnim.x + pShakeX, 152, p.knifeEquipped);

    if (enemy.name.toLowerCase().includes("cochino")) {
      drawBoarBattle(465 + enemyAnim.x + eShakeX, 152);
    } else {
      drawUncleBattle(465 + enemyAnim.x + eShakeX, 152);
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.life--;
      ctx.fillStyle = s.color;
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (s.life <= 0) sparks.splice(i, 1);
    }

    requestAnimationFrame(renderLoop);
  }

  document.getElementById("btnCombatAttack").addEventListener("click", playerAttack);
  document.getElementById("btnCombatHeal").addEventListener("click", healAction);
  document.getElementById("btnCombatFlee").addEventListener("click", fleeAction);

  return { start };
})();
