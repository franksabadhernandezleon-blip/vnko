const GameAssets = (() => {
  const MANIFEST = {
    // Personajes y enemigos (mapa + combate)
    veneko_idle: "./assets/veneko.png",
    veneko_knife: "./assets/veneko_cuchillo.png",
    veneko_battle: "./assets/veneko_combate.png",
    mama: "./assets/mama.png",
    empanadera: "./assets/empanadera.png",
    vendedor: "./assets/vendedor.png",
    jugador_cartas: "./assets/jugador_cartas.png",
    vecino_esquina: "./assets/vecino.png",
    encargado_ciber: "./assets/encargado_ciber.png",
    cochino_bravo: "./assets/cochino_bravo.png",
    cochino_battle: "./assets/cochino_combate.png",
    tio_bigoton: "./assets/tio_bigoton.png",
    tio_battle: "./assets/tio_combate.png",

    // Objetos y muebles
    cuchillo: "./assets/cuchillo.png",
    meson: "./assets/meson.png",
    sofa: "./assets/sofa.png",
    mesa: "./assets/mesa.png",
    cama: "./assets/cama.png",
    tv: "./assets/tv.png",
    lavamanos: "./assets/lavamanos.png",
    peinadora: "./assets/peinadora.png",
    escritorio: "./assets/escritorio.png",
    puesto_empanadas: "./assets/puesto_empanadas.png",
    pc_gamer: "./assets/pc_gamer.png",
    cd_pirata: "./assets/cd_pirata.png",
    piedra: "./assets/piedra.png",

    // Fondos de combate y pisos
    combat_bg_monte: "./assets/fondo_combate_monte.png",
    combat_bg_casa: "./assets/fondo_combate_casa.png",
    floor_casa: "./assets/piso_casa.png",
    floor_calle: "./assets/piso_calle.png",
    floor_monte: "./assets/piso_monte.png",
    floor_ciber: "./assets/piso_ciber.png"
  };

  const cache = {};

  function preload() {
    Object.entries(MANIFEST).forEach(([key, src]) => {
      const img = new Image();
      img.src = src;
      cache[key] = { img, loaded: false, failed: false };
      img.onload = () => {
        cache[key].loaded = true;
      };
      img.onerror = () => {
        cache[key].failed = true;
      };
    });
  }

  function get(key) {
    const entry = cache[key];
    if (entry && entry.loaded && !entry.failed && entry.img.naturalWidth > 0) {
      return entry.img;
    }
    return null;
  }

  function draw(ctx, key, x, y, w, h, flipX = false) {
    const img = get(key);
    if (!img) return false;
    ctx.save();
    if (flipX) {
      ctx.translate(Math.round(x + w), Math.round(y));
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, Math.round(w), Math.round(h));
    } else {
      ctx.drawImage(img, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }
    ctx.restore();
    return true;
  }

  preload();
  return { get, draw, MANIFEST };
})();
