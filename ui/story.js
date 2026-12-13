const storySteps = [
    [],
    ['反向求最短路','固定下一站','检查剩余容量','放行或排队'],
    ['轮流选人','估算放行时刻','选择最早出口','更新预约表'],
    ['扩展时间层','BFS 分层','DFS 增广','检查总流量']
];

// 直接读取当前执行记录。回看和拖动时间轴时，不沿用上一人的选择。
function decisionAt(plan){
    let i=tick;
    if(plan.events[i][7]==='reserve') i--;
    while(plan.events[i]?.[7]==='plan') i++;
    const choice=plan.events[i];
    if(choice?.[7]!=='choose')return null;
    const times=[];
    for(let j=i-1;plan.events[j]?.[7]==='plan';j--){
        const e=plan.events[j];
        times.unshift((e[4][1]===5?'A':'B')+' 第'+e[5]+'步');
    }
    return {times,exit:choice[4][1]===5?'A':'B',room:rooms[choice[4][0]]};
}
function stageTitle(plan){
    const e=plan.events[tick], kind=e[7];
    if(page===2){
        const d=decisionAt(plan);
        if(d){
            const dual=d.times.length===2;
            const result=kind==='plan'?'比较中':d.exit;
            return d.room+' · '+(dual?'双出口候选':'单出口候选')+'：'+result;
        }
    }
    if(page===3){
        const stages={build:'扩展时间层',bfs:'分层 · BFS',deadline:e[2].includes('没有可用')?'增广结束 · 重新分层':'分层 · BFS 结果',retreat:'增广 · DFS 回退',augment:'增广 · '+e[2].split('，')[0].replace('本次增广',''),done:'全员疏散 · 达到目标'};
        return stages[kind]||'Dinic 最大流';
    }
    return titles[page];
}

