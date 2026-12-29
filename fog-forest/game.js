(() => {
  const GAME_WIDTH = 800;
  const GAME_HEIGHT = 600;

  let canvas = null;
  let ctx = null;
  let statusEl = null;
  let lastTimestamp = 0;
  let elapsedTime = 0;
  let animationFrameId = null;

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

  function resizeCanvas() {
    if (!canvas) return;

    const paddingX = 32;
    const paddingY = 96;
    const maxWidth = Math.max(320, window.innerWidth - paddingX);
    const maxHeight = Math.max(240, window.innerHeight - paddingY);

    const scale = Math.min(maxWidth / GAME_WIDTH, maxHeight / GAME_HEIGHT);
    canvas.style.width = `${Math.floor(GAME_WIDTH * scale)}px`;
    canvas.style.height = `${Math.floor(GAME_HEIGHT * scale)}px`;
  }

  function update(deltaTime) {
    elapsedTime += deltaTime;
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

  function drawObstacles() {
    // Sort by y position for consistent depth overlap
    const sorted = [...obstacles].sort((a, b) => a.y - b.y);
    for (const obj of sorted) {
      if (obj.type === "tree") {
        drawTree(obj);
      } else if (obj.type === "rock") {
        drawRock(obj);
      }
    }
  }

  function drawFogOverlay() {
    const offset1 = ((elapsedTime * 16) % (GAME_WIDTH + 400)) - 200;
    const offset2 = ((elapsedTime * 9) % (GAME_WIDTH + 500)) - 250;

    ctx.fillStyle = PALETTE.fog;
    ctx.beginPath();
    ctx.ellipse(offset1, 210, 260, 55, 0, 0, Math.PI * 2);
    ctx.ellipse(offset2 + 220, 410, 300, 65, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle dark vignette around screen edges
    const vignette = ctx.createRadialGradient(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      180,
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      500
    );
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(4, 8, 6, 0.62)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  }

  function render() {
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    drawGround();
    drawPath();
    drawGroundDecorations();
    drawObstacles();
    drawFogOverlay();
  }

  function gameLoop(timestamp) {
    const deltaTime = lastTimestamp ? (timestamp - lastTimestamp) / 1000 : 0;
    lastTimestamp = timestamp;

    update(deltaTime);
    render();

    animationFrameId = window.requestAnimationFrame(gameLoop);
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

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    if (statusEl) {
      statusEl.textContent = "Phase 03: Dark forest environment loaded.";
    }

    if (animationFrameId) {
      window.cancelAnimationFrame(animationFrameId);
    }

    lastTimestamp = 0;
    animationFrameId = window.requestAnimationFrame(gameLoop);
    console.log("Fog Forest Phase 03 initialized.");
  }

  initGame();
})();
