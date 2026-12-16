const SHIRTS = ["#c45b4a", "#3d7ea6", "#c48a3a", "#7a5ea7", "#3f8f6b", "#b86b8a"];
let nextId = 1;

export function createCustomer(list) {
  const id = nextId++;
  return {
    id,
    x: 3,
    y: 16,
    color: SHIRTS[id % SHIRTS.length],
    list: list.map((item) => ({ ...item })),
    carrying: [],
    state: "shop",
    path: [],
    wait: 0,
    queueWait: 0,
    stuck: 0,
    slotIndex: -1,
    fixtureId: null,
  };
}

export function followPath(entity, dt, speed) {
  if (!entity.path.length) return true;
  const target = entity.path[0];
  const dx = target.x - entity.x;
  const dy = target.y - entity.y;
  const distance = Math.hypot(dx, dy);
  const step = speed * dt;
  if (distance <= step || distance === 0) {
    entity.x = target.x;
    entity.y = target.y;
    entity.path.shift();
    return entity.path.length === 0;
  }
  entity.x += (dx / distance) * step;
  entity.y += (dy / distance) * step;
  return false;
}
