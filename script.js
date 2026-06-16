const canvas  = document.getElementById('canvas');
const ctx     = canvas.getContext('2d');
const canvasArea = document.getElementById('canvasArea');

let nodes      = [];
let mstResult  = null;
let mode       = 'add';
let algo       = 'prim';
let hoveredNode = -1;
let selSrc     = 0;   // source building index
let selDest    = -1;  // -1 = all, else specific dest index
let animProgress = 0;
let animating    = false;

const NODE_R = 14;
const COLORS = {
    node:     '#00e5ff',
    edge:     'rgba(37,44,58,0.7)',
    prim:     '#39ff14',
    kruskal:  '#ff6b35',
    dijkstra: '#c77dff',
    selected: '#ffffff',
};

const COMPLEXITY = { prim: 'O(V²)', kruskal: 'O(E log E)', dijkstra: 'O(V²)' };

// ── Resize ──
function resize() {
    canvas.width  = canvasArea.clientWidth;
    canvas.height = canvasArea.clientHeight;
    draw();
}
window.addEventListener('resize', resize);
resize();

// ── Canvas Events ──
canvas.addEventListener('click', (e) => {
    const { x, y } = getXY(e);
    if (mode === 'add') {
        if (getNodeAt(x, y) !== -1) return;
        nodes.push({ x, y, id: nodes.length });
        mstResult = null;
        updateDropdowns();
        updateUI();
        draw();
    } else if (mode === 'delete') {
        const idx = getNodeAt(x, y);
        if (idx !== -1) {
            nodes.splice(idx, 1);
            nodes.forEach((n, i) => n.id = i);
            mstResult = null;
            if (selSrc  >= nodes.length) selSrc  = 0;
            if (selDest >= nodes.length) selDest = -1;
            updateDropdowns();
            updateUI();
            draw();
        }
    }
});

canvas.addEventListener('mousemove', (e) => {
    const { x, y } = getXY(e);
    const prev = hoveredNode;
    hoveredNode = getNodeAt(x, y);
    if (hoveredNode !== prev) draw();
    canvas.style.cursor = hoveredNode !== -1 ? 'pointer' : (mode === 'add' ? 'crosshair' : 'default');
});

canvas.addEventListener('mouseleave', () => { hoveredNode = -1; draw(); });

function getXY(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
}

function getNodeAt(x, y) {
    for (let i = nodes.length - 1; i >= 0; i--)
        if (Math.hypot(nodes[i].x - x, nodes[i].y - y) <= NODE_R + 4) return i;
    return -1;
}

// ── Mode / Algo ──
function setMode(m) {
    mode = m;
    document.getElementById('modeAdd').classList.toggle('active', m === 'add');
    document.getElementById('modeDel').classList.toggle('active', m === 'delete');
    document.getElementById('modeTag').textContent = 'MODE: ' + (m === 'add' ? 'ADD NODE' : 'DELETE NODE');
}

function setAlgo(a) {
    algo = a;
    document.getElementById('algoPrim').className     = 'algo-btn' + (a === 'prim'     ? ' active-prim'     : '');
    document.getElementById('algoKruskal').className  = 'algo-btn' + (a === 'kruskal'  ? ' active-kruskal'  : '');
    document.getElementById('algoDijkstra').className = 'algo-btn' + (a === 'dijkstra' ? ' active-dijkstra' : '');

    ['cxPrim','cxKruskal','cxDijkstra'].forEach(id => document.getElementById(id).classList.remove('active-row'));
    if (a === 'prim')     document.getElementById('cxPrim').classList.add('active-row');
    if (a === 'kruskal')  document.getElementById('cxKruskal').classList.add('active-row');
    if (a === 'dijkstra') document.getElementById('cxDijkstra').classList.add('active-row');

    document.getElementById('complexityBadge').textContent = COMPLEXITY[a] || 'O(V²)';

    if (mstResult) { renderResult(); onPathChange(); }
    else draw();
}

function onPathChange() {
    selSrc  = parseInt(document.getElementById('selSrc').value);
    selDest = parseInt(document.getElementById('selDest').value);
    if (mstResult) renderPathResult();
    draw();
}

