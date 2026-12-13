// 常规方案：先选路，再逐步排队。出口编号为 5、6，安全区用 -1 表示。
function nearest(supply, caps, blocked = -1) {
    // 从两个出口向上游计算：从每个地点走哪一段，步行总耗时最少？
    const travelTime = rooms.map((_, place) => place >= 5 ? 0 : Infinity);
    const nextRoad = [];
    for (let round = 0; round < rooms.length; round++) {
        roads.forEach(([from, to, duration], roadId) => {
            const viaThisRoad = duration + travelTime[to];
            if (roadId !== blocked && viaThisRoad < travelTime[from]) {
                travelTime[from] = viaThisRoad;
                nextRoad[from] = roadId;
            }
        });
    }

    const arrivals = supply.map(group => ({ ...group }));
    const waiting = rooms.map(() => 0);
    const moves = [];
    let remaining = 0;
    let stranded = 0;
    let end = 0;
    for (const group of supply) {
        if (Number.isFinite(travelTime[group.u])) remaining += group.n;
        else stranded += group.n;
    }

    for (let tick = 0; remaining > 0; tick++) {
        // 先接收本步到达的人，他们可以在这一步继续走或通过出口。
        for (const arrival of arrivals) {
            if (arrival.t === tick) waiting[arrival.u] += arrival.n;
        }

        for (let place = 0; place < rooms.length; place++) {
            const atExit = place >= 5;
            const roadId = nextRoad[place] ?? -1;
            if (!atExit && roadId < 0) continue;

            const capacity = atExit ? caps[place - 5] : roads[roadId][3];
            const departing = Math.min(capacity, waiting[place]);
            if (departing === 0) continue;
            waiting[place] -= departing;

            // 出口放行即撤出。走廊放行只表示出发，要等走完才到下一地点。
            const destination = atExit ? -1 : roads[roadId][1];
            const duration = atExit ? 0 : roads[roadId][2];
            moves.push({
                t: tick, u: place, v: destination, d: duration, i: roadId, n: departing
            });
            if (atExit) {
                remaining -= departing;
            } else {
                arrivals.push({ u: destination, t: tick + duration, n: departing });
            }
        }
        end = tick;
    }
    return { moves, end, stranded };
}
