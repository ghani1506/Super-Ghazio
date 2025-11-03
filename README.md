# Super Platformer (Mario‑style, original assets)

A lightweight, keyboard‑controlled platformer with **3 levels**, built in plain HTML/CSS/JS for easy hosting on **GitHub Pages**.
Your face (cropped) is used as the player’s head (`assets/head.png`).

## Controls
- **← →** Move
- **Z** or **Space** Jump
- **X** Dash

## How to run locally
Just open `index.html` in a browser.

## Deploy to GitHub Pages
1. Create a new GitHub repo (e.g., `super-platformer`).
2. Upload **all files** from this folder.
3. In GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
4. Select branch `main` and folder `/ (root)`. Save.
5. Wait ~30s, then visit the URL shown under Pages (something like `https://<yourname>.github.io/super-platformer/`).

## Notes
- This project is original and intentionally avoids Nintendo IP (no copyrighted sprites, sounds, or names). 
- Levels are defined inside `main.js`. Tweak tile maps in the `makeLevel*()` functions.
