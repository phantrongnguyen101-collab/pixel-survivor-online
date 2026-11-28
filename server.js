'use strict';
// Pixel Survivor Online - server (Node 18+, không cần npm install)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,MAX=+process.env.MAX_PLAYERS||16,W=320,H=180,DT=1/30;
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
/* ---- phòng chơi ---- */
const rooms=new Map();let nid=1;
const fresh=()=>({x:W/2+R(-20,20),y:H/2+R(-10,10),hp:100,mhp:100,hun:100,dmg:1,cd:.7,atk:0,rng:26,inv:0,dcd:0,dead:false,sc:0,kills:0,xp:0,lvl:1});
const alive=r=>[...r.pl.values()].filter(p=>!p.dead);
function newRoom(pub){let code;do code=Math.random().toString(36).slice(2,6).toUpperCase();while(rooms.has(code));
 const r={code,pub,pl:new Map(),tick:0};rooms.set(code,r);resetRoom(r);return r}
function resetRoom(r){Object.assign(r,{en:[],bl:[],ap:[],ev:[],wave:0,toSpawn:0,spT:0,brk:0,endT:0,ending:false,aT:4,eid:1});
 for(const p of r.pl.values())Object.assign(p,fresh());startWave(r)}
function startWave(r){r.wave++;const n=Math.max(1,r.pl.size),k=1+.6*(n-1),boss=r.wave%3===0;
 r.toSpawn=Math.round((boss?1+(r.wave/2|0):5+r.wave*2)*k);r.spT=0;
 if(boss){const hp=Math.round((30+r.wave*8)*(1+.8*(n-1)));r.en.push({id:r.eid++,k:2,x:W/2,y:34,hp,mhp:hp,r:11,sp:20,m:0,t:0,sh:2.5,ch:4,fl:0,dmg:15,vx:0,vy:0})}
 for(const p of r.pl.values())if(p.dead){p.dead=false;p.hp=p.mhp/2;p.hun=Math.max(p.hun,50);p.inv=2}
 r.ev.push(['bn',boss?'BOSS!':'WAVE '+r.wave])}
function spawn(r){const s=Math.random()*4|0;let x,y;if(s<2){x=R(16,W-16);y=s?H-14:22}else{x=s===2?14:W-14;y=R(26,H-16)}
 const w=r.wave,q=Math.random();
 r.en.push(w>1&&q<.3?{id:r.eid++,k:1,x,y,hp:1+(w/5|0),mhp:1,r:6,sp:42+w,dmg:6,fl:0,ph:R(0,6),sc:15,xp:2}
 :w>2&&q<.55?{id:r.eid++,k:3,x,y,hp:2+(w/4|0),mhp:2,r:6,sp:38+w,dmg:7,fl:0,sc:20,xp:2}
 :{id:r.eid++,k:0,x,y,hp:2+(w/4|0),mhp:2,r:7,sp:22+w*1.5,dmg:8,fl:0,sc:10,xp:1})}
function hurt(r,e,d,p){if(e.dead)return;e.hp-=d;e.fl=.1;if(e.hp<=0){e.dead=true;kill(r,e,p)}}
function kill(r,e,p){
 if(e.k===2){const b=300+r.wave*50;for(const q of alive(r))q.sc+=b;r.ev.push(['sy',r1(e.x),r1(e.y-14),'+'+b,'#ffd24d'],['bu',r1(e.x),r1(e.y),'#8a2be2',40],['sh']);r.ap.push({id:r.eid++,x:e.x,y:e.y,l:20});r.bl=[]}
 else{p.sc+=e.sc;p.kills++;r.ev.push(['bu',r1(e.x),r1(e.y),e.k===1?'#b5476b':e.k===3?'#7ab648':'#5fcf5f',8]);if(Math.random()<.12)r.ap.push({id:r.eid++,x:e.x,y:e.y,l:12})}
 p.xp+=e.xp||10;const need=5+p.lvl*4;
 if(p.xp>=need){p.xp-=need;p.lvl++;const o=Math.random()*4|0;let n;
  if(o===0){p.dmg++;n='SÁT THƯƠNG+'}else if(o===1){p.cd=Math.max(.2,p.cd*.87);n='TỐC ĐÁNH+'}else if(o===2){p.rng+=4;n='TẦM ĐÁNH+'}else{p.mhp+=15;p.hp=Math.min(p.mhp,p.hp+25);n='MÁU+'}
  r.ev.push(['lv',p.id,'LV '+p.lvl+' '+n])}}
