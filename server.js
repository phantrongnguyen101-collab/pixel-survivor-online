'use strict';
// Pixel Survivor Online - server (Node 18+, không cần npm install)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,MAX=+process.env.MAX_PLAYERS||16,DT=1/30;
const R=(a,b)=>a+Math.random()*(b-a),cl=(v,a,b)=>Math.max(a,Math.min(b,v)),r1=v=>Math.round(v*10)/10;
/* ---- bảng xếp hạng (lưu file) ---- */
const LBF=path.join(process.env.DATA_DIR||__dirname,'leaderboard.json');let LB=[];
try{LB=JSON.parse(fs.readFileSync(LBF,'utf8'))}catch(e){}
function addScore(r){LB.push(r);LB.sort((a,b)=>b.score-a.score);LB=LB.slice(0,10);fs.writeFile(LBF,JSON.stringify(LB),()=>{})}
/* ---- HTTP: phục vụ index.html ---- */
const srv=http.createServer((q,s)=>{if(q.url==='/health'){s.end('ok');return}
 fs.readFile(path.join(__dirname,'index.html'),(e,d)=>{if(e){s.writeHead(500);s.end('error');return}
 s.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});s.end(d)})});
/* ---- WebSocket tối giản (RFC 6455) ---- */
const conns=new Set();
srv.on('upgrade',(req,sock)=>{const key=req.headers['sec-websocket-key'];
 if(!key||String(req.headers.upgrade).toLowerCase()!=='websocket'){sock.destroy();return}
 sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');
 const c={sock,buf:Buffer.alloc(0),n:0,p:null,r:null};conns.add(c);
 sock.on('data',d=>{c.buf=Buffer.concat([c.buf,d]);if(c.buf.length>65536){sock.destroy();return}parse(c)});
 sock.on('close',()=>onClose(c));sock.on('error',()=>sock.destroy());
 send(c,{t:'lb',l:LB})});
function frame(s){const p=Buffer.from(s),n=p.length;let h;
 if(n<126)h=Buffer.from([0x81,n]);else if(n<65536){h=Buffer.alloc(4);h[0]=0x81;h[1]=126;h.writeUInt16BE(n,2)}else{h=Buffer.alloc(10);h[0]=0x81;h[1]=127;h.writeBigUInt64BE(BigInt(n),2)}
 return Buffer.concat([h,p])}
function send(c,o){if(!c.sock.writable)return;if(c.sock.writableLength>1e6){c.sock.destroy();return}c.sock.write(frame(typeof o==='string'?o:JSON.stringify(o)))}
function parse(c){for(;;){const b=c.buf;if(b.length<2)return;const op=b[0]&15,mk=b[1]&128;let len=b[1]&127,o=2;
 if(len===126){if(b.length<4)return;len=b.readUInt16BE(2);o=4}else if(len===127){if(b.length<10)return;len=Number(b.readBigUInt64BE(2));o=10}
 if(!mk||len>16384){c.sock.destroy();return}if(b.length<o+4+len)return;
 const m=b.subarray(o,o+4),d=Buffer.from(b.subarray(o+4,o+4+len));for(let i=0;i<len;i++)d[i]^=m[i&3];c.buf=b.subarray(o+4+len);
 if(op===8){c.sock.end();return}
 if(op===9&&len<126)c.sock.write(Buffer.concat([Buffer.from([0x8a,len]),d]));
 else if(op===1){if(++c.n>400){c.sock.destroy();return}onMsg(c,d.toString())}}}
