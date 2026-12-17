# Whiteboard

An infinite-canvas whiteboard: draw shapes, connect them with arrows, add text, tables and screenshots, and save your boards.

## Stack

- React + TypeScript, built with Vite
- Konva (`react-konva`) for the canvas
- Zustand for app state
- Tailwind CSS for the interface
- IndexedDB (`idb-keyval`) for saving in the browser

## Run it

```bash
npm install
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

## Scripts

- `npm run dev`: start the dev server
- `npm run build`: type-check and build for production into `dist/`
- `npm run preview`: serve the production build locally
- `npm run lint`: lint the code