// ── Generate ──
async function generate() {
    if (nodes.length < 2) return;
    document.getElementById('loader').classList.add('active');
    document.getElementById('statusTag').textContent = 'Computing...';

    try {
        const res = await fetch('/mst', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nodes, src: selSrc })
        });
        if (!res.ok) throw new Error('Server error');
        mstResult = await res.json();
        renderResult();
        renderPathResult();
        animateEdges();
    } catch (err) {
        document.getElementById('statusTag').textContent = 'Error: ' + err.message;
    } finally {
        document.getElementById('loader').classList.remove('active');
    }
}

// ── Render full result (stats + edge list) ──
function renderResult() {
    if (!mstResult) return;

    document.getElementById('statPrimBlock').style.display    = 'none';
    document.getElementById('statKruskalBlock').style.display = 'none';
    document.getElementById('statDijkstraBlock').style.display = 'none';
    document.getElementById('edgesSection').style.display     = 'block';

    const list = document.getElementById('edgeList');
    list.innerHTML = '';

    if (algo === 'prim') {
        document.getElementById('statPrimBlock').style.display = 'block';
        document.getElementById('statPrim').innerHTML = mstResult.prim.total.toFixed(1) + ' <span>units</span>';
        document.getElementById('edgeListTitle').textContent = "Prim's MST Edges";
        mstResult.prim.edges.forEach(e => list.appendChild(makeEdgeItem(`B${e.u+1} ↔ B${e.v+1}`, e.w.toFixed(1), 'prim-edge')));
        document.getElementById('statusTag').textContent = `Prim's MST — ${mstResult.prim.edges.length} edges`;

    } else if (algo === 'kruskal') {
        document.getElementById('statKruskalBlock').style.display = 'block';
        document.getElementById('statKruskal').innerHTML = mstResult.kruskal.total.toFixed(1) + ' <span>units</span>';
        document.getElementById('edgeListTitle').textContent = "Kruskal's MST Edges";
        mstResult.kruskal.edges.forEach(e => list.appendChild(makeEdgeItem(`B${e.u+1} ↔ B${e.v+1}`, e.w.toFixed(1), 'kruskal-edge')));
        document.getElementById('statusTag').textContent = `Kruskal's MST — ${mstResult.kruskal.edges.length} edges`;

    } else if (algo === 'dijkstra') {
        document.getElementById('statDijkstraBlock').style.display = 'block';
        document.getElementById('edgeListTitle').textContent = `Dijkstra Paths from B${selSrc+1}`;
        mstResult.dijkstra.paths.forEach(p => {
            const route = p.path.map(n => `B${n+1}`).join(' → ');
            const div = document.createElement('div');
            div.className = 'path-item';
            div.innerHTML = `
                <div class="path-header">
                    <span class="path-nodes">B${selSrc+1} → B${p.dest+1}</span>
                    <span class="path-cost">${p.cost.toFixed(1)}</span>
                </div>
                <div class="path-route">${route}</div>`;
            list.appendChild(div);
        });
        document.getElementById('statusTag').textContent = `Dijkstra from B${selSrc+1}`;
    }
}