setInterval(()=>{for(const c of conns)c.n=0},1000);
/* ================= THẾ GIỚI SINH TỒN ================= */
const WW=1600,CX=800,MAXP=Math.min(4,+process.env.MAX_PLAYERS||4),CYCLE=240;
const zoneAt=(x,y)=>{const dx=x-CX,dy=y-CX;if(Math.hypot(dx,dy)<380)return 0;return 1+Math.floor((Math.atan2(dy,dx)+Math.PI)/(2*Math.PI/3))%3};
const BH=[[CX+230,CX-190],...[1,2,3].map(z=>{const a=-Math.PI+(z-.5)*2*Math.PI/3;return[Math.round(CX+Math.cos(a)*620),Math.round(CX+Math.sin(a)*620)]})];
const NH=[4,5,6,8,10,1],NR=[0,0,1,2,3,0],PW=[1,1.4,2,3,4.5],WD=[3,5,8,13,20],AD=[0,2,4,7,11],MHB=[0,20,45,70,100],RM=[1,1.25,1.55,2];
const ZH=[1,2.2,3.6,5.5],ZD=[4,7,11,16],BHP=[220,480,860,1500],BD=[12,18,26,36];
const COST=[null,{w:6,s:6},{w:6,s:4,i:8},{i:6,g:8},{g:6,d:8}],RN=['Thường','Hiếm','Sử thi','Huyền thoại'],TN=['Gỗ','Đá','Sắt','Vàng','Kim cương'],SN=['Kiếm','Giáp','Cuốc'];
const RK=['w','s','i','g','d'],RES={w:'GỖ',s:'ĐÁ',i:'SẮT',g:'VÀNG',d:'KIM CƯƠNG',f:'THỨC ĂN'};
const maxHp=p=>100+Math.round(MHB[p.ga.t]*RM[p.ga.r]),defOf=p=>AD[p.ga.t]*RM[p.ga.r],dmgOf=p=>WD[p.gw.t]*RM[p.gw.r];
function gen(seed){let s=seed>>>0;const rn=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
 const W_=[[.45,.25,0,0,0,.30],[.22,.30,.30,0,0,.18],[.2,.25,.1,.32,0,.13],[.08,.27,.15,.2,.25,.05]],nodes=[],seen=new Set(),near=(x,y,r)=>BH.some(b=>Math.hypot(b[0]-x,b[1]-y)<r);
 for(let i=0;i<3000&&nodes.length<560;i++){const x=30+rn()*(WW-60),y=30+rn()*(WW-60);if(Math.hypot(x-CX,y-CX)<45||near(x,y,75))continue;
  const key=(x/14|0)+','+(y/14|0);if(seen.has(key))continue;seen.add(key);let q=rn(),t=0;const w=W_[zoneAt(x,y)];for(;t<5;t++){q-=w[t];if(q<=0)break}nodes.push([t,x,y])}
 const camps=[];[12,14,14,16].forEach((n,z)=>{for(let i=0,g=0;i<n&&g<500;g++){const x=40+rn()*(WW-80),y=40+rn()*(WW-80);if(zoneAt(x,y)!==z||near(x,y,110)||(z===0&&Math.hypot(x-CX,y-CX)<150))continue;camps.push({x,y,z,n:2+(rn()<.5?1:0)});i++}});
 return{nodes,camps}}
/* ---- phòng = một thế giới riêng ---- */
const rooms=new Map();let nid=1;
const fresh=()=>({x:CX+R(-12,12),y:CX+30+R(-8,8),hp:100,mhp:100,hun:100,it:{w:0,s:0,i:0,g:0,d:0,f:0},gw:{t:0,r:0},ga:{t:0,r:0},gp:0,atk:0,iv:0,dcd:0,dead:false,rt:0,sc:0,bk:0,face:1,nsT:5,eatT:0,msg:0});
const ev=(r,a,x,y,to)=>r.ev.push({a,x,y,to}),toast=(r,p,t,c)=>ev(r,['lt',t,c||'#fff'],undefined,undefined,p.id);
function newRoom(){let code;do code=Math.random().toString(36).slice(2,6).toUpperCase();while(rooms.has(code));
 const r={code,pl:new Map(),tick:0,seed:(Math.random()*4e9)>>>0};rooms.set(code,r);initWorld(r);return r}
