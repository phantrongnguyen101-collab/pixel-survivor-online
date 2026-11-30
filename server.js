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
const MIME={'.png':'image/png','.json':'application/json','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
const srv=http.createServer((q,s)=>{if(q.url==='/health'){s.end('ok');return}
 if(q.url.startsWith('/assets/')){const nm=path.basename(decodeURIComponent(q.url.split('?')[0]));if(!/^[\w.\- ]+$/.test(nm)||!(/\.(png|txt|ttf)$/i.test(nm)||nm==='manifest.json')){s.writeHead(403);s.end();return}
  const tryRead=(list,i)=>{if(i>=list.length){s.writeHead(404);s.end('not found');return}fs.readFile(list[i],(e,d)=>{if(e){tryRead(list,i+1);return}s.writeHead(200,{'Content-Type':MIME[path.extname(nm)]||'application/octet-stream','Cache-Control':'public, max-age=86400'});s.end(d)})};
  tryRead([path.join(__dirname,'assets',nm),path.join(__dirname,nm)],0);return}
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
/* ================= THẾ GIỚI SINH TỒN v3 ================= */
const WW=1600,CX=800,MAXP=Math.min(4,+process.env.MAX_PLAYERS||4),CYCLE=240,BR=85;
const zoneAt=(x,y)=>{const dx=x-CX,dy=y-CX;if(Math.hypot(dx,dy)<380)return 0;return 1+Math.floor((Math.atan2(dy,dx)+Math.PI)/(2*Math.PI/3))%3};
const BH=[[CX+230,CX-190],...[1,2,3].map(z=>{const a=-Math.PI+(z-.5)*2*Math.PI/3;return[Math.round(CX+Math.cos(a)*620),Math.round(CX+Math.sin(a)*620)]})];
const NPC=[{n:'Thương nhân',x:CX-58,y:CX-22,k:'shop'},{n:'Thợ rèn',x:CX+58,y:CX-22,k:'forge'},{n:'Người giao việc',x:CX,y:CX-60,k:'quest'},{n:'Rương chung',x:CX-34,y:CX+40,k:'chest'}];
const NH=[4,5,6,8,10,1],NR=[0,0,1,2,3,0],PW=[1,1.4,2,3,4.5],WD=[3,5,8,13,20],AD=[0,2,4,7,11],MHB=[0,20,45,70,100],RM=[1,1.25,1.55,2];
const ZH=[1,2.2,3.6,5.5],ZD=[4,7,11,16],BHP=[220,480,860,1500],BD=[12,18,26,36];
const COST=[null,{w:6,s:6},{w:6,s:4,i:8},{i:6,g:8},{g:6,d:8}],RN=['Thường','Hiếm','Sử thi','Huyền thoại'],TN=['Gỗ','Đá','Sắt','Vàng','Kim cương'],SN=['Kiếm','Giáp','Cuốc'];
const RK=['w','s','i','g','d'],RES={w:'GỖ',s:'ĐÁ',i:'SẮT',g:'VÀNG',d:'KIM CƯƠNG',f:'THỨC ĂN',p:'BÌNH MÁU'},ZNS=['Rừng Xanh','Sa Mạc','Đồng Tuyết','Hầm Lửa'],BNS=['Slime Khổng Lồ','Quỷ Một Mắt','Thiên Cẩu Xanh','Linh Hỏa'];
const SKU=[1,3,6],SKC=[[5,14,20],[4,10,22],[5,8,20],[5,8,22]],SKN=[['Chém Xoáy','Khiên Thánh','Giáng Sấm'],['Cầu Lửa','Băng Giá','Mưa Sao Băng'],['Loạt Tên','Tên Xuyên','Mưa Tên'],['Tập Kích','Phi Tiêu Độc','Bóng Đêm']];
const BUY=[{n:'Thức ăn x5',c:12,it:{f:5}},{n:'Bình máu',c:30,it:{p:1}},{n:'Gỗ x10',c:25,it:{w:10}},{n:'Đá x10',c:35,it:{s:10}},{n:'Sắt x3',c:90,it:{i:3}},{n:'Vàng x3',c:220,it:{g:3}},{n:'Kim cương x2',c:600,it:{d:2}}];
const SELLP={w:1,s:2,i:6,g:14,d:40,f:2},ENCH=[1,.95,.9,.8,.7,.6,.5,.4,.3,.2];
const E8=e=>1+.08*e,xpNeed=l=>30+l*28;
const maxHp=p=>100+Math.round(MHB[p.ga.t]*RM[p.ga.r]*E8(p.ga.e))+6*(p.lvl-1),defOf=p=>AD[p.ga.t]*RM[p.ga.r]*E8(p.ga.e),dmgOf=p=>WD[p.gw.t]*RM[p.gw.r]*E8(p.gw.e)*(1+.04*(p.lvl-1))*(p.dmx>0?2:1);
const inBase=p=>Math.hypot(p.x-CX,p.y-CX)<BR,refresh=p=>{const m=maxHp(p);if(m>p.mhp)p.hp+=m-p.mhp;p.mhp=m;p.hp=Math.min(p.hp,m)};
function gen(seed){let s=seed>>>0;const rn=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
 const W_=[[.45,.25,0,0,0,.30],[.22,.30,.30,0,0,.18],[.2,.25,.1,.32,0,.13],[.08,.27,.15,.2,.25,.05]],nodes=[],seen=new Set(),near=(x,y,r)=>BH.some(b=>Math.hypot(b[0]-x,b[1]-y)<r);
 for(let i=0;i<3000&&nodes.length<560;i++){const x=30+rn()*(WW-60),y=30+rn()*(WW-60);if(Math.hypot(x-CX,y-CX)<BR+8||near(x,y,75))continue;
  const key=(x/14|0)+','+(y/14|0);if(seen.has(key))continue;seen.add(key);let q=rn(),t=0;const w=W_[zoneAt(x,y)];for(;t<5;t++){q-=w[t];if(q<=0)break}nodes.push([t,x,y])}
 const camps=[];[12,14,14,16].forEach((n,z)=>{for(let i=0,g=0;i<n&&g<500;g++){const x=40+rn()*(WW-80),y=40+rn()*(WW-80);if(zoneAt(x,y)!==z||near(x,y,110)||(z===0&&Math.hypot(x-CX,y-CX)<160))continue;camps.push({x,y,z,n:2+(rn()<.5?1:0)});i++}});
 return{nodes,camps}}
const rooms=new Map();let nid=1;
const fresh=()=>({x:CX+R(-12,12),y:CX+34,hp:100,mhp:100,hun:100,it:{w:0,s:0,i:0,g:0,d:0,f:0,p:1},coin:0,lvl:1,xp:0,gw:{t:0,r:0,e:0},ga:{t:0,r:0,e:0},gp:0,atk:0,iv:0,dcd:0,cds:[0,0,0],pcd:0,sh:0,dmx:0,shd:0,dead:false,rt:0,sc:0,bk:0,face:1,nsT:5,eatT:0,msg:0,q:[],bz:0,vz:1,ig:0});
const ev=(r,a,x,y,to)=>r.ev.push({a,x,y,to}),toast=(r,p,t,c)=>ev(r,['lt',t,c||'#fff'],undefined,undefined,p.id);
function newRoom(){let code;do code=Math.random().toString(36).slice(2,6).toUpperCase();while(rooms.has(code));
 const r={code,pl:new Map(),tick:0,seed:(Math.random()*4e9)>>>0};rooms.set(code,r);initWorld(r);return r}
function initWorld(r){const w=gen(r.seed);r.nodes=w.nodes.map((n,i)=>({id:i,t:n[0],x:n[1],y:n[2],hp:NH[n[0]],dead:0,rt:0}));
 r.camps=w.camps.map(c=>({...c,cnt:0,t:R(5,15)}));r.en=[];r.bl=[];r.pb=[];r.zn=[];r.ev=[];r.eid=1;r.time=CYCLE*.1;r.bAlive=[0,0,0,0];r.bT=[0,0,0,0];r.won=false;r.chest={w:0,s:0,i:0,g:0,d:0,f:0,p:0};
 BH.forEach((h,z)=>spawnBoss(r,z));for(const c of r.camps)while(c.cnt<c.n){mkMon(r,c.z,c.x+R(-18,18),c.y+R(-18,18),c,false);c.cnt++}}
function spawnBoss(r,z){const[x,y]=BH[z];r.en.push({id:r.eid++,k:3,z,x,y,hx:x,hy:y,hp:BHP[z],mhp:BHP[z],r:18,sp:20+z*3,dmg:BD[z],fl:0,m:0,t:0,sh:2.5,ch:4,sm:9,eng:0,p2:0,vx:0,vy:0,ph:R(0,6)});r.bAlive[z]=1}
function mkMon(r,z,x,y,camp,night){const k=z===0?(Math.random()<.25?2:0):Math.random()*3|0,hp=Math.round([4,2.5,4][k]*ZH[z]);
 const e={id:r.eid++,k,z,x,y,hx:x,hy:y,hp,mhp:hp,r:[7,6,6][k],sp:[22,44,36][k]+z*3,dmg:Math.round(ZD[z]*[1,.8,1.1][k]),fl:0,camp,night,ph:R(0,6),eng:night?1:0,m:0};r.en.push(e);return e}
/* ---- cấp độ, xu, nhiệm vụ ---- */
function addXp(r,p,n){p.xp+=n;while(p.xp>=xpNeed(p.lvl)&&p.lvl<30){p.xp-=xpNeed(p.lvl);p.lvl++;refresh(p);p.hp=Math.min(p.mhp,p.hp+25);ev(r,['lvup',p.id,p.lvl],p.x,p.y);
  const u=SKU.indexOf(p.lvl);toast(r,p,'LÊN CẤP '+p.lvl+(u>=0?' · Mở khóa kỹ năng: '+SKN[p.sk][u]:''),'#ffd24d')}}
function addCoin(r,p,n){n=Math.round(n);p.coin+=n;toast(r,p,'+'+n+' XU','#ffd24d')}
function qProg(p,t,tg,n){for(const q of p.q)if(q.t===t&&(tg===undefined||q.tg===tg))q.pg=Math.min(q.n,q.pg+n)}
function genQuest(p){const m=1+p.lvl*.12;let hv=0;for(let z=0;z<4;z++)if(p.vz&1<<z)hv=z;let q;
 for(let g=0;g<8;g++){const x=Math.random();
  if(x<.3){const n=8+(Math.random()*8|0);q={t:'kill',tg:0,n,coin:n*5*m,xp:n*6*m,txt:'Hạ '+n+' quái vật'}}
  else if(x<.6){const k=Math.min(4,Math.random()*(hv+2)|0),n=[14,12,7,6,4][k];q={t:'gather',tg:k,n,coin:n*[2,2.6,8,13,32][k]*m,xp:n*8*m,txt:'Thu thập '+n+' '+RES[RK[k]]}}
  else if(x<.8){let z=0;while(z<3&&p.bz&1<<z)z++;q={t:'boss',tg:z,n:1,coin:120*(z+1)*m,xp:150*(z+1)*m,txt:'Hạ boss '+BNS[z],gear:{s:Math.random()<.5?0:1,t:Math.min(4,z+1)}}}
  else{let z=0;while(z<3&&p.vz&1<<z)z++;if(p.vz&1<<z)continue;q={t:'visit',tg:z,n:1,coin:40*(z+1)*m,xp:60*(z+1)*m,txt:'Khám phá '+ZNS[z]}}
  if(!p.q.some(o=>o.t===q.t&&o.tg===q.tg))break}
 if(!q){const n=10;q={t:'kill',tg:0,n,coin:n*5,xp:n*6,txt:'Hạ '+n+' quái vật'}}q.coin=Math.round(q.coin);q.xp=Math.round(q.xp);q.pg=0;if(!q.gear&&Math.random()<.2)q.gear={s:Math.random()<.5?0:1,t:Math.min(4,hv+1)};return q}
/* ---- trang bị & nhặt đồ ---- */
function giveGear(r,p,slot,t,rar){const cur=slot?p.ga:p.gw,B=slot?AD:WD,nm=SN[slot]+' '+TN[t]+' ('+RN[rar]+')';
 if(B[t]*RM[rar]>B[cur.t]*RM[cur.r]*E8(cur.e)){if(slot)p.ga={t,r:rar,e:0};else p.gw={t,r:rar,e:0};refresh(p);toast(r,p,'NHẶT ĐƯỢC & TRANG BỊ: '+nm,['#bbb','#4aa3ff','#b06aff','#ffa31a'][rar])}
 else{const k=RK[Math.min(4,t)];p.it[k]+=3;toast(r,p,'Phân rã '+nm+': +3 '+RES[k],'#ccc')}}
function rollRar(boss){const q=Math.random();return boss?(q<.45?1:q<.85?2:3):(q<.6?0:q<.88?1:q<.98?2:3)}
function addRes(r,p,k,n){p.it[k]+=n;p.sc+=n;addXp(r,p,n);const i=RK.indexOf(k);if(i>=0)qProg(p,'gather',i,n);toast(r,p,'+'+n+' '+RES[k],'#e8e0c8')}
function harvest(r,p,n){const t=n.t;n.dead=1;n.rt=t===4?120:t===3?90:70;
 if(t===0)addRes(r,p,'w',2+(Math.random()<.5?1:0));else if(t===1)addRes(r,p,'s',2);else if(t===2)addRes(r,p,'i',1+(Math.random()<.5?1:0));else if(t===3)addRes(r,p,'g',1+(Math.random()<.4?1:0));else if(t===4)addRes(r,p,'d',1);else addRes(r,p,'f',2);
 ev(r,['bu',r1(n.x),r1(n.y),['#6fbf5a','#aab','#d8884a','#ffd24d','#6fe8ff','#e5484d'][t],10],n.x,n.y)}
function hitP(r,p,d,kx,ky){if(p.dead||p.iv>0)return;let dd=Math.max(1,Math.round(d-defOf(p)));if(p.sh>0)dd=Math.max(1,Math.round(dd*.35));p.hp-=dd;p.iv=.6;ev(r,['hu',p.id,r1(kx),r1(ky),dd],p.x,p.y);if(p.hp<=0)die(r,p)}
function die(r,p){p.hp=0;p.dead=true;p.rt=6;for(const k of['w','s','i','g','d','f'])p.it[k]=Math.floor(p.it[k]*.7);p.coin=Math.floor(p.coin*.9);ev(r,['dd',p.id],p.x,p.y);toast(r,p,'Bạn đã ngã! Mất 30% nguyên liệu, 10% xu','#ff9a9a')}
function hurt(r,e,d,p,quiet){if(e.dead||!p)return;e.hp-=d;if(!quiet)e.fl=.1;if(e.hp<=0){e.dead=true;killMon(r,e,p)}}
function killMon(r,e,p){const z=e.z;
 if(e.k===3){r.bAlive[z]=0;r.bT[z]=300;ev(r,['bn',BNS[z].toUpperCase()+' ĐÃ BỊ HẠ!','#ffd24d']);ev(r,['sh'],e.x,e.y);ev(r,['bu',r1(e.x),r1(e.y),'#ffd24d',40],e.x,e.y);
  for(const q of r.pl.values())if(!q.dead&&Math.hypot(q.x-e.x,q.y-e.y)<450){q.bk++;q.bz|=1<<z;qProg(q,'boss',z,1);q.sc+=300*(z+1);addXp(r,q,120*(z+1));addCoin(r,q,60*(z+1));giveGear(r,q,Math.random()<.5?0:1,Math.min(4,z+1),rollRar(true));addRes(r,q,RK[Math.min(4,z+1)],4+z*2);addRes(r,q,'f',3)}
  if(z===3&&!r.won){r.won=true;for(const q of r.pl.values())q.sc+=3000;ev(r,['bn','CHIẾN THẮNG! Bạn đã hạ cả 4 boss','#7dff7d'])}}
 else{if(e.camp)e.camp.cnt--;p.sc+=8*(z+1);addXp(r,p,6+z*6);qProg(p,'kill',0,1);addCoin(r,p,(2+z*3)*(.7+Math.random()*.6));ev(r,['bu',r1(e.x),r1(e.y),e.k===1?'#b5476b':e.k===2?'#7ab648':'#5fcf5f',8],e.x,e.y);
  if(Math.random()<.4)addRes(r,p,'f',1);if(Math.random()<.35&&z>0)addRes(r,p,RK[z===3?3:z],1);if(Math.random()<.05)giveGear(r,p,Math.random()<.5?0:1,Math.min(4,z+(Math.random()<.25?1:0)),rollRar(false))}}
/* ---- kỹ năng ---- */
const stun=(e,t)=>{e.stun=Math.max(e.stun||0,e.k===3?t*.3:t)};
function aimOf(r,p){let t=null,bd=210;for(const e of r.en){if(e.dead)continue;const d=Math.hypot(e.x-p.x,e.y-p.y);if(d<bd){bd=d;t=e}}return t?{a:Math.atan2(t.y-p.y,t.x-p.x),x:t.x,y:t.y}:{a:p.face<0?Math.PI:0,x:p.x+p.face*60,y:p.y}}
function aoe(r,p,x,y,rad,dm,fn){for(const e of r.en){if(e.dead)continue;if(Math.hypot(e.x-x,e.y-y)-e.r<rad){hurt(r,e,dm,p);if(!e.dead&&fn)fn(e)}}}
function shoot(r,p,a,k,mul,o){r.pb.push({x:p.x,y:p.y-2,vx:Math.cos(a)*o.sp,vy:Math.sin(a)*o.sp,l:o.l,d:dmgOf(p)*mul,k,own:p.id,pr:!!o.pr,rad:o.rad||0,hit:new Set(),psn:o.psn||0,a})}
function cast(r,p,i){if(p.dead||!(i>=0&&i<3))return;if(p.lvl<SKU[i]){toast(r,p,'Kỹ năng mở khóa ở cấp '+SKU[i],'#ffb36b');return}if(p.cds[i]>0)return;
 const c=p.sk,A=aimOf(r,p),D=dmgOf(p);p.cds[i]=SKC[c][i];const F=(k,x,y,a)=>ev(r,['fx',k,r1(x),r1(y),Math.round((a||0)*100)/100,p.id],x,y);
 if(c===0){if(i===0){aoe(r,p,p.x,p.y,40,D*1.7,e=>{const d=Math.hypot(e.x-p.x,e.y-p.y)||1;e.x+=(e.x-p.x)/d*8;e.y+=(e.y-p.y)/d*8});F('spin',p.x,p.y)}
  else if(i===1){p.sh=4;p.hp=Math.min(p.mhp,p.hp+p.mhp*.1);F('shield',p.x,p.y)}
  else{aoe(r,p,p.x,p.y,56,D*3.2,e=>stun(e,1.5));F('slam',p.x,p.y);ev(r,['sh'],p.x,p.y)}}
 else if(c===1){if(i===0){shoot(r,p,A.a,0,2.4,{sp:150,l:1.3,rad:24});F('cast',p.x,p.y,A.a)}
  else if(i===1){aoe(r,p,p.x,p.y,58,D*1.2,e=>{e.slow=3.5});F('ice',p.x,p.y)}
  else{for(let k=0;k<6;k++){const t=.7+k*.3;r.zn.push({x:cl(A.x+R(-48,48),10,WW-10),y:cl(A.y+R(-48,48),10,WW-10),r:24,t,tt:t,k:0,m:2.6,own:p.id})}F('cast',p.x,p.y,A.a)}}
 else if(c===2){if(i===0){for(let k=-2;k<=2;k++)shoot(r,p,A.a+k*.22,1,1.15,{sp:200,l:.9});F('cast',p.x,p.y,A.a)}
  else if(i===1){shoot(r,p,A.a,2,3.2,{sp:280,l:.85,pr:true});F('cast',p.x,p.y,A.a)}
  else{r.zn.push({x:A.x,y:A.y,r:48,t:3,tt:3,k:1,m:.8,own:p.id,tk:0});F('cast',p.x,p.y,A.a)}}
 else{if(i===0){const a=A.a,hit=new Set(),sx=p.x,sy=p.y;for(let s=1;s<=4;s++){const x=sx+Math.cos(a)*46*s/4,y=sy+Math.sin(a)*46*s/4;for(const e of r.en)if(!e.dead&&!hit.has(e.id)&&Math.hypot(e.x-x,e.y-y)<e.r+12){hit.add(e.id);hurt(r,e,D*2.2,p)}}
   p.x=cl(sx+Math.cos(a)*46,10,WW-10);p.y=cl(sy+Math.sin(a)*46,10,WW-10);p.ig=Date.now()+250;p.iv=Math.max(p.iv,.35);ev(r,['tp',p.id,r1(p.x),r1(p.y)],undefined,undefined,p.id);F('dash',sx,sy,a)}
  else if(i===1){for(let k=-1;k<=1;k++)shoot(r,p,A.a+k*.25,3,.8,{sp:210,l:.8,psn:1});F('cast',p.x,p.y,A.a)}
  else{p.shd=5;p.dmx=5;p.iv=Math.max(p.iv,3);F('shade',p.x,p.y)}}}
function boom(r,b,o){b.ex=1;aoe(r,o,b.x,b.y,b.rad,b.d);ev(r,['fx','boom',r1(b.x),r1(b.y),0,b.own],b.x,b.y)}
/* ---- vòng cập nhật ---- */
function update(r){r.time+=DT;const tod=(r.time%CYCLE)/CYCLE,night=tod>=.52&&tod<.97,all=[...r.pl.values()];
 for(const p of all){p.iv-=DT;p.dcd-=DT;p.sh-=DT;p.dmx-=DT;p.shd-=DT;p.pcd-=DT;for(let i=0;i<3;i++)p.cds[i]-=DT;
  if(p.dead){p.rt-=DT;if(p.rt<=0){p.dead=false;p.hp=p.mhp;p.hun=Math.max(p.hun,60);p.x=CX+R(-15,15);p.y=CX+R(25,45);p.iv=2}}
  else{const z=zoneAt(p.x,p.y);if(!(p.vz&1<<z)){p.vz|=1<<z;qProg(p,'visit',z,1);ev(r,['bn','Khám phá: '+ZNS[z],'#9cd0ff'],undefined,undefined,p.id)}}}
 const ps=all.filter(p=>!p.dead),tps=ps.filter(p=>p.shd<=0&&!inBase(p));
 for(const p of ps){p.hun=Math.max(0,p.hun-DT*.7);
  if(p.hun<35&&p.it.f>0){p.eatT-=DT;if(p.eatT<=0){p.it.f--;p.hun=Math.min(100,p.hun+28);p.hp=Math.min(p.mhp,p.hp+5);p.eatT=.6;ev(r,['sy',r1(p.x),r1(p.y-10),'ĂN','#7dff7d'],p.x,p.y)}}
  if(p.hun<=0){p.hp-=2*DT;if(p.hp<=0){die(r,p);continue}}else if(p.hun>50&&p.hp<p.mhp)p.hp=Math.min(p.mhp,p.hp+DT*(inBase(p)?4:1));
  p.atk-=DT;if(p.atk>0)continue;const rng=22+p.gw.t*3;let tg=null,bd=1e9;
  for(const e of r.en){if(e.dead)continue;const d=Math.hypot(e.x-p.x,e.y-p.y)-e.r;if(d<rng&&d<bd){bd=d;tg=e}}
  if(tg&&!inBase(p)){const dm=dmgOf(p);for(const e of r.en){if(e.dead)continue;const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy)||1;if(d-e.r<rng){const kb=e.k===3?1.5:6;hurt(r,e,dm,p);if(!e.dead){e.x+=dx/d*kb;e.y+=dy/d*kb;e.eng=1}}}
   ev(r,['sl',p.id,Math.round(Math.atan2(tg.y-p.y,tg.x-p.x)*100)/100],p.x,p.y);p.atk=Math.max(.3,.6-p.gw.t*.05)}
  else if(!tg){let nd=null,bn=1e9;for(const n of r.nodes){if(n.dead)continue;const d=Math.hypot(n.x-p.x,n.y-p.y);if(d<22&&d<bn){bn=d;nd=n}}
   if(nd){if(NR[nd.t]>p.gp){p.atk=.5;if((p.msg-=.5)<=0){p.msg=3;toast(r,p,'Cần cuốc '+TN[NR[nd.t]]+' để đào quặng này','#ffb36b')}}else{nd.hp-=PW[p.gp];ev(r,['nh',nd.id],nd.x,nd.y);p.atk=.45;if(nd.hp<=0)harvest(r,p,nd)}}}}
 /* đạn kỹ năng & vùng phép */
 for(const b of r.pb){const o=r.pl.get(b.own);b.x+=b.vx*DT;b.y+=b.vy*DT;b.l-=DT;if(!o){b.l=0;continue}
  for(const e of r.en){if(e.dead||b.hit.has(e.id))continue;if(Math.hypot(e.x-b.x,e.y-b.y)<e.r+3){b.hit.add(e.id);
   if(b.rad){boom(r,b,o);b.l=0;break}hurt(r,e,b.d,o);ev(r,['bu',r1(b.x),r1(b.y),b.k===3?'#7aff7a':'#fff',4],b.x,b.y);if(b.psn&&!e.dead){e.psn=4;e.pd=b.d*.5;e.pb=b.own}if(!b.pr){b.l=0;break}}}
  if(b.l<=0&&b.rad&&!b.ex)boom(r,b,o)}
 r.pb=r.pb.filter(b=>b.l>0);
 for(const z of r.zn){z.t-=DT;const o=r.pl.get(z.own);if(!o){z.t=-1;continue}
  if(z.k===0){if(z.t<=0){aoe(r,o,z.x,z.y,z.r,dmgOf(o)*z.m);ev(r,['fx','meteor',r1(z.x),r1(z.y),0,z.own],z.x,z.y);ev(r,['sh'],z.x,z.y);z.t=-1}}
  else{z.tk-=DT;if(z.tk<=0){z.tk=.3;aoe(r,o,z.x,z.y,z.r,dmgOf(o)*z.m)}}}
 r.zn=r.zn.filter(z=>z.t>0);
 /* quái vật */
 for(const e of r.en){if(e.dead)continue;const nr=ps.some(p=>Math.abs(p.x-e.x)<380&&Math.abs(p.y-e.y)<380);
  if(!nr){if(e.k===3&&e.hp<e.mhp)e.hp=Math.min(e.mhp,e.hp+e.mhp*.05*DT);continue}
  e.fl-=DT;if(e.slow>0)e.slow-=DT;if(e.stun>0)e.stun-=DT;
  if(e.psn>0){e.psn-=DT;const o=r.pl.get(e.pb);if(o)hurt(r,e,e.pd*DT,o,true);if(e.dead)continue}
  let t=null,td=1e9;for(const p of tps){const d=Math.hypot(p.x-e.x,p.y-e.y);if(d<td){td=d;t=p}}
  const boss=e.k===3,ag=boss?140:e.night?260:90,hd=Math.hypot(e.x-e.hx,e.y-e.hy);
  if(!t){if(e.night){e.eng=0;continue}e.eng=0;if(hd>45){e.x+=(e.hx-e.x)/hd*30*DT;e.y+=(e.hy-e.y)/hd*30*DT}continue}
  if(e.stun>0)continue;const sf=e.slow>0?(boss?.65:.4):1,sp=e.sp*sf,dx=t.x-e.x,dy=t.y-e.y,d=td||1;
  if(!e.eng){if(td<ag)e.eng=1;else if(hd>45){e.x+=(e.hx-e.x)/hd*30*DT;e.y+=(e.hy-e.y)/hd*30*DT;e.hp=Math.min(e.mhp,e.hp+e.mhp*.1*DT)}else{e.ph+=DT;e.x+=Math.cos(e.ph*.6+e.id)*6*DT;e.y+=Math.sin(e.ph*.5+e.id)*6*DT}}
  else if(!e.night&&(hd>(boss?360:190)||td>ag*3)){e.eng=0;e.m=0}
  if(e.eng){
   if(e.k===0||e.k===2){e.x+=dx/d*sp*DT;e.y+=dy/d*sp*DT}
   else if(e.k===1){e.ph+=DT*6;e.x+=(dx/d*sp+Math.cos(e.ph)*25)*DT;e.y+=(dy/d*sp+Math.sin(e.ph)*25)*DT}
   else{e.t+=DT;const f=e.p2?1.35:1;
    if(e.m===0){e.x+=dx/d*sp*f*DT;e.y+=dy/d*sp*f*DT;e.sh-=DT;e.ch-=DT;
     if(e.sh<=0){e.sh=(2.8-e.z*.25)/f;const n=8+e.z*2+(e.p2?6:0),o=R(0,6.28);for(let i=0;i<n;i++){const a=o+i*6.283/n;r.bl.push({x:e.x,y:e.y,vx:Math.cos(a)*55,vy:Math.sin(a)*55,l:5,d:Math.round(BD[e.z]*.7),z:e.z})}}
     if(e.ch<=0){e.m=1;e.t=0;e.vx=dx/d;e.vy=dy/d}
     if(!e.p2&&e.hp<e.mhp/2){e.p2=1;ev(r,['bn','PHA 2! Boss nổi điên','#ff6b6b'])}
     if(e.p2){e.sm-=DT;if(e.sm<=0){e.sm=10;for(let i=0;i<2;i++){const m=mkMon(r,e.z,e.x+R(-20,20),e.y+R(-20,20),null,false);m.eng=1}}}}
    else if(e.m===1){e.fl=.05;if(e.t>.7){e.m=2;e.t=0}}
    else{e.x+=e.vx*170*DT;e.y+=e.vy*170*DT;if(e.t>.5){e.m=0;e.ch=4}}}
   e.x=cl(e.x,14,WW-14);e.y=cl(e.y,14,WW-14);
   for(const p of tps){const px=p.x-e.x,py=p.y-e.y,pd=Math.hypot(px,py)||1;if(pd<e.r+5)hitP(r,p,e.dmg,px/pd,py/pd)}}}
 for(const b of r.bl){b.x+=b.vx*DT;b.y+=b.vy*DT;b.l-=DT;for(const p of ps)if(!p.dead&&Math.hypot(b.x-p.x,b.y-p.y)<6){b.l=0;hitP(r,p,b.d,b.vx/55,b.vy/55);break}}
 r.bl=r.bl.filter(b=>b.l>0);
 for(const c of r.camps)if(c.cnt<c.n){c.t-=DT;if(c.t<=0&&!ps.some(p=>Math.hypot(p.x-c.x,p.y-c.y)<130)){c.t=20;mkMon(r,c.z,c.x+R(-18,18),c.y+R(-18,18),c,false);c.cnt++}}
 for(const p of ps){p.nsT-=DT;if(night&&p.nsT<=0&&!inBase(p)){p.nsT=3.5;const near=r.en.filter(e=>e.night&&Math.hypot(e.x-p.x,e.y-p.y)<320).length;if(near<4){const a=R(0,6.28),d=R(170,220),x=cl(p.x+Math.cos(a)*d,20,WW-20),y=cl(p.y+Math.sin(a)*d,20,WW-20);if(Math.hypot(x-CX,y-CX)>BR+20)mkMon(r,zoneAt(x,y),x,y,null,true)}}}
 if(!night)for(const e of r.en)if(e.night)e.dead=true;
 for(let z=0;z<4;z++)if(!r.bAlive[z]&&(r.bT[z]-=DT)<=0)spawnBoss(r,z);
 for(const n of r.nodes)if(n.dead&&(n.rt-=DT)<=0){n.dead=0;n.hp=NH[n.t]}
 r.en=r.en.filter(e=>!e.dead)}
function snapFor(r,p,dn){const VR=270,vis=(x,y)=>Math.abs(x-p.x)<VR&&Math.abs(y-p.y)<VR,bf=q=>(q.sh>0?1:0)|(q.dmx>0?2:0)|(q.shd>0?4:0);
 return JSON.stringify({t:'s',td:Math.round((r.time%CYCLE)/CYCLE*1000)/1000,bs:r.bAlive,dn,
 me:{it:RK.map(k=>p.it[k]).concat(p.it.f,p.it.p),gw:[p.gw.t,p.gw.r,p.gw.e],ga:[p.ga.t,p.ga.r,p.ga.e],gp:p.gp,hp:Math.ceil(p.hp),mhp:p.mhp,hun:Math.ceil(p.hun),sc:Math.round(p.sc),dead:p.dead?1:0,rt:Math.ceil(p.rt),bk:p.bk,
  lvl:p.lvl,xp:p.xp,xn:xpNeed(p.lvl),coin:p.coin,cd:p.cds.map(c=>Math.max(0,Math.round(c*10)/10)),cdm:SKC[p.sk],bf:bf(p),pcd:Math.max(0,Math.round(p.pcd*10)/10),
  q:p.q.map(q=>[q.txt,q.pg,q.n,q.coin,q.xp,q.gear?1:0]),ch:RK.map(k=>r.chest[k]).concat(r.chest.f,r.chest.p),sk:p.sk},
 p:[...r.pl.values()].map(q=>[q.id,r1(q.x),r1(q.y),Math.ceil(q.hp),q.mhp,q.face,q.iv>0?1:0,q.dead?1:0,q.sk,q.name,q.gw.t,bf(q),q.lvl,q.ga.t]),
 e:r.en.filter(m=>vis(m.x,m.y)).map(m=>[m.id,m.k,m.z,r1(m.x),r1(m.y),Math.ceil(m.hp),m.mhp,m.fl>0?1:0,m.m|0,m.eng|0,(m.slow>0?1:0)|(m.stun>0?2:0)|(m.psn>0?4:0)]),
 b:r.bl.filter(b=>vis(b.x,b.y)).map(b=>[r1(b.x),r1(b.y),b.z]),
 pj:r.pb.filter(b=>vis(b.x,b.y)).map(b=>[r1(b.x),r1(b.y),b.k,Math.round(b.a*100)/100]),
 zn:r.zn.filter(z=>vis(z.x,z.y)).map(z=>[r1(z.x),r1(z.y),z.r,z.k,Math.round(Math.max(0,z.t)/z.tt*100)/100]),
 v:r.ev.filter(o=>o.to===p.id||(o.to===undefined&&(o.x===undefined||vis(o.x,o.y)))).map(o=>o.a)})}
/* ---- tin nhắn ---- */
const nearNpc=(p,i)=>Math.hypot(p.x-NPC[i].x,p.y-NPC[i].y)<44;
function onMsg(c,s){let m;try{m=JSON.parse(s)}catch(e){return}if(!m||typeof m!=='object')return;
 if(m.t==='join'&&!c.p){const name=String(m.name||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,10)||'ẨN DANH';let r;
  if(m.mode==='code'){r=rooms.get(String(m.code||'').toUpperCase().slice(0,4));if(!r){send(c,{t:'err',m:'Không tìm thấy phòng này'});return}}else r=newRoom();
  if(r.pl.size>=MAXP){send(c,{t:'err',m:'Phòng đã đầy ('+MAXP+' người)'});return}
  const p=Object.assign({id:nid++,name,sk:(+m.sk|0)&3,last:Date.now(),seen:Date.now(),c},fresh());for(let i=0;i<3;i++)p.q.push(genQuest(p));r.pl.set(p.id,p);c.p=p;c.r=r;
  send(c,{t:'joined',id:p.id,code:r.code,max:MAXP,ww:WW,nodes:r.nodes.map(n=>[n.t,Math.round(n.x),Math.round(n.y)]),bh:BH,cx:CX,npc:NPC,skn:SKN,sku:SKU,br:BR})}
 else if(!c.p)return;
 else if(m.t==='in'){const p=c.p,now=Date.now(),dt=Math.min(.3,(now-p.last)/1000);p.last=now;p.seen=now;if(p.dead||now<p.ig)return;
  if(!Number.isFinite(+m.x)||!Number.isFinite(+m.y))return;
  let nx=cl(+m.x,10,WW-10),ny=cl(+m.y,10,WW-10);const dx=nx-p.x,dy=ny-p.y,d=Math.hypot(dx,dy),mx=260*dt+3;
  if(d>mx){nx=p.x+dx/d*mx;ny=p.y+dy/d*mx}p.x=nx;p.y=ny;p.face=m.f<0?-1:1;if(m.d&&p.dcd<=0){p.dcd=1.1;p.iv=Math.max(p.iv,.3)}}
 else{const p=c.p,r=c.r;
  if(m.t==='skill')cast(r,p,m.i|0);
  else if(m.t==='pot'){if(!p.dead&&p.it.p>0&&p.pcd<=0&&p.hp<p.mhp){p.it.p--;p.pcd=8;p.hp=Math.min(p.mhp,p.hp+p.mhp*.5);ev(r,['sy',r1(p.x),r1(p.y-12),'+HP','#ff8a8a'],p.x,p.y);toast(r,p,'Dùng bình máu','#ff9a9a')}}
  else if(m.t==='craft'&&!p.dead){const s=m.s|0;if(s<0||s>2)return;const cur=s===0?p.gw:s===1?p.ga:{t:p.gp,r:0,e:0},nt=cur.t+1;if(nt>4)return;
   const cost=COST[nt],mul=s===1?1.5:1;for(const k in cost)if(p.it[k]<Math.ceil(cost[k]*mul)){toast(r,p,'Chưa đủ nguyên liệu','#ff9a9a');return}
   for(const k in cost)p.it[k]-=Math.ceil(cost[k]*mul);
   if(s===0)p.gw.t=nt;else if(s===1)p.ga.t=nt;else p.gp=nt;refresh(p);p.sc+=nt*20;addXp(r,p,nt*25);toast(r,p,'NÂNG CẤP: '+SN[s]+' '+TN[nt],'#7dff7d');ev(r,['bu',r1(p.x),r1(p.y),'#ffd24d',20],p.x,p.y)}
  else if(m.t==='buy'&&nearNpc(p,0)){const b=BUY[m.i|0];if(!b)return;if(p.coin<b.c){toast(r,p,'Không đủ xu','#ff9a9a');return}p.coin-=b.c;for(const k in b.it)p.it[k]+=b.it[k];toast(r,p,'Đã mua '+b.n,'#7dff7d')}
  else if(m.t==='sell'&&nearNpc(p,0)){const k=String(m.k);if(!(k in SELLP)||p.it[k]<=0)return;const n=p.it[k],g=n*SELLP[k];p.it[k]=0;p.coin+=g;toast(r,p,'Bán '+n+' '+RES[k]+': +'+g+' xu','#ffd24d')}
  else if(m.t==='forge'&&nearNpc(p,1)){const s=m.s|0;if(s!==0&&s!==1)return;const cur=s?p.ga:p.gw,key=RK[Math.min(4,cur.t)];
   if(m.a==='enh'){if(cur.e>=10){toast(r,p,'Đã đạt +10','#ffd24d');return}const cc=Math.round(40*Math.pow(cur.e+1,1.4)),rn=cur.e+1;
    if(p.coin<cc||p.it[key]<rn){toast(r,p,'Không đủ xu hoặc nguyên liệu','#ff9a9a');return}p.coin-=cc;p.it[key]-=rn;
    if(Math.random()<ENCH[cur.e]){cur.e++;refresh(p);toast(r,p,'CƯỜNG HÓA THÀNH CÔNG! '+SN[s]+' +'+cur.e,'#7dff7d');ev(r,['fx','forge',r1(NPC[1].x),r1(NPC[1].y),1,p.id],p.x,p.y)}
    else{let t='Cường hóa thất bại';if(cur.e>=6&&Math.random()<.35){cur.e--;refresh(p);t+=' · tụt xuống +'+cur.e}toast(r,p,t,'#ff9a9a');ev(r,['fx','forge',r1(NPC[1].x),r1(NPC[1].y),0,p.id],p.x,p.y)}}
   else if(m.a==='rr'){const cc=120*(cur.t+1);if(p.coin<cc||p.it[key]<4){toast(r,p,'Không đủ xu hoặc nguyên liệu','#ff9a9a');return}p.coin-=cc;p.it[key]-=4;
    const q=Math.random()*100;cur.r=q<35?0:q<70?1:q<92?2:3;refresh(p);toast(r,p,'Độ hiếm mới: '+RN[cur.r],['#bbb','#4aa3ff','#b06aff','#ffa31a'][cur.r]);ev(r,['fx','forge',r1(NPC[1].x),r1(NPC[1].y),1,p.id],p.x,p.y)}}
  else if(m.t==='chest'&&nearNpc(p,3)){const k=String(m.k);if(!(k in r.chest))return;let n=Math.max(-100,Math.min(100,m.n|0));if(!n)return;
   if(n>0){n=Math.min(n,p.it[k]);p.it[k]-=n;r.chest[k]+=n}else{n=Math.min(-n,r.chest[k]);r.chest[k]-=n;p.it[k]+=n}}
  else if(m.t==='claim'&&nearNpc(p,2)){const q=p.q[m.i|0];if(!q||q.pg<q.n)return;addCoin(r,p,q.coin);addXp(r,p,q.xp);if(q.gear)giveGear(r,p,q.gear.s,q.gear.t,rollRar(true));p.sc+=q.coin;p.q[m.i|0]=genQuest(p);toast(r,p,'Hoàn thành nhiệm vụ!','#7dff7d')}}}
function onClose(c){conns.delete(c);if(c.p&&c.r){const p=c.p;if(p.sc>0){addScore({name:p.name,score:Math.round(p.sc),bosses:p.bk,t:Date.now()});for(const q of conns)if(!q.p)send(q,{t:'lb',l:LB})}c.r.pl.delete(p.id);if(!c.r.pl.size)rooms.delete(c.r.code)}}
setInterval(()=>{const now=Date.now();
 for(const r of [...rooms.values()]){for(const p of [...r.pl.values()])if(now-p.seen>20000)p.c.sock.destroy();
  if(!r.pl.size)continue;update(r);
  if(++r.tick%2===0){const dn=r.nodes.filter(n=>n.dead).map(n=>n.id);for(const p of r.pl.values())send(p.c,snapFor(r,p,dn));r.ev=[]}}},1000*DT);
if(require.main===module)srv.listen(PORT,()=>console.log('Pixel Survivor Online chạy tại cổng '+PORT));
module.exports={srv,rooms,zoneAt,BH,NPC,CX,cast,dmgOf};