// ── Render specific path result (src→dest) ──
function renderPathResult() {
    const box = document.getElementById('pathResultBox');

    // if "All Buildings" selected, hide box and show full graph
    if (selDest === -1) {
        box.style.display = 'none';
        document.getElementById('statDijkstraBlock').style.display = algo === 'dijkstra' ? 'block' : 'none';
        if (algo === 'dijkstra') {
            document.getElementById('statDijkstra').innerHTML = mstResult.dijkstra.paths.length + ' <span>paths</span>';
        }
        draw();
        return;
    }

    if (selSrc === selDest) {
        box.style.display = 'none';
        draw();
        return;
    }

    let route = '', cost = 0, found = false;

    if (algo === 'prim' || algo === 'kruskal') {
        // Trace path through MST tree using BFS
        const edges = algo === 'prim' ? mstResult.prim.edges : mstResult.kruskal.edges;
        const pathNodes = traceMSTPath(edges, selSrc, selDest);
        if (pathNodes) {
            route = pathNodes.map(n => `B${n+1}`).join(' → ');
            // sum edge weights along path
            for (let i = 0; i < pathNodes.length - 1; i++) {
                const a = pathNodes[i], b = pathNodes[i+1];
                const edge = edges.find(e => (e.u===a && e.v===b) || (e.u===b && e.v===a));
                if (edge) cost += edge.w;
            }
            found = true;
        }
    } else if (algo === 'dijkstra') {
        const p = mstResult.dijkstra.paths.find(p => p.dest === selDest);
        if (p) {
            route = p.path.map(n => `B${n+1}`).join(' → ');
            cost  = p.cost;
            found = true;
        }
    }

    if (found) {
        box.style.display = 'block';
        box.className = `path-result-box ${algo}-box`;
        document.getElementById('pathResultRoute').textContent = route;
        document.getElementById('pathResultCost').textContent  = cost.toFixed(1) + ' units';

        if (algo === 'dijkstra') {
            document.getElementById('statDijkstraBlock').style.display = 'block';
            document.getElementById('statDijkstra').innerHTML = cost.toFixed(1) + ' <span>units</span>';
        }
    } else {
        box.style.display = 'none';
    }

    draw();
}

// BFS to find path between two nodes through MST edges
function traceMSTPath(edges, src, dest) {
    const adj = {};
    for (let i = 0; i < nodes.length; i++) adj[i] = [];
    edges.forEach(e => {
        adj[e.u].push({ node: e.v, w: e.w });
        adj[e.v].push({ node: e.u, w: e.w });
    });

    const visited = new Set();
    const queue   = [[src, [src]]];
    visited.add(src);

    while (queue.length) {
        const [cur, path] = queue.shift();
        if (cur === dest) return path;
        for (const nb of (adj[cur] || [])) {
            if (!visited.has(nb.node)) {
                visited.add(nb.node);
                queue.push([nb.node, [...path, nb.node]]);
            }
        }
    }
    return null;
}

function makeEdgeItem(label, weight, cls) {
    const div = document.createElement('div');
    div.className = `edge-item ${cls}`;
    div.innerHTML = `<span class="nodes">${label}</span><span class="weight">${weight}</span>`;
    return div;
}

function animateEdges() {
    animProgress = 0; animating = true;
    const step = () => {
        animProgress += 0.05; draw();
        if (animProgress < 1) requestAnimationFrame(step);
        else { animating = false; animProgress = 1; draw(); }
    };
    requestAnimationFrame(step);
}

// ── DRAW ──
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Faint all-edges
    if (nodes.length > 1) {
        ctx.save();
        ctx.strokeStyle = COLORS.edge;
        ctx.lineWidth = 1;
        for (let i = 0; i < nodes.length; i++)
            for (let j = i+1; j < nodes.length; j++) {
                ctx.beginPath();
                ctx.moveTo(nodes[i].x, nodes[i].y);
                ctx.lineTo(nodes[j].x, nodes[j].y);
                ctx.stroke();
            }
        ctx.restore();
    }

    if (mstResult) {
        const prog = animating ? animProgress : 1;

        if (selDest === -1) {
            // Show full MST or all dijkstra paths
            if (algo === 'prim')     drawEdgeSet(mstResult.prim.edges,    COLORS.prim,     prog);
            if (algo === 'kruskal')  drawEdgeSet(mstResult.kruskal.edges, COLORS.kruskal,  prog);
            if (algo === 'dijkstra') drawAllDijkstraPaths(prog);
        } else if (selSrc !== selDest) {
            // Show only selected path
            drawSelectedPath(prog);
        }
    }

    // Nodes
    nodes.forEach((node, i) => {
        const hovered = i === hoveredNode;
        const isSrc   = i === selSrc;
        const isDest  = i === selDest;
        const r = hovered ? NODE_R + 2 : NODE_R;
        const color = isSrc ? '#ffd60a' : isDest ? '#ff4757' : COLORS.node;

        ctx.save();
        ctx.shadowColor = color; ctx.shadowBlur = hovered ? 24 : 14;
        ctx.beginPath(); ctx.arc(node.x, node.y, r, 0, Math.PI*2);
        ctx.fillStyle = `${color}20`; ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.shadowColor = color; ctx.shadowBlur = 10;
        ctx.strokeStyle = color; ctx.lineWidth = isSrc || isDest ? 3 : 2;
        ctx.beginPath(); ctx.arc(node.x, node.y, r, 0, Math.PI*2); ctx.stroke();
        ctx.restore();

        ctx.beginPath(); ctx.arc(node.x, node.y, r-3, 0, Math.PI*2);
        ctx.fillStyle = '#0a0c10'; ctx.fill();

        ctx.fillStyle = color;
        ctx.font = 'bold 10px Barlow, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('B'+(i+1), node.x, node.y);

        // SRC / DEST badge
        if (isSrc || isDest) {
            ctx.fillStyle = color;
            ctx.font = 'bold 9px Share Tech Mono, monospace';
            ctx.fillText(isSrc ? 'SRC' : 'DEST', node.x, node.y - r - 7);
        }

        ctx.fillStyle = 'rgba(200,214,229,0.45)';
        ctx.font = '9px Share Tech Mono, monospace';
        ctx.fillText(`(${Math.round(node.x)},${Math.round(node.y)})`, node.x, node.y + r + 11);
    });
}