function initWorld(r){const w=gen(r.seed);r.nodes=w.nodes.map((n,i)=>({id:i,t:n[0],x:n[1],y:n[2],hp:NH[n[0]],dead:0,rt:0}));
 r.camps=w.camps.map(c=>({...c,cnt:0,t:R(5,15)}));r.en=[];r.bl=[];r.ev=[];r.eid=1;r.time=CYCLE*.1;r.bAlive=[0,0,0,0];r.bT=[0,0,0,0];r.won=false;
 BH.forEach((h,z)=>spawnBoss(r,z));for(const c of r.camps)while(c.cnt<c.n){mkMon(r,c.z,c.x+R(-18,18),c.y+R(-18,18),c,false);c.cnt++}}
function spawnBoss(r,z){const[x,y]=BH[z];r.en.push({id:r.eid++,k:3,z,x,y,hx:x,hy:y,hp:BHP[z],mhp:BHP[z],r:11,sp:20+z*3,dmg:BD[z],fl:0,m:0,t:0,sh:2.5,ch:4,sm:9,eng:0,p2:0,vx:0,vy:0,ph:R(0,6)});r.bAlive[z]=1}
function mkMon(r,z,x,y,camp,night){const k=z===0?(Math.random()<.25?2:0):Math.random()*3|0,hp=Math.round([4,2.5,4][k]*ZH[z]);
 const e={id:r.eid++,k,z,x,y,hx:x,hy:y,hp,mhp:hp,r:[7,6,6][k],sp:[22,44,36][k]+z*3,dmg:Math.round(ZD[z]*[1,.8,1.1][k]),fl:0,camp,night,ph:R(0,6),eng:night?1:0,m:0};r.en.push(e);return e}
/* ---- trang bị & nhặt đồ ---- */
function giveGear(r,p,slot,t,rar){const cur=slot?p.ga:p.gw,B=slot?AD:WD,nm=SN[slot]+' '+TN[t]+' ('+RN[rar]+')';
 if(B[t]*RM[rar]>B[cur.t]*RM[cur.r]){if(slot){p.ga={t,r:rar};const m=maxHp(p);p.hp=Math.min(m,p.hp+Math.max(0,m-p.mhp));p.mhp=m}else p.gw={t,r:rar};toast(r,p,'NHẶT ĐƯỢC & TRANG BỊ: '+nm,['#bbb','#4aa3ff','#b06aff','#ffa31a'][rar])}
 else{const k=RK[Math.min(4,t)];p.it[k]+=3;toast(r,p,'Phân rã '+nm+': +3 '+RES[k],'#ccc')}}
function rollRar(boss){const q=Math.random();return boss?(q<.45?1:q<.85?2:3):(q<.6?0:q<.88?1:q<.98?2:3)}
function addRes(r,p,k,n){p.it[k]+=n;p.sc+=n;toast(r,p,'+'+n+' '+RES[k],'#e8e0c8')}
function harvest(r,p,n){const t=n.t;n.dead=1;n.rt=t===4?120:t===3?90:70;
 if(t===0)addRes(r,p,'w',2+(Math.random()<.5?1:0));else if(t===1)addRes(r,p,'s',2);else if(t===2)addRes(r,p,'i',1+(Math.random()<.5?1:0));else if(t===3)addRes(r,p,'g',1+(Math.random()<.4?1:0));else if(t===4)addRes(r,p,'d',1);else addRes(r,p,'f',2);
 ev(r,['bu',r1(n.x),r1(n.y),['#6fbf5a','#aab','#d8884a','#ffd24d','#6fe8ff','#e5484d'][t],10],n.x,n.y)}
