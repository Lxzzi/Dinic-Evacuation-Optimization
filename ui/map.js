// 原版教室、走廊折线及人物图标布局。progress 表示当前时间步内的行进比例。
function loadAt(plan,i,tick){return plan.moves.filter(m=>m.t===tick&&m.i===i).reduce((sum,m)=>sum+m.n,0)}
// 本步在某个地点“走了多少、到了多少”。图上标签写的是当前人数，小牌写的是这个变化量，
// 两者相减相加就是上一步到这一步的差值，观众不会把“人还在走廊上走”误读成“这间教室还在放人”。
function stepDelta(plan,t){
  const out={},arrive={};
  for(const m of plan.moves){
    if(m.t===t)out[m.u]=(out[m.u]||0)+m.n;
    if(m.t+m.d===t && m.v>=0)arrive[m.v]=(arrive[m.v]||0)+m.n;
  }
  return {out,arrive};
}
// 小牌宽度按字符估算：汉字 10.5px，数字与符号 6.2px，再加左右内边距。
function chipWidth(text){let w=14;for(const ch of text)w+=ch.charCodeAt(0)>127?10.5:6.2;return w}
// 一排小牌挂在节点标签正上方：−n 离开、+n 到达、堵 n 还没走掉。
function badgeRow(x,y,items){
  const widths=items.map(([text])=>chipWidth(text));
  const total=widths.reduce((a,b)=>a+b,0)+4*(items.length-1);
  // 出口 A 在画布左边，整排小牌会顶到边框，整体往画布内挪。
  let cursor=Math.max(10,Math.min(x-total/2,870-total));
  return items.map(([text,cls],k)=>{
    const w=widths[k],center=cursor+w/2;
    cursor+=w+4;
    return '<g class="chip '+cls+'" pointer-events="none" transform="translate('+center+' '+y+')"><rect x="'+(-w/2)+'" y="-15" width="'+w+'" height="15" rx="7.5"/><text text-anchor="middle" y="-4.3" font-size="11" font-weight="700">'+text+'</text></g>';
  }).join('');
}
// 走廊方向与法线：刻度线和“n 步”小牌要垂直贴在走廊侧面，不能盖住走廊本身。
function pathTangent(i,f){
  const path=corridorPaths[i];
  const [ax,ay]=position(path,Math.max(0,f-.012)),[bx,by]=position(path,Math.min(1,f+.012));
  const len=Math.hypot(bx-ax,by-ay)||1;
  return {tx:(bx-ax)/len,ty:(by-ay)/len,nx:-(by-ay)/len,ny:(bx-ax)/len};
}
function mapLegend(){
  return '<ul class="map-legend"><li><b class="le">−4</b>本步离开</li><li><b class="ar">+4</b>本步到达</li><li><b class="ja">堵 8</b>出口还有人没走掉</li><li><b class="ol">淡</b>之前出发、还在路上</li><li><b class="st">2 步</b>走廊步行耗时（刻度等分）</li></ul>';
}
// 点教室时把到两个出口的路线铺在图上：北教室点一下就能看到“到 A 两段、到 B 四段”。
const SVGNS='http://www.w3.org/2000/svg';
// 对比页的三张缩略图太小，刻度与步数牌会糊在一起，由 floorMap 统一关掉。
let mapDetail=true;
function drawRouteOverlay(svg,routes){
  if(!routes||!routes.length)return;
  // 路线一铺开，逐段的小牌就没有意义了（也让出位置给“出口 A 2 步”这类总结牌）。
  svg.querySelectorAll('.step-tag').forEach(node=>node.remove());
  const g=document.createElementNS(SVGNS,'g');
  g.setAttribute('class','route-overlay');
  const colors=['#ffc46b','#6ee7c4'];
  routes.forEach((route,k)=>{
    const pts=[];
    for(const idx of route.route)for(const p of corridorPaths[idx])
      if(!pts.length||pts.at(-1)[0]!==p[0]||pts.at(-1)[1]!==p[1])pts.push(p);
    const line=document.createElementNS(SVGNS,'polyline');
    line.setAttribute('points',pts.map(p=>p.join(',')).join(' '));
    line.setAttribute('fill','none');
    line.setAttribute('stroke',colors[k%2]);
    line.setAttribute('stroke-width','9');
    line.setAttribute('stroke-opacity','.2');
    line.setAttribute('stroke-linejoin','round');
    line.setAttribute('stroke-linecap','round');
    g.appendChild(line);
    const [ex,ey]=layout[route.exit], pill=document.createElementNS(SVGNS,'g');
    pill.setAttribute('transform','translate('+ex+' '+(ey-35)+')');
    pill.innerHTML='<rect x="-33" y="-10" width="66" height="20" rx="10" fill="#0d1526" stroke="'+colors[k%2]+'" stroke-width="1.6"/>'+
      '<text text-anchor="middle" y="4.6" font-size="11.5" font-weight="700" fill="'+colors[k%2]+'">'+rooms[route.exit]+' '+route.duration+' 步</text>';
    g.appendChild(pill);
  });
  svg.appendChild(g);
}
// 平面图按“步数”定比例：1 步 ≈ 160px。北→A 324px（2 步）、北→B 644px（4 步），
// 这样图上看到的远近和算法里的耗时是一致的，不会出现“看着一样长、其实差一倍”。
const layout=[[170,120],[330,120],[680,120],[250,290],[590,290],[250,390],[730,390]];
// 上一次真正画出来的时刻。用来判断这一次“时间有没有往前走”，没走就冻结所有人物。
let prevClock=-1;
const corridorPaths=[[[170,171],[170,220],[250,220],[250,290]],[[330,171],[330,220],[250,220],[250,290]],[[680,171],[680,220],[590,220],[590,290]],[[250,290],[250,390]],[[250,290],[590,290]],[[590,290],[590,390],[730,390]],[[330,171],[330,220],[590,220],[590,290]]];
function position(path,f){const lens=path.slice(1).map(([x,y],i)=>Math.abs(x-path[i][0])+Math.abs(y-path[i][1]));let dist=f*lens.reduce((a,b)=>a+b,0);for(let j=0;j<lens.length;j++){if(dist<=lens[j])return path[j].map((v,k)=>v+(path[j+1][k]-v)*dist/lens[j]);dist-=lens[j]}return path.at(-1)}
// 人物在走廊上的位置比例：起点略过教室/枢纽的方框，终点留在节点之外，不会被标签遮住。
// spread 是同一条走廊上的人员散开幅度，人多时拉长队形，避免叠成一个点。
function crowdPosition(fraction,offset,spread=.28){
  return Math.max(0,Math.min(.92,.24 + .48*fraction + offset*spread));
}
function lessonFloor(s,plan,tick){const delta=stepDelta(plan,tick);let art='<defs><pattern id="grid'+(plan===optimal?1:0)+'" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#202b43"/></pattern></defs><rect width="880" height="460" fill="url(#grid'+(plan===optimal?1:0)+')"/>';
 art+='<rect x="18" y="20" width="844" height="420" rx="8" fill="#242d48" stroke="#8191c8" stroke-width="3"/>';
 art+='<rect x="34" y="36" width="812" height="388" rx="6" fill="none" stroke="#3b4d7d" stroke-width="1.4" opacity=".8"/>';
 for(const [x,y] of layout.slice(0,3)){art+='<rect x="'+(x-54)+'" y="'+(y-50)+'" width="110" height="101" rx="2" fill="#313955" stroke="#a0a8d7"/>';for(let j=0;j<8;j++)art+='<rect x="'+(x-44+(j%4)*23)+'" y="'+(y-39+Math.floor(j/4)*56)+'" width="15" height="8" rx="2" fill="#667391"/>'}
 roads.forEach((road,i)=>{
   const ratio=loadAt(plan,i,tick)/road[3];
   const color=i===blocked?'#ff7994':ratio===0?'#64718c':ratio<.6?'#49caa3':ratio<1?'#ffa64c':'#ff646e';
   const points=corridorPaths[i].map(point=>point.join(",")).join(" ");
   art+='<polyline data-route-id="'+i+'" points="'+points+'" fill="none" stroke="'+color+'" stroke-width="'+(ratio?4:2)+'" stroke-linejoin="round"/>';
   const [ax,ay]=position(corridorPaths[i],.72),[bx,by]=position(corridorPaths[i],.721);
   const angle=Math.atan2(by-ay,bx-ax)*180/Math.PI;
   art+='<path d="M-6 -5 L2 0 L-6 5" transform="translate('+ax+' '+ay+') rotate('+angle+')" fill="none" stroke="'+color+'" stroke-width="3"/>';
   if(i===blocked)art+='<g pointer-events="none" transform="translate('+ax+' '+ay+')"><rect x="-20" y="-20" width="40" height="17" rx="4" fill="#8a1839"/><text y="-7" text-anchor="middle" fill="white" font-size="11">封闭</text></g>';
   if(ratio)art+='<polyline class="flow-pulse" points="'+points+'" fill="none" stroke="white" stroke-width="2" stroke-dasharray="3 17"/>';
   // 步数刻度：图是平面图，像素长短不等于耗时，所以按“走几步”在走廊上打刻度，
   // 一条走廊被刻度分成 d 段，观众数段数就能比出“北→A 两段、北→B 四段”。
   const steps=mapDetail?road[2]:1;
   for(let k=1;k<steps;k++){
     const {nx,ny}=pathTangent(i,k/steps),[tx,ty]=position(corridorPaths[i],k/steps);
     art+='<line x1="'+(tx-nx*7).toFixed(1)+'" y1="'+(ty-ny*7).toFixed(1)+'" x2="'+(tx+nx*7).toFixed(1)+'" y2="'+(ty+ny*7).toFixed(1)+'" stroke="'+(ratio?'#f2f7ff':'#9fb0d0')+'" stroke-width="1.6" opacity="'+(ratio?.85:.5)+'" stroke-linecap="round"/>';
   }
   if(mapDetail){
     const {nx,ny}=pathTangent(i,.5),[px,py]=position(corridorPaths[i],.5);
     const cx=px+nx*13,cy=py+ny*13;
     art+='<g class="step-tag" pointer-events="none" transform="translate('+cx.toFixed(1)+' '+cy.toFixed(1)+')"><rect x="-15" y="-8" width="30" height="16" rx="8" fill="#0d1526" stroke="'+color+'" stroke-width="1" opacity=".92"/><text text-anchor="middle" y="4" font-size="10.5" font-weight="700" fill="'+(ratio?'#ffffff':'#b9c7de')+'">'+steps+' 步</text></g>';
   }

 });
 const byRoad={};
 for(const batch of s.air)(byRoad[batch.i]=byRoad[batch.i]||[]).push(batch);
 for(const road of Object.keys(byRoad)){
   const list=byRoad[road];
   const total=list.reduce((sum,b)=>sum+Math.ceil(b.n/2),0);
   const spread=.24+Math.min(.46,total*.018);
   let seen=0;
   for(const batch of list){
     const count=Math.ceil(batch.n/2);
     for(let j=0;j<count;j++){
       // 同一条走廊上的人按顺序铺开：每人一批的算法（容量感知）否则会把十几个人叠成一个点。
       const offset=total>1?(seen+.5)/total-.5:0;
       seen++;
       const fraction=crowdPosition((tick-batch.t+progress)/batch.d,offset,spread);
       const [x,y]=position(corridorPaths[batch.i],fraction);
       // 本步出发的人画实色；上一步及更早出发、这会儿还在路上的人淡化，一眼区分“谁在动是这一步的动作”。
       const fresh=batch.t===tick;
       art+='<g class="batch'+(fresh?' fresh':' older')+'" data-road="'+batch.i+'" data-start="'+batch.t+'" data-offset="'+offset+'" data-spread="'+spread.toFixed(3)+'" opacity="'+(fresh?1:.42)+'" transform="translate('+x+' '+y+')"><title>第 '+batch.t+' 步出发 '+batch.n+' 人'+(fresh?'（本步）':'，仍在路上')+'</title><image href="web/person.jpg" x="-6" y="-8" width="12" height="16"/></g>';
     }
   }
 }
 layout.forEach(([x,y],i)=>{
   const queued=i>=5 && s.wait[i]>0;
   const fill=queued?'#78481b':i>=5?'#214e48':'#192239';
   art+='<g data-node-id="'+i+'" transform="translate('+x+' '+y+')"><rect x="-39" y="-13" width="78" height="26" rx="4" fill="'+fill+'" stroke="'+(queued?'#ffbf5a':'#8496ae')+'" stroke-width="'+(queued?3:1)+'"/><text text-anchor="middle" y="5" fill="white" font-size="12">'+rooms[i]+' '+s.wait[i]+'</text></g>';
   if(i<5)return;
   const dir=i===5?1:-1;
   // 排队最多画 20 个人形，剩下的人数交给标签；两行封顶，避免图标压住出口牌或越出画布。
   const icons=Math.min(Math.ceil(s.wait[i]/2),20);
   if(icons){
     for(let j=0;j<icons;j++){
       const col=j%10,row=Math.floor(j/10);
       art+='<image href="web/person.jpg" x="'+(x+dir*(44+col*8)-4)+'" y="'+(y-7-row*11)+'" width="8" height="11"><title>等待通过出口</title></image>';
     }
   }
   const leaving=plan.moves.filter(m=>m.t===tick && m.u===i && m.v<0).reduce((n,m)=>n+m.n,0);
   if(leaving){
     art+='<g class="outgoing" data-x="'+x+'" data-y="'+y+'" transform="translate('+x+' '+(y+15)+')"><title>本步通过 '+leaving+' 人</title>';
     for(let j=0;j<Math.ceil(leaving/2);j++)art+='<image href="web/person.jpg" x="'+((j%8-3)*8)+'" y="'+Math.floor(j/8)*8+'" width="8" height="10"/>';
     art+='</g>';
   }
 });
 // 每个节点上方挂“本步变化”小牌：没轮到的教室不挂牌，观众就不会以为它一直在放人。
 layout.forEach(([x,y],i)=>{
   const leave=delta.out[i]||0, arrive=delta.arrive[i]||0, jam=i>=5?s.wait[i]:0;
   const items=[];
   if(leave)items.push(['−'+leave,'leave']);
   if(arrive)items.push(['+'+arrive,'arrive']);
   if(jam)items.push(['堵 '+jam,'jam']);
   if(items.length)art+=badgeRow(x,y-14,items);
 });
 // data-move：只有图上时刻真的前进了，才允许人物做位移补间；同一时刻的连续动作保持静止。
 return '<svg role="img" aria-label="教学楼疏散平面图" data-clock="'+tick+'" data-move="'+(tick>prevClock?1:0)+'" viewBox="0 0 880 460">'+art+'</svg>'}

