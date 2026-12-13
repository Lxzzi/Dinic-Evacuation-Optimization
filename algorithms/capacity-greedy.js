// 每个出口各保留一条最短步行路线。同长路线按地图中的走廊顺序选择。
function routesToExits(start, blocked = -1) {
    const best = [];
    function visit(place, route, duration, visited) {
        if (place >= 5) {
            const previous = best[place - 5];
            if (!previous || duration < previous.duration)
                best[place - 5] = {exit: place, route, duration};
            return;
        }
        roads.forEach(([from, to, time], index) => {
            if (index !== blocked && from === place && !visited.includes(to))
                visit(to, [...route, index], duration + time, [...visited, to]);
        });
    }
    visit(start, [], 0, [start]);
    return best.filter(Boolean);
}

function capacityGreedy(supply, caps, blocked = -1) {
    const moves = new Map();
    const decisions = [];
    const groups = supply.map(group => ({...group, routes: routesToExits(group.u, blocked)}));
    let end = 0;
    // 按“边、时刻”预约名额。前一人的预约固定，后续人员只能使用剩余容量。
    function slot(id, time, capacity) {
        while ((moves.get(id + '@' + time)?.n ?? 0) >= capacity) time++;
        return time;
    }
    function estimate(group, candidate) {
        let time = group.t;
        const steps = [];
        for (const i of candidate.route) {
            const [u,v,d,capacity] = roads[i];
            time = slot(i, time, capacity);
            steps.push({i,u,v,d,t:time});
            time += d;
        }
        const u = candidate.exit;
        const finish = slot('exit'+u, time, caps[u-5]);
        steps.push({i:-1,u,v:-1,d:0,t:finish});
        return {...candidate, finish, steps};
    }
    // 每批一人，各教室轮流分配，避免先把一个教室的所有人排完。
    while (groups.some(group => group.n > 0 && group.routes.length)) {
        for (const group of groups) {
            if (!group.n || !group.routes.length) continue;
            const options = group.routes.map(route => estimate(group, route));
            const chosen = options.sort((a,b) => a.finish-b.finish || a.duration-b.duration || a.exit-b.exit)[0];
            for (const step of chosen.steps) {
                const key = (step.i < 0 ? 'exit'+step.u : step.i) + '@' + step.t;
                const existing = moves.get(key);
                if (existing) existing.n++;
                else moves.set(key,{...step,n:1});
            }
            decisions.push({room:group.u, options, chosen});
            end = Math.max(end,chosen.finish);
            group.n--;
        }
    }
    return {moves:[...moves.values()],end,decisions,stranded:groups.reduce((sum,g)=>sum+g.n,0)};
}