function hitP(r,p,d,kx,ky){if(p.dead||p.iv>0)return;const dd=Math.max(1,Math.round(d-defOf(p)));p.hp-=dd;p.iv=.6;ev(r,['hu',p.id,r1(kx),r1(ky),dd],p.x,p.y);if(p.hp<=0)die(r,p)}
function die(r,p){p.hp=0;p.dead=true;p.rt=6;for(const k in p.it)p.it[k]=Math.floor(p.it[k]*.7);ev(r,['dd',p.id],p.x,p.y);toast(r,p,'Bạn đã ngã! Mất 30% nguyên liệu','#ff9a9a')}
function hurt(r,e,d,p){if(e.dead)return;e.hp-=d;e.fl=.1;if(e.hp<=0){e.dead=true;killMon(r,e,p)}}
function killMon(r,e,p){const z=e.z;
 if(e.k===3){r.bAlive[z]=0;r.bT[z]=300;const bn=['QUỶ VƯƠNG','GOLEM ĐÁ','VUA XƯƠNG','RỒNG LỬA'][z];ev(r,['bn',bn+' ĐÃ BỊ HẠ!','#ffd24d']);ev(r,['sh'],e.x,e.y);ev(r,['bu',r1(e.x),r1(e.y),'#ffd24d',40],e.x,e.y);
  for(const q of r.pl.values())if(!q.dead&&Math.hypot(q.x-e.x,q.y-e.y)<450){q.bk++;q.sc+=300*(z+1);giveGear(r,q,Math.random()<.5?0:1,Math.min(4,z+1),rollRar(true));const k=RK[Math.min(4,z+1)];addRes(r,q,k,4+z*2);addRes(r,q,'f',3)}
  if(z===3&&!r.won){r.won=true;for(const q of r.pl.values())q.sc+=3000;ev(r,['bn','CHIẾN THẮNG! Bạn đã hạ cả 4 boss','#7dff7d'])}}
 else{if(e.camp)e.camp.cnt--;p.sc+=8*(z+1);ev(r,['bu',r1(e.x),r1(e.y),e.k===1?'#b5476b':e.k===2?'#7ab648':'#5fcf5f',8],e.x,e.y);
  if(Math.random()<.4)addRes(r,p,'f',1);if(Math.random()<.35&&z>0)addRes(r,p,RK[z===3?3:z],1);if(Math.random()<.05)giveGear(r,p,Math.random()<.5?0:1,Math.min(4,z+(Math.random()<.25?1:0)),rollRar(false))}}
