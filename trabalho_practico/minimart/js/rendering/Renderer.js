const COLORS = {
  floor: "#8eaa78",
  floorAlt: "#84a06f",
  wall: "#46564a",
  shelf: "#9b6845",
  shelfDark: "#68452f",
  fridge: "#78b8c2",
  checkout: "#d6b66e",
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;
  }

  draw(view) {
    const { map, player, customers, floaters, highlights, prompt } = view;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        this.drawTile(x, y, map.tiles[y][x], map.tileSize, map.stockRatioAt(x, y));
      }
    }
    this.drawDecorations(map);
    for (const customer of customers) this.drawCustomer(customer, map.tileSize);
    this.drawPlayer(player, map.tileSize);
    for (const highlight of highlights) this.drawHighlight(highlight, map.tileSize);
    this.drawFloaters(floaters, map.tileSize);
    if (prompt) this.drawPrompt(player, map.tileSize, prompt);
  }

  drawTile(x, y, type, size, stockRatio) {
    const ctx = this.ctx;
    const px = x * size;
    const py = y * size;
    if (type === 1) {
      ctx.fillStyle = COLORS.wall;
      ctx.fillRect(px, py, size, size);
      ctx.fillStyle = "#5e705f";
      ctx.fillRect(px + 2, py + 2, size - 4, 5);
      return;
    }
    ctx.fillStyle = (x + y) % 2 ? COLORS.floor : COLORS.floorAlt;
    ctx.fillRect(px, py, size, size);
    ctx.strokeStyle = "rgba(45,70,48,.12)";
    ctx.strokeRect(px + 0.5, py + 0.5, size, size);
    if (type === 2) this.drawShelf(px, py, size, stockRatio);
    if (type === 3) this.drawCheckout(px, py, size);
    if (type === 4) this.drawFridge(px, py, size, stockRatio);
  }

  drawShelf(px, py, size, stockRatio) {
    const ctx = this.ctx;
    ctx.fillStyle = COLORS.shelfDark;
    ctx.fillRect(px + 3, py + 4, size - 6, size - 7);
    ctx.fillStyle = COLORS.shelf;
    ctx.fillRect(px + 4, py + 3, size - 8, size - 10);
    const boxes = stockRatio <= 0 ? 0 : Math.max(1, Math.ceil(stockRatio * 3));
    ctx.fillStyle = stockRatio > 0.66 ? "#f3e7a1" : stockRatio > 0.33 ? "#e6c56a" : "#d2a15a";
    for (let i = 0; i < boxes; i++) ctx.fillRect(px + 7 + i * 7, py + 7, 4, 12);
    ctx.fillStyle = "#533c2c";
    ctx.fillRect(px + 3, py + 25, size - 6, 3);
  }

  drawCheckout(px, py, size) {
    const ctx = this.ctx;
    ctx.fillStyle = "#8b7044";
    ctx.fillRect(px + 2, py + 7, size - 4, size - 9);
    ctx.fillStyle = COLORS.checkout;
    ctx.fillRect(px + 2, py + 4, size - 4, 8);
    ctx.fillStyle = "#f3dfa8";
    ctx.fillRect(px + 6, py + 15, 8, 5);
  }

  drawFridge(px, py, size, stockRatio) {
    const ctx = this.ctx;
    ctx.fillStyle = "#4d8490";
    ctx.fillRect(px + 3, py + 3, size - 6, size - 6);
    ctx.fillStyle = stockRatio > 0 ? COLORS.fridge : "#3f6870";
    ctx.fillRect(px + 5, py + 5, size - 10, size - 10);
    ctx.fillStyle = stockRatio > 0 ? "#e0f6ee" : "#27484e";
    ctx.fillRect(px + 23, py + 8, 2, 15);
    if (stockRatio > 0) {
      ctx.fillStyle = "#f4fff8";
      const cans = Math.max(1, Math.ceil(stockRatio * 3));
      for (let i = 0; i < cans; i++) ctx.fillRect(px + 8, py + 8 + i * 6, 8, 4);
    }
  }

  drawDecorations(map) {
    const ctx = this.ctx;
    const s = map.tileSize;
    ctx.fillStyle = "#b5a16d";
    ctx.fillRect(2 * s, 15 * s, 4 * s, s);
    ctx.fillStyle = "#6b7854";
    ctx.fillRect(26 * s, 13 * s, 2 * s, 3 * s);
    ctx.fillStyle = "#d4c38e";
    ctx.font = "10px monospace";
    ctx.fillText("ENTRANCE", 2 * s + 5, 15 * s + 20);
  }

  drawCustomer(customer, size) {
    const ctx = this.ctx;
    const x = Math.round(customer.x * size);
    const y = Math.round(customer.y * size);
    ctx.fillStyle = "rgba(20,30,20,.25)";
    ctx.fillRect(x + 8, y + 22, 16, 3);
    ctx.fillStyle = "#3a2a22";
    ctx.fillRect(x + 10, y + 4, 12, 5);
    ctx.fillStyle = "#e0b090";
    ctx.fillRect(x + 11, y + 6, 10, 8);
    ctx.fillStyle = customer.color;
    ctx.fillRect(x + 9, y + 14, 14, 9);
    ctx.fillStyle = "#2c2c2c";
    ctx.fillRect(x + 10, y + 23, 5, 3);
    ctx.fillRect(x + 17, y + 23, 5, 3);
    if (customer.carrying.length) {
      ctx.fillStyle = "#f0c66b";
      ctx.fillRect(x + 22, y + 15, 6, 6);
    }
  }

  drawPlayer(player, size) {
    const ctx = this.ctx;
    const x = Math.round(player.x * size);
    const y = Math.round(player.y * size);
    ctx.fillStyle = "rgba(30,40,30,.25)";
    ctx.fillRect(x + 5, y + 25, 22, 4);
    ctx.fillStyle = "#5b3e31";
    ctx.fillRect(x + 8, y + 4, 16, 8);
    ctx.fillStyle = "#d99c72";
    ctx.fillRect(x + 9, y + 7, 14, 11);
    ctx.fillStyle = "#416b9a";
    ctx.fillRect(x + 6, y + 17, 20, 11);
    ctx.fillStyle = "#263a55";
    ctx.fillRect(x + 7, y + 27, 7, 4);
    ctx.fillRect(x + 19, y + 27, 7, 4);
    ctx.fillStyle = "#f5e4bd";
    ctx.fillRect(x + 14, y + 11, 2, 2);
    ctx.fillRect(x + 19, y + 11, 2, 2);
  }

  drawHighlight(highlight, size) {
    const ctx = this.ctx;
    ctx.strokeStyle = highlight.color;
    ctx.lineWidth = highlight.strong ? 2 : 1;
    ctx.strokeRect(highlight.x * size + 2, highlight.y * size + 2, size - 4, size - 4);
    ctx.lineWidth = 1;
  }

  drawFloaters(floaters, size) {
    const ctx = this.ctx;
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    for (const floater of floaters) {
      ctx.globalAlpha = Math.max(0, 1 - floater.age / floater.life);
      ctx.fillStyle = "#f4f8df";
      ctx.fillText(floater.text, floater.x * size + size / 2, floater.y * size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";
  }

  drawPrompt(player, size, prompt) {
    const ctx = this.ctx;
    const x = Math.round(player.x * size);
    const y = Math.round(player.y * size) - 6;
    ctx.font = "10px monospace";
    const width = ctx.measureText(prompt).width + 10;
    ctx.fillStyle = "rgba(17,24,18,.92)";
    ctx.fillRect(x, y - 12, width, 14);
    ctx.fillStyle = "#f4f7ea";
    ctx.fillText(prompt, x + 5, y - 2);
  }
}
