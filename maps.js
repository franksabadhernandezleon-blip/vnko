const MAPS = {
  sala: {
    name: "Sala",
    music: "casa",
    width: 720,
    height: 480,
    bg: "#fde68a",
    floor: "#fef3c7",
    walls: [
      { x: 0, y: 0, w: 720, h: 60, color: "#b45309", label: "" },
      { x: 110, y: 120, w: 130, h: 48, color: "#92400e", label: "Sofá" },
      { x: 470, y: 115, w: 120, h: 46, color: "#92400e", label: "Mesa" }
    ],
    portals: [
      { x: 40, y: 60, w: 70, h: 24, target: "cuarto_mama", tx: 140, ty: 290, label: "Cuarto Mamá" },
      { x: 210, y: 60, w: 70, h: 24, target: "cuarto_veneko", tx: 140, ty: 290, label: "Tu Cuarto" },
      { x: 390, y: 60, w: 70, h: 24, target: "bano", tx: 140, ty: 290, label: "Baño" },
      { x: 560, y: 60, w: 80, h: 24, target: "cocina", tx: 140, ty: 290, label: "Cocina" },
      { x: 310, y: 444, w: 100, h: 36, target: "calle", tx: 180, ty: 250, label: "La Calle" }
    ],
    interactables: [
      { id: "tv_sala", x: 510, y: 74, w: 54, h: 28, color: "#1f2937", name: "Televisor" },
      { id: "mama", x: 290, y: 170, w: 32, h: 36, color: "#ec4899", name: "Mamá" }
    ]
  },

  cocina: {
    name: "Cocina",
    music: "casa",
    width: 640,
    height: 440,
    bg: "#fed7aa",
    floor: "#ffedd5",
    walls: [
      { x: 0, y: 0, w: 640, h: 60, color: "#9a3412", label: "" },
      { x: 260, y: 120, w: 150, h: 52, color: "#d97706", label: "Mesón" }
    ],
    portals: [
      { x: 100, y: 404, w: 90, h: 36, target: "sala", tx: 580, ty: 105, label: "Sala" }
    ],
    interactables: [
      { id: "cuchillo_cocina", x: 320, y: 95, w: 34, h: 24, color: "#ef4444", name: "Cuchillo de Cocina" }
    ]
  },

  bano: {
    name: "Baño",
    music: "casa",
    width: 520,
    height: 400,
    bg: "#bae6fd",
    floor: "#e0f2fe",
    walls: [
      { x: 0, y: 0, w: 520, h: 60, color: "#0369a1", label: "" }
    ],
    portals: [
      { x: 100, y: 364, w: 90, h: 36, target: "sala", tx: 410, ty: 105, label: "Sala" }
    ],
    interactables: [
      { id: "lavamanos", x: 250, y: 74, w: 56, h: 34, color: "#38bdf8", name: "Lavamanos" }
    ]
  },

  cuarto_mama: {
    name: "Cuarto de Mamá",
    music: "casa",
    width: 560,
    height: 420,
    bg: "#fbcfe8",
    floor: "#fdf2f8",
    walls: [
      { x: 0, y: 0, w: 560, h: 60, color: "#9d174d", label: "" },
      { x: 340, y: 120, w: 120, h: 64, color: "#db2777", label: "Cama" }
    ],
    portals: [
      { x: 100, y: 384, w: 90, h: 36, target: "sala", tx: 75, ty: 105, label: "Sala" }
    ],
    interactables: [
      { id: "peinadora", x: 220, y: 74, w: 64, h: 34, color: "#f472b6", name: "Peinadora" }
    ]
  },

  cuarto_veneko: {
    name: "Cuarto de Veneko",
    music: "casa",
    width: 560,
    height: 420,
    bg: "#c7d2fe",
    floor: "#eef2ff",
    walls: [
      { x: 0, y: 0, w: 560, h: 60, color: "#3730a3", label: "" },
      { x: 340, y: 125, w: 120, h: 62, color: "#4f46e5", label: "Cama" }
    ],
    portals: [
      { x: 100, y: 384, w: 90, h: 36, target: "sala", tx: 245, ty: 105, label: "Sala" }
    ],
    interactables: [
      { id: "escritorio_veneko", x: 220, y: 74, w: 68, h: 34, color: "#6366f1", name: "Escritorio" }
    ]
  },

  calle: {
    name: "La Calle",
    music: "calle",
    width: 1120,
    height: 540,
    bg: "#86efac",
    floor: "#d1d5db",
    walls: [
      { x: 70, y: 65, w: 165, h: 90, color: "#f97316", label: "Casa de Veneko" },
      { x: 255, y: 65, w: 165, h: 90, color: "#eab308", label: "Bodega El Pana" },
      { x: 440, y: 65, w: 175, h: 90, color: "#2563eb", label: "Ciber GT Venezuela" },
      { x: 635, y: 65, w: 175, h: 90, color: "#dc2626", label: "Barbería & Arepas" },
      { x: 830, y: 65, w: 180, h: 90, color: "#7c3aed", label: "Casa del Tío" },
      { x: 420, y: 310, w: 95, h: 52, color: "#b45309", label: "Mesa Cartas" }
    ],
    portals: [
      { x: 130, y: 155, w: 55, h: 24, target: "sala", tx: 350, ty: 390, label: "Entrar Casa" },
      { x: 505, y: 155, w: 55, h: 24, target: "ciber", tx: 180, ty: 330, label: "Entrar Ciber" },
      { x: 895, y: 155, w: 55, h: 24, target: "casa_tio", tx: 180, ty: 310, label: "Casa del Tío" },
      { x: 1075, y: 220, w: 45, h: 120, target: "monte", tx: 90, ty: 260, label: "El Monte" }
    ],
    interactables: [
      { id: "puesto_empanadas", x: 270, y: 195, w: 64, h: 36, color: "#f59e0b", name: "Puesto Empanadas" },
      { id: "empanadera", x: 345, y: 195, w: 32, h: 36, color: "#db2777", name: "Empanadera" },
      { id: "vendedor", x: 675, y: 195, w: 32, h: 36, color: "#059669", name: "Vendedor" },
      { id: "jugador_cartas", x: 525, y: 318, w: 32, h: 36, color: "#4b5563", name: "Jugador Cartas" },
      { id: "vecino_esquina", x: 960, y: 390, w: 32, h: 36, color: "#0284c7", name: "Vecino Esquina" }
    ]
  },

  ciber: {
    name: "Ciber GT Venezuela",
    music: "ciber",
    width: 680,
    height: 440,
    bg: "#1e293b",
    floor: "#334155",
    walls: [
      { x: 0, y: 0, w: 680, h: 60, color: "#0f172a", label: "" },
      { x: 240, y: 130, w: 120, h: 52, color: "#3b82f6", label: "PC Gamer GT" }
    ],
    portals: [
      { x: 130, y: 404, w: 100, h: 36, target: "calle", tx: 530, ty: 205, label: "Salir Calle" }
    ],
    interactables: [
      { id: "pc_gamer_gt", x: 280, y: 95, w: 44, h: 30, color: "#22d3ee", name: "PC Gamer GT" },
      { id: "encargado_ciber", x: 450, y: 130, w: 34, h: 36, color: "#a855f7", name: "Encargado Ciber" },
      { id: "cd_pirata", x: 385, y: 235, w: 28, h: 28, color: "#facc15", name: "CD Copia GT Venezuela", hidden: true }
    ]
  },

  monte: {
    name: "El Monte",
    music: "monte",
    width: 780,
    height: 500,
    bg: "#15803d",
    floor: "#22c55e",
    walls: [
      { x: 250, y: 120, w: 68, h: 54, color: "#6b7280", label: "Piedra" },
      { x: 520, y: 310, w: 74, h: 58, color: "#6b7280", label: "Piedra" }
    ],
    portals: [
      { x: 0, y: 200, w: 40, h: 120, target: "calle", tx: 1020, ty: 270, label: "La Calle" }
    ],
    interactables: [
      { id: "cochino_bravo", x: 470, y: 200, w: 48, h: 42, color: "#f43f5e", name: "Cochino Bravo" },
      { id: "tio_ladron", x: 560, y: 200, w: 36, h: 40, color: "#ea580c", name: "Tío Bigotón", hidden: true }
    ]
  },

  casa_tio: {
    name: "Casa del Tío",
    music: "tension",
    width: 640,
    height: 440,
    bg: "#fde68a",
    floor: "#fef3c7",
    walls: [
      { x: 0, y: 0, w: 640, h: 60, color: "#78350f", label: "" },
      { x: 350, y: 130, w: 120, h: 56, color: "#92400e", label: "Mesa Tío" }
    ],
    portals: [
      { x: 130, y: 404, w: 100, h: 36, target: "calle", tx: 920, ty: 205, label: "Salir Calle" }
    ],
    interactables: [
      { id: "tio_bigoton_boss", x: 390, y: 215, w: 42, h: 44, color: "#dc2626", name: "Tío Bigotón" }
    ]
  }
};
