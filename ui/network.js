// 时间扩展网络视图：横轴是“第几步”，纵轴是地点。
// 横线是“原地等待一步”，斜线是“走 d 步才到”的走廊，右墙是安全区。
// 它回答“算法为什么这样分”，平面图回答“人往哪里走”，两者共用同一个 tick。
const NET_NAMES = ['西', '北', '东', '厅', '廊', 'A', 'B'];
const NET_KIND = { build: '展开时间层', bfs: 'BFS 分层', augment: '增广推流', deadline: '检查期限', retreat: 'DFS 回退', done: '达到目标' };

// 一条边用“两个端点”标识，与方向无关：这样反向边推流能抵掉原来的正向流量。
function edgeKey(ta, ua, tb, ub) {
    const a = ta + ':' + ua, b = tb + ':' + ub;
    return a < b ? a + '|' + b : b + '|' + a;
}

// 累计到第 index 个动作为止：每条边净流量 + 当前总流量。反向边按负数累加。
function netFlow(plan, index) {
    const used = new Map();
    let flow = 0;
    for (let i = 0; i <= index && i < plan.events.length; i++) {
        const event = plan.events[i];
        if (event[7] !== 'augment') continue;
        const path = event[8] || [];
        if (path.length) flow += path[0][5];
        for (const [ta, ua, tb, ub, , pushed, , back] of path) {
            const key = edgeKey(ta, ua, tb, ub);
            used.set(key, (used.get(key) || 0) + (back ? -pushed : pushed));
        }
    }
    return { used, flow };
}

