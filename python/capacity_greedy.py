"""容量感知贪心：轮流为每间教室的一人预约可用时段。"""
from collections import Counter
from common import DEFAULT, ROADS, ROOMS, Trace, move, outflow


def shortest_routes(start, blocked):

    # 保存到每个出口的最短路线
    best = {}

    # 使用深度优先搜索探索路线
    def visit(u, path, duration, visited):

        # 判断是否到达出口
        if u >= 5:

            # 第一次找到出口，或者发现了更短的路线
            if u not in best or duration < best[u][0]:

                # 保存最短耗时和对应路线
                best[u] = duration, path

            # 结束当前递归，返回上一层
            return

        # 遍历所有走廊
        for i, (origin, v, d, cap) in enumerate(ROADS):

            # 起点正确、道路畅通、没有访问过
            if origin == u and i != blocked and v not in visited:

                # 更新参数，继续向下探索
                visit(v, path + [i], duration + d, visited | {v})

    # 启动搜索
    visit(start, [], 0, {start})

    # 返回各出口的最短路线
    return best

def solve(p=DEFAULT):
    people, blocked, roadCap = p["people"], p["blocked"], p["roadCap"]
    trace, moves, booked = Trace(), [], Counter()
    #寻找某个地点到各出口的最短步行路线
    routes = [shortest_routes(u, blocked) for u in range(len(people))]

    def slot(resource, t, cap):
        # 同一条走廊、同一个节点的同一个时刻，名额先到先得。
        while booked[resource + (t,)] >= cap:
            t += 1
        return t 

    end = 0
    for turn in range(max(people)):
        for room, population in enumerate(people):
            if turn >= population or not routes[room]:
                continue
            options = []
            #预测每条路线的放行时间
            for exit_id, (duration, path) in routes[room].items():
                #t:当前预测到达或出发的时间  
                #legs：当前路线中每一段行程的详细记录
                t, legs = 0, []
                for i in path:
                    u, v, d, _ = ROADS[i]
                    t = slot(("road", i), t, roadCap[i])
                    t = slot(("node", u), t, outflow(p, u))
                    legs.append((t, u, v, d, i))
                    t += d
                finish = slot(("node", exit_id), t, outflow(p, exit_id))
                trace.step(f"{ROOMS[room]}第 {turn+1} 人走{ROOMS[exit_id]}，预计第 {finish} 步放行。",
                           path, [room, exit_id], finish, len(moves), kind="plan")
                options.append((finish, duration, exit_id, path, legs))
            finish, duration, exit_id, path, legs = min(options, key=lambda o: o[:3])
            trace.step("选择" + ROOMS[exit_id] + "。候选放行时刻：" +
                       "，".join(f"{ROOMS[o[2]]} 第{o[0]}步" for o in options),
                       path, [room, exit_id], finish, len(moves), kind="choose")
            #循环遍历选中的路线，依次进行预约
            for t, u, v, d, i in legs:
                moves.append(move(t, u, v, d, i, 1))
                booked[("road", i, t)] += 1
                booked[("node", u, t)] += 1
            #记录成功离开教学楼，并预约出口放行名额
            moves.append(move(finish, exit_id, -1, 0, -1, 1))
            booked[("node", exit_id, finish)] += 1
            trace.step(f"已预约本人的路线和第 {finish} 步的出口名额。", path, [exit_id],
                       finish, len(moves), kind="reserve")
            end = max(end, finish)
    return dict(end=end, moves=moves, events=trace, param=p)


if __name__ == "__main__":
    print("最后放行时刻：", solve()["end"])
