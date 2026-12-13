// 节点 0 是超级源点，1 是安全区。正反向边互相保存索引，用于调整已分配的流量。
class Dinic {
    constructor() {
        this.g = [[], []];
    }
    node() {
        this.g.push([]);
        return this.g.length - 1;
    }
    edge(u, v, c) {
        const a = { v, c, initial: c, rev: this.g[v].length }, b = { v: u, c: 0, rev: this.g[u].length };
        this.g[u].push(a);
        this.g[v].push(b);
        return a;
    }
    augment(onPath) {
        let total = 0;
        while (true) {
            // BFS 沿有余量的边分层，找到还可通往安全区的方向。
            const level = Array(this.g.length).fill(-1), q = [0];
            level[0] = 0;
            for (let i = 0; i < q.length; i++)
                for (const e of this.g[q[i]]) {
                    if (e.c && level[e.v] < 0) {
                        level[e.v] = level[q[i]] + 1;
                        q.push(e.v);
                    }
                }
            if (level[1] < 0)
                return total;
            const ptr = Array(this.g.length).fill(0);
            // DFS 沿下一层试路；到达安全区后，沿途最小余量决定本批人数。
            const send = (u, available, path) => {
                if (u === 1)
                    return available;
                for (; ptr[u] < this.g[u].length; ptr[u]++) {
                    const edge = this.g[u][ptr[u]];
                    if (!edge.c || level[edge.v] !== level[u] + 1)
                        continue;
                    const amount = send(edge.v, Math.min(available, edge.c), path);
                    if (amount) {
                        const reverse = this.g[edge.v][edge.rev];
                        if (path)
                            path.push({ u, v: edge.v, before: edge.c, back: reverse.c });
                        edge.c -= amount;
                        reverse.c += amount; // 留出改派名额，后面可以调整这批分配。
                        return amount;
                    }
                }
                return 0;
            };
            while (true) {
                const path = onPath ? [] : null;
                const amount = send(0, 1e9, path);
                if (!amount)
                    break;
                total += amount;
                if (onPath)
                    onPath(amount, path.reverse());
            }
        }
    }
}