function networkMap(title, plan, clock, index) {
    const end = Math.max(1, plan.end || 1), cols = end + 1;
    // 画布按“接近 1:1 显示”设计：元素尺寸就是观众看到的尺寸，缩放不会把节点和字压小。
    const L = 78, R = 530, WL = 40, WR = 566, TOP = 54, GAP = 37;
    const stepX = cols > 1 ? (R - L) / (cols - 1) : 0;
    const X = t => L + stepX * t;
    const Y = u => TOP + GAP * u;
    const cur = Math.max(0, Math.min(clock, end));
    const event = plan.events[index];
    const { used, flow } = netFlow(plan, index);
    const path = event && event[7] === 'augment' ? (event[8] || []) : [];
    const pushedNow = path.length ? path[0][5] : 0;

    const defs = '<defs>' +
        '<marker id="net-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">' +
        '<path d="M0 0 L10 5 L0 10 Z" fill="#6ee7c4"/></marker>' +
        '<marker id="net-back" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">' +
        '<path d="M0 0 L10 5 L0 10 Z" fill="#ffab5e"/></marker></defs>';

    // 列底纹 + 顶部时刻刻度：第几列就是第几步，未来层整列淡出。
    let grid = '';
    for (let t = 0; t < cols; t++) {
        const on = t <= cur;
        if (t > 0) grid += '<line x1="' + X(t) + '" y1="' + (TOP - 12) + '" x2="' + X(t) +
            '" y2="' + (Y(6) + 13) + '" stroke="#2b3654" stroke-width="1"' + (on ? '' :
            ' stroke-dasharray="3 4" opacity=".85"') + '/>';
        const wide = cols <= 12 || t % 2 === 0;
        if (wide) grid += '<text x="' + X(t) + '" y="' + (TOP - 17) + '" text-anchor="middle" fill="' +
            (on ? (t === cur ? '#6ee7c4' : '#9fadd2') : '#4e5a80') + '" font-size="12" font-weight="' +
            (t === cur ? 700 : 400) + '">' + t + '</text>';
    }

    // 等待边：同一条水平线上连到下一列，容量是“不限制”。
    let waits = '';
    for (let t = 0; t < end; t++) {
        for (let u = 0; u < 7; u++) {
            if (t + 1 > cur) continue;
            const f = used.get(edgeKey(t, u, t + 1, u)) || 0;
            // 只有最新一层的流量保持全亮，更早的层降权，视线才会落在“这一步正在推哪里”。
            const hot = t + 1 === cur;
            waits += '<line x1="' + X(t) + '" y1="' + Y(u) + '" x2="' + X(t + 1) + '" y2="' + Y(u) +
                '" stroke="' + (f > 0 ? '#38a08c' : '#36426e') + '" stroke-width="' + (f > 0 ? 1.3 + Math.min(2, f / 24) : 1.1) +
                '" opacity="' + (f > 0 ? (hot ? 1 : .66) : 1) + '"/>';
        }
    }

    // 走廊边：从 t-d 的“离开”连到 t 的“到达”，斜跨 d 列 —— 这就是“走几步才到”。
    let slopes = '';
    roads.forEach(([u, v, d, c], i) => {
        if (i === blocked) return;
        for (let t = d; t < cols; t++) {
            if (t > cur) continue;
            const f = used.get(edgeKey(t - d, u, t, v)) || 0;
            const hot = t === cur;
            slopes += '<line x1="' + X(t - d) + '" y1="' + Y(u) + '" x2="' + X(t) + '" y2="' + Y(v) +
                '" stroke="' + (f > 0 ? '#38a08c' : '#36426e') + '" stroke-width="' + (f > 0 ? 1.3 + Math.min(2.2, f / 14) : 1.2) +
                '" opacity="' + (f > 0 ? (hot ? 1 : .66) : 1) + '"/>';
        }
    });

    // 出口到安全区的那条边，如果按“出口@t → 右墙”画，会从当前列一路横穿到最右，压住别的东西。
    // 这里改成给“这一步有人的出口节点”染色，位置固定、不会横穿；图例里注明“绿色=本步有放行”。
    let exits = '';

    // 源点：t=0 的教室各接一条，容量就是初始人数。
    let sources = '';
    for (let u = 0; u < 5; u++) {
        const f = used.get(edgeKey(0, -1, 0, u)) || 0;
        sources += '<line x1="' + WL + '" y1="' + Y(u) + '" x2="' + X(0) + '" y2="' + Y(u) +
            '" stroke="' + (f > 0 ? '#38a08c' : '#36426e') + '" stroke-width="' + (f > 0 ? 1.8 : 1.1) + '"/>';
    }

    // 节点：地点@时刻。当前层描青边，未来层压暗；出口在本步放过人的，染成绿色。
    let dots = '';
    for (let t = 0; t <= cur; t++) {
        const on = true;
        for (let u = 0; u < 7; u++) {
            const now = t === cur;
            // 未来层不染绿：否则会提前剧透“第几步出口放了多少人”。
            const out = (u >= 5 && on) ? (used.get(edgeKey(t, u, t, -1)) || 0) : 0;
            const fill = out > 0 ? '#2f8f7d' : (on ? '#45558c' : '#28324f');
            const stroke = now ? '#6ee7c4' : (out > 0 ? '#6ee7c4' : (on ? '#5a6a9e' : '#313c5e'));
            dots += '<circle cx="' + X(t) + '" cy="' + Y(u) + '" r="' + (now ? 5.2 : (out > 0 ? 4.8 : 4)) +
                '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (now || out > 0 ? 1.9 : 1.1) +
                '"><title>' + rooms[u] + ' · 第 ' + t + ' 步' + (out > 0 ? '，本步撤出 ' + out + ' 人' : '') + '</title></circle>';
        }
    }

    // 本次增广路径：描粗 + 箭头；穿过某地点的闸门用圆环表示；反向边用橙虚线。
    let highlight = '';
    for (const [ta, ua, tb, ub, , pushed, remain, back] of path) {
        const x1 = ua < 0 ? WL : X(ta), y1 = ua < 0 ? Y(ub) : Y(ua);
        const x2 = ub < 0 ? WR : X(tb), y2 = ub < 0 ? Y(ua) : Y(ub);
        if (ua >= 0 && ub >= 0 && ua === ub && ta === tb) {
            highlight += '<circle cx="' + x1 + '" cy="' + y1 + '" r="8.6" fill="none" stroke="#6ee7c4" stroke-width="2.4">' +
                '<title>' + rooms[ua] + ' 每步闸门：通过 ' + pushed + ' 人，余量 ' + remain + '</title></circle>';
            continue;
        }
        const color = back ? '#ffab5e' : '#6ee7c4';
        highlight += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color +
            '" stroke-width="3.2" stroke-linecap="round"' + (back ? ' stroke-dasharray="6 3"' : '') +
            ' marker-end="url(#' + (back ? 'net-back' : 'net-arrow') + ')"><title>' +
            (back ? '反向边：撤回 ' : '推 ') + pushed + ' 人，余量 ' + remain + '</title></line>';
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 4;
        highlight += '<text x="' + mx + '" y="' + my + '" text-anchor="middle" fill="' + (back ? '#4a2410' : '#062a23') +
            '" stroke="' + (back ? '#ffd9b0' : '#c9ffef') + '" stroke-width="3" paint-order="stroke" font-size="10" font-weight="700">' +
            pushed + '</text>';
    }

    // 左右两墙：左边是源点（教室初始人数），右边是安全区。
    const walls = '<g>' +
        '<rect x="' + (WL - 9) + '" y="' + (TOP - 9) + '" width="' + (WR - WL + 18) + '" height="' + (Y(6) - TOP + 18) +
        '" fill="none" stroke="#202b47" stroke-width="1"/>' +
        '<line x1="' + WL + '" y1="' + (TOP - 8) + '" x2="' + WL + '" y2="' + (Y(6) + 8) + '" stroke="#8494c8" stroke-width="2.2"/>' +
        '<line x1="' + WR + '" y1="' + (TOP - 8) + '" x2="' + WR + '" y2="' + (Y(6) + 8) + '" stroke="#8494c8" stroke-width="2.2"/>' +
        '<text x="' + WL + '" y="' + (TOP - 15) + '" text-anchor="middle" fill="#a9b6da" font-size="11">源点</text>' +
        '<text x="' + WR + '" y="' + (TOP - 15) + '" text-anchor="middle" fill="#a9b6da" font-size="11">安全区</text>' +
        '</g>';

    let labels = '';
    NET_NAMES.forEach((name, u) => {
        labels += '<text x="' + (WL - 11) + '" y="' + (Y(u) + 4.5) + '" text-anchor="end" fill="' +
            (u >= 5 ? '#ffcd78' : '#9fadd2') + '" font-size="12">' + name + '</text>';
    });

    const total = plan.target || 0;
    const pct = end > 0 ? Math.min(100, cur / end * 100) : 0;
    const head = '<h3>' + title + '<span class="clock"><b>t = ' + cur + '</b><small>共 ' + end + ' 步</small></span></h3>' +
        '<div class="bar" aria-hidden="true"><i style="width:' + pct.toFixed(1) + '%"></i></div>';
    const svg = '<svg role="img" aria-label="时间扩展网络" class="net-svg" viewBox="0 0 600 300">' + defs +
        '<rect width="600" height="300" fill="#121a2e"/>' + walls + grid + waits + slopes + exits + sources +
        dots + highlight + labels + '</svg>';
    const counts = [
        ['已推流量', flow + ' / ' + total],
        ['本次增广', pushedNow ? '+' + pushedNow + ' 人' : '—'],
        ['当前动作', NET_KIND[event && event[7]] || '—'],
    ];
    const legend = '<ul class="net-legend">' +
        '<li><i class="k-node"></i>地点@时刻</li>' +
        '<li><i class="k-wait"></i>原地等待一步</li>' +
        '<li><i class="k-road"></i>走廊·走 d 步</li>' +
        '<li><i class="k-flow"></i>已有流量</li>' +
        '<li><i class="k-out"></i>出口本步放行</li>' +
        '<li><i class="k-path"></i>本次增广</li>' +
        '<li><i class="k-back"></i>反向边·改派</li></ul>';
    return head + svg + '<dl class="counts net-counts">' + counts.map(([label, value]) =>
        '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>').join('') + '</dl>' + legend;
}