/* ---- vòng cập nhật ---- */
function update(r){r.time+=DT;const tod=(r.time%CYCLE)/CYCLE,night=tod>=.52&&tod<.97,all=[...r.pl.values()];
 for(const p of all){p.iv-=DT;p.dcd-=DT;if(p.dead){p.rt-=DT;if(p.rt<=0){p.dead=false;p.hp=p.mhp;p.hun=Math.max(p.hun,60);p.x=CX+R(-15,15);p.y=CX+R(-15,15);p.iv=2}}}
 const ps=all.filter(p=>!p.dead);
 for(const p of ps){p.hun=Math.max(0,p.hun-DT*.7);
  if(p.hun<35&&p.it.f>0){p.eatT-=DT;if(p.eatT<=0){p.it.f--;p.hun=Math.min(100,p.hun+28);p.hp=Math.min(p.mhp,p.hp+5);p.eatT=.6;ev(r,['sy',r1(p.x),r1(p.y-10),'ĂN','#7dff7d'],p.x,p.y)}}
  if(p.hun<=0){p.hp-=2*DT;if(p.hp<=0){die(r,p);continue}}else if(p.hun>50&&p.hp<p.mhp)p.hp=Math.min(p.mhp,p.hp+DT);
  p.atk-=DT;if(p.atk>0)continue;const rng=22+p.gw.t*3;let tg=null,bd=1e9;
  for(const e of r.en){if(e.dead)continue;const d=Math.hypot(e.x-p.x,e.y-p.y)-e.r;if(d<rng&&d<bd){bd=d;tg=e}}
  if(tg){const dm=dmgOf(p);for(const e of r.en){if(e.dead)continue;const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy)||1;if(d-e.r<rng){const kb=e.k===3?1.5:6;hurt(r,e,dm,p);if(!e.dead){e.x+=dx/d*kb;e.y+=dy/d*kb;e.eng=1}}}
   ev(r,['sl',p.id,Math.round(Math.atan2(tg.y-p.y,tg.x-p.x)*100)/100],p.x,p.y);p.atk=Math.max(.3,.6-p.gw.t*.05)}
  else{let nd=null,bn=1e9;for(const n of r.nodes){if(n.dead)continue;const d=Math.hypot(n.x-p.x,n.y-p.y);if(d<22&&d<bn){bn=d;nd=n}}
   if(nd){if(NR[nd.t]>p.gp){p.atk=.5;if((p.msg-=.5)<=0){p.msg=3;toast(r,p,'Cần cuốc '+TN[NR[nd.t]]+' để đào quặng này','#ffb36b')}}else{nd.hp-=PW[p.gp];ev(r,['nh',nd.id],nd.x,nd.y);p.atk=.45;if(nd.hp<=0)harvest(r,p,nd)}}}}
 /* quái vật */
 for(const e of r.en){if(e.dead)continue;const nr=ps.some(p=>Math.abs(p.x-e.x)<380&&Math.abs(p.y-e.y)<380);
  if(!nr){if(e.k===3&&e.hp<e.mhp)e.hp=Math.min(e.mhp,e.hp+e.mhp*.05*DT);continue}
  e.fl-=DT;let t=null,td=1e9;for(const p of ps){const d=Math.hypot(p.x-e.x,p.y-e.y);if(d<td){td=d;t=p}}if(!t)continue;
  const boss=e.k===3,ag=boss?140:e.night?260:90,hd=Math.hypot(e.x-e.hx,e.y-e.hy),dx=t.x-e.x,dy=t.y-e.y,d=td||1;
  if(!e.eng){if(td<ag)e.eng=1;else if(hd>45){e.x+=(e.hx-e.x)/hd*30*DT;e.y+=(e.hy-e.y)/hd*30*DT;e.hp=Math.min(e.mhp,e.hp+e.mhp*.1*DT)}else{e.ph+=DT;e.x+=Math.cos(e.ph*.6+e.id)*6*DT;e.y+=Math.sin(e.ph*.5+e.id)*6*DT}}
  else if(!e.night&&(hd>(boss?360:190)||td>ag*3)){e.eng=0;e.m=0}
  if(e.eng){
   if(e.k===0||e.k===2){e.x+=dx/d*e.sp*DT;e.y+=dy/d*e.sp*DT}
   else if(e.k===1){e.ph+=DT*6;e.x+=(dx/d*e.sp+Math.cos(e.ph)*25)*DT;e.y+=(dy/d*e.sp+Math.sin(e.ph)*25)*DT}
   else{e.t+=DT;const f=e.p2?1.35:1;
    if(e.m===0){e.x+=dx/d*e.sp*f*DT;e.y+=dy/d*e.sp*f*DT;e.sh-=DT;e.ch-=DT;
     if(e.sh<=0){e.sh=(2.8-e.z*.25)/f;const n=8+e.z*2+(e.p2?6:0),o=R(0,6.28);for(let i=0;i<n;i++){const a=o+i*6.283/n;r.bl.push({x:e.x,y:e.y,vx:Math.cos(a)*55,vy:Math.sin(a)*55,l:5,d:Math.round(BD[e.z]*.7),z:e.z})}}
     if(e.ch<=0){e.m=1;e.t=0;e.vx=dx/d;e.vy=dy/d}
     if(!e.p2&&e.hp<e.mhp/2){e.p2=1;ev(r,['bn','PHA 2! Boss nổi điên','#ff6b6b'])}
     if(e.p2){e.sm-=DT;if(e.sm<=0){e.sm=10;for(let i=0;i<2;i++){const m=mkMon(r,e.z,e.x+R(-20,20),e.y+R(-20,20),null,false);m.eng=1}}}}
    else if(e.m===1){e.fl=.05;if(e.t>.7){e.m=2;e.t=0}}
    else{e.x+=e.vx*170*DT;e.y+=e.vy*170*DT;if(e.t>.5){e.m=0;e.ch=4}}}
   e.x=cl(e.x,14,WW-14);e.y=cl(e.y,14,WW-14);
   for(const p of ps){const px=p.x-e.x,py=p.y-e.y,pd=Math.hypot(px,py)||1;if(pd<e.r+5)hitP(r,p,e.dmg,px/pd,py/pd)}}}
 for(const b of r.bl){b.x+=b.vx*DT;b.y+=b.vy*DT;b.l-=DT;for(const p of ps)if(!p.dead&&Math.hypot(b.x-p.x,b.y-p.y)<6){b.l=0;hitP(r,p,b.d,b.vx/55,b.vy/55);break}}
 r.bl=r.bl.filter(b=>b.l>0);
 /* sinh quái: trại, đêm, boss hồi sinh, nguyên liệu mọc lại */
 for(const c of r.camps)if(c.cnt<c.n){c.t-=DT;if(c.t<=0&&!ps.some(p=>Math.hypot(p.x-c.x,p.y-c.y)<130)){c.t=20;mkMon(r,c.z,c.x+R(-18,18),c.y+R(-18,18),c,false);c.cnt++}}
 for(const p of ps){p.nsT-=DT;if(night&&p.nsT<=0){p.nsT=3.5;const near=r.en.filter(e=>e.night&&Math.hypot(e.x-p.x,e.y-p.y)<320).length;if(near<4){const a=R(0,6.28),d=R(170,220),x=cl(p.x+Math.cos(a)*d,20,WW-20),y=cl(p.y+Math.sin(a)*d,20,WW-20);mkMon(r,zoneAt(x,y),x,y,null,true)}}}
 if(!night)for(const e of r.en)if(e.night)e.dead=true;
 for(let z=0;z<4;z++)if(!r.bAlive[z]&&(r.bT[z]-=DT)<=0)spawnBoss(r,z);
 for(const n of r.nodes)if(n.dead&&(n.rt-=DT)<=0){n.dead=0;n.hp=NH[n.t]}
 r.en=r.en.filter(e=>!e.dead)}
