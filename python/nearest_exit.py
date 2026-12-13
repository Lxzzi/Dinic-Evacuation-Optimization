"""最近出口：先按步行时间选路，再按实际容量排队。"""
from collections import defaultdict
from common import DEFAULT, ROADS, ROOMS, Trace, move, outflow


def solve(p=DEFAULT):
    people, blocked, roadCap = p["people"], p["blocked"], p["roadCap"]
    trace, moves = Trace(), []
    distance = [float("inf")] * 5 + [0, 0]
    direction = {}
    for _ in ROOMS:
        for i, (u, v, d, capacity) in enumerate(ROADS):
            if i != blocked and d + distance[v] < distance[u]:
                distance[u], direction[u] = d + distance[v], i
                trace.step(f"{ROOMS[u]} 经 {ROOMS[v]}，剩余步行 {distance[u]} 步。",
                           [i], [u, v], kind="route")

    waiting = list(people)
    arrivals = defaultdict(list)
    remaining = sum(n for u, n in enumerate(people) if u in direction)
    t = 0
    while remaining:
        for u, n in arrivals[t]:
            waiting[u] += n
            trace.step(f"{n} 人到达{ROOMS[u]}，当前等待 {waiting[u]} 人。",
                       nodes=[u], time=t, count=len(moves), kind="arrive")
        for u, queue in enumerate(waiting):
            if not queue or (u < 5 and u not in direction):
                continue
            i = direction.get(u, -1)
            if i >= 0:
                v, d, cap = ROADS[i][1], ROADS[i][2], roadCap[i]
            else:
                v, d, cap = -1, 0, outflow(p, u)
            # 每步能走多少人，同时受走廊容量和“本地节点每步最多离开多少人”限制。
            departing = min(queue, cap, outflow(p, u))
            if not departing:
                continue
            trace.step(f"{ROOMS[u]}等待 {queue} 人，本步可放行 {departing} 人。",
                       nodes=[u], time=t, count=len(moves), kind="queue")
            waiting[u] -= departing
            if v < 0:
                remaining -= departing
            else:
                arrivals[t + d].append((v, departing))
            moves.append(move(t, u, v, d, i, departing))
            trace.step(f"{ROOMS[u]}放行 {departing} 人，剩余 {waiting[u]} 人。",
                       [i] if i >= 0 else [], [u], t, len(moves), "queue")
        t += 1
    return dict(end=max(0, t - 1), moves=moves, events=trace, param=p)


if __name__ == "__main__":
    print("最后放行时刻：", solve()["end"])
