// 回放控制与地图点选共享 tick。每次跳转先暂停，保证源码、人数和图像对应同一帧。
function jump(value) {
    stop();
    progress=0;
    tick=Math.max(0,Math.min(limit(),value));
    render();
}
function dataCode(line) {
    el('file').textContent='model/building.js';
    el('expand').hidden=true;
    const mark=document.createElement('mark');
    mark.textContent=line;
    el('code').replaceChildren(mark);
}
function inspectMap(target) {
    stop();
    const road=target.dataset.routeId;
    const node=Number(target.dataset.nodeId);
    const svg=target.closest('svg');
    svg.querySelectorAll('.selected-route,.selected-node').forEach(item=>item.classList.remove('selected-route','selected-node'));
    el('detail').textContent='';
    if(road!==undefined){
        const [u,v,d,c]=roads[road];
        svg.querySelectorAll('[data-route-id="'+road+'"]').forEach(edge=>{if(!edge.classList.contains('hit'))edge.classList.add('selected-route')});
        el('note').textContent=rooms[u]+' → '+rooms[v]+(Number(road)===blocked?'（已封闭）':'')+'，步行 '+d+' 步，每步最多进入 '+c+' 人。';
        dataCode('roads['+road+']  // '+JSON.stringify(roads[road]));
    }else if(node<5){
        target.classList.add('selected-node');
        const routes=routesToExits(node,blocked);
        drawRouteOverlay(svg,routes);
        const ways=routes.map(r=>rooms[r.exit]+' '+r.duration+' 步').join('、');
        el('note').textContent=rooms[node]+' 初始有 '+initial[node]+' 人；到出口的步行耗时：'+ways+'。';
        dataCode('rooms['+node+']  // '+rooms[node]);
        const toA=routes.find(r=>r.exit===5), toB=routes.find(r=>r.exit===6);
        if(node===1 && toA && toB){
            el('detail').textContent='北教室到 A 需 '+toA.duration+' 步，出口 A 每步放行 '+el('cap').value+' 人。到 B 需 '+toB.duration+' 步，出口 B 每步放行 12 人。排队时间也会影响疏散进度。';
        }else if(toA && toB){
            el('detail').textContent='到 A '+toA.duration+' 步，到 B '+toB.duration+' 步。走廊上的小牌是每段耗时，刻度把走廊按步等分。';
        }
    }else{
        target.classList.add('selected-node');
        el('note').textContent=rooms[node]+' 每步最多放行 '+(node===5?el('cap').value:12)+' 人，来的人多时会在出口排队。';
        dataCode('rooms['+node+']  // '+rooms[node]);
    }
}
// 执行轨迹和行号来自同一次 Python 运行；左图只负责“第几步的全楼状态”，算法动作只负责高亮。
function showEvent(source,event,clock){
    const [line,fn,message]=event;
    el('file').textContent=source.file+' › '+fn+'() · 第 '+line+' 行';
    el('clock').hidden=clock==null;
    el('clock').textContent=clock==null?'':'第 '+clock+' 步';
    el('code').replaceChildren();
    const [first,last]=source.functions[fn];
    let active;
    for(let n=first;n<=last;n++){
        const row=document.createElement('span');
        row.className='py-line'+(n===line?' executing':'');
        row.dataset.number=n;
        row.textContent=source.lines[n-1] || ' ';
        row.onclick=()=>{
            const hits=currentPlan().events.filter(e=>e[0]===n);
            el('detail').textContent=hits.length?'第 '+n+' 行，本场景记录 '+hits.length+' 次。示例：'+hits[0][2]:'第 '+n+' 行：'+source.lines[n-1].trim();
        };
        el('code').append(row);
        if(n===line)active=row;
    }
    if(active)el('code').scrollTop=active.offsetTop-el('code').clientHeight/2;
    el('detail').textContent=message;
}
// 单步视图的时刻取“截至当前动作已推进到的最晚时刻”，保证时间只前进、不回退。
// 容量感知会给同一个人同时记录两个出口的候选时刻，那些只是比较用的假设，不能当时钟。
function worldTime(plan,index){
    let t=0;
    for(let i=0;i<=index&&i<plan.events.length;i++){
        const event=plan.events[i];
        if(event[7]==='plan')continue;
        const value=event[5];
        if(value!=null && value>t)t=value;
    }
    return Math.min(t,plan.end);
}
// 时间轴下方的一排刻度：一根就是一条关键步骤。挤在一起的刻度，说明那里有一长串内部动作。
let markFor=null;
function renderMarks(plan){
    const box=el('marks');
    if(!(singleMode())||!plan){box.hidden=true;box.replaceChildren();markFor=null;return;}
    box.hidden=false;
    if(markFor===plan)return;
    markFor=plan;
    const keys=planKeys(plan,page),span=Math.max(1,plan.events.length-1);
    box.replaceChildren(...keys.map(index=>{
        const mark=document.createElement('i');
        mark.style.left=(index/span*100).toFixed(2)+'%';
        return mark;
    }));
}
function singleMode(){return page>0&&page<4&&action}
function render(){
    const map=el('maps'), single=page>0 && page<4;
    // 手动画面的第一帧永远画“这一步刚开始”的位置：批次按各自的出发时刻散在走廊上，
    // 之后由 glide() 把这一整步补成连续位移，不会先跳到走廊尽头再弹回来。
    if(timer===null)progress=0;
    const plan=single?currentPlan():null;
    const clock=page===4?tick:single?(action?worldTime(plan,tick):Math.min(tick,plan.end)):0;
    map.closest('.layout').classList.toggle('comparison-layout',page===4);
    // 网络图是横向的 10 列点阵，需要更宽的舞台；平面图仍保持“代码面板更宽”。
    map.closest('.layout').classList.toggle('net-layout',page===3 && action && netView);
    map.classList.toggle('compare',page===4);
    const total=initial.reduce((a,b)=>a+b,0);
    el('guide').hidden=page!==0;
    renderStory(plan);
    if(page===0) el('guide').textContent=`西、北、东教室分别有 ${initial.slice(0,3).join('、')} 人。每步代表一个固定时间单位，目标是让最后一人尽早通过出口。`;
    el('heading').textContent=single?'Python 执行监视器':titles[page];
    el('expand').hidden=true;
    el('transport').hidden=page===0;
    el('mode').hidden=!single;
    el('mode').textContent=action?'查看人员回放':'查看算法单步';
    el('gran').hidden=!(single&&action);
    el('gran').textContent=showAll?'只看关键步骤':'查看全部执行记录';
    el('anchor').hidden=true;
    el('before').hidden=page!==4;
    el('before').textContent='最优完成前一步 · '+(optimal.end-1);
    el('outcome').hidden=page!==4;
    el('timeline').max=limit();el('timeline').value=tick;
    el('prev').disabled=tick===0;
    el('play').disabled=el('next').disabled=tick===limit();
    el('prev').textContent=lectureMode()?'上一关键步骤':'上一步';
    el('next').textContent=lectureMode()?'下一关键步骤':'下一步';
    el('step').textContent=page===4?'同步回放 · 时间步 '+clock+' / '+limit():
        single&&action?'第 '+clock+' 步 · '+(lectureMode()
            ? '关键步骤 '+(keyPosition()+1)+' / '+currentKeys().length+(isKeyEvent()?'':' · 细节动作')
            : '执行记录 '+(tick+1)+' / '+(limit()+1)):
        single?'疏散回放 · 时间步 '+clock+' / '+limit():'';
    [...el('tabs').children].forEach((b,i)=>b.setAttribute('aria-current',i===page));
    el('detail').textContent='';
    el('clock').hidden=true;
    const showViewer=page===3 && action;
    el('viewer').hidden=!showViewer;
    if(showViewer)[...el('viewer').querySelectorAll('button')].forEach(b=>
        b.setAttribute('aria-pressed',String((b.dataset.view==='net')===netView)));
    renderMarks(plan);
    if(page===4){
        const methods=[['最近出口',greedy],['容量感知贪心',aware],['Dinic',optimal]];
        map.innerHTML=methods.map(([name,p])=>{
            const [a,b]=state(initial,p.moves,tick).out;
            const best=p.end===optimal.end;
            return `<section class="${best?'best':''}"><div class="metric"><b>${name}</b><strong>${p.end} 步${best?' · 最优':''}</strong></div><p>已疏散 ${a+b} 人　剩余 ${total-a-b} 人</p>${floorMap(name,initial,p,tick,true,{legend:false})}</section>`;
        }).join('')+mapLegend();
        const gap=aware.end-optimal.end;
        el('outcome').textContent=`共 ${total} 人，最短疏散时间为 ${optimal.end} 步。`+(gap?`容量感知贪心比最优方案多用 ${gap} 步。`:'容量感知贪心在当前场景也达到最优。');
        el('anchor').hidden=false;el('anchor').textContent='最早完成 · '+optimal.end;
        el('anchor').onclick=()=>jump(optimal.end);
        if(tick===optimal.end && tick<limit()) el('outcome').textContent+=' 点击“自动播放”继续查看其余方案。';
        renderSummary(tick);
    }else if(single && action){
        const event=plan.events[tick];
        const [line,fn,message,roadsUsed,nodes,time,count,kind,path]=event;
        if(page===3 && netView){
            // 网络视图：同一份事件驱动，行号与平面图完全同步，切换视图不丢位置。
            map.innerHTML=networkMap(stageTitle(plan),plan,clock,tick);
            el('log').hidden=true;
            el('note').textContent='横轴是第几步，纵轴是地点。青色粗线是这一次增广的路径，橙色虚线是反向边：把已经安排好的流量撤回、改走别的路。';
            showEvent(lessons.sources[page-1],event,clock);
            // 第一个 augment 在第 40 多个动作之后，不设入口就得连点几十次才看到第一条路径。
            const first=plan.events.findIndex(e=>e[7]==='augment');
            if(first>0){el('anchor').hidden=false;el('anchor').textContent='跳到首次增广 · 动作 '+(first+1);el('anchor').onclick=()=>jump(first);}
            prevClock=clock;
            return;
        }
        // 预约阶段只预演已提交的路线，避免后续人员提前出现在队列中。
        const preview=page===2 ? {moves:plan.moves.slice(0,count),end:plan.end} : plan;
        map.innerHTML=floorMap(stageTitle(plan),initial,preview,clock,true,{end:plan.end});
        if(page===2){
            map.insertAdjacentHTML('afterbegin',bookingPanel(plan,preview.moves,tick));
            const confirm=el('confirmView');
            if(confirm)confirm.onclick=()=>jump(tick+1);
            const focus=map.querySelector('.picked')||map.querySelector('.candidate');
            const wrap=map.querySelector('.slots');
            if(focus)wrap.scrollLeft=focus.offsetLeft-wrap.clientWidth/2+focus.offsetWidth/2;
        }
        for(const i of roadsUsed)map.querySelector('[data-route-id="'+i+'"]')?.classList.add('selected-route');
        for(const u of nodes)map.querySelector('[data-node-id="'+u+'"]')?.classList.add('selected-node');
        for(const leg of path)if(leg[3]>=0)map.querySelector('[data-route-id="'+leg[3]+'"]')?.classList.add('selected-route');
        // 小牌是本步的增减，标签是当前人数；两者合起来看，才知道这一格“为什么变了”。
        el('note').textContent='− 表示离开，+ 表示到达，堵表示仍有人员滞留。半透明人影表示在途人员，青色标出当前处理的通道与地点。';
        showEvent(lessons.sources[page-1],event,clock);
        renderLog(preview,clock);
        if(page===2){
            const first=plan.events.findIndex(e=>e[2].startsWith('选择出口 B') && e[2].includes('出口 A'));
            if(first>=0){el('anchor').hidden=false;el('anchor').textContent='查看首次双出口候选中选择 B';el('anchor').onclick=()=>jump(first);}
        }
    }else if(single){
        map.innerHTML=floorMap(titles[page]+' · 人员回放',initial,currentPlan(),clock,true,{end:currentPlan().end});
        el('note').textContent='按疏散时刻回放最终方案。切换到算法单步可查看作出决策时执行的 Python 语句。';
        el('file').textContent=lessons.sources[page-1].file;
        el('code').textContent=currentPlan().moves.filter(m=>m.t===clock).map(m=>rooms[m.u]+' → '+(rooms[m.v]||'安全区')+'　'+m.n+' 人').join('\n')||'本步没有出发批次';
        renderLog(currentPlan(),clock);
        if(page===1){
            const first=Array.from({length:greedy.end+1},(_,t)=>t).find(t=>state(initial,greedy.moves,t).wait.slice(5).some(n=>n>0));
            if(first!==undefined){el('anchor').hidden=false;el('anchor').textContent='查看首次排队';el('anchor').onclick=()=>jump(first);}
        }
    }else{
        el('log').hidden=true;
        map.innerHTML=floorMap('教学楼平面示意',initial,{moves:[]},0,true,{clock:false});
        el('note').textContent='点击教室查看通往各可达出口的路线。点击走廊查看通行时间和每步容量，点击出口查看放行能力。';
        dataCode('const rooms = '+JSON.stringify(rooms));
    }
    // 记下这一帧真正画出来的时刻，下一次只有超过它才让人物走动。
    prevClock=clock;
    glide();
}
el('maps').onclick=e=>{
    if(page!==0)return;
    const item=e.target.closest('[data-node-id],[data-route-id]');
    if(item)inspectMap(item);
};
el('timeline').oninput=e=>jump(Number(e.target.value));
el('before').onclick=()=>jump(optimal.end-1);
// 即便单人场景中某间教室为空，封路后也要为三间教室各保留至少一条撤离路线。
const classrooms = [0, 1, 2];
roads.forEach(([from, to], roadId) => {
    if (!classrooms.every(room => routesToExits(room, roadId).length > 0)) return;
    el('blocked').add(new Option(rooms[from] + ' → ' + rooms[to], roadId));
});
// 保留当前汇报环节，恢复初始参数并重新计算三种方案。
el('resetExperiment').onclick=()=>{
    for(const id of ['scenario','cap','blocked']) el(id).selectedIndex=0;
    action=page>0 && page<4;
    el('expand').textContent='展开函数';
    prepare();
    reset();
};
el('blocked').onchange=()=>{prepare();reset();};
el('cap').onchange=()=>{prepare();reset();};
// 左舞台的两种视图共用同一个 tick：切视图不改代码行，观众不用重新找位置。
el('viewer').onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    netView=button.dataset.view==='net';
    render();
};
// 关键步骤 / 全部动作：切回关键步骤时落回覆盖当前动作的那个关键步骤，不会停在一条 DFS 回退上。
el('gran').onclick=()=>{
    showAll=!showAll;
    if(!showAll&&!isKeyEvent())tick=currentKeys()[keyPosition()];
    render();
};
prepare();
render();
