"""三个教学实验共用地图、参数、批次格式和记录器。"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
model = (ROOT / "model/building.js").read_text(encoding="utf-8-sig")


def array(name):
    return json.loads(re.search(r"const " + name + r" = (.*?);", model)[1])


ROOMS, ROADS = array("rooms"), array("roads")

# 参数只有四样：每个地点的人数、每个节点每步最多离开或放行多少人（None 表示不限）、
# 每条走廊每步最多进入多少人、出发前封闭哪条走廊。地图上的地点与走廊编号固定不变。
DEFAULT = {
    "people": [40, 36, 28, 0, 0, 0, 0],
    "nodeCap": [None, None, None, None, None, 4, 12],
    "roadCap": [road[3] for road in ROADS],
    "blocked": -1,
}


def params(base=DEFAULT, **kw):
    p = json.loads(json.dumps(base))
    for key, value in kw.items():
        if key in ("people", "nodeCap", "roadCap"):
            p[key] = list(value)[:len(ROOMS)]
            if len(p[key]) < len(ROOMS):
                filler = None if key == "nodeCap" else 0
                p[key] += [filler] * (len(ROOMS) - len(p[key]))
        elif key == "blocked":
            p[key] = int(value)
    return p


def outflow(p, u):
    # None 表示“不限”，用总人数当作图里的无限容量，保证每条边都有确定的数值。
    cap = p["nodeCap"][u]
    return (sum(p["people"]) or 1) if cap is None else cap


class Trace(list):
    def step(self, text, roads=(), nodes=(), time=None, count=0, kind="", path=None):
        # 调用点紧接要讲解的语句，记录真实文件行号与执行后的局部状态。
        # kind 供前端分级：build 建层、bfs 分层、augment 增广、edge 单边推流、retreat 回退、
        # deadline 期限结算、route 选路、arrive 到达、queue 排队、done 结束。
        frame = sys._getframe(1)
        self.append([frame.f_lineno - 1, frame.f_code.co_name, text, list(roads), list(nodes),
                     time, count, kind, path or []])


def move(t, u, v, d, i, n):
    return dict(t=t, u=u, v=v, d=d, i=i, n=n)
