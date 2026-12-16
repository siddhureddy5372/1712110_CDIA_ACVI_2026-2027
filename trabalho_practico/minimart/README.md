# MiniMart: The Daily Hustle

A browser-based 2D supermarket management game prototype built with HTML, CSS, JavaScript modules and Canvas 2D.

## Run it

Because the project uses JavaScript modules, run it through a local web server rather than opening `index.html` directly.

### Option A: Python (already installed on many systems)

From this folder:

```bash
python -m http.server 8000
```

Then open http://localhost:8000

### Option B: VS Code

Install the **Live Server** extension, right-click `index.html`, and choose **Open with Live Server**.

## Current prototype

- Pixel-art style tile-based supermarket map
- Player/shopkeeper movement using WASD or arrow keys
- Clickable shelves, fridge and checkout counter
- Separate game loop, input handling, map data and renderer modules

## Planned next milestones

1. Make the world and player movement more robust (collision and camera).
2. Add products, shelf capacity and inventory.
3. Add customers with shopping lists and basic movement.
4. Add checkout, revenue and daily closing.
5. Add employees, events, progression and saving.
6. Add the MiniMart Brain priority system.

Python backend is intentionally postponed. The first playable version is local single-player.
