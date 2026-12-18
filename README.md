# Whiteboard

An infinite whiteboard that runs in the browser. Sketch ideas, draw flowcharts and UML diagrams, plan with sticky notes and tables, and save your boards as files on your own computer. No account needed.

**Try it: [whiteboard-xi-eight.vercel.app](https://whiteboard-xi-eight.vercel.app/)**

![The editor with a UML class diagram, an arrow selected and its line labels in the style panel](docs/screenshots/editor.jpg)

## Features

**Drawing**
- Rectangles, diamonds, ellipses, lines, arrows, text, sticky notes, tables and a freehand pen
- Diagram shapes: start/end pill, input/output parallelogram, document, database cylinder, hexagon and a UML actor
- Arrows that attach to shapes and follow them when they move, straight or with right-angle elbows (drag an elbow's middle piece to move it, double-click it to reset)
- Arrowheads for UML and ER diagrams: arrow, open, hollow triangle, filled and hollow diamond, dot, bar and crow's foot
- Quick connect: hover a shape and click a **+** to add a connected copy beside it (or drag the **+** to another shape); Ctrl + arrow keys do the same
- Labels on lines and arrows: multiplicities at the ends (`1`, `0..1`, `*`, `1..*`) with one click, and a name in the middle, all moving with the line
- Images: paste a screenshot with Ctrl+V, drop picture files, or pick them from your computer

**Editing**
- Select, move, resize and rotate; group with Ctrl+G
- Style panel: colors, fills, line width, dashed and dotted lines, font size, opacity, and a clean or hand-drawn look
- Align and distribute, snap to grid, layer order
- Shapes line up with each other as you move, resize or draw them, with guide lines along matching edges and centers (hold Ctrl to go freely)
- Undo and redo, copy and paste (also between tabs), duplicate
- Tables with cell editing, Tab to move between cells, and resizable rows and columns

**Templates**
- UML: class, sequence, use case, activity and state machine diagrams
- Software: flowchart, ER diagram, system architecture
- Planning: mind map, Kanban board, SWOT, roadmap, org chart, retrospective
- A library of single pieces (class box, actor, lifeline, entity, database and more)

**Saving**
- Your board is saved in the browser automatically and comes back when you return
- Save to a `.board` file on your computer and open it again later. In Chrome and Edge, Ctrl+S saves straight back into the same file
- Laser pointer (K): a red trail that fades away, for presenting or screen sharing; it never changes the board
- Frames: named areas, like slides or separate diagrams on one board. What's inside moves with the frame; jump between frames (Page Down / Page Up) and export one on its own
- Lock things so they can't be moved or changed by accident (Ctrl+Shift+L; click a locked thing to unlock it)
- Find on board (Ctrl+F): search the text in shapes, notes, tables and line labels, and jump from match to match
- Export the board, or just the selection, as PNG, SVG or PDF (SVG and PDF stay sharp at any size)
- Share a link that opens a copy of the board: the board travels inside the link, so nothing is stored on a server

**Anywhere**
- Light and dark mode, or follow your computer (your colors are kept; only how they're shown changes)
- Works with mouse, trackpad, pen and touch: two fingers pan and pinch to zoom
- Install it as an app from Chrome or Edge (menu → Install app, or the install icon in the address bar); it then opens in its own window, works offline and opens `.board` files

## Screenshots

| Templates gallery | Hand-drawn look |
| --- | --- |
| ![Templates gallery](docs/screenshots/templates.jpg) | ![A flowchart in the hand-drawn look](docs/screenshots/flowchart-hand-drawn.jpg) |

| UML sequence diagram | Kanban board |
| --- | --- |
| ![A UML sequence diagram](docs/screenshots/sequence-diagram.jpg) | ![A Kanban board with sticky notes](docs/screenshots/kanban.jpg) |

| Dark mode | Frames |
| --- | --- |
| ![An activity diagram in dark mode, with the theme switch in the menu](docs/screenshots/dark-mode.jpg) | ![Two named frames on one board, with the frames list open](docs/screenshots/frames.jpg) |

| Export as PNG, SVG or PDF | Find on board |
| --- | --- |
| ![The export dialog, exporting one frame as SVG](docs/screenshots/export.jpg) | ![Find on board highlighting every match of "order"](docs/screenshots/find.jpg) |

| Alignment guides | Laser pointer |
| --- | --- |
| ![Pink guide lines while a box is dragged into line with others](docs/screenshots/guides.jpg) | ![The laser pointer's fading red trail circling a class](docs/screenshots/laser.jpg) |

## Getting started

You need [Node.js](https://nodejs.org/) 20.19 or newer (or 22.12+).

```bash
npm install
npm run dev
```

Then open the address it prints (usually http://localhost:5173).

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Type-check and build for production into `dist/` |
| `npm run preview` | Serve the production build locally (this is where installing and offline use can be tried) |
| `npm run lint` | Check the code with oxlint |

## Keyboard shortcuts

Press `?` in the app to see them all. The main ones:

| Keys | Action |
| --- | --- |
| `V` `H` `R` `D` `O` `A` `L` `T` `S` `B` `F` `P` `E` `K` | Select, hand, rectangle, diamond, ellipse, arrow, line, text, sticky note, table, frame, pen, eraser, laser pointer |
| `Ctrl + Z` / `Ctrl + Shift + Z` | Undo / redo |
| `Ctrl + C` / `Ctrl + V` / `Ctrl + D` | Copy / paste / duplicate |
| `Ctrl + G` / `Ctrl + Shift + G` | Group / ungroup |
| `Ctrl + S` / `Ctrl + O` | Save / open a `.board` file |
| `Ctrl + Shift + E` | Export a PNG picture |
| `Shift + 1` | Zoom to fit everything |
| `Ctrl + '` | Snap to grid on or off |
| `Ctrl` while dragging | Move freely, without lining up with other shapes |

## Built with

- [React](https://react.dev/) and TypeScript, built with [Vite](https://vite.dev/)
- [Konva](https://konvajs.org/) (`react-konva`) for the canvas
- [Zustand](https://zustand.docs.pmnd.rs/) for app state
- [Tailwind CSS](https://tailwindcss.com/) for the interface
- [rough.js](https://roughjs.com/) for the hand-drawn look and [perfect-freehand](https://github.com/steveruizok/perfect-freehand) for pen strokes
- [idb-keyval](https://github.com/jakearchibald/idb-keyval) for saving in the browser
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) for the installable, offline app
- Hosted on [Vercel](https://vercel.com/), with Vercel Web Analytics and Speed Insights

## Project layout

```
src/
  components/   the canvas, toolbar, style panel, dialogs and menus
  hooks/        tools (select, draw, text, eraser) and keyboard, camera and clipboard handling
  lib/          element types and geometry, arrows, tables, templates, saving and export
  store/        app state: elements, camera, history, style, files and settings
public/         favicon and app icons
docs/           screenshots for this README
```
