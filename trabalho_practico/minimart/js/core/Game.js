import { GameLoop } from "./GameLoop.js";
import { Input } from "./Input.js";
import { Renderer } from "../rendering/Renderer.js";
import { createStoreMap } from "../world/Map.js";
import { closestTile, findPath, standTiles } from "../systems/pathfinding.js";
import { createCustomer, followPath } from "../entities/Customer.js";
import { formatMoney } from "../data/products.js";

const DAY_LENGTH = 90;
const MAX_CUSTOMERS = 5;
const PLAYER_SPEED = 4.6;
const CUSTOMER_SPEED = 2.5;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.map = createStoreMap();
    this.player = { x: 7, y: 8 };
    this.input = new Input();
    this.renderer = new Renderer(canvas);
    this.customers = [];
    this.floaters = [];
    this.messages = ["Click a shelf, then restock it. Open the store when you are ready."];
    this.logVersion = 1;
    this.renderedLogVersion = 0;
    this.cash = 50000;
    this.day = 1;
    this.daySales = 0;
    this.dayExpenses = 0;
    this.dayCustomers = 0;
    this.customersServed = 0;
    this.phase = "closed";
    this.timeLeft = DAY_LENGTH;
    this.spawnIn = 1.4;
    this.selection = null;
    this.hover = null;
    this.openedOnce = false;
    this.closedOnce = false;
    this.loop = new GameLoop((dt) => this.update(dt), () => this.render());
    this.bindUi();
    this.canvas.addEventListener("click", (event) => this.handleClick(event));
    this.canvas.addEventListener("mousemove", (event) => this.handleHover(event));
    this.canvas.addEventListener("mouseleave", () => {
      this.hover = null;
    });
    this.refreshUi();
  }

  start() {
    this.loop.start();
  }

  bindUi() {
    this.dom = {
      day: document.querySelector("#day"),
      cash: document.querySelector("#cash"),
      customers: document.querySelector("#customers"),
      title: document.querySelector("#selection-title"),
      description: document.querySelector("#selection-description"),
      fixturePanel: document.querySelector("#fixture-panel"),
      stockFill: document.querySelector("#stock-fill"),
      stockLabel: document.querySelector("#stock-label"),
      priceRow: document.querySelector("#price-row"),
      priceLabel: document.querySelector("#price-label"),
      wholesaleLabel: document.querySelector("#wholesale-label"),
      restockBtn: document.querySelector("#restock-btn"),
      priceDown: document.querySelector("#price-down"),
      priceUp: document.querySelector("#price-up"),
      storeHeading: document.querySelector("#store-heading"),
      storeStatus: document.querySelector("#store-status"),
      storeToggle: document.querySelector("#store-toggle"),
      eventLog: document.querySelector("#event-log"),
      indicator: document.querySelector("#live-indicator"),
      report: document.querySelector("#day-report"),
      reportTitle: document.querySelector("#report-title"),
      reportBody: document.querySelector("#report-body"),
      nextDay: document.querySelector("#next-day"),
      checks: {
        stock: document.querySelector("#check-stock"),
        customer: document.querySelector("#check-customer"),
        open: document.querySelector("#check-open"),
        close: document.querySelector("#check-close"),
      },
    };
    this.dom.restockBtn.addEventListener("click", () => {
      const fixture = this.selectedFixture();
      if (fixture?.productId) this.restock(fixture);
    });
    this.dom.priceDown.addEventListener("click", () => this.changePrice(-50));
    this.dom.priceUp.addEventListener("click", () => this.changePrice(50));
    this.dom.storeToggle.addEventListener("click", () => this.toggleStore());
    this.dom.nextDay.addEventListener("click", () => this.startNextDay());
  }

  update(dt) {
    if (this.phase !== "summary") {
      this.movePlayer(dt);
      if (this.input.consumePress("e")) this.interact();
      this.updateCustomers(dt);
      this.updateSpawning(dt);
      this.updateFloaters(dt);
      if (this.phase === "closing" && this.customers.length === 0) this.finishDay();
    }
    this.input.endFrame();
    this.refreshUi();
  }

  movePlayer(dt) {
    let dx = 0;
    let dy = 0;
    if (this.input.isDown("ArrowLeft", "a")) dx -= 1;
    if (this.input.isDown("ArrowRight", "d")) dx += 1;
    if (this.input.isDown("ArrowUp", "w")) dy -= 1;
    if (this.input.isDown("ArrowDown", "s")) dy += 1;
    if (dx && dy) {
      const scale = 1 / Math.SQRT2;
      dx *= scale;
      dy *= scale;
    }
    const distance = PLAYER_SPEED * dt;
    this.tryMove(dx * distance, 0);
    this.tryMove(0, dy * distance);
  }

  tryMove(dx, dy) {
    const nextX = this.player.x + dx;
    const nextY = this.player.y + dy;
    if (this.canOccupy(nextX, nextY)) {
      this.player.x = nextX;
      this.player.y = nextY;
    }
  }

  canOccupy(x, y) {
    const points = [
      [x + 0.22, y + 0.2],
      [x + 0.78, y + 0.2],
      [x + 0.22, y + 0.88],
      [x + 0.78, y + 0.88],
    ];
    return points.every(([px, py]) => this.map.isWalkable(Math.floor(px), Math.floor(py)));
  }

  interact() {
    const paying = this.customers.find((customer) => customer.state === "pay");
    if (paying && this.playerNearCheckout()) {
      this.completeSale(paying);
      return;
    }
    const fixture = this.nearestStockFixture(1.75);
    if (fixture) {
      this.selection = { type: "fixture", id: fixture.id };
      this.restock(fixture);
      return;
    }
    this.log("Stand next to a shelf to restock, or at the checkout to serve a customer.");
  }

  updateSpawning(dt) {
    if (this.phase !== "open") return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this.beginClosing();
      return;
    }
    this.spawnIn -= dt;
    if (this.spawnIn > 0) return;
    this.spawnIn = 4 + Math.random() * 3.5;
    this.trySpawn();
  }

  trySpawn() {
    if (this.customers.length >= MAX_CUSTOMERS) return;
    const stocked = this.map.fixtures.filter((fixture) => fixture.productId && fixture.stock > 0);
    if (!stocked.length) return;
    const count = Math.min(stocked.length, Math.random() < 0.4 ? 2 : 1);
    const picks = stocked
      .slice()
      .sort(() => Math.random() - 0.5)
      .slice(0, count)
      .map((fixture) => ({ fixtureId: fixture.id }));
    const customer = createCustomer(picks);
    this.customers.push(customer);
    this.planCustomer(customer);
    this.log("A customer walked in.");
  }

  updateCustomers(dt) {
    for (const customer of [...this.customers]) {
      const beforeX = customer.x;
      const beforeY = customer.y;
      if (customer.state === "wait-queue") {
        customer.wait += dt;
        customer.queueWait += dt;
        if (customer.wait >= 0.3) {
          customer.wait = 0;
          this.sendToCheckout(customer);
        }
        if (customer.state === "wait-queue" && customer.queueWait > 10) this.completeSale(customer);
      } else if (customer.state === "pay") {
        customer.wait += dt;
        const service = this.playerNearCheckout() ? 0.35 : 1.2;
        if (customer.wait >= service) this.completeSale(customer);
      } else if (customer.state === "shop" || customer.state === "queue" || customer.state === "leave") {
        const arrived = followPath(customer, dt, customer.state === "leave" ? 3.2 : CUSTOMER_SPEED);
        if (arrived) this.onArrive(customer);
      }
      const moved = Math.hypot(customer.x - beforeX, customer.y - beforeY);
      if (customer.state === "pay" || customer.state === "wait-queue" || moved > 0.01) customer.stuck = 0;
      else customer.stuck += dt;
      if (customer.stuck > 8) this.removeCustomer(customer);
    }
  }

  onArrive(customer) {
    if (!this.customers.includes(customer)) return;
    if (customer.state === "shop") this.pickupAndContinue(customer);
    else if (customer.state === "queue") {
      customer.state = "pay";
      customer.wait = 0;
    } else if (customer.state === "leave") this.removeCustomer(customer);
  }

  pickupAndContinue(customer) {
    const wanted = customer.list[0];
    const fixture = wanted ? this.fixtureById(wanted.fixtureId) : null;
    if (fixture && fixture.stock > 0) {
      fixture.stock -= 1;
      customer.carrying.push({ name: fixture.productName, price: fixture.price });
      this.addFloater(customer.x, customer.y - 0.2, fixture.productName);
    } else if (fixture) {
      this.log(`${fixture.productName} was out of stock.`);
    }
    customer.list.shift();
    this.planCustomer(customer);
  }

  planCustomer(customer) {
    while (customer.list.length) {
      const next = customer.list[0];
      const fixture = this.fixtureById(next.fixtureId);
      if (!fixture || fixture.stock <= 0) {
        customer.list.shift();
        continue;
      }
      const stand = closestTile(standTiles(this.map, fixture), customer);
      if (!stand || !this.assignPath(customer, stand)) {
        customer.list.shift();
        continue;
      }
      customer.state = "shop";
      customer.fixtureId = fixture.id;
      return;
    }
    if (customer.carrying.length) this.sendToCheckout(customer);
    else this.sendToExit(customer);
  }

  sendToCheckout(customer) {
    const slotIndex = this.map.queue.findIndex((slot) => slot.occupant == null);
    if (slotIndex === -1) {
      customer.state = "wait-queue";
      return;
    }
    const slot = this.map.queue[slotIndex];
    slot.occupant = customer.id;
    customer.slotIndex = slotIndex;
    if (!this.assignPath(customer, slot)) {
      slot.occupant = null;
      customer.slotIndex = -1;
      customer.state = "wait-queue";
      return;
    }
    customer.state = "queue";
  }

  sendToExit(customer) {
    this.freeSlot(customer);
    if (!this.assignPath(customer, { x: 3, y: 16 })) {
      this.removeCustomer(customer);
      return;
    }
    customer.state = "leave";
  }

  assignPath(customer, goal) {
    const path = findPath(this.map, customer, goal);
    if (!path) return false;
    customer.path = path;
    return true;
  }

  completeSale(customer) {
    if (!this.customers.includes(customer)) return;
    const total = customer.carrying.reduce((sum, item) => sum + item.price, 0);
    this.freeSlot(customer);
    if (total > 0) {
      this.cash += total;
      this.daySales += total;
      this.dayCustomers += 1;
      this.customersServed += 1;
      this.addFloater(customer.x, customer.y - 0.4, `+${formatMoney(total)}`);
      const names = customer.carrying.map((item) => item.name).join(", ");
      this.log(`Sale ${formatMoney(total)} — ${names}.`);
    } else {
      this.log("A customer left without buying.");
    }
    customer.carrying = [];
    customer.list = [];
    this.sendToExit(customer);
  }

  removeCustomer(customer) {
    this.freeSlot(customer);
    this.customers = this.customers.filter((entry) => entry !== customer);
    if (this.selection?.type === "customer" && this.selection.id === customer.id) this.selection = null;
  }

  freeSlot(customer) {
    if (customer.slotIndex < 0) return;
    const slot = this.map.queue[customer.slotIndex];
    if (slot?.occupant === customer.id) slot.occupant = null;
    customer.slotIndex = -1;
  }

  restock(fixture) {
    const room = fixture.capacity - fixture.stock;
    if (room <= 0) {
      this.log(`${fixture.name} is already full.`);
      return;
    }
    const affordable = Math.floor(this.cash / fixture.wholesale);
    const qty = Math.min(room, affordable);
    if (qty <= 0) {
      this.log(`You need ${formatMoney(fixture.wholesale)} to order ${fixture.productName}.`);
      return;
    }
    const cost = qty * fixture.wholesale;
    this.cash -= cost;
    this.dayExpenses += cost;
    fixture.stock += qty;
    this.addFloater(fixture.tiles[0].x, fixture.tiles[0].y, `+${qty}`);
    this.log(`Ordered ${qty} ${fixture.productName} for ${formatMoney(cost)}.`);
  }

  changePrice(delta) {
    const fixture = this.selectedFixture();
    if (!fixture?.productId) return;
    const next = Math.min(fixture.wholesale * 4, Math.max(fixture.wholesale, fixture.price + delta));
    if (next === fixture.price) return;
    fixture.price = next;
    this.log(`${fixture.productName} price is now ${formatMoney(next)}.`);
  }

  toggleStore() {
    if (this.phase === "closed") this.openStore();
    else if (this.phase === "open") this.beginClosing();
  }

  openStore() {
    if (!this.hasStock()) {
      this.log("Stock at least one shelf before opening.");
      return;
    }
    this.phase = "open";
    this.openedOnce = true;
    this.spawnIn = 1.2;
    this.log(`Day ${this.day} is open. Customers will use the entrance.`);
  }

  beginClosing() {
    if (this.phase !== "open") return;
    this.phase = "closing";
    this.log("The doors are shut. Serve anyone still shopping.");
    if (this.customers.length === 0) this.finishDay();
  }

  finishDay() {
    if (this.phase === "summary") return;
    this.phase = "summary";
    this.closedOnce = true;
    const profit = this.daySales - this.dayExpenses;
    this.dom.reportTitle.textContent = `Day ${this.day} closed`;
    this.dom.reportBody.textContent = `Served ${this.dayCustomers} customers. Sales ${formatMoney(this.daySales)}. Stock orders ${formatMoney(this.dayExpenses)}. Day result ${formatMoney(profit)}. Cash on hand ${formatMoney(this.cash)}.`;
    this.dom.report.hidden = false;
  }

  startNextDay() {
    this.day += 1;
    this.daySales = 0;
    this.dayExpenses = 0;
    this.dayCustomers = 0;
    this.timeLeft = DAY_LENGTH;
    this.phase = "closed";
    this.spawnIn = 1.4;
    for (const customer of [...this.customers]) this.removeCustomer(customer);
    this.dom.report.hidden = true;
    this.log(`Day ${this.day}. Shelves keep their stock. Open when you are ready.`);
  }

  handleClick(event) {
    const tile = this.tileFromEvent(event);
    if (!tile) return;
    const customer = this.customerAt(tile.x, tile.y);
    if (customer) {
      this.selection = { type: "customer", id: customer.id };
      return;
    }
    const fixture = this.map.getFixtureAt(tile.x, tile.y);
    this.selection = fixture ? { type: "fixture", id: fixture.id } : null;
  }

  handleHover(event) {
    const tile = this.tileFromEvent(event);
    this.hover = tile ? this.map.getFixtureAt(tile.x, tile.y) : null;
    this.canvas.style.cursor = this.hover || (tile && this.customerAt(tile.x, tile.y)) ? "pointer" : "crosshair";
  }

  tileFromEvent(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const x = Math.floor(((event.clientX - rect.left) * scaleX) / this.map.tileSize);
    const y = Math.floor(((event.clientY - rect.top) * scaleY) / this.map.tileSize);
    if (x < 0 || y < 0 || x >= this.map.width || y >= this.map.height) return null;
    return { x, y };
  }

  customerAt(x, y) {
    return this.customers.find((customer) => Math.round(customer.x) === x && Math.round(customer.y) === y) ?? null;
  }

  selectedFixture() {
    if (this.selection?.type !== "fixture") return null;
    return this.fixtureById(this.selection.id);
  }

  fixtureById(id) {
    return this.map.fixtures.find((fixture) => fixture.id === id) ?? null;
  }

  nearestStockFixture(range) {
    let best = null;
    let bestDistance = range;
    for (const fixture of this.map.fixtures) {
      if (!fixture.productId) continue;
      const distance = this.distanceToFixture(fixture);
      if (distance <= bestDistance) {
        best = fixture;
        bestDistance = distance;
      }
    }
    return best;
  }

  distanceToFixture(fixture) {
    const px = this.player.x + 0.5;
    const py = this.player.y + 0.5;
    let best = Infinity;
    for (const tile of fixture.tiles) {
      best = Math.min(best, Math.hypot(tile.x + 0.5 - px, tile.y + 0.5 - py));
    }
    return best;
  }

  playerNearCheckout() {
    const checkout = this.fixtureById("checkout");
    return checkout ? this.distanceToFixture(checkout) <= 2.2 : false;
  }

  hasStock() {
    return this.map.fixtures.some((fixture) => fixture.stock > 0);
  }

  prompt() {
    if (this.phase === "summary") return "";
    if (this.playerNearCheckout() && this.customers.some((customer) => customer.state === "pay")) return "E  Serve";
    const fixture = this.nearestStockFixture(1.75);
    if (fixture && fixture.stock < fixture.capacity) return "E  Restock";
    return "";
  }

  highlights() {
    const marks = [];
    const selected = this.selectedFixture();
    const hover = this.hover && this.hover !== selected ? this.hover : null;
    if (hover) {
      for (const tile of hover.tiles) marks.push({ ...tile, color: "#d5e7b4", strong: false });
    }
    if (selected) {
      for (const tile of selected.tiles) marks.push({ ...tile, color: "#fff2a8", strong: true });
    }
    if (this.selection?.type === "customer") {
      const customer = this.customers.find((entry) => entry.id === this.selection.id);
      if (customer) marks.push({ x: Math.round(customer.x), y: Math.round(customer.y), color: "#fff2a8", strong: true });
    }
    return marks;
  }

  addFloater(x, y, text) {
    this.floaters.push({ x, y, text, age: 0, life: 1.15 });
  }

  updateFloaters(dt) {
    for (const floater of this.floaters) {
      floater.age += dt;
      floater.y -= dt * 0.55;
    }
    this.floaters = this.floaters.filter((floater) => floater.age < floater.life);
  }

  log(message) {
    this.messages.unshift(message);
    this.messages.length = Math.min(this.messages.length, 6);
    this.logVersion += 1;
  }

  refreshUi() {
    this.dom.day.textContent = String(this.day);
    this.dom.cash.textContent = formatMoney(this.cash);
    this.dom.customers.textContent = String(this.dayCustomers);
    this.renderSelection();
    this.renderStore();
    this.renderChecklist();
    this.renderLog();
    const labels = { closed: "○ CLOSED", open: "● OPEN", closing: "● CLOSING", summary: "● DAY DONE" };
    this.dom.indicator.textContent = labels[this.phase];
    this.dom.indicator.classList.toggle("warn", this.phase !== "open");
  }

  renderSelection() {
    const fixture = this.selectedFixture();
    const customer = this.selection?.type === "customer"
      ? this.customers.find((entry) => entry.id === this.selection.id)
      : null;
    if (customer) {
      this.dom.title.textContent = `Customer ${customer.id}`;
      this.dom.description.textContent = this.describeCustomer(customer);
      this.dom.fixturePanel.hidden = true;
      return;
    }
    if (!fixture) {
      this.dom.title.textContent = "Nothing selected";
      this.dom.description.textContent = "Click a shelf, the fridge, the checkout, or a customer.";
      this.dom.fixturePanel.hidden = true;
      return;
    }
    this.dom.title.textContent = fixture.name;
    this.dom.description.textContent = fixture.description;
    this.dom.fixturePanel.hidden = false;
    if (!fixture.productId) {
      const waiting = this.customers.filter((entry) => ["queue", "pay", "wait-queue"].includes(entry.state)).length;
      this.dom.stockFill.style.width = `${Math.min(100, waiting * 20)}%`;
      this.dom.stockLabel.textContent = waiting === 1 ? "1 customer at the counter." : `${waiting} customers at the counter.`;
      this.dom.priceRow.hidden = true;
      this.dom.wholesaleLabel.hidden = true;
      this.dom.restockBtn.hidden = true;
      return;
    }
    const ratio = fixture.capacity ? fixture.stock / fixture.capacity : 0;
    const room = fixture.capacity - fixture.stock;
    const affordable = Math.floor(this.cash / fixture.wholesale);
    const qty = Math.min(room, affordable);
    this.dom.stockFill.style.width = `${Math.round(ratio * 100)}%`;
    this.dom.stockLabel.textContent = `${fixture.stock} / ${fixture.capacity} ${fixture.productName} on the shelf.`;
    this.dom.priceRow.hidden = false;
    this.dom.wholesaleLabel.hidden = false;
    this.dom.restockBtn.hidden = false;
    this.dom.priceLabel.textContent = formatMoney(fixture.price);
    this.dom.wholesaleLabel.textContent = `Wholesale ${formatMoney(fixture.wholesale)} each.`;
    this.dom.priceDown.disabled = fixture.price <= fixture.wholesale;
    this.dom.priceUp.disabled = fixture.price >= fixture.wholesale * 4;
    this.dom.restockBtn.disabled = qty <= 0;
    if (room <= 0) this.dom.restockBtn.textContent = "Fully stocked";
    else if (affordable <= 0) this.dom.restockBtn.textContent = `Need ${formatMoney(fixture.wholesale)}`;
    else this.dom.restockBtn.textContent = `Restock ${qty} · ${formatMoney(qty * fixture.wholesale)}`;
  }

  describeCustomer(customer) {
    const wanted = customer.list
      .map((item) => this.fixtureById(item.fixtureId)?.productName)
      .filter(Boolean);
    const carrying = customer.carrying.map((item) => item.name);
    const total = customer.carrying.reduce((sum, item) => sum + item.price, 0);
    const states = {
      shop: "Walking the aisles.",
      queue: "Heading to the checkout.",
      pay: "Waiting to pay. Press E beside the counter to serve them.",
      "wait-queue": "Waiting for a free checkout spot.",
      leave: "Leaving the store.",
    };
    return `${states[customer.state] ?? "In the store."} Still wants ${wanted.join(", ") || "nothing else"}. Basket: ${carrying.join(", ") || "empty"} (${formatMoney(total)}).`;
  }

  renderStore() {
    const clock = formatClock(this.timeLeft);
    if (this.phase === "closed") {
      this.dom.storeHeading.textContent = `Closed · Day ${this.day}`;
      this.dom.storeStatus.textContent = this.hasStock()
        ? "Shelves have stock. Open the doors to let customers in."
        : "Order stock onto a shelf, then open for the day.";
      this.dom.storeToggle.disabled = !this.hasStock();
      this.dom.storeToggle.textContent = this.hasStock() ? "Open store" : "Stock a shelf first";
    } else if (this.phase === "open") {
      this.dom.storeHeading.textContent = `Open · ${clock} left`;
      this.dom.storeStatus.textContent = `${this.customers.length} shoppers inside. Stand at the checkout to serve faster.`;
      this.dom.storeToggle.disabled = false;
      this.dom.storeToggle.textContent = "Close for the day";
    } else if (this.phase === "closing") {
      this.dom.storeHeading.textContent = "Closing";
      this.dom.storeStatus.textContent = this.customers.length
        ? `${this.customers.length} customers still inside.`
        : "Wrapping up the day.";
      this.dom.storeToggle.disabled = true;
      this.dom.storeToggle.textContent = "Closing…";
    } else {
      this.dom.storeHeading.textContent = `Day ${this.day} complete`;
      this.dom.storeStatus.textContent = "Review the day, then start the next one. Stock stays on the shelves.";
      this.dom.storeToggle.disabled = true;
      this.dom.storeToggle.textContent = "Day complete";
    }
  }

  renderChecklist() {
    setCheck(this.dom.checks.stock, this.hasStock());
    setCheck(this.dom.checks.customer, this.customersServed > 0);
    setCheck(this.dom.checks.open, this.openedOnce);
    setCheck(this.dom.checks.close, this.closedOnce);
  }

  renderLog() {
    if (this.renderedLogVersion === this.logVersion) return;
    this.renderedLogVersion = this.logVersion;
    this.dom.eventLog.replaceChildren(
      ...this.messages.map((message) => {
        const item = document.createElement("li");
        item.textContent = message;
        return item;
      })
    );
  }

  render() {
    this.renderer.draw({
      map: this.map,
      player: this.player,
      customers: this.customers,
      floaters: this.floaters,
      highlights: this.highlights(),
      prompt: this.prompt(),
    });
  }
}

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const remain = total % 60;
  return `${minutes}:${String(remain).padStart(2, "0")}`;
}

function setCheck(element, done) {
  if (!element) return;
  const mark = element.querySelector("span");
  mark.className = done ? "check" : "pending";
  mark.textContent = done ? "✓" : "○";
}