const examples=[
    null,
    ['最近的出口，为什么最后才走完？','12 人同时出发，走廊容量充足。A 近一步，但每步只能放行 2 人。',
     '全部走 A','6 步','第 1 步放行 2 人，另外 10 人排队。B 全程空闲。',
     '按容量分流','3 步','A 在第 1～3 步各放行 2 人，B 在第 2 步放行 6 人。第 2 步结束时最多能走 10 人。',
     '把排队时间也算进去，下一人应该走哪个出口？','容量感知贪心'],
    ['谁更需要出口 A？','西、东教室各 3 人，按西、东轮流预约。各条路线均走 1 步，走廊容量充足。放行时间和路程都相同时优先选 A。',
     '逐人预约','4 步','西 1 先占 A 的第 1 步。东 1、东 2、东 3 只能在第 2、3、4 步通过 A。西 2、西 3 走 B。',
     '统一分配','3 步','西教室全走 B，东教室全走 A。两个出口每步各放行 1 人，连续 3 步恰好撤出 6 人。',
     '先前的预约限制了后续选择。怎样让算法重新安排已分配的流量？','Dinic 最大流'],
];
function caseDiagram(n){
    const two=n===2;
    const node=(x,y,color,title,detail)=>`<rect x="${x}" y="${y}" width="140" height="64" rx="13" fill="${color}"/><text x="${x+70}" y="${y+27}" font-weight="700">${title}</text><text x="${x+70}" y="${y+49}" font-size="15">${detail}</text>`;
    const edge=(path,x,y,t)=>`<path d="${path}" stroke="#668393" stroke-width="2" fill="none" marker-end="url(#caseArrow)"/><rect x="${x-29}" y="${y-13}" width="58" height="26" rx="13" fill="#eef5fb"/><text x="${x}" y="${y+5}" font-size="15">${t} 步</text>`;
    return `<svg viewBox="0 0 480 196" role="img" aria-label="${two?'西教室可到 A、B，东教室只能到 A，均需一步':'教室到 A 一步，到 B 两步'}">
    <defs><marker id="caseArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#668393"/></marker></defs>
    <g text-anchor="middle" font-size="18" fill="#17394c">
    ${node(6,two?10:66,'#dcecff',two?'西教室':'教室',two?'3 人':'12 人')}
    ${two?node(6,122,'#fff0c7','东教室','3 人'):''}
    ${node(334,10,'#d9f6e9','出口 B',two?'1 人 / 步':'6 人 / 步')}
    ${node(334,122,'#ffe3db','出口 A',two?'1 人 / 步':'2 人 / 步')}
    ${edge(two?'M146 42H330':'M146 84H171Q182 84 182 73V53Q182 42 193 42H330',254,42,two?1:2)}
    ${edge(two?'M146 154H330':'M146 112H171Q182 112 182 123V143Q182 154 193 154H330',254,154,1)}
    ${two?edge('M146 62H171Q182 62 182 73V87Q182 98 193 98H303Q314 98 314 109V131H330',254,98,1):''}
    </g></svg>`;
}
function renderStory(plan){
    const flow=el('flow'), box=el('example');
    flow.hidden=!plan;
    box.hidden=!examples[page];
    if(!plan)return;
    if(!box.hidden && box.dataset.page!==String(page)){
        box.dataset.page=page;
        const [title,intro,a,x,why,b,y,how,question,next]=examples[page];
        box.innerHTML=`<small>独立简化案例 · 0${page}　/　贪心反例</small><h2>${title}</h2><p>${intro}</p>
        ${caseDiagram(page)}<div class="case-pair"><div><b>${a} · ${x}</b><p>${why}</p></div><div><b>${b} · ${y}</b><p>${how}</p></div></div>
        <p>${question}</p><button>下一节 · ${next} →</button>`;
        box.querySelector('button').onclick=()=>{
            el('tabs').children[page+1].click();
            el('tabs').scrollIntoView({block:'start'});
        };
    }
    const e=action?plan.events[tick]:null;
    const active=e?({route:0,arrive:1,queue:2,plan:1,choose:2,reserve:3,build:0,bfs:1,deadline:e[2].includes('没有可用')?2:1,retreat:2,augment:2,done:3}[e[7]]??3):-1;
    const d=page===2&&action?decisionAt(plan):null;
    const hint=d&&e[7]!=='plan'?d.times.join('　')+'　→ 选 '+d.exit:
        ['','容量不足时留在原地，下一时间步继续尝试。','查询预约表，比较预计放行时刻。选定路线后，更新沿途通道和节点的预约人数。','未达目标时继续分层、增广。当前期限内无法再增加流量时，扩展下一时间层。'][page];
    const steps=storySteps[page].slice();
    if(page===2 && d && e[7]==='plan') steps[0]=d.room+'选人';
    if(page===1 && e?.[7]==='queue'){
        const counts=e[2].match(/等待 (\d+) 人，本步可放行 (\d+) 人/);
        if(counts) steps[3]=+counts[1]>+counts[2]?'剩余 '+(counts[1]-counts[2])+' 人排队':'全部通行';
    }
    const setupOpen=flow.querySelector('details')?.open;
    flow.innerHTML='<ol>'+steps.map((s,i)=>`<li ${i===active?'aria-current="step"':''}>${s}</li>`).join('')+'</ol><p>'+hint+'</p>';
    if(page===2){
        const source=lessons.sources[1];
        const setup=document.createElement('details');
        setup.className='setup';
        setup.open=Boolean(setupOpen);
        setup.innerHTML='<summary><b>准备阶段</b> 初始化预约表 → 计算各出口候选路径 <span>查看源码</span></summary>';
        setup.querySelector('span').textContent=setup.open?'收起源码':'查看源码';
        setup.ontoggle=()=>{setup.querySelector('span').textContent=setup.open?'收起源码':'查看源码'};
        for(const token of ['trace, moves, booked =','routes = [shortest_routes']){
            const index=source.lines.findIndex(line=>line.trim().startsWith(token));
            if(index<0)continue;
            const row=document.createElement('code');
            row.textContent=(index+1)+'  '+source.lines[index].trim();
            setup.append(row);
        }
        flow.prepend(setup);
    }
}
