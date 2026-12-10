const CombatSystem = (() => {
  let active = false;
  let enemy = null;
  let onFinish = null;
  let playerAnim = { x: 0, y: 0, shake: 0 };
  let enemyAnim = { x: 0, y: 0, shake: 0 };
  let sparks = [];
  let lockInput = false;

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
    for (let i = 0; i < 14; i++) {
      const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.3;
      const spd = 2 + Math.random() * 4;
      sparks.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 22,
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
    AudioEngine.setMode("battle");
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
    playerAnim.x = 34;
    enemyAnim.shake = 10;
    spawnSparks(475, 135, p.knifeEquipped ? "#fbbf24" : "#fb7185");
    AudioEngine.sfx("hit");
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
    enemyAnim.x = -34;
    playerAnim.shake = 10;
    spawnSparks(165, 135, "#f87171");
    AudioEngine.sfx("hit");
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
    AudioEngine.sfx("heal");
    updateBars();
    GameState.syncHud();
    logEl.textContent = `Usaste ${used.name} (+${used.heal} HP).`;
    setTimeout(() => enemyTurn(), 450);
  }

  function fleeAction() {
    if (!active || lockInput) return;
    lockInput = true;
    AudioEngine.sfx("step");
    playerAnim.x = -65;
    logEl.textContent = "Veneko escapa a toda velocidad...";
    setTimeout(() => {
      playerAnim.x = 0;
      closeCombat("fled");
    }, 420);
  }

  function drawFighter(x, y, color, label, flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-28, -32, 56, 64, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fffbeb";
    ctx.beginPath();
    ctx.arc(flip ? -8 : 8, -10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#111827";
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText(label, 0, 48);
    ctx.restore();
  }

  function renderLoop() {
    if (!active) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Suelo estilo cómic
    ctx.fillStyle = "#86efac";
    ctx.fillRect(0, 175, canvas.width, 85);
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 175);
    ctx.lineTo(canvas.width, 175);
    ctx.stroke();

    const pShakeX = playerAnim.shake > 0 ? (Math.random() - 0.5) * 12 : 0;
    const eShakeX = enemyAnim.shake > 0 ? (Math.random() - 0.5) * 12 : 0;
    if (playerAnim.shake > 0) playerAnim.shake--;
    if (enemyAnim.shake > 0) enemyAnim.shake--;

    drawFighter(165 + playerAnim.x + pShakeX, 135, "#f59e0b", "VENEKO", false);
    drawFighter(475 + enemyAnim.x + eShakeX, 135, enemy.color, enemy.name, true);

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.life--;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
      ctx.fill();
      if (s.life <= 0) sparks.splice(i, 1);
    }

    requestAnimationFrame(renderLoop);
  }

  document.getElementById("btnCombatAttack").addEventListener("click", playerAttack);
  document.getElementById("btnCombatHeal").addEventListener("click", healAction);
  document.getElementById("btnCombatFlee").addEventListener("click", fleeAction);

  return { start };
})();
