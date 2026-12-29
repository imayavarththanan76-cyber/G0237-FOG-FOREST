(() => {
  const canvas = document.getElementById("game-canvas");
  const statusEl = document.getElementById("status");

  if (!canvas || !canvas.getContext) {
    console.error("Canvas is not supported in this browser.");
    return;
  }

  const ctx = canvas.getContext("2d");

  // Clear background
  ctx.fillStyle = "#16241f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Placeholder message
  ctx.fillStyle = "#9ec4b5";
  ctx.font = "24px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Fog Forest — Phase 01 Ready", canvas.width / 2, canvas.height / 2);

  if (statusEl) {
    statusEl.textContent = "All files loaded successfully.";
  }

  console.log("Fog Forest game.js loaded without errors.");
})();
