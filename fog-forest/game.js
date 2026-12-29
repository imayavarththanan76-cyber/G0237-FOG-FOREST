(() => {
  const GAME_WIDTH = 800;
  const GAME_HEIGHT = 600;

  let canvas = null;
  let ctx = null;
  let statusEl = null;
  let lastTimestamp = 0;
  let elapsedTime = 0;
  let animationFrameId = null;

  // Player state (starts on the bottom-left walking path)
  const player = {
    x: 90,
    y: 485,
    radius: 14,
    speed: 145,
    facingX: 1,
    facingY: 0,
    isMoving: false,
    walkPhase: 0,
  };

  // Active keyboard input state
  const keys = {
    up: false,
    down: false,
    left: false,
    right: false,
  };

  // Visibility states from clearer conditions to dense fog
  const FOG_STATES = [
    { id: "clear", label: "Clear", density: 0.24, visionRadius: 250 },
    { id: "misty", label: "Misty", density: 0.46, visionRadius: 185 },
    { id: "foggy", label: "Foggy", density: 0.66, visionRadius: 138 },
    { id: "dense", label: "Dense Fog", density: 0.82, visionRadius: 102 },
  ];

  // Active Level 2 environmental switches (empty in Level 1)
  const switches = [];

  // Dynamic fog state with smooth transitions
  const fog = {
    stateIndex: 0,
    stateTimer: 0,
    stateDuration: 9,
    density: FOG_STATES[0].density,
    visionRadius: FOG_STATES[0].visionRadius,
    transitionSpeed: 0.85,
    boostTimer: 0, // Temporarily improves visibility when a switch is activated
  };

  // Ordered navigation route (start -> intermediate objectives -> exit)
  const ROUTE_OBJECTIVES = [
    {
      id: "trail_signpost",
      hint: "Follow the path to the weathered signpost.",
    },
    {
      id: "moss_monolith",
      hint: "Look for a faint cyan glow off the trail.",
    },
    {
      id: "hollow_oak",
      hint: "Seek the pale ancient oak deeper in the mist.",
    },
    {
      id: "forest_lantern",
      hint: "Reach the warm lantern beacon to escape.",
    },
  ];

  const navigation = {
    currentIndex: 0,
    completedIds: [],
    won: false,
    levelCompletedLock: false,
    message: "",
    messageTimer: 0,
  };

  // Game state tracked for HUD & progression
  const gameState = {
    level: 1,
    score: 0,
    timeRemaining: 120,
    timeUp: false,
    resource: null, // Reserved for Level 2 (lantern oil charges)
    maxResource: 3, // Strict cap for Level 2
  };

  // DOM HUD elements (separate from canvas play area)
  const hud = {
    level: null,
    score: null,
    timer: null,
    progress: null,
    visibility: null,
    resource: null,
    hint: null,
  };

  // Level completion overlay elements
  const overlay = {
    root: null,
    title: null,
    summary: null,
    level: null,
    landmarks: null,
    time: null,
    score: null,
    continueBtn: null,
    replayBtn: null,
  };

  // Atmospheric horror palette
  const PALETTE = {
    groundBase: "#0b120f",
    groundPatch: "#101a16",
    pathEdge: "#181d18",
    pathCore: "#24241e",
    pathDust: "#2f2c23",
    treeTrunk: "#1b1613",
    treeBark: "#261f1a",
    canopyDark: "#09110d",
    canopyMid: "#111f18",
    canopyLight: "#1a2e24",
    bushDark: "#0d1a14",
    bushLight: "#172b21",
    rockDark: "#1c2221",
    rockMid: "#2c3432",
    rockLight: "#3f4946",
    grass: "#1f3529",
    mushroom: "#5b6e61",
    fog: "rgba(142, 168, 158, 0.065)",
  };

  // Walking path waypoints (navigable route from bottom-left to top-right)
  const PATH_POINTS = [
    { x: -20, y: 510 },
    { x: 140, y: 470 },
    { x: 290, y: 400 },
    { x: 430, y: 315 },
    { x: 585, y: 245 },
    { x: 720, y: 155 },
    { x: 830, y: 105 },
  ];

  // Purely visual decorations (never block player movement)
  const decorations = {
    groundPatches: [
      { x: 110, y: 120, rx: 95, ry: 45 },
      { x: 380, y: 95, rx: 120, ry: 50 },
      { x: 670, y: 420, rx: 115, ry: 60 },
      { x: 230, y: 530, rx: 130, ry: 45 },
      { x: 520, y: 495, rx: 105, ry: 42 },
    ],
    grassTufts: [
      { x: 65, y: 390 }, { x: 135, y: 365 }, { x: 215, y: 320 },
      { x: 255, y: 525 }, { x: 345, y: 495 }, { x: 470, y: 430 },
      { x: 530, y: 380 }, { x: 640, y: 340 }, { x: 725, y: 270 },
      { x: 195, y: 195 }, { x: 320, y: 225 }, { x: 455, y: 170 },
      { x: 575, y: 125 }, { x: 690, y: 480 }, { x: 95, y: 240 },
    ],
    mushrooms: [
      { x: 175, y: 265 }, { x: 365, y: 445 }, { x: 615, y: 365 },
      { x: 495, y: 165 }, { x: 745, y: 330 },
    ],
    bushes: [
      { x: 85, y: 335, r: 24 },
      { x: 245, y: 275, r: 20 },
      { x: 375, y: 465, r: 26 },
      { x: 525, y: 410, r: 22 },
      { x: 695, y: 300, r: 25 },
      { x: 420, y: 185, r: 21 },
      { x: 610, y: 130, r: 23 },
    ],
  };

  // Solid obstacles (arranged to leave a clear route along PATH_POINTS)
  // Each obstacle has a collision circle/collider separate from visual art
  const obstacles = [
    // Trees framing the upper-left side of the path
    { type: "tree", x: 65, y: 115, radius: 18, scale: 1.05 },
    { type: "tree", x: 165, y: 145, radius: 17, scale: 0.95 },
    { type: "tree", x: 280, y: 95, radius: 19, scale: 1.1 },
    { type: "tree", x: 120, y: 275, radius: 18, scale: 1.0 },
    { type: "tree", x: 245, y: 220, radius: 16, scale: 0.9 },
    { type: "tree", x: 365, y: 145, radius: 18, scale: 1.0 },
    { type: "tree", x: 495, y: 105, radius: 19, scale: 1.1 },
    { type: "tree", x: 610, y: 75, radius: 17, scale: 0.95 },

    // Trees framing the lower-right side of the path
    { type: "tree", x: 295, y: 545, radius: 19, scale: 1.1 },
    { type: "tree", x: 445, y: 470, radius: 18, scale: 1.0 },
    { type: "tree", x: 565, y: 430, radius: 19, scale: 1.05 },
    { type: "tree", x: 685, y: 375, radius: 18, scale: 1.0 },
    { type: "tree", x: 745, y: 495, radius: 20, scale: 1.15 },
    { type: "tree", x: 615, y: 535, radius: 18, scale: 0.95 },

    // Rocks placed off-path as solid blockers
    { type: "rock", x: 195, y: 335, radius: 18 },
    { type: "rock", x: 340, y: 265, radius: 16 },
    { type: "rock", x: 505, y: 360, radius: 20 },
    { type: "rock", x: 665, y: 260, radius: 17 },
    { type: "rock", x: 145, y: 560, radius: 22 },
  ];

  // Distinctive landmarks stored with IDs and fixed world coordinates
  // Prepared for reference by the navigation system
  const landmarks = [
    {
      id: "trail_signpost",
      name: "Old Signpost",
      type: "signpost",
      x: 185,
      y: 425,
      radius: 10,
      solid: true,
      discovered: false,
    },
    {
      id: "moss_monolith",
      name: "Rune Monolith",
      type: "monolith",
      x: 400,
      y: 245,
      radius: 20,
      solid: true,
      discovered: false,
    },
    {
      id: "hollow_oak",
      name: "Hollow Oak",
      type: "ancient_tree",
      x: 525,
      y: 295,
      radius: 22,
      solid: true,
      discovered: false,
    },
    {
      id: "forest_lantern",
      name: "Exit Lantern",
      type: "lantern_post",
      x: 705,
      y: 195,
      radius: 10,
      solid: true,
      discovered: false,
    },
  ];

  function getLandmarkById(id) {
    return landmarks.find((lm) => lm.id === id) || null;
  }

  function getSolidObstacles() {
    return [
      ...obstacles,
      ...landmarks.filter((lm) => lm.solid),
    ];
  }

  function resizeCanvas() {
    if (!canvas) return;

    const paddingX = 32;
    const paddingY = 156;
    const maxWidth = Math.max(320, window.innerWidth - paddingX);
    const maxHeight = Math.max(240, window.innerHeight - paddingY);

    const scale = Math.min(maxWidth / GAME_WIDTH, maxHeight / GAME_HEIGHT);
    canvas.style.width = `${Math.floor(GAME_WIDTH * scale)}px`;
    canvas.style.height = `${Math.floor(GAME_HEIGHT * scale)}px`;
  }

  function hideCompletionOverlay() {
    if (overlay.root) {
      overlay.root.classList.add("hidden");
    }
  }

  function showResultOverlay(isWin, reasonText) {
    if (!overlay.root) return;
    if (isWin) {
      overlay.title.textContent =
        gameState.level === 2 ? "Victory — You Escaped!" : "Level 1 Complete!";
      overlay.title.style.color = "#9ec4b5";
    } else {
      overlay.title.textContent = "Game Over";
      overlay.title.style.color = "#d98c7a";
    }
    overlay.summary.textContent =
      reasonText ||
      (isWin
        ? gameState.level === 1
          ? "All Level 1 landmarks reached. Ready for deeper fog?"
          : "You survived the fog and escaped both levels of the forest!"
        : "Lost in the fog. Try again.");
    if (overlay.level) {
      overlay.level.textContent = `Level ${gameState.level}`;
    }
    overlay.landmarks.textContent = `${navigation.completedIds.length} / ${ROUTE_OBJECTIVES.length}`;
    overlay.time.textContent = formatTime(gameState.timeRemaining);
    overlay.score.textContent = String(gameState.score);
    if (overlay.continueBtn) {
      overlay.continueBtn.style.display = isWin && gameState.level === 1 ? "inline-block" : "none";
    }
    if (overlay.replayBtn) {
      overlay.replayBtn.textContent = isWin
        ? gameState.level === 2
          ? "Play Again"
          : "Replay Level 1"
        : `Restart Level ${gameState.level}`;
    }
    overlay.root.classList.remove("hidden");
  }

  function showCompletionOverlay() {
    showResultOverlay(true);
  }

  function triggerLevelLoss(reason) {
    if (navigation.levelCompletedLock || navigation.won || gameState.timeUp) return;
    navigation.levelCompletedLock = true;
    gameState.timeUp = true;
    navigation.message = "";
    navigation.messageTimer = 0;
    updateHUD();
    showResultOverlay(false, reason);
  }

  // Per-level configurations (Level 1 vs. denser, darker Level 2)
  const LEVEL2_CONFIG = {
    palette: {
      groundBase: "#080d10",
      groundPatch: "#0d151a",
      pathEdge: "#14191e",
      pathCore: "#1f2329",
      pathDust: "#2b3038",
      canopyDark: "#070e12",
      canopyMid: "#0e1b22",
      canopyLight: "#182d38",
      fogRgb: "128, 152, 168",
    },
    start: { x: 65, y: 115 },
    timeLimit: 110,
    fogStateDuration: 7,
    pathPoints: [
      { x: -10, y: 115 },
      { x: 155, y: 120 },
      { x: 300, y: 175 },
      { x: 245, y: 310 },
      { x: 175, y: 445 },
      { x: 345, y: 500 },
      { x: 515, y: 435 },
      { x: 560, y: 270 },
      { x: 705, y: 215 },
      { x: 735, y: 465 },
    ],
    obstacles: [
      { type: "tree", x: 110, y: 225, radius: 18, scale: 1.05 },
      { type: "tree", x: 195, y: 205, radius: 17, scale: 0.95 },
      { type: "tree", x: 385, y: 110, radius: 19, scale: 1.1 },
      { type: "tree", x: 470, y: 145, radius: 18, scale: 1.0 },
      { type: "tree", x: 375, y: 295, radius: 19, scale: 1.1 },
      { type: "tree", x: 445, y: 345, radius: 18, scale: 1.0 },
      { type: "tree", x: 95, y: 365, radius: 19, scale: 1.08 },
      { type: "tree", x: 85, y: 525, radius: 20, scale: 1.12 },
      { type: "tree", x: 255, y: 560, radius: 18, scale: 0.95 },
      { type: "tree", x: 475, y: 545, radius: 19, scale: 1.1 },
      { type: "tree", x: 635, y: 385, radius: 18, scale: 1.0 },
      { type: "tree", x: 645, y: 115, radius: 19, scale: 1.05 },
      { type: "tree", x: 765, y: 120, radius: 18, scale: 1.0 },
      { type: "tree", x: 775, y: 340, radius: 19, scale: 1.1 },
      { type: "rock", x: 235, y: 145, radius: 15 },
      { type: "rock", x: 325, y: 390, radius: 18 },
      { type: "rock", x: 465, y: 255, radius: 17 },
      { type: "rock", x: 615, y: 300, radius: 16 },
      { type: "rock", x: 630, y: 500, radius: 19 },
      { type: "rock", x: 145, y: 295, radius: 15 },
    ],
    landmarks: [
      { id: "l2_signpost", name: "Broken Marker", type: "signpost", x: 165, y: 90, radius: 10, solid: true, discovered: false },
      { id: "l2_monolith", name: "Elder Monolith", type: "monolith", x: 225, y: 425, radius: 20, solid: true, discovered: false },
      { id: "l2_oak", name: "Cursed Oak", type: "ancient_tree", x: 525, y: 395, radius: 22, solid: true, discovered: false },
      { id: "l2_lantern", name: "Deepwood Exit", type: "lantern_post", x: 725, y: 485, radius: 10, solid: true, discovered: false },
    ],
    routeObjectives: [
      { id: "l2_signpost", hint: "Follow the cold trail east to the broken marker." },
      { id: "l2_monolith", hint: "Wind south toward the elder monolith's glow." },
      { id: "l2_oak", hint: "Cross east to the cursed oak in the hollow." },
      { id: "l2_lantern", hint: "Find the deepwood exit lantern to escape!" },
    ],
    switches: [
      { id: "sw_beacon_1", name: "North Brazier", x: 290, y: 195, radius: 12, activated: false },
      { id: "sw_beacon_2", name: "South Brazier", x: 475, y: 445, radius: 12, activated: false },
    ],
  };

  // Save Level 1 defaults so Replay Level 1 restores them cleanly
  const LEVEL1_DEFAULTS = {
    palette: { ...PALETTE, fogRgb: "148, 174, 164" },
    start: { x: 90, y: 485 },
    timeLimit: 120,
    fogStateDuration: 9,
    pathPoints: PATH_POINTS.map((p) => ({ ...p })),
    obstacles: obstacles.map((o) => ({ ...o })),
    landmarks: landmarks.map((l) => ({ ...l })),
    routeObjectives: ROUTE_OBJECTIVES.map((r) => ({ ...r })),
    switches: [],
  };

  function applyLevelConfig(cfg) {
    Object.assign(PALETTE, cfg.palette);
    PATH_POINTS.length = 0;
    PATH_POINTS.push(...cfg.pathPoints.map((p) => ({ ...p })));
    obstacles.length = 0;
    obstacles.push(...cfg.obstacles.map((o) => ({ ...o })));
    landmarks.length = 0;
    landmarks.push(...cfg.landmarks.map((l) => ({ ...l, discovered: false })));
    ROUTE_OBJECTIVES.length = 0;
    ROUTE_OBJECTIVES.push(...cfg.routeObjectives.map((r) => ({ ...r })));
    switches.length = 0;
    switches.push(...(cfg.switches || []).map((s) => ({ ...s, activated: false })));

    player.x = cfg.start.x;
    player.y = cfg.start.y;
    player.facingX = 1;
    player.facingY = 0;
    player.isMoving = false;
    player.walkPhase = 0;

    // Clear held movement keys so restart never carries stuck input
    keys.up = false;
    keys.down = false;
    keys.left = false;
    keys.right = false;

    fog.stateDuration = cfg.fogStateDuration;
  }

  function restartGame() {
    applyLevelConfig(LEVEL1_DEFAULTS);

    navigation.currentIndex = 0;
    navigation.completedIds = [];
    navigation.won = false;
    navigation.levelCompletedLock = false;
    navigation.message = "";
    navigation.messageTimer = 0;

    gameState.level = 1;
    gameState.score = 0;
    gameState.timeRemaining = LEVEL1_DEFAULTS.timeLimit;
    gameState.timeUp = false;
    gameState.resource = null;

    fog.stateIndex = 0;
    fog.stateTimer = 0;
    fog.boostTimer = 0;
    fog.density = FOG_STATES[0].density;
    fog.visionRadius = FOG_STATES[0].visionRadius;
    hideCompletionOverlay();
    updateHUD();
  }

  function startLevel2() {
    applyLevelConfig(LEVEL2_CONFIG);

    navigation.currentIndex = 0;
    navigation.completedIds = [];
    navigation.won = false;
    navigation.levelCompletedLock = false;
    navigation.message = "Level 2: Denser fog! Press E near braziers to clear the mist.";
    navigation.messageTimer = 4.5;

    gameState.level = 2;
    gameState.timeRemaining = LEVEL2_CONFIG.timeLimit;
    gameState.timeUp = false;
    gameState.resource = gameState.maxResource; // Start Level 2 with 3 / 3 oil charges

    fog.stateIndex = 1; // Start in Misty fog for Level 2
    fog.stateTimer = 0;
    fog.boostTimer = 0;
    fog.density = FOG_STATES[1].density;
    fog.visionRadius = FOG_STATES[1].visionRadius;
    hideCompletionOverlay();
    updateHUD();
    console.log("Fog Forest Level 2 loaded.");
  }

  function tryUseResource() {
    if (gameState.level !== 2 || navigation.won || gameState.timeUp) return;
    if (gameState.resource === null || gameState.resource <= 0) {
      navigation.message = "Out of lantern oil!";
      navigation.messageTimer = 2.5;
      return;
    }

    gameState.resource = Math.max(0, gameState.resource - 1);
    fog.boostTimer = Math.max(fog.boostTimer, 4);
    navigation.message = `Lantern flare used! (${gameState.resource}/${gameState.maxResource} left)`;
    navigation.messageTimer = 2.5;
    updateHUD();
  }

  function tryActivateSwitch() {
    if (navigation.won || gameState.timeUp) return;

    for (const sw of switches) {
      if (sw.activated) continue;
      const dist = Math.hypot(player.x - sw.x, player.y - sw.y);
      if (dist < 56) {
        sw.activated = true;
        fog.boostTimer = Math.max(fog.boostTimer, 8);
        fog.stateIndex = 0;
        fog.stateTimer = 0;
        gameState.score += 50;
        navigation.message = `${sw.name} lit! Fog clearing temporarily (+50)`;
        navigation.messageTimer = 3.5;
        return;
      }
    }
  }

  function handleKeyDown(event) {
    const key = event.key.toLowerCase();
    if (key === "e") {
      tryActivateSwitch();
      return;
    }
    if (key === "f" || event.code === "Space") {
      event.preventDefault();
      tryUseResource();
      return;
    }
    if (key === "r" && (navigation.won || gameState.timeUp)) {
      restartGame();
      return;
    }
    if (key === "w" || event.key === "ArrowUp") {
      keys.up = true;
      event.preventDefault();
    } else if (key === "s" || event.key === "ArrowDown") {
      keys.down = true;
      event.preventDefault();
    } else if (key === "a" || event.key === "ArrowLeft") {
      keys.left = true;
      event.preventDefault();
    } else if (key === "d" || event.key === "ArrowRight") {
      keys.right = true;
      event.preventDefault();
    }
  }

  function handleKeyUp(event) {
    const key = event.key.toLowerCase();
    if (key === "w" || event.key === "ArrowUp") {
      keys.up = false;
    } else if (key === "s" || event.key === "ArrowDown") {
      keys.down = false;
    } else if (key === "a" || event.key === "ArrowLeft") {
      keys.left = false;
    } else if (key === "d" || event.key === "ArrowRight") {
      keys.right = false;
    }
  }

  function getPlayerCollider(x = player.x, y = player.y) {
    return { x, y, radius: player.radius };
  }

  function getObstacleCollider(obj) {
    return { x: obj.x, y: obj.y, radius: obj.radius };
  }

  function isOverlapping(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const minDist = a.radius + b.radius;
    return dx * dx + dy * dy < minDist * minDist;
  }

  function clampPlayerToBounds() {
    const margin = player.radius + 4;
    player.x = Math.max(margin, Math.min(GAME_WIDTH - margin, player.x));
    player.y = Math.max(margin, Math.min(GAME_HEIGHT - margin, player.y));
  }

  function resolveAxisCollision(axis) {
    const collider = getPlayerCollider();
    for (const obj of getSolidObstacles()) {
      const obsCollider = getObstacleCollider(obj);
      if (!isOverlapping(collider, obsCollider)) continue;

      const dx = collider.x - obsCollider.x;
      const dy = collider.y - obsCollider.y;
      const dist = Math.hypot(dx, dy);
      const minDist = collider.radius + obsCollider.radius;

      if (dist === 0) {
        if (axis === "x") player.x += minDist;
        else player.y += minDist;
      } else {
        const push = minDist - dist;
        if (axis === "x") {
          player.x += (dx / dist) * push;
        } else {
          player.y += (dy / dist) * push;
        }
      }

      collider.x = player.x;
      collider.y = player.y;
    }
  }

  function resolveCornerOverlaps() {
    // Iterative pass prevents getting stuck between two obstacles or near canvas edges
    const solids = getSolidObstacles();
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (const obj of solids) {
        const obsCollider = getObstacleCollider(obj);
        const dx = player.x - obsCollider.x;
        const dy = player.y - obsCollider.y;
        const dist = Math.hypot(dx, dy);
        const minDist = player.radius + obsCollider.radius;

        if (dist > 0 && dist < minDist) {
          const push = minDist - dist;
          player.x += (dx / dist) * push;
          player.y += (dy / dist) * push;
          moved = true;
        }
      }
      clampPlayerToBounds();
      if (!moved) break;
    }
  }

  function updatePlayer(deltaTime) {
    let moveX = 0;
    let moveY = 0;

    if (keys.left) moveX -= 1;
    if (keys.right) moveX += 1;
    if (keys.up) moveY -= 1;
    if (keys.down) moveY += 1;

    if (moveX !== 0 || moveY !== 0) {
      const length = Math.hypot(moveX, moveY);
      moveX /= length;
      moveY /= length;

      // Test horizontal movement and collision first (allows sliding along obstacle edges)
      player.x += moveX * player.speed * deltaTime;
      clampPlayerToBounds();
      resolveAxisCollision("x");

      // Test vertical movement and collision separately
      player.y += moveY * player.speed * deltaTime;
      clampPlayerToBounds();
      resolveAxisCollision("y");

      // Final corner / boundary safety pass
      resolveCornerOverlaps();

      player.facingX = moveX;
      player.facingY = moveY;
      player.isMoving = true;
      player.walkPhase += deltaTime * 11;
    } else {
      player.isMoving = false;
      player.walkPhase = 0;
    }
  }

  function updateFog(deltaTime) {
    if (fog.boostTimer > 0) {
      fog.boostTimer = Math.max(0, fog.boostTimer - deltaTime);
      const blend = Math.min(1, deltaTime * 2.2);
      fog.density += (0.14 - fog.density) * blend;
      fog.visionRadius += (280 - fog.visionRadius) * blend;
      return;
    }

    fog.stateTimer += deltaTime;
    if (fog.stateTimer >= fog.stateDuration) {
      fog.stateTimer = 0;
      fog.stateIndex = (fog.stateIndex + 1) % FOG_STATES.length;
    }

    const target = FOG_STATES[fog.stateIndex];
    const blend = Math.min(1, deltaTime * fog.transitionSpeed);
    fog.density += (target.density - fog.density) * blend;
    fog.visionRadius += (target.visionRadius - fog.visionRadius) * blend;
  }

  function updateNavigation(deltaTime) {
    if (navigation.messageTimer > 0) {
      navigation.messageTimer = Math.max(0, navigation.messageTimer - deltaTime);
      if (navigation.messageTimer === 0) navigation.message = "";
    }

    if (navigation.won || navigation.levelCompletedLock) return;

    const currentObj = ROUTE_OBJECTIVES[navigation.currentIndex];
    if (!currentObj) return;

    const targetLandmark = getLandmarkById(currentObj.id);
    if (!targetLandmark) return;

    const distToTarget = Math.hypot(player.x - targetLandmark.x, player.y - targetLandmark.y);
    if (distToTarget < 58) {
      targetLandmark.discovered = true;
      navigation.completedIds.push(currentObj.id);
      navigation.currentIndex += 1;
      gameState.score += 100;

      if (navigation.currentIndex >= ROUTE_OBJECTIVES.length) {
        // Guard against duplicate completion from repeated collision/input events
        navigation.levelCompletedLock = true;
        navigation.won = true;
        const timeBonus = Math.floor(gameState.timeRemaining) * 5;
        gameState.score += timeBonus;
        navigation.message = "";
        navigation.messageTimer = 0;
        updateHUD();
        showCompletionOverlay();
      } else {
        navigation.message = `Reached: ${targetLandmark.name} (+100)`;
        navigation.messageTimer = 3.5;
      }
      return;
    }

    // Warn if player reaches the exit before completing earlier objectives
    const exitObjective = ROUTE_OBJECTIVES[ROUTE_OBJECTIVES.length - 1];
    const exitLandmark = exitObjective ? getLandmarkById(exitObjective.id) : null;
    if (exitLandmark && currentObj.id !== exitObjective.id) {
      const distToExit = Math.hypot(player.x - exitLandmark.x, player.y - exitLandmark.y);
      if (distToExit < 56 && navigation.messageTimer === 0) {
        navigation.message = "Complete the earlier route landmarks first.";
        navigation.messageTimer = 3;
      }
    }
  }

  function updateTimer(deltaTime) {
    if (navigation.levelCompletedLock || navigation.won || gameState.timeUp) return;

    gameState.timeRemaining = Math.max(0, gameState.timeRemaining - deltaTime);
    if (gameState.timeRemaining === 0) {
      const reason =
        gameState.level === 2 && gameState.resource === 0
          ? "Time ran out and your lantern oil was completely exhausted."
          : "Time ran out in the Fog Forest.";
      triggerLevelLoss(reason);
    }
  }

  function formatTime(seconds) {
    const total = Math.ceil(seconds);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function updateHUD() {
    if (!hud.level) return;

    const currentState = FOG_STATES[fog.stateIndex];
    const currentObj = ROUTE_OBJECTIVES[navigation.currentIndex];
    const isDense = fog.density >= 0.72;

    hud.level.textContent = String(gameState.level);
    hud.score.textContent = String(gameState.score);
    hud.timer.textContent = formatTime(gameState.timeRemaining);
    hud.progress.textContent = `${navigation.completedIds.length} / ${ROUTE_OBJECTIVES.length}`;
    hud.visibility.textContent = `${currentState.label} (${Math.round(fog.density * 100)}%)`;
    hud.resource.textContent =
      gameState.resource === null ? "--" : `${gameState.resource} / ${gameState.maxResource}`;

    if (hud.hint) {
      if (navigation.won) {
        hud.hint.textContent = "All route objectives complete! Press R to play again.";
      } else if (gameState.timeUp) {
        hud.hint.textContent = "Time is up! Press R to try again.";
      } else if (currentObj) {
        hud.hint.textContent = isDense
          ? "Dense fog obscures your sense of direction..."
          : `Hint: ${currentObj.hint}`;
      }
    }
  }

  function update(deltaTime) {
    const safeDelta = Math.min(deltaTime, 0.05);
    elapsedTime += safeDelta;
    // Pause gameplay simulation whenever a win/loss end screen is active
    if (navigation.won || gameState.timeUp) {
      return;
    }
    updatePlayer(safeDelta);
    updateFog(safeDelta);
    updateTimer(safeDelta);
    updateNavigation(safeDelta);
    updateHUD();
  }

  function drawGround() {
    ctx.fillStyle = PALETTE.groundBase;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Darker moss/soil patches
    ctx.fillStyle = PALETTE.groundPatch;
    for (const patch of decorations.groundPatches) {
      ctx.beginPath();
      ctx.ellipse(patch.x, patch.y, patch.rx, patch.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPath() {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const tracePath = () => {
      ctx.beginPath();
      ctx.moveTo(PATH_POINTS[0].x, PATH_POINTS[0].y);
      for (let i = 1; i < PATH_POINTS.length - 1; i++) {
        const midX = (PATH_POINTS[i].x + PATH_POINTS[i + 1].x) / 2;
        const midY = (PATH_POINTS[i].y + PATH_POINTS[i + 1].y) / 2;
        ctx.quadraticCurveTo(PATH_POINTS[i].x, PATH_POINTS[i].y, midX, midY);
      }
      const last = PATH_POINTS[PATH_POINTS.length - 1];
      ctx.lineTo(last.x, last.y);
    };

    // Outer worn dirt edge
    tracePath();
    ctx.strokeStyle = PALETTE.pathEdge;
    ctx.lineWidth = 96;
    ctx.stroke();

    // Inner walking path
    tracePath();
    ctx.strokeStyle = PALETTE.pathCore;
    ctx.lineWidth = 68;
    ctx.stroke();

    // Subtle moonlit dust center
    tracePath();
    ctx.strokeStyle = PALETTE.pathDust;
    ctx.lineWidth = 28;
    ctx.stroke();
  }

  function drawGroundDecorations() {
    // Grass tufts
    ctx.strokeStyle = PALETTE.grass;
    ctx.lineWidth = 2;
    for (const g of decorations.grassTufts) {
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.lineTo(g.x - 5, g.y - 10);
      ctx.moveTo(g.x, g.y);
      ctx.lineTo(g.x, g.y - 13);
      ctx.moveTo(g.x, g.y);
      ctx.lineTo(g.x + 5, g.y - 9);
      ctx.stroke();
    }

    // Pale forest mushrooms
    for (const m of decorations.mushrooms) {
      ctx.fillStyle = "#3a352d";
      ctx.fillRect(m.x - 1, m.y - 4, 2, 5);
      ctx.fillStyle = PALETTE.mushroom;
      ctx.beginPath();
      ctx.arc(m.x, m.y - 4, 4, Math.PI, 0);
      ctx.fill();
    }

    // Bushes (non-blocking decoration)
    for (const b of decorations.bushes) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 6, b.r * 1.1, b.r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = PALETTE.bushDark;
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.4, b.y, b.r * 0.65, 0, Math.PI * 2);
      ctx.arc(b.x + b.r * 0.4, b.y + 2, b.r * 0.6, 0, Math.PI * 2);
      ctx.arc(b.x, b.y - b.r * 0.25, b.r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = PALETTE.bushLight;
      ctx.beginPath();
      ctx.arc(b.x - 3, b.y - b.r * 0.35, b.r * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRock(rock) {
    const r = rock.radius;

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(rock.x + 2, rock.y + 6, r * 1.15, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base rock shape
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(rock.x - r, rock.y + r * 0.35);
    ctx.lineTo(rock.x - r * 0.75, rock.y - r * 0.55);
    ctx.lineTo(rock.x + r * 0.1, rock.y - r * 0.8);
    ctx.lineTo(rock.x + r * 0.85, rock.y - r * 0.35);
    ctx.lineTo(rock.x + r, rock.y + r * 0.35);
    ctx.closePath();
    ctx.fill();

    // Mid tone facet
    ctx.fillStyle = PALETTE.rockMid;
    ctx.beginPath();
    ctx.moveTo(rock.x - r * 0.65, rock.y - r * 0.4);
    ctx.lineTo(rock.x + r * 0.1, rock.y - r * 0.75);
    ctx.lineTo(rock.x + r * 0.5, rock.y - r * 0.1);
    ctx.lineTo(rock.x - r * 0.3, rock.y + r * 0.1);
    ctx.closePath();
    ctx.fill();

    // Moonlight highlight edge
    ctx.fillStyle = PALETTE.rockLight;
    ctx.beginPath();
    ctx.arc(rock.x - r * 0.2, rock.y - r * 0.45, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTree(tree) {
    const s = tree.scale || 1;
    const x = tree.x;
    const y = tree.y;

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(x + 8 * s, y + 8 * s, 32 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(x - 8 * s, y - 36 * s, 16 * s, 40 * s);
    ctx.fillStyle = PALETTE.treeBark;
    ctx.fillRect(x - 3 * s, y - 34 * s, 5 * s, 34 * s);

    // Layered dark canopy
    ctx.fillStyle = PALETTE.canopyDark;
    ctx.beginPath();
    ctx.arc(x - 18 * s, y - 44 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(x + 18 * s, y - 42 * s, 25 * s, 0, Math.PI * 2);
    ctx.arc(x, y - 62 * s, 30 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.canopyMid;
    ctx.beginPath();
    ctx.arc(x - 8 * s, y - 58 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(x + 10 * s, y - 52 * s, 18 * s, 0, Math.PI * 2);
    ctx.fill();

    // Faint cold rim light on canopy
    ctx.fillStyle = PALETTE.canopyLight;
    ctx.beginPath();
    ctx.arc(x - 6 * s, y - 68 * s, 12 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer() {
    const x = player.x;
    const y = player.y;
    const bob = player.isMoving ? Math.sin(player.walkPhase) * 2.5 : 0;
    const step = player.isMoving ? Math.sin(player.walkPhase) * 4.5 : 0;

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots / walking legs
    ctx.fillStyle = "#1c1f22";
    ctx.fillRect(x - 6, y - 4 + step * 0.4, 4, 8);
    ctx.fillRect(x + 2, y - 4 - step * 0.4, 4, 8);

    // Dark cloak / torso
    ctx.fillStyle = "#2b423c";
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 3 + bob);
    ctx.lineTo(x + 9, y - 3 + bob);
    ctx.lineTo(x + 6, y - 18 + bob);
    ctx.lineTo(x - 6, y - 18 + bob);
    ctx.closePath();
    ctx.fill();

    // Head / hood
    ctx.fillStyle = "#c9b59e";
    ctx.beginPath();
    ctx.arc(x, y - 22 + bob, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1d2d28";
    ctx.beginPath();
    ctx.arc(x, y - 24 + bob, 7, Math.PI, 0);
    ctx.fill();

    // Directional eyes so facing is clear
    const lookX = player.facingX * 2.2;
    const lookY = player.facingY * 1.2;
    ctx.fillStyle = "#121816";
    ctx.fillRect(x - 2.5 + lookX, y - 22.5 + bob + lookY, 1.8, 2);
    ctx.fillRect(x + 1 + lookX, y - 22.5 + bob + lookY, 1.8, 2);

    // Small lantern held in front
    const lanternX = x + player.facingX * 12;
    const lanternY = y - 10 + bob + player.facingY * 4;
    const glow = ctx.createRadialGradient(lanternX, lanternY, 1, lanternX, lanternY, 26);
    glow.addColorStop(0, "rgba(255, 214, 138, 0.45)");
    glow.addColorStop(1, "rgba(255, 214, 138, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffd68a";
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLandmark(lm) {
    const { x, y, type } = lm;

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    ctx.beginPath();
    ctx.ellipse(x, y + 6, lm.radius * 1.35, lm.radius * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (type === "signpost") {
      // Wooden post + pointing arrow board
      ctx.fillStyle = "#3e2e22";
      ctx.fillRect(x - 3, y - 34, 6, 38);
      ctx.fillStyle = "#5c4634";
      ctx.beginPath();
      ctx.moveTo(x - 16, y - 28);
      ctx.lineTo(x + 12, y - 28);
      ctx.lineTo(x + 20, y - 23);
      ctx.lineTo(x + 12, y - 18);
      ctx.lineTo(x - 16, y - 18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#d9c8a9";
      ctx.fillRect(x - 10, y - 24, 18, 2);
    } else if (type === "monolith") {
      // Tall rune-carved stone monolith with faint cyan glow
      const glow = ctx.createRadialGradient(x, y - 24, 4, x, y - 24, 34);
      glow.addColorStop(0, "rgba(120, 210, 195, 0.25)");
      glow.addColorStop(1, "rgba(120, 210, 195, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y - 24, 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#2b3336";
      ctx.beginPath();
      ctx.moveTo(x - 16, y + 4);
      ctx.lineTo(x - 13, y - 42);
      ctx.lineTo(x, y - 54);
      ctx.lineTo(x + 13, y - 40);
      ctx.lineTo(x + 16, y + 4);
      ctx.closePath();
      ctx.fill();

      // Glowing carved rune
      ctx.strokeStyle = "#78d2c3";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 40);
      ctx.lineTo(x, y - 16);
      ctx.moveTo(x - 6, y - 30);
      ctx.lineTo(x + 6, y - 24);
      ctx.stroke();
    } else if (type === "ancient_tree") {
      // Distinctive pale-bark Hollow Oak
      ctx.fillStyle = "#3a3531";
      ctx.fillRect(x - 12, y - 44, 24, 48);
      ctx.fillStyle = "#524b45";
      ctx.fillRect(x - 7, y - 42, 7, 42);

      // Hollow opening
      ctx.fillStyle = "#0e1312";
      ctx.beginPath();
      ctx.ellipse(x + 2, y - 18, 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pale mist-tinted canopy
      ctx.fillStyle = "#162d27";
      ctx.beginPath();
      ctx.arc(x - 20, y - 52, 28, 0, Math.PI * 2);
      ctx.arc(x + 22, y - 50, 26, 0, Math.PI * 2);
      ctx.arc(x, y - 72, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2b4f45";
      ctx.beginPath();
      ctx.arc(x - 6, y - 74, 15, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === "lantern_post") {
      // Tall wrought-iron lantern post with warm beacon light
      const pulse = 0.88 + Math.sin(elapsedTime * 4) * 0.12;
      const glow = ctx.createRadialGradient(x + 12, y - 34, 2, x + 12, y - 34, 48 * pulse);
      glow.addColorStop(0, "rgba(255, 200, 110, 0.5)");
      glow.addColorStop(1, "rgba(255, 200, 110, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x + 12, y - 34, 48 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#222629";
      ctx.fillRect(x - 3, y - 48, 6, 52);
      ctx.fillRect(x - 3, y - 48, 18, 4);
      ctx.fillRect(x + 11, y - 44, 2, 8);

      ctx.fillStyle = "#ffd27d";
      ctx.fillRect(x + 8, y - 36, 8, 10);
      ctx.strokeStyle = "#1c2023";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 8, y - 36, 8, 10);
    }

    // Highlight the exit landmark once all earlier route objectives are complete
    if (
      type === "lantern_post" &&
      navigation.currentIndex === ROUTE_OBJECTIVES.length - 1 &&
      !navigation.won
    ) {
      ctx.fillStyle = "#ffd27d";
      ctx.font = "bold 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("EXIT", x, y - 56);
    }

    // Subtle name label when player is near a landmark
    const dist = Math.hypot(player.x - x, player.y - y);
    if (dist < 85) {
      lm.discovered = true;
      ctx.fillStyle = "rgba(216, 230, 223, 0.9)";
      ctx.font = "12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(lm.name, x, y - (type === "ancient_tree" ? 108 : 68));
    }
  }

  function drawSwitch(sw) {
    const { x, y, activated } = sw;

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pedestal base
    ctx.fillStyle = "#2b3236";
    ctx.fillRect(x - 8, y - 16, 16, 20);
    ctx.fillStyle = "#3e484e";
    ctx.fillRect(x - 11, y - 20, 22, 5);

    if (activated) {
      // Lit glowing flame
      const pulse = 0.88 + Math.sin(elapsedTime * 7) * 0.12;
      const glow = ctx.createRadialGradient(x, y - 26, 2, x, y - 26, 44 * pulse);
      glow.addColorStop(0, "rgba(255, 190, 95, 0.55)");
      glow.addColorStop(1, "rgba(255, 190, 95, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y - 26, 44 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffae42";
      ctx.beginPath();
      ctx.arc(x, y - 24, 7 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff0b3";
      ctx.beginPath();
      ctx.arc(x, y - 25, 3.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Unlit embers + interaction prompt when player is nearby
      ctx.fillStyle = "#4f3a34";
      ctx.beginPath();
      ctx.arc(x, y - 21, 4, 0, Math.PI * 2);
      ctx.fill();

      const dist = Math.hypot(player.x - x, player.y - y);
      if (dist < 56) {
        ctx.fillStyle = "rgba(10, 18, 15, 0.88)";
        ctx.beginPath();
        ctx.roundRect(x - 42, y - 48, 84, 20, 4);
        ctx.fill();
        ctx.fillStyle = "#ffd68a";
        ctx.font = "11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("[E] Activate", x, y - 34);
      }
    }
  }

  function drawWorldEntities() {
    // Depth-sort obstacles, landmarks, switches, and player together by y position
    const entities = [
      ...obstacles.map((obj) => ({ kind: obj.type, y: obj.y, data: obj })),
      ...landmarks.map((lm) => ({ kind: "landmark", y: lm.y, data: lm })),
      ...switches.map((sw) => ({ kind: "switch", y: sw.y, data: sw })),
      { kind: "player", y: player.y, data: player },
    ];
    entities.sort((a, b) => a.y - b.y);

    for (const entity of entities) {
      if (entity.kind === "tree") {
        drawTree(entity.data);
      } else if (entity.kind === "rock") {
        drawRock(entity.data);
      } else if (entity.kind === "landmark") {
        drawLandmark(entity.data);
      } else if (entity.kind === "switch") {
        drawSwitch(entity.data);
      } else if (entity.kind === "player") {
        drawPlayer();
      }
    }
  }

  function drawFogOverlay() {
    // Drifting ambient mist layers
    const offset1 = ((elapsedTime * 16) % (GAME_WIDTH + 400)) - 200;
    const offset2 = ((elapsedTime * 9) % (GAME_WIDTH + 500)) - 250;
    const driftAlpha = 0.04 + fog.density * 0.14;

    ctx.fillStyle = `rgba(148, 174, 164, ${driftAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(offset1, 210, 280, 62, 0, 0, Math.PI * 2);
    ctx.ellipse(offset2 + 220, 410, 320, 72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Radial visibility fog centered on the player (nearby area stays readable)
    const innerRadius = Math.max(36, fog.visionRadius * 0.35);
    const outerRadius = Math.max(120, fog.visionRadius * 1.45);
    const fogGradient = ctx.createRadialGradient(
      player.x,
      player.y - 10,
      innerRadius,
      player.x,
      player.y - 10,
      outerRadius
    );
    fogGradient.addColorStop(0, "rgba(18, 28, 24, 0)");
    fogGradient.addColorStop(0.55, `rgba(22, 34, 30, ${(fog.density * 0.55).toFixed(3)})`);
    fogGradient.addColorStop(1, `rgba(16, 26, 23, ${fog.density.toFixed(3)})`);
    ctx.fillStyle = fogGradient;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Subtle dark vignette around screen edges
    const vignette = ctx.createRadialGradient(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      200,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      520
    );
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(4, 8, 6, 0.58)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  }

  function drawHUD() {
    // Only transient toast messages & end-state overlays are drawn on the canvas;
    // the main HUD bar sits above the canvas so it never covers gameplay objects.
    if (navigation.message && !navigation.won && !gameState.timeUp) {
      ctx.fillStyle = "rgba(14, 24, 20, 0.9)";
      ctx.strokeStyle = "#6c9e8a";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(GAME_WIDTH / 2 - 175, 16, 350, 32, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e6f2ec";
      ctx.font = "13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(navigation.message, GAME_WIDTH / 2, 37);
    }

    if (gameState.timeUp) {
      ctx.fillStyle = "rgba(6, 12, 10, 0.75)";
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

      ctx.fillStyle = "#d98c7a";
      ctx.font = "34px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Lost in the Fog", GAME_WIDTH / 2, GAME_HEIGHT / 2 - 22);

      ctx.fillStyle = "#d8e6df";
      ctx.font = "16px system-ui, sans-serif";
      ctx.fillText(
        `Score: ${gameState.score} | Route: ${navigation.completedIds.length}/${ROUTE_OBJECTIVES.length} | Press R to restart`,
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 + 18
      );
    }
  }

  function render() {
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    drawGround();
    drawPath();
    drawGroundDecorations();
    drawWorldEntities();
    drawFogOverlay();
    drawHUD();
  }

  function gameLoop(timestamp) {
    const deltaTime = lastTimestamp ? (timestamp - lastTimestamp) / 1000 : 0;
    lastTimestamp = timestamp;

    update(deltaTime);
    render();

    animationFrameId = window.requestAnimationFrame(gameLoop);
  }

  function startLevel1() {
    restartGame();
    navigation.message = "Level 1: Follow the trail landmarks to the exit lantern.";
    navigation.messageTimer = 4;
  }

  function initGame() {
    canvas = document.getElementById("game-canvas");
    statusEl = document.getElementById("status");

    if (!canvas || !canvas.getContext) {
      console.error("Canvas is not supported in this browser.");
      return;
    }

    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;

    ctx = canvas.getContext("2d");
    if (!ctx) {
      console.error("Could not obtain 2D rendering context.");
      return;
    }

    hud.level = document.getElementById("hud-level");
    hud.score = document.getElementById("hud-score");
    hud.timer = document.getElementById("hud-timer");
    hud.progress = document.getElementById("hud-progress");
    hud.visibility = document.getElementById("hud-visibility");
    hud.resource = document.getElementById("hud-resource");
    hud.hint = document.getElementById("hud-hint");

    overlay.root = document.getElementById("level-complete-overlay");
    overlay.title = document.getElementById("complete-title");
    overlay.summary = document.getElementById("complete-summary");
    overlay.level = document.getElementById("final-level");
    overlay.landmarks = document.getElementById("final-landmarks");
    overlay.time = document.getElementById("final-time");
    overlay.score = document.getElementById("final-score");
    overlay.continueBtn = document.getElementById("continue-btn");
    overlay.replayBtn = document.getElementById("replay-btn");

    if (overlay.continueBtn) {
      overlay.continueBtn.addEventListener("click", startLevel2);
    }
    if (overlay.replayBtn) {
      overlay.replayBtn.addEventListener("click", () => {
        if (gameState.level === 2) {
          startLevel2();
        } else {
          startLevel1();
        }
      });
    }

    const hudRestartBtn = document.getElementById("hud-restart-btn");
    if (hudRestartBtn) {
      hudRestartBtn.addEventListener("click", () => {
        if (gameState.level === 2) {
          startLevel2();
        } else {
          startLevel1();
        }
      });
    }

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    startLevel1();

    if (statusEl) {
      statusEl.textContent = "Phase 15: WASD/Arrows move | E light brazier | F/Space lantern flare | R restart.";
    }

    if (animationFrameId) {
      window.cancelAnimationFrame(animationFrameId);
    }

    lastTimestamp = 0;
    animationFrameId = window.requestAnimationFrame(gameLoop);
    console.log("Fog Forest Phase 15 (Level 2 Integration) initialized.");
  }

  initGame();
})();
