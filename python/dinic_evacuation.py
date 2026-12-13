"""时间扩展网络上的 Dinic。源点 0，安全区 1；每个地点每步拆成“到达 / 离开”两个节点。"""
from collections import deque
from common import DEFAULT, ROADS, ROOMS, Trace, move, outflow


def solve(p=DEFAULT):
    people, blocked, roadCap = p["people"], p["blocked"], p["roadCap"]
    graph, names, place, trace, batches = [[], []], {0: "源点", 1: "安全区"}, {}, Trace(), []
    rooms = len(ROOMS)
    BIG = sum(people) or 1

    def node(t, u, leave=False):
        k = 2 + 2 * (rooms * t + u) + (1 if leave else 0)
        #负责给 graph 扩充空间
        if k >= len(graph):
            graph.extend([] for _ in range(k + 1 - len(graph)))
        if k not in names:
            names[k] = f"{ROOMS[u]}@{t}" + ("·出" if leave else "")
            place[k] = (t, u)
        return k

    def connect(a, b, capacity, road=-1, batch=None):
        # 边保存终点、余量、反向边下标、走廊编号和方向；反向边让已分配的流量可以被改派。
        edge = [b, capacity, len(graph[b]), road, False]
        graph[b].append([a, 0, len(graph[a]), road, True])
        graph[a].append(edge)
        if batch is not None:
            batches.append((edge, capacity, batch))
        return edge

    def build_levels(current):
        level = [-1] * len(graph)
        level[0] = 0
        queue = deque([0])
        while queue:
            u = queue.popleft()
            for v, capacity, reverse, road, back in graph[u]:
                if capacity and level[v] < 0:
                    level[v] = level[u] + 1
                    queue.append(v)
                    if v >= 2 and place[v][0] == current:
                        trace.step(f"BFS：{names[v]} 获得层级 {level[v]}。",
                                   [road] if road >= 0 else [], [place[v][1]],
                                   current, kind="bfs")
        return level

    cursor, level = [], []

    def send_flow(u, limit, path):
        if u == 1:
            return limit
        while cursor[u] < len(graph[u]):
            edge = graph[u][cursor[u]]
            v, capacity, reverse, road, back = edge
            if capacity and level[v] == level[u] + 1:
                path.append((u, v, road, edge, back))
                pushed = send_flow(v, min(limit, capacity), path)
                if pushed:
                    edge[1] -= pushed
                    #将反向边的剩余容量增加本次成功推送的流量
                    graph[v][reverse][1] += pushed
                    return pushed
                path.pop()
                trace.step("当前分支无法继续推流，DFS 回退并尝试其他边。",
                           [road] if road >= 0 else [], kind="retreat")
            cursor[u] += 1
        return 0

    # 目标是所有可达教室的人数，避免断路时无限延长期限。
    reachable = {5, 6}
    for _ in ROOMS:
        reachable.update(u for i, (u, v, d, c) in enumerate(ROADS) if i != blocked and v in reachable)
    target = sum(n for u, n in enumerate(people) if u in reachable)

    # 初始化截止时间和累计疏散人数
    t = flow = 0
    while True:
        for u in range(rooms):
            node(t, u)
            if u < 5:
                node(t, u, True)
        trace.step(f"加入第 {t} 步的时间副本：每个地点有“到达 / 离开”两个节点，"
                   f"两者之间那条边的容量就是每步最多离开多少人。", time=t, kind="build")

        #建立源点连接边
        if t == 0:
            for u in range(5):
                if people[u]:
                    connect(0, node(0, u), people[u])
        #建立等待边            
        else:
            for u in range(rooms):
                connect(node(t - 1, u), node(t, u), BIG)
        
        #建立节点容量边
        for u in range(5):
            connect(node(t, u), node(t, u, True), outflow(p, u))

        #建立行走边
        for i, (u, v, d, c) in enumerate(ROADS):
            if i != blocked and t >= d:
                connect(node(t - d, u, True), node(t, v), roadCap[i], i,
                        move(t - d, u, v, d, i, 0))
                trace.step(f"{ROOMS[u]}@{t - d} → {ROOMS[v]}@{t}，容量 {roadCap[i]} 人。",
                           [i], [u, v], t, kind="build")
                
        #建立出口放行边
        for k in range(2):
            connect(node(t, 5 + k), 1, outflow(p, 5 + k), -1, move(t, 5 + k, -1, 0, -1, 0))


        #管分层
        while True:
            level = build_levels(t)
            trace.step(f"第 {t} 步期限：BFS 后安全区层级为 {level[1]}（-1 表示不可达）。",
                       nodes=[5, 6], time=t, kind="deadline")
            if level[1] < 0:
                break
            cursor = [0] * len(graph)

            #管增广
            while True:
                path = []
                pushed = send_flow(0, target - flow, path)
                if not pushed:
                    trace.step("当前分层网络没有可用增广路径。", time=t, kind="deadline")
                    break
                flow += pushed
                info, roads_used, nodes_used = [], [], []
                for a, b, road, edge, back in path:
                    ta, ua = place.get(a, (0, -1))
                    tb, ub = (ta, -1) if b == 1 else place[b]
                    info.append([ta, ua, tb, ub, road, pushed, edge[1], back])
                    if road >= 0:
                        roads_used.append(road)
                    if ub >= 0:
                        nodes_used.append(ub)
                trace.step(f"本次增广 {pushed} 人，累计 {flow} / {target} 人。",
                           roads_used, nodes_used, t, kind="augment", path=info)
        if flow == target:
            trace.step(f"首次达到目标 {target} 人，最早完成时刻为 {t}。", nodes=[5, 6], time=t, kind="done")
            break
        t += 1
    moves = [dict(batch, n=cap - edge[1]) for edge, cap, batch in batches if edge[1] < cap]
    return dict(end=t, moves=moves, events=trace, param=p, target=target)


if __name__ == "__main__":
    print("最后放行时刻：", solve()["end"])
