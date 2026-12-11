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

  function drawMatrix(matrix, palette, x, y, pxSize = 4, flipX = false) {
    const rows = matrix.length;
    const cols = matrix[0].length;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (flipX) {
      ctx.translate(cols * pxSize, 0);
      ctx.scale(-1, 1);
    }
    for (let r = 0; r < rows; r++) {
      const row = matrix[r];
      for (let c = 0; c < cols; c++) {
        const ch = row[c];
        if (ch !== "." && palette[ch]) {
          ctx.fillStyle = palette[ch];
          ctx.fillRect(c * pxSize, r * pxSize, pxSize, pxSize);
        }
      }
    }
    ctx.restore();
  }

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

    ctx.fillStyle = "#7dd3fc";
    ctx.fillRect(0, 0, w, 90);
    ctx.fillStyle = "#bae6fd";
    ctx.fillRect(0, 90, w, 82);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(72, 28, 64, 16);
    ctx.fillRect(84, 20, 40, 8);
    ctx.fillRect(460, 24, 76, 16);
    ctx.fillRect(476, 16, 44, 8);

    ctx.fillStyle = "#86efac";
    for (let mx = 0; mx < w; mx += 160) {
      ctx.fillRect(mx + 24, 108, 96, 64);
      ctx.fillRect(mx + 44, 92, 56, 16);
      ctx.fillRect(mx + 60, 82, 24, 10);
    }

    ctx.fillStyle = "#4ade80";
    ctx.fillRect(0, 144, w, 28);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(0, 158, w, 14);

    ctx.fillStyle = "#84cc16";
    ctx.fillRect(0, 172, w, 44);
    ctx.fillStyle = "#65a30d";
    ctx.fillRect(0, 216, w, h - 216);

    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 170, w, 4);

    ctx.fillStyle = "#365314";
    for (let gx = 20; gx < w; gx += 44) {
      ctx.fillRect(gx, 192, 4, 8);
      ctx.fillRect(gx + 6, 190, 4, 10);
      ctx.fillRect(gx + 22, 224, 4, 8);
    }
  }

  const VENEKO_BATTLE = [
    ".....OOOOOOOO.......",
    "....OHHHHHHHHO......",
    "...OHHHHHHHHHHO.....",
    "..OHHHSSSSSSHHHO....",
    "..OHSSWEOSSWEOHO....",
    "..OSSSSSSSSSSSSO....",
    "...OSSSSMMSSSSO.....",
    "....OOOOOOOOOO......",
    "..OOTTTTTTTTTTOO....",
    ".OSSTTTTTTTTTTSSO...",
    ".OSSTTTTTTTTTTSSO...",
    ".OSSTTTTTTTTTTSSO...",
    "..OOTTTTTTTTTTOO....",
    "...OOPPPPPPPPOO.....",
    "...OPPP....PPPO.....",
    "...OPPP....PPPO.....",
    "..OBBBO....OBBBO....",
    "..OOOOO....OOOOO...."
  ];

  const KNIFE_BATTLE = [
    ".........OO.",
    "........OSSO",
    ".......OSSO.",
    "......OSSO..",
    ".....OSSO...",
    "....OGGO....",
    "...OMMO.....",
    "..OMRMO.....",
    ".OMMO.......",
    ".OOO........"
  ];

  const BOAR_BATTLE = [
    "........OOOOOO..........",
    "......OORRRRRROO........",
    "....OORRRRRRRRRROO......",
    "..OORRRRRRRRRRRRRROO....",
    ".OPPORRRRYOORRRRRRROO...",
    "OPPPORRRRRRRRRRRRRRROO..",
    "OPPPORRRRRRRRRRRRRRRROO.",
    ".OWWOORRRRRRRRRRRRRROO..",
    "..OO..OORRRRRRRRRROOO...",
    "......OORR....OORROO....",
    "......OOO......OOOO....."
  ];

  const UNCLE_BATTLE = [
    ".....OOOOOOOO.......",
    "....OHHHHHHHHO......",
    "...OHHHHHHHHHHO.....",
    "..OHHHSSSSSSHHHO....",
    "..OHSSWEOSSWEOHO....",
    "..OSSSSMMMMMMSSO....",
    "...OSSSSSSSSSSO.....",
    "....OOOOOOOOOO......",
    "..OOTTTTTTTTTTOO....",
    ".OSSTTTTTTTTTTSSO...",
    ".OSSTTTTTTTTTTSSO...",
    ".OSSTTTTTTTTTTSSO...",
    "..OOTTTTTTTTTTOO....",
    "...OOPPPPPPPPOO.....",
    "...OPPP....PPPO.....",
    "...OPPP....PPPO.....",
    "..OBBBO....OBBBO....",
    "..OOOOO....OOOOO...."
  ];

  function renderLoop() {
    if (!active) return;
    animTime += 0.05;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const isBoar = enemy.name.toLowerCase().includes("cochino");
    const bgKey = isBoar ? "combat_bg_monte" : "combat_bg_casa";
    const drewBgPng = typeof GameAssets !== "undefined" && GameAssets.draw(ctx, bgKey, 0, 0, canvas.width, canvas.height, false);
    if (!drewBgPng) {
      drawCombatBackground();
    }

    const pShakeX = playerAnim.shake > 0 ? Math.round((Math.random() - 0.5) * 12) : 0;
    const eShakeX = enemyAnim.shake > 0 ? Math.round((Math.random() - 0.5) * 12) : 0;
    if (playerAnim.shake > 0) playerAnim.shake--;
    if (enemyAnim.shake > 0) enemyAnim.shake--;

    const bobP = Math.round(Math.sin(animTime * 5) * 3);
    const bobE = Math.round(Math.sin(animTime * 6 + 1) * 3);

    const p = GameState.player;
    const px = 135 + playerAnim.x + pShakeX;
    const py = 112 + bobP;

    ctx.fillStyle = "rgba(17, 24, 39, 0.28)";
    ctx.beginPath();
    ctx.ellipse(px + 42, 188, 36, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    const pBattleKey = p.knifeEquipped ? "veneko_battle" : "veneko_idle";
    const drewVenekoPng =
      typeof GameAssets !== "undefined" &&
      (GameAssets.draw(ctx, pBattleKey, px - 10, py - 24, 108, 108, false) ||
       GameAssets.draw(ctx, "veneko_idle", px - 10, py - 24, 108, 108, false));

    if (!drewVenekoPng) {
      drawMatrix(VENEKO_BATTLE, {
        O: "#111827",
        H: "#1e293b",
        S: "#fde68a",
        W: "#ffffff",
        E: "#111827",
        M: "#b45309",
        T: "#facc15",
        P: "#1d4ed8",
        B: "#334155"
      }, px, py, 4, false);

      if (p.knifeEquipped) {
        drawMatrix(KNIFE_BATTLE, {
          O: "#111827",
          S: "#f8fafc",
          G: "#94a3b8",
          M: "#78350f",
          R: "#fbbf24"
        }, px + 66, py + 12, 4, false);
      }
    }

    ctx.font = "900 13px monospace";
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#111827";
    ctx.strokeText("VENEKO", px + 40, 206);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("VENEKO", px + 40, 206);

    const ex = 420 + enemyAnim.x + eShakeX;
    const ey = 128 + bobE;
    ctx.fillStyle = "rgba(17, 24, 39, 0.28)";
    ctx.beginPath();
    ctx.ellipse(ex + 46, 188, 42, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    const enemyPngKey = isBoar ? "cochino_battle" : "tio_battle";
    const enemyFallbackKey = isBoar ? "cochino_bravo" : "tio_bigoton";
    const drewEnemyPng =
      typeof GameAssets !== "undefined" &&
      (GameAssets.draw(ctx, enemyPngKey, ex - 10, py - 24, 116, 108, false) ||
       GameAssets.draw(ctx, enemyFallbackKey, ex - 10, py - 24, 116, 108, false));

    if (!drewEnemyPng) {
      if (isBoar) {
        drawMatrix(BOAR_BATTLE, {
          O: "#111827",
          R: "#e11d48",
          P: "#fda4af",
          W: "#ffffff",
          Y: "#fef08a"
        }, ex, ey, 4.5, false);
      } else {
        drawMatrix(UNCLE_BATTLE, {
          O: "#111827",
          H: "#374151",
          S: "#fde68a",
          W: "#ffffff",
          E: "#111827",
          M: "#111827",
          T: "#dc2626",
          P: "#1f2937",
          B: "#111827"
        }, ex + 10, py, 4, true);
      }
    }

    ctx.strokeText(enemy.name, ex + 48, 206);
    ctx.fillText(enemy.name, ex + 48, 206);

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.life--;
      ctx.fillStyle = s.color;
      ctx.fillRect(Math.round(s.x - 4), Math.round(s.y - 4), 8, 8);
      if (s.life <= 0) sparks.splice(i, 1);
    }

    requestAnimationFrame(renderLoop);
  }

  document.getElementById("btnCombatAttack").addEventListener("click", playerAttack);
  document.getElementById("btnCombatHeal").addEventListener("click", healAction);
  document.getElementById("btnCombatFlee").addEventListener("click", fleeAction);

  return { start };
})();