function dmgP(r,p,d,silent){if(p.dead||(!silent&&p.inv>0))return false;p.hp-=d;if(!silent)p.inv=.7;if(p.hp<=0){p.hp=0;p.dead=true;r.ev.push(['dd',p.id])}return true}
function update(r){const all=[...r.pl.values()],ps=all.filter(p=>!p.dead);
 for(const p of all){p.inv-=DT;p.dcd-=DT}
 for(const p of ps){p.hun=Math.max(0,p.hun-DT*1.6);if(p.hun<=0)dmgP(r,p,3*DT,true);if(p.dead)continue;
  p.atk-=DT;if(p.atk<=0){let tg=null,bd=1e9;
   for(const e of r.en){const d=Math.hypot(e.x-p.x,e.y-p.y)-e.r;if(d<p.rng&&d<bd){bd=d;tg=e}}
   if(tg){for(const e of r.en){const dx=e.x-p.x,dy=e.y-p.y,d=Math.hypot(dx,dy)||1;if(d-e.r<p.rng){const kb=e.k===2?2:7;hurt(r,e,p.dmg,p);e.x+=dx/d*kb;e.y+=dy/d*kb}}
    r.ev.push(['sl',p.id,Math.round(Math.atan2(tg.y-p.y,tg.x-p.x)*100)/100]);p.atk=p.cd}}}
 r.en=r.en.filter(e=>!e.dead);
 if(r.toSpawn>0){r.spT-=DT;if(r.spT<=0&&r.en.length<60){r.spT=Math.max(.3,1.1-r.wave*.05)/Math.sqrt(Math.max(1,r.pl.size));r.toSpawn--;spawn(r)}}
 if(!r.toSpawn&&!r.en.length&&!r.brk&&ps.length){r.brk=3;for(const p of ps){p.sc+=25*r.wave;p.hp=Math.min(p.mhp,p.hp+10)}}
 if(r.brk>0){r.brk-=DT;if(r.brk<=0){r.brk=0;startWave(r)}}
 for(const e of r.en){e.fl-=DT;let t=null,td=1e9;for(const p of ps){const d=Math.hypot(p.x-e.x,p.y-e.y);if(d<td){td=d;t=p}}if(!t)continue;
  const dx=t.x-e.x,dy=t.y-e.y,d=td||1;
  if(e.k===0||e.k===3){e.x+=dx/d*e.sp*DT;e.y+=dy/d*e.sp*DT}
  else if(e.k===1){e.ph+=DT*6;e.x+=(dx/d*e.sp+Math.cos(e.ph)*25)*DT;e.y+=(dy/d*e.sp+Math.sin(e.ph)*25)*DT}
  else{e.t+=DT;
   if(e.m===0){e.x+=dx/d*e.sp*DT;e.y+=dy/d*e.sp*DT;e.sh-=DT;e.ch-=DT;
    if(e.sh<=0){e.sh=2.6-Math.min(1,r.wave*.05);const n=8+(r.wave/3|0)*2+Math.min(8,ps.length),o=R(0,6.28);for(let i=0;i<n;i++){const a=o+i*6.283/n;r.bl.push({x:e.x,y:e.y,vx:Math.cos(a)*55,vy:Math.sin(a)*55,l:6})}}
    if(e.ch<=0){e.m=1;e.t=0;e.vx=dx/d;e.vy=dy/d}}
   else if(e.m===1){e.fl=.05;if(e.t>.7){e.m=2;e.t=0}}
   else{e.x+=e.vx*170*DT;e.y+=e.vy*170*DT;if(e.t>.5||e.x<14||e.x>W-14||e.y<26||e.y>H-14){e.m=0;e.ch=4;e.x=cl(e.x,14,W-14);e.y=cl(e.y,26,H-14)}}}
  for(const p of ps){const px=p.x-e.x,py=p.y-e.y,pd=Math.hypot(px,py)||1;if(pd<e.r+5&&dmgP(r,p,e.dmg))r.ev.push(['hu',p.id,r1(px/pd),r1(py/pd)])}}
 for(let i=0;i<r.en.length;i++)for(let j=i+1;j<r.en.length;j++){const a=r.en[i],b=r.en[j];if(a.k===2||b.k===2)continue;const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>0&&d<10){const f=(10-d)/2;a.x-=dx/d*f;a.y-=dy/d*f;b.x+=dx/d*f;b.y+=dy/d*f}}
 for(const b of r.bl){b.x+=b.vx*DT;b.y+=b.vy*DT;b.l-=DT;if(b.x<4||b.x>W-4||b.y<4||b.y>H-4){b.l=0;continue}
  for(const p of ps)if(!p.dead&&Math.hypot(b.x-p.x,b.y-p.y)<6){b.l=0;if(dmgP(r,p,12))r.ev.push(['hu',p.id,r1(b.vx/55),r1(b.vy/55)]);break}}
 r.bl=r.bl.filter(b=>b.l>0);
 r.aT-=DT;if(r.aT<=0){r.aT=R(5,8)/Math.sqrt(Math.max(1,r.pl.size));if(r.ap.length<4+r.pl.size)r.ap.push({id:r.eid++,x:R(24,W-24),y:R(34,H-24),l:15})}
 for(const a of r.ap){a.l-=DT;for(const p of ps)if(!p.dead&&a.l>0&&Math.hypot(a.x-p.x,a.y-p.y)<10){a.l=0;p.hun=Math.min(100,p.hun+30);p.hp=Math.min(p.mhp,p.hp+6);p.sc+=5;r.ev.push(['sy',r1(a.x),r1(a.y-8),'ĂN!','#7dff7d'])}}
 r.ap=r.ap.filter(a=>a.l>0);
 if(all.length&&!alive(r).length&&!r.ending){r.ending=true;r.endT=7;for(const p of all)if(p.sc>0)addScore({name:p.name,score:p.sc,wave:r.wave,t:Date.now()});r.ev.push(['go']);
  for(const c of conns)if(!c.p)send(c,{t:'lb',l:LB})}
 if(r.ending){r.endT-=DT;if(r.endT<=0)resetRoom(r)}}
