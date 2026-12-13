// 回放：根据批次的出发和到达时刻，分别统计等待、在途和已撤出人数。
function state(initial, moves, t) {
    const wait = initial.slice(), air = [], out = [0, 0];
    for (const m of moves) {
        if (m.t > t)
            continue;
        wait[m.u] -= m.n;
        if (m.v < 0)
            out[m.u - 5] += m.n;
        else if (m.t + m.d <= t)
            wait[m.v] += m.n;
        else
            air.push(m);
    }
    return { wait, air, out };
}
