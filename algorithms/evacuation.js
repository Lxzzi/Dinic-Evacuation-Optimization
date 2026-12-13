// 分流方案：逐步延长期限，直到所有可达人员都能通过出口。
function solve(supply, caps, blocked = -1, onPath = null) {
    const goal = supply.reduce((s, x) => s + x.n, 0);
    let net, layers, refs, flow, history = [];
    function init() {
        net = new Dinic();
        layers = [];
        refs = [];
        flow = 0;
    }
    function layer(t) {
        const row = rooms.map(() => net.node());
        layers.push(row);
        for (const s of supply)
            if (s.t === t)
                net.edge(0, row[s.u], s.n);
        // 等待边：留在同一地点，进入下一时间步。
        if (t)
            row.forEach((v, u) => net.edge(layers[t - 1][u], v, goal));
        roads.forEach(([u, v, d, c], i) => {
            if (i !== blocked && t >= d)
                refs.push({
                    t: t - d, u, v, d, i, e: net.edge(layers[t - d][u], row[v], c)
                });
        });
        caps.forEach((c, k) => refs.push({
            t, u: 5 + k, v: -1, d: 0, i: -1, e: net.edge(row[5 + k], 1, c)
        }));
    }
    init();
    // 从出口反向检查可达性：封路后无路可走的人单独统计。
    const reachable = new Set([5, 6]);
    for (let j = 0; j < rooms.length; j++)
        roads.forEach(([u, v], i) => {
            if (i !== blocked && reachable.has(v))
                reachable.add(u);
        });
    const target = supply.reduce((s, x) => s + (reachable.has(x.u) ? x.n : 0), 0);
    for (let t = 0;; t++) {
        // 加入当前截止时刻的节点与通行边。
        layer(t);
        // 在已有残量网络上继续寻找可通过的人数。
        const added = net.augment(onPath ? (amount, path) => onPath(t, amount, path) : null);
        flow += added;
        history.push(flow);
        if (flow === target)
            return {
                end: t, history, moves: refs.filter(x => x.e.initial > x.e.c).map(({ e, ...x }) => ({ ...x, n: e.initial - e.c })), stranded: goal - target
            };
    }
}