function snap(r){return JSON.stringify({t:'s',w:r.wave,br:r.brk>0?Math.ceil(r.brk):0,c:r.code,
 p:[...r.pl.values()].map(p=>[p.id,r1(p.x),r1(p.y),Math.ceil(p.hp),p.mhp,Math.ceil(p.hun),p.face,p.inv>0?1:0,p.dead?1:0,p.sc,p.lvl,p.name,p.sk]),
 e:r.en.map(e=>[e.id,e.k,r1(e.x),r1(e.y),e.hp,e.mhp,e.fl>0?1:0,e.m|0]),b:r.bl.map(b=>[r1(b.x),r1(b.y)]),a:r.ap.map(a=>[a.id,a.x|0,a.y|0]),v:r.ev})}
/* ---- xử lý tin nhắn ---- */
function onMsg(c,s){let m;try{m=JSON.parse(s)}catch(e){return}if(!m||typeof m!=='object')return;
 if(m.t==='join'&&!c.p){const name=String(m.name||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,10)||'ẨN DANH';let r;
  if(m.mode==='code'){r=rooms.get(String(m.code||'').toUpperCase().slice(0,4));if(!r){send(c,{t:'err',m:'Không tìm thấy phòng này'});return}}
  else if(m.mode==='create')r=newRoom(false);
  else r=[...rooms.values()].filter(x=>x.pub&&x.pl.size<MAX).sort((a,b)=>b.pl.size-a.pl.size)[0]||newRoom(true);
  if(r.pl.size>=MAX){send(c,{t:'err',m:'Phòng đã đầy ('+MAX+' người)'});return}
  const p=Object.assign({id:nid++,name,sk:(+m.sk|0)&3,face:1,last:Date.now(),seen:Date.now()},fresh());
  p.c=c;r.pl.set(p.id,p);c.p=p;c.r=r;send(c,{t:'joined',id:p.id,code:r.code,max:MAX})}
 else if(m.t==='in'&&c.p){const p=c.p,now=Date.now(),dt=Math.min(.3,(now-p.last)/1000);p.last=now;p.seen=now;if(p.dead)return;
  if(!Number.isFinite(+m.x)||!Number.isFinite(+m.y))return;
  let nx=cl(+m.x,12,W-12),ny=cl(+m.y,22,H-12);const dx=nx-p.x,dy=ny-p.y,d=Math.hypot(dx,dy),mx=260*dt+3;
  if(d>mx){nx=p.x+dx/d*mx;ny=p.y+dy/d*mx}p.x=nx;p.y=ny;p.face=m.f<0?-1:1;
  if(m.d&&p.dcd<=0){p.dcd=1.1;p.inv=Math.max(p.inv,.3)}}}
function onClose(c){conns.delete(c);if(c.p&&c.r){c.r.pl.delete(c.p.id);if(!c.r.pl.size)rooms.delete(c.r.code)}}
/* ---- vòng lặp 30Hz, gửi trạng thái 15Hz ---- */
setInterval(()=>{const now=Date.now();
 for(const r of [...rooms.values()]){
  for(const p of [...r.pl.values()])if(now-p.seen>20000){p.c.sock.destroy()}
  if(!r.pl.size)continue;update(r);
  if(++r.tick%2===0){const s=snap(r);for(const p of r.pl.values())send(p.c,s);r.ev=[]}}},1000*DT);
if(require.main===module)srv.listen(PORT,()=>console.log('Pixel Survivor Online chạy tại cổng '+PORT));
module.exports={srv};
