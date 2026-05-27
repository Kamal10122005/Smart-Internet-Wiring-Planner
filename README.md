# 🌐 Smart Internet Wiring Planner

An interactive web app that lets you place buildings on a canvas and finds the optimal internet wiring using graph algorithms.

> DAA (Design and Analysis of Algorithms) Project

---

## 🧠 Algorithms

| Algorithm | Does What | Color |
|---|---|---|
| Prim's | Minimum cost wiring for all buildings | 🟢 Green |
| Kruskal's | Same as Prim's, different approach | 🟠 Orange |
| Dijkstra's | Shortest path between two buildings | 🟣 Purple |

---

## 🛠️ Tech Stack
- **Frontend** — HTML, CSS, JavaScript (Canvas API)
- **Backend** — Node.js + Express
- **Algorithms** — C program (`mst.c`)

---

## 🖥️ How to Use
1. Click canvas to place buildings
2. Select Source & Destination
3. Pick an algorithm
4. Click ⚡ Generate

---

## 📁 Files
```
├── index.html   → UI & canvas
├── style.css    → Dark theme
├── script.js    → Canvas drawing & API calls
├── server.js    → Node.js backend
└── mst.c        → All 3 algorithms in C
```
