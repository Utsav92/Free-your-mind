# Free Your Mind — 3D Divine Darshan & Bhajans Library

Interactive 3D Hindu deity darshan experience built with Three.js, Vite, and an Express REST API backend.

## Features
- **3D Darshan (`index.html` / `darshan.html`)**: Interactive Three.js viewer for 12 deities with Draco-compressed `.glb` models, OrbitControls, bilingual English & Hindi metadata, and mobile WebXR AR placement.
- **Devotional Rituals**: Procedural 3D Virtual Diya aarti orbit, 3D falling flower petals, temple bell / pooja bell / shankh sounds, chanting playback, and English/Hindi story narrations.
- **Bhajans & Songs Library (`songs.html` & Darshan Drawer)**: 94 curated tracks (58 bhajans, aartis, chalisas & stotrams with English & Hindi lyrics, 12 sacred chants, and 24 bilingual deity narrations), search/filters, favorites, play counts, and custom audio upload (`POST /api/songs`).

## Local Setup

```bash
npm install
```

Start the Express backend (port `3001`):

```bash
npm run server
```

In a second terminal, start the Vite dev server (port `5173`):

```bash
npm run dev
```

## Production Build

```bash
npm run build
npm run server
```
