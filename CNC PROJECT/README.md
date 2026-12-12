# Dijkstra Routing Simulator — Computer Networks (OSI Network Layer)

An interactive, client-side educational web application that demonstrates how **Dijkstra's Shortest Path First (SPF)** algorithm operates at the **OSI Network Layer (Layer 3)** to calculate least-cost routes between routers, similar to the **OSPF** link-state routing protocol.

## Features

- **Interactive Network Topology Visualization (Cytoscape.js)**:
  - Draggable circular router nodes (`R1`, `R2`, `R3`, ...) and weighted bidirectional connections.
  - Distinct visual states for Normal, Source, Destination, Shortest Path, Examining, Visited, and Failed routers, as well as Active, Shortest Path, Examining, and Failed links.
- **Dynamic Dijkstra Algorithm Engine (`dijkstra.js`)**:
  - Pure JavaScript implementation separated from UI logic.
  - Computes shortest paths dynamically for any source/destination pair and network topology.
  - Rejects negative link weights and handles unreachable/disconnected destinations gracefully.
- **Step-by-Step Algorithm Simulation**:
  - Play, Pause, Next Step, Previous Step, Reset Simulation, and adjustable playback speed.
  - Displays the current router being examined, active neighbor link, visited/unvisited sets, live distance and previous-router table, distance update badges, and beginner-friendly English explanations at every step.
- **Link Failure & Router Failure Simulation**:
  - Disable and restore any individual link or router (from the Fault Simulation panel or by clicking directly on the graph).
  - Automatically recalculates the shortest path and highlights how the routing decision changes (or reports when no alternate path exists).
- **Interactive Network Editing**:
  - Add/delete routers, add/delete connections, edit link costs, generate random connected networks, and reset to the default 6-router network.
  - Validates against duplicate router IDs, self-loops, duplicate links, and negative/invalid costs.
- **Built-In Study Guide ("Learn Dijkstra's Algorithm")**:
  - Plain-language explanations of computer networks, routers, the OSI Network Layer, routing, link costs, Dijkstra's algorithm, OSPF link-state routing, advantages, limitations, and a worked example synced with the default network.

## Project Structure

```text
c:\CNC PROJECT\
├── index.html    # Main dashboard layout, modals, and "Learn Dijkstra's Algorithm" section
├── style.css     # Dark-navy networking dashboard styling and responsive layout
├── dijkstra.js   # Standalone Dijkstra Shortest Path algorithm & step-trace engine
├── script.js     # Cytoscape.js graph controller, simulation player, fault & edit UI logic
└── README.md     # Project documentation and setup instructions
```

## How to Run

No backend, database, build step, or login is required.

### Option 1: Open Directly in a Browser
1. Open the project folder (`c:\CNC PROJECT`).
2. Double-click `index.html` to open it in Chrome, Edge, Firefox, or Safari.

> **Note:** An active internet connection is needed on first load to fetch **Cytoscape.js** from CDN (`cdnjs.cloudflare.com`).

### Option 2: VS Code Live Server
1. Open the project folder in Visual Studio Code.
2. Install the **Live Server** extension (if not already installed).
3. Right-click `index.html` and choose **Open with Live Server**.

## Default Network Topology

| Router 1 | Router 2 | Link Cost |
| :---: | :---: | :---: |
| R1 | R2 | 4 |
| R1 | R3 | 2 |
| R2 | R3 | 1 |
| R2 | R4 | 5 |
| R3 | R4 | 8 |
| R3 | R5 | 10 |
| R4 | R5 | 2 |
| R4 | R6 | 6 |
| R5 | R6 | 3 |

- **Default Source:** `R1`
- **Default Destination:** `R6`
- **Computed Shortest Path:** `R1 → R3 → R2 → R4 → R5 → R6` (**Total Cost:** `13`, **Hops:** `5`)

## Where Dijkstra's Algorithm Is Implemented

The algorithm is isolated in [`dijkstra.js`](./dijkstra.js) inside `DijkstraEngine.runDijkstra(nodes, edges, sourceId, destinationId)`:
1. Validates all routers and ensures all edge weights are non-negative (`validateGraph`).
2. Builds an active bidirectional adjacency list excluding disabled routers and failed links (`buildAdjacencyList`).
3. Initializes `distances[source] = 0` and all other active router distances to `Infinity`.
4. Repeatedly selects the unvisited router with the smallest tentative distance, relaxes all of its unvisited active neighbors, updates `distances` and `previous`, and records a complete snapshot for step-by-step playback.
5. Reconstructs the final optimal path via `reconstructPath` and returns the path, edges, total cost, hop count, distance table, and step trace.
