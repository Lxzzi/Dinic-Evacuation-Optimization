// 操作流水表：把每一步“从哪到哪、走多少人、通道是否塞满”摊成表格，与左图共用同一个时刻。
const logCache = { plan: null, clock: -1, rows: [] };
let planUid = 0;

function exitCap(u) { return u === 5 ? Number(el('cap').value) : 12; }

// 每条批次都换算成“谁在第几步、从哪个地点到哪个地点、占了多少通道”，状态按该时刻的占用判定。
// 容量感知是一人一批，这里把同一时刻同一条路线合并成一行，表格才读得下去。
function planRows(plan) {
    if (logCache.plan === plan) return logCache.rows;
    if (!plan.uid) plan.uid = ++planUid;
    const merged = new Map();
    for (const m of plan.moves) {
        const key = m.t + '|' + m.u + '|' + m.v + '|' + m.i;
        const hit = merged.get(key);
        if (hit) hit.n += m.n;
        else merged.set(key, { ...m, seq: merged.size });
    }
    const load = {};
    for (const m of merged.values()) load[m.i + '@' + m.t] = (load[m.i + '@' + m.t] || 0) + m.n;
    const rows = [...merged.values()];
    rows.sort((a, b) => a.t - b.t || a.seq - b.seq);
    for (const r of rows) {
        r.cap = r.v < 0 ? exitCap(r.u) : roads[r.i][3];
        r.used = r.v < 0 ? r.n : load[r.i + '@' + r.t];
        r.jam = r.used >= r.cap;
    }
    logCache.plan = plan;
    logCache.rows = rows;
    logCache.clock = -1;
    return rows;
}

function rowHtml(r) {
    const to = r.v < 0 ? rooms[r.u] + ' → 安全区' : rooms[r.u] + ' → ' + rooms[r.v];
    return '<tr data-t="' + r.t + '"><td>' + r.t + '</td><td>' + to + '</td><td>' + r.n +
        '</td><td>' + r.used + ' / ' + r.cap + '</td><td class="' + (r.jam ? 'jam' : 'ok') + '">' +
        (r.jam ? '堵塞' : '通过') + '</td></tr>';
}

function renderLog(plan, clock) {
    const box = el('log');
    box.hidden = false;
    const rows = planRows(plan);
    const through = rows.filter(r => r.t <= clock && !r.jam).length;
    const jam = rows.filter(r => r.t <= clock && r.jam).length;
    const head = '<div class="log-head"><b>本步操作流水</b><span>第 ' + clock + ' 步 · 已通过 ' +
        through + ' 批 / 堵塞 ' + jam + ' 批 · 共 ' + rows.length + ' 批</span></div>';
    const sig = '#plan' + plan.uid;
    if (box.dataset.sig !== sig) {
        box.dataset.sig = sig;
        box.innerHTML = head + '<div class="log-wrap"><table><thead><tr><th>步 t</th><th>路线</th>' +
            '<th>人数</th><th>通道占用</th><th>状态</th></tr></thead><tbody>' +
            rows.map(rowHtml).join('') + '</tbody></table></div>';
    } else {
        box.querySelector('.log-head').outerHTML = head;
    }
    const wrap = box.querySelector('.log-wrap');
    const body = wrap.querySelector('tbody');
    for (const tr of body.rows) {
        const t = Number(tr.dataset.t);
        tr.className = t < clock ? 'done' : t === clock ? 'now' : 'future';
    }
    if (logCache.clock !== clock) {
        logCache.clock = clock;
        const now = body.querySelector('.now');
        if (now) wrap.scrollTop = Math.max(0, now.offsetTop - wrap.clientHeight / 2 + now.offsetHeight / 2);
    }
}

// 对比页不逐批列流水，只把三种方法的结果放在一张表里，直接回答“谁最早撤完”。
function renderSummary(clock) {
    const box = el('log');
    box.hidden = false;
    const methods = [['最近出口贪心', greedy], ['容量感知贪心', aware], ['Dinic 最大流', optimal]];
    const rows = methods.map(([name, p]) => {
        const list = planRows(p);
        const jam = list.filter(r => r.jam).length;
        return { name, p, batches: list.length, jam, best: p.end === optimal.end };
    });
    const fastest = Math.min(...rows.map(r => r.p.end));
    box.dataset.sig = 'summary:' + rows.map(r => r.p.end).join('/');
    box.innerHTML = '<div class="log-head"><b>三法结果对照</b><span>当前回放到第 ' + clock +
        ' 步 · 完成时刻越小越好</span></div><div class="log-wrap"><table><thead><tr><th>方法</th>' +
        '<th>完成时刻</th><th>批次数</th><th>堵塞批次</th><th>结论</th></tr></thead><tbody>' +
        rows.map(r => '<tr class="' + (r.best ? 'now' : '') + '"><td>' + r.name + '</td><td>' + r.p.end +
            ' 步</td><td>' + r.batches + '</td><td>' + r.jam + '</td><td>' +
            (r.p.end === fastest ? '最早撤完' : '晚 ' + (r.p.end - fastest) + ' 步') + '</td></tr>').join('') +
        '</tbody></table></div>';
}
