const express = require('express');
const { execFile } = require('child_process');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const MST_PATH = path.join(__dirname, process.platform === 'win32' ? 'mst.exe' : 'mst');

app.post('/mst', (req, res) => {
    const { nodes, src = 0 } = req.body;
    const n = nodes.length;

    if (n < 2) return res.status(400).json({ error: 'Need at least 2 nodes' });

    let matrix = [];
    for (let i = 0; i < n; i++) {
        matrix[i] = [];
        for (let j = 0; j < n; j++) {
            if (i === j) {
                matrix[i][j] = 0;
            } else {
                const dx = nodes[i].x - nodes[j].x;
                const dy = nodes[i].y - nodes[j].y;
                matrix[i][j] = parseFloat(Math.sqrt(dx * dx + dy * dy).toFixed(4));
            }
        }
    }

    let input = `${n}\n`;
    for (let i = 0; i < n; i++)
        input += matrix[i].map(v => v.toFixed(4)).join(' ') + '\n';
    input += `${src}\n`;

    console.log('--- Input to C ---\n', input);

    const proc = execFile(MST_PATH, (err, stdout, stderr) => {
        if (err) {
            console.error('Error:', err.message, stderr);
            return res.status(500).json({ error: 'MST failed', details: err.message });
        }

        console.log('--- C Output ---\n', stdout);

        const lines = stdout.trim().split('\n');
        const primEdges = [], kruskalEdges = [], dijkstraPaths = [];
        let primTotal = 0, kruskalTotal = 0;
        let section = null;

        for (const line of lines) {
            const t = line.trim();
            if (t === 'PRIM')     { section = 'prim'; continue; }
            if (t === 'KRUSKAL')  { section = 'kruskal'; continue; }
            if (t === 'DIJKSTRA') { section = 'dijkstra'; continue; }
            if (t === '---')      { section = null; continue; }

            if (t.startsWith('TOTAL')) {
                const val = parseFloat(t.split(' ')[1]);
                if (section === 'prim') primTotal = val;
                if (section === 'kruskal') kruskalTotal = val;
                continue;
            }

            const parts = t.split(/\s+/);
            if (section === 'prim' && parts.length === 3) {
                primEdges.push({ u: +parts[0], v: +parts[1], w: +parts[2] });
            } else if (section === 'kruskal' && parts.length === 3) {
                kruskalEdges.push({ u: +parts[0], v: +parts[1], w: +parts[2] });
            } else if (section === 'dijkstra' && parts.length >= 2) {
                dijkstraPaths.push({
                    dest: +parts[0],
                    cost: +parts[1],
                    path: parts.slice(2).map(Number)
                });
            }
        }

        res.json({
            prim:     { edges: primEdges, total: primTotal },
            kruskal:  { edges: kruskalEdges, total: kruskalTotal },
            dijkstra: { paths: dijkstraPaths, src }
        });
    });

    proc.stdin.write(input);
    proc.stdin.end();
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    console.log(`MST binary: ${MST_PATH}`);
});