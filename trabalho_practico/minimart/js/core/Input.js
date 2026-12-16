function normalize(key) {
  return key.length === 1 ? key.toLowerCase() : key;
}

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    window.addEventListener("keydown", (event) => {
      const key = normalize(event.key);
      if (event.key.startsWith("Arrow")) event.preventDefault();
      if (!event.repeat) this.pressed.add(key);
      this.keys.add(key);
    });
    window.addEventListener("keyup", (event) => {
      this.keys.delete(normalize(event.key));
    });
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.pressed.clear();
    });
  }

  isDown(...keys) {
    return keys.some((key) => this.keys.has(key));
  }

  consumePress(...keys) {
    return keys.some((key) => this.pressed.delete(key));
  }

  endFrame() {
    this.pressed.clear();
  }
}