// 地图永远画“某一时刻的全楼状态”，标题里的时刻牌与进度条是观众判断快慢的唯一依据。
function floorMap(title, initial, plan, tick, showCounts = true, info = {}) {
    const snapshot = state(initial, plan.moves, tick);
    const released = [5,6].map(u => plan.moves.filter(m => m.t === tick && m.u === u && m.v < 0).reduce((sum,m) => sum + m.n, 0));
    const end = info.end ?? plan.end ?? 0;
    const clock = info.clock === false ? '' :
        '<span class="clock"><b>t = '+tick+'</b><small>'+(end>0?'共 '+end+' 步':'初始状态')+'</small></span>';
    const width = end > 0 ? Math.min(100, tick / end * 100) : 0;
    const head = '<h3>'+title+clock+'</h3>'+'<div class="bar" aria-hidden="true"><i style="width:'+width.toFixed(1)+'%"></i></div>';
    mapDetail = info.detail !== false;
    const floor = head+lessonFloor(snapshot,plan,tick);
    if (!showCounts) return floor;
    const evacuated = snapshot.out[0]+snapshot.out[1];
    const inside = initial.reduce((a,b)=>a+b,0)-evacuated;
    const counts = [['累计撤出',evacuated],['仍在楼内',inside],['本步 A / B 放行',released.join(' / ')]];
    return floor+(info.legend===false?'':mapLegend())+'<dl class="counts">'+counts.map(([label,value])=>
        '<div><dt>'+label+'</dt><dd>'+value+'<small> 人</small></dd></div>').join('')+'</dl>';
}
// 每一张图各自决定“要不要动”：时刻没变的算法动作里，人物必须钉在原地，
// 否则每点一次“下一步”，同一批人就会把同一条走廊重走一遍，看起来像教室一直在放人。
function animateFloor(){
    for(const svg of document.querySelectorAll('#maps svg')){
      const clock=Number(svg.dataset.clock);
      const p=svg.dataset.move==='1'?progress:0;
      for(const sprite of svg.querySelectorAll('[data-road]')){
        const i=Number(sprite.dataset.road);
        // 用图上标注的“疏散时刻”而不是全局事件序号，否则算法单步里人物会被推到走廊尽头。
        const [x,y]=position(corridorPaths[i],crowdPosition((clock-Number(sprite.dataset.start)+p)/roads[i][2],Number(sprite.dataset.offset),Number(sprite.dataset.spread||.28)));
        sprite.setAttribute('transform','translate('+x+' '+y+')');
      }
      for(const group of svg.querySelectorAll('.outgoing')){
        group.setAttribute('transform','translate('+group.dataset.x+' '+(Number(group.dataset.y)+15+p*26)+')');
        group.setAttribute('opacity',String(1-p));
      }
      for(const line of svg.querySelectorAll('.flow-pulse')){
        line.setAttribute('stroke-dashoffset',String(-20*p));
      }
    }
}