function snapFor(r,p,dn){const VR=270,vis=(x,y)=>Math.abs(x-p.x)<VR&&Math.abs(y-p.y)<VR;
 return JSON.stringify({t:'s',td:Math.round((r.time%CYCLE)/CYCLE*1000)/1000,bs:r.bAlive,dn,
 me:{it:RK.map(k=>p.it[k]).concat(p.it.f),gw:[p.gw.t,p.gw.r],ga:[p.ga.t,p.ga.r],gp:p.gp,hp:Math.ceil(p.hp),mhp:p.mhp,hun:Math.ceil(p.hun),sc:Math.round(p.sc),dead:p.dead?1:0,rt:Math.ceil(p.rt),bk:p.bk},
 p:[...r.pl.values()].map(q=>[q.id,r1(q.x),r1(q.y),Math.ceil(q.hp),q.mhp,q.face,q.iv>0?1:0,q.dead?1:0,q.sk,q.name,q.gw.t]),
 e:r.en.filter(m=>vis(m.x,m.y)).map(m=>[m.id,m.k,m.z,r1(m.x),r1(m.y),Math.ceil(m.hp),m.mhp,m.fl>0?1:0,m.m|0,m.eng|0]),
 b:r.bl.filter(b=>vis(b.x,b.y)).map(b=>[r1(b.x),r1(b.y),b.z]),
 v:r.ev.filter(o=>o.to===p.id||(o.to===undefined&&(o.x===undefined||vis(o.x,o.y)))).map(o=>o.a)})}
