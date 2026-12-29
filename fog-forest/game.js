(() => {
  const GAME_WIDTH = 800;
  const GAME_HEIGHT = 600;

  let canvas = null;
  let ctx = null;
  let statusEl = null;
  let lastTimestamp = 0;
  let elapsedTime = 0;
  let animationFrameId = null;

  function resizeCanvas() {
    if (!canvas) return;

    const paddingX = 32;
    const paddingY = 96;
    const maxWidth = Math.max(320, window.innerWidth - paddingX);
    const maxHeight = Math.max(240, window.innerHeight - paddingY);

    const scale = Math.min(maxWidth / GAME_WIDTH, maxHeight / GAME_HEIGHT);
    const displayWidth = Math.floor(GAME_WIDTH * scale);
    const displayHeight = Math.floor(GAME_HEIGHT * scale);

    canvas.style.width = `${displayWidth}px`;
    canvas.style.height = `${displayHeight}px`;
  }

  function update(deltaTime) {
    elapsedTime += deltaTime;
  }

  function drawBackground() {
    // Sky / forest canopy gradient
    const skyGradient = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    skyGradient.addColorStop(0, "#0b1411");
    skyGradient.addColorStop(0.55, "#162922");
    skyGradient.addColorStop(1, "#0d1a15");
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Subtle distant fog bands to verify animation loop
    const fogOffset1 = (elapsedTime * 18) % (GAME_WIDTH + 300) - 150;
    const fogOffset2 = (elapsedTime * 10) % (GAME_WIDTH + 400) - 200;

    ctx.fillStyle = "rgba(158, 196, 181, 0.08)";
    ctx.fillRect(fogOffset1 - 200, 220, 420, 70);
    ctx.fillRect(fogOffset2 - 100, 310, 520, 80);

    // Ground plane
    ctx.fillStyle = "#102019";
    ctx.fillRect(0, 470, GAME_WIDTH, GAME_HEIGHT - 470);

    ctx.strokeStyle = "#2b473c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 470);
    ctx.lineTo(GAME_WIDTH, 470);
    ctx.stroke();
  }

  function render() {
    // Clear the canvas each frame
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Draw temporary background
    drawBackground();

    // Title & status overlay
    ctx.fillStyle = "#9ec4b5";
    ctx.font = "28px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Fog Forest — Phase 02 Ready", GAME_WIDTH / 2, 120);

    ctx.fillStyle = "#7ca394";
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText(
      `Canvas: ${GAME_WIDTH}x${GAME_HEIGHT} | Time: ${elapsedTime.toFixed(1)}s`,
      GAME_WIDTH / 2,
      155
    );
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
      statusEl.textContent = "Game loop running — resize window to test scaling.";
    }

    if (animationFrameId) {
      window.cancelAnimationFrame(animationFrameId);
    }

    lastTimestamp = 0;
    animationFrameId = window.requestAnimationFrame(gameLoop);
    console.log("Fog Forest Phase 02 initialized.");
  }

  initGame();
})();
