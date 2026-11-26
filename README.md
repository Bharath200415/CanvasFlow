# CanvasFlow

CanvasFlow is a local-first, hand-drawn style whiteboard and real-time collaboration platform (inspired by Excalidraw) featuring an HTML5 Canvas 2D rendering engine, an event-sourced state & undo/redo manager, and a WebSocket room server for multi-user editing and live cursor presence.

The platform lets users sketch locally with zero backend dependency (persisted in `localStorage`) or start a live collaboration session via a shareable room link (`/?roomId=<uuid>`), synchronizing shape mutations and remote cursors across participants with Zod-validated messages and inverse-event conflict resolution.

**Live demo:** [canvasflow.bharathships.me](https://canvasflow.bharathships.me/)

---

## High-Level Architecture

```mermaid
flowchart TD
    U[User] -->|Draw / Pan / Style / Undo| FE[React + Canvas 2D Frontend]
    FE <-->|Zustand Stores| CM[CanvasManager]

    subgraph Client [Frontend Engine]
        CM --> TM[ToolManager — Input & Active Tool]
        CM --> SM[ShapeManager — Shapes & Event Log]
        CM --> HM[HistoryManager — Undo / Redo]
        CM --> COL[Collab — Sync & Cursors]
        SM <-->|Solo Mode| LS[(localStorage)]
    end

    COL <-->|WebSocket JSON + Zod| WS[Backend WebSocket Server]

    subgraph Server [Backend Room Server]
        WS -->|createRoom / joinRoom| RM[Room Manager]
        RM -->|getCurrentState / setCurrentState| ROOM[Room Instance]
        ROOM -->|addEvent -> eventAdded| RM
        ROOM -->|playerPositionUpdate| RM
        ROOM -->|Assign Name| PNG[Random Player Name Generator]
    end
```

---

## What This Repo Contains

- `frontend/` - React 19 + Canvas 2D whiteboard app with drawing tools, style controls, undo/redo history, `localStorage` persistence, and real-time collaboration client
- `backend/` - Node.js + `ws` WebSocket server managing collaboration rooms, event validation/broadcasting, and live cursor presence
- `README.md` - this guide

---

## Core Flow

1. **Local Drawing & Persistence**: Users open the app and draw directly on an HTML5 Canvas 2D surface (`CanvasManager`, `ToolManager`, `ShapeManager`). Every mutation is recorded as a typed `shapeUpdateEvent` (`addShape`, `updateEnclosingRectangle`, `updateProperty`, `deleteShape`) along with an inverse event for undo/redo (`HistoryManager`) and persisted to `localStorage`.
2. **Start Collaboration**: Clicking the share button triggers `CanvasManager.startCollab()`, opens a WebSocket connection to the backend, and sends `{ roomId: null, payload: { type: "createRoom" } }`.
3. **Room Bootstrap**: The backend (`index.ts`) generates a UUID `roomId`, instantiates a `Room` in `waitingForInitEvents` state, and requests the host's existing canvas via `getCurrentState`.
4. **Initial State Upload**: The host serializes its non-selection shape events and replies with `setCurrentState`. The server populates the room log, marks the room `active`, assigns a unique `"Adjective Noun"` name (`utils/playerName.ts`), and responds with `roomJoined`. The frontend updates the URL to `/?roomId=<roomId>` and displays the shareable link.
5. **Joining a Session**: Another user opening `/?roomId=<roomId>` sends `joinRoom`. The room sends back the full `events` log and existing `players` cursor positions via `setCurrentState`, assigns the joiner a random name, and emits `roomJoined`.
6. **Real-Time Event Sync & Conflict Resolution**: Local edits send `addEvent` to the room. `Room.ts` validates the event against its `shapes` set, links `prevEventId` for ordering, and broadcasts `eventAdded` to all connected clients. If a client receives an out-of-order event, `Collab.ts` rolls back conflicting local events using stored inverse events and replays the authoritative event.
7. **Live Cursor Presence & Cleanup**: Pointer movements emit `playerPositionUpdate`, which the room relays to all other participants. When all players disconnect, the room enters `closed` state and is automatically deleted after 5 minutes unless someone rejoins.

---

## Service Layout & Technology Stack

| Layer | Folder | Technology / Packages |
|---|---|---|
| **Frontend Whiteboard & UI** | `frontend/` | React 19, TypeScript, Vite 7, Tailwind CSS 4, Zustand 5, React Router 7, Sonner, HTML5 Canvas 2D |
| **Frontend Validation** | `frontend/` | Zod 4 (`src/types/wsZodSchemas.ts`) |
| **WebSocket Room Server** | `backend/` | Node.js, TypeScript, `ws`, Zod 4 (`types/zodSchemas.ts`) |
| **Containerization** | `backend/` | Docker (`node:22`, exposes port `3001`) |

---

## Local Setup

### Prerequisites

- Node.js 18+ (Node 22 used in backend Docker image)
- npm

---

### Step 1: Environment Configuration

Create a `frontend/.env` file pointing the frontend to your WebSocket backend:

```env
VITE_BACKEND_WEBSOCKET_URL=ws://localhost:3001
```

*(Optional)* For the backend, `PORT` defaults to `3001` if not set.

---

### Step 2: Start the WebSocket Backend

```bash
cd backend
npm install
npm run dev
# Runs WebSocket server on ws://localhost:3001
```

Or run the compiled build / Docker container:

```bash
# Production build
npm run build
npm start

# Or via Docker
docker build -t canvasflow-backend .
docker run -p 3001:3001 canvasflow-backend
```

---

### Step 3: Run the Frontend App

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Drawing works locally even without the backend running; the backend is required when starting or joining a collaboration room.

---

## Operational Details

- **Port Mapping**:
  - `http://localhost:5173` -> Frontend Whiteboard App (Vite dev server)
  - `ws://localhost:3001` -> Backend WebSocket Room Server (`PORT` env var overrides default `3001`)
- **Supported Tools & Features**:
  - **Tools**: Selection, Hand (Pan), Rectangle, Diamond (Rotated Rectangle), Circle (Ellipse), Arrow (`straight` / `curve` / `snake`), Line, Pen, Text, Eraser, plus Image paste from clipboard and Tool Lock
  - **Styling & Canvas**: Stroke/fill colors, fill styles (`line`, `crosslines`, `fill`), stroke width & style, corner radius, opacity, font family (`hand`, `code`, `normal`) & size, light/dark theme, zoom controls, and `Delete`/`Backspace` to remove selected shapes
- **Room Lifecycle & Memory Cleanup**: Rooms with 0 connected players transition to `closed` and are retained for 5 minutes in case a participant reconnects before being deleted from memory (`backend/index.ts`).
- **Additional Docs**: See [frontend/README.md](frontend/README.md) and [backend/README.md](backend/README.md) for package-specific scripts, schemas, and folder trees.