/* ---- tin nhắn ---- */
function onMsg(c,s){let m;try{m=JSON.parse(s)}catch(e){return}if(!m||typeof m!=='object')return;
 if(m.t==='join'&&!c.p){const name=String(m.name||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,10)||'ẨN DANH';let r;
  if(m.mode==='code'){r=rooms.get(String(m.code||'').toUpperCase().slice(0,4));if(!r){send(c,{t:'err',m:'Không tìm thấy phòng này'});return}}else r=newRoom();
  if(r.pl.size>=MAXP){send(c,{t:'err',m:'Phòng đã đầy ('+MAXP+' người)'});return}
  const p=Object.assign({id:nid++,name,sk:(+m.sk|0)&3,last:Date.now(),seen:Date.now(),c},fresh());r.pl.set(p.id,p);c.p=p;c.r=r;
  send(c,{t:'joined',id:p.id,code:r.code,max:MAXP,ww:WW,nodes:r.nodes.map(n=>[n.t,Math.round(n.x),Math.round(n.y)]),bh:BH,cx:CX})}
 else if(m.t==='in'&&c.p){const p=c.p,now=Date.now(),dt=Math.min(.3,(now-p.last)/1000);p.last=now;p.seen=now;if(p.dead)return;
  if(!Number.isFinite(+m.x)||!Number.isFinite(+m.y))return;
  let nx=cl(+m.x,10,WW-10),ny=cl(+m.y,10,WW-10);const dx=nx-p.x,dy=ny-p.y,d=Math.hypot(dx,dy),mx=260*dt+3;
  if(d>mx){nx=p.x+dx/d*mx;ny=p.y+dy/d*mx}p.x=nx;p.y=ny;p.face=m.f<0?-1:1;if(m.d&&p.dcd<=0){p.dcd=1.1;p.iv=Math.max(p.iv,.3)}}
 else if(m.t==='craft'&&c.p&&!c.p.dead){const p=c.p,r=c.r,s=m.s|0;if(s<0||s>2)return;const cur=s===0?p.gw:s===1?p.ga:{t:p.gp,r:0},nt=cur.t+1;if(nt>4)return;
  const cost=COST[nt],mul=s===1?1.5:1;for(const k in cost)if(p.it[k]<Math.ceil(cost[k]*mul)){toast(r,p,'Chưa đủ nguyên liệu','#ff9a9a');return}
  for(const k in cost)p.it[k]-=Math.ceil(cost[k]*mul);
  if(s===0)p.gw={t:nt,r:cur.r};else if(s===1){p.ga={t:nt,r:cur.r};const m2=maxHp(p);p.hp=Math.min(m2,p.hp+Math.max(0,m2-p.mhp));p.mhp=m2}else p.gp=nt;
  p.sc+=nt*20;toast(r,p,'NÂNG CẤP: '+SN[s]+' '+TN[nt],'#7dff7d');ev(r,['bu',r1(p.x),r1(p.y),'#ffd24d',20],p.x,p.y)}}
function onClose(c){conns.delete(c);if(c.p&&c.r){const p=c.p;if(p.sc>0){addScore({name:p.name,score:Math.round(p.sc),bosses:p.bk,t:Date.now()});for(const q of conns)if(!q.p)send(q,{t:'lb',l:LB})}c.r.pl.delete(p.id);if(!c.r.pl.size)rooms.delete(c.r.code)}}
setInterval(()=>{const now=Date.now();
 for(const r of [...rooms.values()]){for(const p of [...r.pl.values()])if(now-p.seen>20000)p.c.sock.destroy();
  if(!r.pl.size)continue;update(r);
  if(++r.tick%2===0){const dn=r.nodes.filter(n=>n.dead).map(n=>n.id);for(const p of r.pl.values())send(p.c,snapFor(r,p,dn));r.ev=[]}}},1000*DT);
if(require.main===module)srv.listen(PORT,()=>console.log('Pixel Survivor Online chạy tại cổng '+PORT));
module.exports={srv,rooms,zoneAt,BH};
