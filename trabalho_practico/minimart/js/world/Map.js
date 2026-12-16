import { PRODUCTS } from "../data/products.js";

const FLOOR = 0;
const WALL = 1;
const SHELF = 2;
const CHECKOUT = 3;
const FRIDGE = 4;

function tileRange(x0, x1, y0, y1) {
  const tiles = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) tiles.push({ x, y });
  }
  return tiles;
}

function fixture(config) {
  const product = config.productId ? PRODUCTS[config.productId] : null;
  return {
    id: config.id,
    type: config.type,
    name: config.name,
    description: config.description,
    tiles: config.tiles,
    productId: config.productId ?? null,
    productName: product?.name ?? "",
    capacity: config.capacity ?? 0,
    stock: 0,
    wholesale: product?.wholesale ?? 0,
    price: product?.price ?? 0,
  };
}

export function createStoreMap() {
  const width = 30;
  const height = 18;
  const tileSize = 32;
  const tiles = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      x === 0 || y === 0 || x === width - 1 || y === height - 1 ? WALL : FLOOR
    )
  );

  for (let x = 5; x <= 10; x++) {
    tiles[5][x] = SHELF;
    tiles[9][x] = SHELF;
    tiles[10][x] = SHELF;
    tiles[14][x] = SHELF;
  }
  for (let y = 5; y <= 9; y++) tiles[y][15] = FRIDGE;
  for (let y = 3; y <= 4; y++) {
    for (let x = 22; x <= 26; x++) tiles[y][x] = CHECKOUT;
  }

  const fixtures = [
    fixture({
      id: "cereal",
      type: "shelf",
      name: "Cereal shelf",
      productId: "cereal",
      capacity: 8,
      tiles: tileRange(5, 10, 5, 5),
      description: "Breakfast aisle. Restock it, then set a price customers will pay.",
    }),
    fixture({
      id: "snacks",
      type: "shelf",
      name: "Snacks shelf",
      productId: "snacks",
      capacity: 8,
      tiles: tileRange(5, 10, 9, 9),
      description: "Impulse snacks. A lower price sells faster through the day.",
    }),
    fixture({
      id: "pantry",
      type: "shelf",
      name: "Pantry shelf",
      productId: "pantry",
      capacity: 8,
      tiles: tileRange(5, 10, 10, 10),
      description: "Cans and dry goods. Customers take one item per visit.",
    }),
    fixture({
      id: "home",
      type: "shelf",
      name: "Household shelf",
      productId: "home",
      capacity: 8,
      tiles: tileRange(5, 10, 14, 14),
      description: "Cleaning supplies and household basics.",
    }),
    fixture({
      id: "drinks",
      type: "fridge",
      name: "Drinks fridge",
      productId: "drinks",
      capacity: 10,
      tiles: tileRange(15, 15, 5, 9),
      description: "Cold drinks. Keep it stocked or customers will walk out.",
    }),
    fixture({
      id: "checkout",
      type: "checkout",
      name: "Checkout counter",
      tiles: tileRange(22, 26, 3, 4),
      description: "Customers line up here. Stand beside the counter and press E to serve them immediately.",
    }),
  ];

  const blocked = new Set(["26,13", "27,13", "26,14", "27,14", "26,15", "27,15"]);
  const queue = [
    { x: 22, y: 5, occupant: null },
    { x: 23, y: 5, occupant: null },
    { x: 24, y: 5, occupant: null },
    { x: 25, y: 5, occupant: null },
    { x: 26, y: 5, occupant: null },
  ];

  return {
    width,
    height,
    tileSize,
    tiles,
    fixtures,
    queue,
    isWalkable(x, y) {
      if (x < 0 || y < 0 || x >= width || y >= height) return false;
      if (blocked.has(`${x},${y}`)) return false;
      return tiles[y][x] === FLOOR;
    },
    getFixtureAt(x, y) {
      return fixtures.find((item) => item.tiles.some((tile) => tile.x === x && tile.y === y)) ?? null;
    },
    stockRatioAt(x, y) {
      const item = this.getFixtureAt(x, y);
      if (!item?.capacity) return 1;
      return item.stock / item.capacity;
    },
  };
}
