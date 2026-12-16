function make(id) {
  return {
    id,
    hidden: false,
    textContent: "",
    className: "",
    disabled: false,
    style: {},
    classList: { toggle() {} },
    addEventListener() {},
    querySelector() {
      return { className: "", textContent: "" };
    },
    replaceChildren() {},
  };
}

const els = new Map();
globalThis.window = { addEventListener() {} };
globalThis.document = {
  querySelector(sel) {
    const id = sel.slice(1);
    if (!els.has(id)) els.set(id, make(id));
    return els.get(id);
  },
};

const { Game } = await import("./js/core/Game.js");
const canvas = {
  width: 960,
  height: 576,
  style: {},
  getContext() {
    return new Proxy({}, { get: () => () => ({ width: 10 }) });
  },
  addEventListener() {},
};
const game = new Game(canvas);
const cereal = game.fixtureById("cereal");
const snacks = game.fixtureById("snacks");
const drinks = game.fixtureById("drinks");
game.restock(cereal);
game.restock(snacks);
game.restock(drinks);
console.log("stock", cereal.stock, snacks.stock, drinks.stock, "cash", game.cash);
game.openStore();
game.trySpawn();
game.trySpawn();
console.log("spawned", game.customers.map((c) => ({ id: c.id, state: c.state, path: c.path.length, list: c.list, x: c.x, y: c.y })));

let sold = false;
for (let i = 0; i < 60 * 40; i++) {
  game.update(1 / 60);
  if (game.dayCustomers > 0) {
    sold = true;
    console.log("sold at frame", i, "cash", game.cash, "customers", game.dayCustomers, "left", game.customers.length);
    break;
  }
}
if (!sold) {
  console.log("NO SALE", game.customers.map((c) => ({
    id: c.id,
    state: c.state,
    x: +c.x.toFixed(2),
    y: +c.y.toFixed(2),
    path: c.path.length,
    list: c.list.length,
    carrying: c.carrying.length,
    stuck: +c.stuck.toFixed(2),
    slot: c.slotIndex,
  })));
  console.log("phase", game.phase, "msgs", game.messages);
}
game.beginClosing();
for (let i = 0; i < 60 * 30 && game.phase !== "summary"; i++) game.update(1 / 60);
console.log("phase", game.phase, "report hidden", els.get("day-report")?.hidden, "body", els.get("report-body")?.textContent);
