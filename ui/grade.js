// 事件分级：Dinic 一个场景有 1700 多条 Python 动作，逐条点会把 20 分钟的汇报拖成一个小时。
// 这里按“结构上发生了什么”挑出讲解点（建一层、跑一轮 BFS、成功增广一次、某出口名额订满），
// 其余动作保留为可展开的细节：讲解点负责节奏，细节负责证据。
function pushKey(list,index){
    if(index<0)return;
    if(list.length&&list[list.length-1]>=index)return;
    list.push(index);
}
// 讲解点必须覆盖首尾：第 0 个动作是“网络只有第 0 层”，最后一个动作是“首次达标”。
function sealKeys(list,plan){
    const last=plan.events.length-1;
    if(!list.length||list[0]!==0)list.unshift(0);
    if(list[list.length-1]<last)list.push(last);
    return list;
}
// 最近出口：讲“怎么选路”和“队伍什么时候开始形成”，逐条放行只是它的后果。
function nearestKeys(plan){
    const keys=[],top={};
    let lastTime=null;
    plan.events.forEach((event,index)=>{
        if(event[7]==='route'){pushKey(keys,index);return;}
        if(event[5]!=null&&event[5]!==lastTime){lastTime=event[5];pushKey(keys,index);}
        if(event[7]!=='queue')return;
        const exit=(event[4]||[]).find(u=>u>=5);
        const match=/等待 (\d+) 人/.exec(event[2]);
        if(exit==null||!match)return;
        const waiting=Number(match[1]);
        if(waiting>(top[exit]||0)){top[exit]=waiting;pushKey(keys,index);}
    });
    return sealKeys(keys,plan);
}
// 容量感知：讲“同一个人的两个候选时刻怎么比”，以及“某出口某一步的名额什么时候被订满”。
function awareKeys(plan){
    const keys=[],slots={};
    plan.events.forEach((event,index)=>{
        if(/第 1 人走出口/.test(event[2]))pushKey(keys,index);
        if(event[7]!=='choose')return;
        const match=/选择出口 ([AB])/.exec(event[2]);
        if(!match)return;
        const slot=match[1]+'@'+event[5];
        if(!slots[slot]){slots[slot]={first:index,last:index};pushKey(keys,index);}
        else slots[slot].last=index;
    });
    for(const slot of Object.values(slots))keys.push(slot.last);
    keys.sort((a,b)=>a-b);
    return sealKeys(keys,plan);
}
// Dinic：只留四类节拍——新的一层建成、一轮 BFS 有了结果、一次增广成功、达到目标。
// BFS 逐节点入队（308 条）和 DFS 回退（1279 条）是同一条思路的内部噪声，归入细节。
// “本轮已无可用增广路径”紧跟其后的那次 BFS 必然也是 -1，两者合成一个节拍。
function dinicKeys(plan){
    const keys=[];
    let merged=false;
    plan.events.forEach((event,index)=>{
        const kind=event[7];
        if(kind==='build'&&/^加入第/.test(event[2])){pushKey(keys,index);merged=false;}
        else if(kind==='deadline'){
            if(merged&&/BFS 后安全区层级/.test(event[2])){merged=false;return;}
            merged=/没有可用增广路径/.test(event[2]);
            pushKey(keys,index);
        }
        else if(kind==='augment'){pushKey(keys,index);merged=false;}
        else if(kind==='done')pushKey(keys,index);
    });
    return sealKeys(keys,plan);
}
const PAGE_KEYS={1:nearestKeys,2:awareKeys,3:dinicKeys};
function planKeys(plan,pageNo){
    if(!plan)return [0];
    plan.grade=plan.grade||{};
    if(!plan.grade[pageNo]){
        const rule=PAGE_KEYS[pageNo];
        plan.grade[pageNo]=rule?rule(plan):[0];
    }
    return plan.grade[pageNo];
}
function lectureMode(){return action && !showAll && page>0 && page<4}
function currentKeys(){return planKeys(currentPlan(),page)}
function keyPosition(){
    const keys=currentKeys();
    let pos=0;
    for(let i=0;i<keys.length;i++)if(keys[i]<=tick)pos=i;
    return pos;
}
function nextKeyIndex(){
    const keys=currentKeys();
    for(const index of keys)if(index>tick)return index;
    return keys[keys.length-1];
}
function prevKeyIndex(){
    const keys=currentKeys();
    let result=keys[0];
    for(const index of keys)if(index<tick)result=index;
    return result;
}
function isKeyEvent(){
    return currentKeys().includes(tick);
}