// Draw all MST edges
function drawEdgeSet(edges, color, progress) {
    const visible = Math.floor(edges.length * Math.min(progress,1));
    for (let k = 0; k < visible; k++) {
        const e = edges[k];
        const a = nodes[e.u], b = nodes[e.v];
        if (!a || !b) continue;
        drawLine(a, b, color, 2.5, 12);
        drawWeightLabel((a.x+b.x)/2, (a.y+b.y)/2, e.w.toFixed(1), color);
    }
}

// Draw single selected path (for prim/kruskal src→dest or dijkstra)
function drawSelectedPath(progress) {
    let pathNodes = null;
    let color     = COLORS.prim;
    let edges     = [];

    if (algo === 'prim') {
        edges = mstResult.prim.edges; color = COLORS.prim;
        pathNodes = traceMSTPath(edges, selSrc, selDest);
    } else if (algo === 'kruskal') {
        edges = mstResult.kruskal.edges; color = COLORS.kruskal;
        pathNodes = traceMSTPath(edges, selSrc, selDest);
    } else if (algo === 'dijkstra') {
        color = COLORS.dijkstra;
        const p = mstResult.dijkstra.paths.find(p => p.dest === selDest);
        if (p) pathNodes = p.path;
    }

    if (!pathNodes || pathNodes.length < 2) return;

    const visible = Math.floor((pathNodes.length-1) * Math.min(progress,1));
    let cumCost = 0;

    for (let i = 0; i < visible; i++) {
        const a = nodes[pathNodes[i]], b = nodes[pathNodes[i+1]];
        if (!a || !b) continue;

        // glow thick path line
        drawLine(a, b, color, 4, 20);

        // arrow at midpoint
        const mx = (a.x+b.x)/2, my = (a.y+b.y)/2;
        const angle = Math.atan2(b.y-a.y, b.x-a.x);
        drawArrow(mx, my, angle, 10, color);

        // segment cost
        let segCost = 0;
        if (algo === 'dijkstra') {
            segCost = Math.hypot(b.x-a.x, b.y-a.y);
        } else {
            const edge = edges.find(e => (e.u===pathNodes[i]&&e.v===pathNodes[i+1])||(e.u===pathNodes[i+1]&&e.v===pathNodes[i]));
            if (edge) segCost = edge.w;
        }
        cumCost += segCost;
        drawWeightLabel(mx, my - 14, segCost.toFixed(1), color);
    }

    // cumulative cost bubble near dest
    if (visible > 0) {
        const dest = nodes[pathNodes[pathNodes.length-1]];
        if (dest) drawCostBubble(dest.x, dest.y - NODE_R - 22, cumCost.toFixed(1), color);
    }
}

