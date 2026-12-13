// 切换场景时统一求解，两种方法共用同一组输入。时间步与算法动作各自回放。
const el=id=>document.getElementById(id);
const titles=['场景建模','最近出口贪心','容量感知贪心','Dinic 最大流','算法对比'];
let blocked = -1;
let aware, decisionIndex=0;
let page=0, tick=0, action=false, timer=null, initial, greedy, optimal, paths;
// Dinic 页的默认左舞台是时间扩展网络：它讲“算法为什么这样分”，平面图放到第二顺位。
let netView=true;
// false = 只在讲解点之间走（Dinic 1727 条动作压成 80 步）；true = 逐条动作。
let showAll=false;
function prepare(){
    initial=el('scenario').value.split(',').map(Number).concat([0,0,0,0]);
    blocked=Number(el('blocked').value);
    const origin=initial[1] ? 1 : 0;
    const routes=routesToExits(origin,blocked);
    const badge=document.querySelector('.route-key');
    badge.querySelector('b').textContent=rooms[origin]+' · 步行';
    badge.querySelectorAll('strong').forEach((label,i)=>{
        const route=routes.find(r=>r.exit===5+i);
        label.textContent=route ? route.duration+' 步' : '不可达';
    });
    const key=[initial.reduce((a,b)=>a+b),el('cap').value,blocked].join('/');
    [greedy,aware,optimal]=lessons.cases[key];
}
let progress=0,glideTimer=null;
function stop(){cancelAnimationFrame(timer);timer=null;el('play').textContent='自动播放'}
// 单步或跳转后把这一“步”补成一段连续位移：progress 从 0 滑到 1，人是走过去而不是瞬移。
function glide(){
    cancelAnimationFrame(glideTimer);
    glideTimer=null;
    if(timer!==null)return;
    progress=0;
    const start=performance.now(),span=Math.max(260,Number(el('speed').value)*0.55);
    const frame=now=>{
        progress=Math.min(1,(now-start)/span);
        animateFloor();
        if(progress<1)glideTimer=requestAnimationFrame(frame);
    };
    glideTimer=requestAnimationFrame(frame);
}
function reset(){stop();progress=0;tick=0;prevClock=-1;render()}
function currentPlan(){return [greedy,aware,optimal][page-1]}
function limit(){
    if(page===0)return 0;
    if(page===4)return Math.max(greedy.end,aware.end,optimal.end);
    return action?currentPlan().events.length-1:currentPlan().end;
}
function advance(){
    progress=0;
    // 讲解模式下“下一步”= 跳到下一个讲解点，中间的动作（BFS 入队、DFS 回退）不占时间。
    tick=lectureMode()?nextKeyIndex():Math.min(tick+1,limit());
    if(tick===limit() || (page===4 && tick===optimal.end)) stop();
    render();
}
titles.forEach((name,i)=>{const b=document.createElement('button');b.textContent='0'+(i+1)+'  '+name;b.onclick=()=>{page=i;action=i>0 && i<4;reset()};el('tabs').append(b)});
el('scenario').onchange=()=>{prepare();reset()};
el('mode').onclick=()=>{action=!action;reset()};
el('next').onclick=()=>{stop();advance()};
el('prev').onclick=()=>{stop();progress=0;tick=lectureMode()?prevKeyIndex():Math.max(0,tick-1);render()};
function startPlayback(){el('play').textContent='暂停';let previous=performance.now();
    cancelAnimationFrame(glideTimer);glideTimer=null;
    function frame(now){
        progress+=Math.min(now-previous,100)/Number(el("speed").value);
        previous=now;
        if(progress>=1){advance();if(timer===null)return}
        animateFloor();
        timer=requestAnimationFrame(frame);
    }
    timer=requestAnimationFrame(frame);
}
el('play').onclick=()=>timer===null ? startPlayback() : stop();
el('replay').onclick=()=>{

    reset();  // 停止旧动画并回到起点，沿用当前场景与播放模式。
    if(limit()>0) startPlayback();
};
// 启动由 interaction.js 完成。