// Draw all dijkstra paths (when dest = All)
function drawAllDijkstraPaths(progress) {
    const paths  = mstResult.dijkstra.paths;
    const visible = Math.floor(paths.length * Math.min(progress,1));
    for (let k = 0; k < visible; k++) {
        const p = paths[k];
        for (let i = 0; i < p.path.length-1; i++) {
            const a = nodes[p.path[i]], b = nodes[p.path[i+1]];
            if (!a || !b) continue;
            drawLine(a, b, COLORS.dijkstra, 2, 8);
        }
        const dest = nodes[p.dest];
        if (dest) drawWeightLabel(dest.x + NODE_R + 20, dest.y, p.cost.toFixed(1), COLORS.dijkstra);
    }
}

// ── Draw helpers ──
function drawLine(a, b, color, lw, blur) {
    ctx.save();
    ctx.shadowColor = color; ctx.shadowBlur = blur;
    ctx.strokeStyle = color; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.restore();
}

function drawArrow(x, y, angle, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = color; ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle)*size,     y + Math.sin(angle)*size);
    ctx.lineTo(x + Math.cos(angle+2.6)*size*0.6, y + Math.sin(angle+2.6)*size*0.6);
    ctx.lineTo(x + Math.cos(angle-2.6)*size*0.6, y + Math.sin(angle-2.6)*size*0.6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
}

function drawWeightLabel(x, y, text, color) {
    ctx.save();
    ctx.font = '10px Share Tech Mono, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(10,12,16,0.8)';
    ctx.fillRect(x - tw/2 - 4, y - 8, tw + 8, 14);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
}

function drawCostBubble(x, y, text, color) {
    ctx.save();
    ctx.font = 'bold 12px Share Tech Mono, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText('Total: '+text).width;
    ctx.fillStyle = 'rgba(10,12,16,0.9)';
    ctx.strokeStyle = color; ctx.lineWidth = 1.5;
    roundRect(ctx, x - tw/2 - 8, y - 11, tw + 16, 22, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText('Total: '+text, x, y);
    ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.lineTo(x+w-r, y); ctx.quadraticCurveTo(x+w, y, x+w, y+r);
    ctx.lineTo(x+w, y+h-r); ctx.quadraticCurveTo(x+w, y+h, x+w-r, y+h);
    ctx.lineTo(x+r, y+h); ctx.quadraticCurveTo(x, y+h, x, y+h-r);
    ctx.lineTo(x, y+r); ctx.quadraticCurveTo(x, y, x+r, y);
    ctx.closePath();
}

// ── UI Updates ──
function updateDropdowns() {
    const srcSel  = document.getElementById('selSrc');
    const destSel = document.getElementById('selDest');
    const prevSrc  = selSrc;
    const prevDest = selDest;

    srcSel.innerHTML = '';
    destSel.innerHTML = '<option value="-1">All Buildings</option>';

    nodes.forEach((n, i) => {
        const o1 = document.createElement('option');
        o1.value = i; o1.textContent = `Building ${i+1}`;
        if (i === prevSrc) o1.selected = true;
        srcSel.appendChild(o1);

        const o2 = document.createElement('option');
        o2.value = i; o2.textContent = `Building ${i+1}`;
        if (i === prevDest) o2.selected = true;
        destSel.appendChild(o2);
    });

    selSrc  = parseInt(srcSel.value)  || 0;
    selDest = parseInt(destSel.value);
    if (isNaN(selDest)) selDest = -1;
}

function updateUI() {
    document.getElementById('statNodes').innerHTML = nodes.length + ' <span>nodes</span>';
    document.getElementById('generateBtn').disabled = nodes.length < 2;

    if (nodes.length === 0)
        document.getElementById('statusTag').textContent = 'Click canvas to place buildings';
    else if (nodes.length === 1)
        document.getElementById('statusTag').textContent = 'Add at least 1 more building';
    else
        document.getElementById('statusTag').textContent = `${nodes.length} buildings placed — ready to generate`;

    if (!mstResult) {
        ['statPrimBlock','statKruskalBlock','statDijkstraBlock','edgesSection'].forEach(id => {
            document.getElementById(id).style.display = 'none';
        });
        document.getElementById('pathResultBox').style.display = 'none';
    }
}

function clearAll() {
    nodes = []; mstResult = null;
    selSrc = 0; selDest = -1;
    animProgress = 0; animating = false;
    updateDropdowns(); updateUI(); draw();
}

// init
setAlgo('prim');