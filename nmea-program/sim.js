// Independent encoder (canboatjs) -> YDWG-02 RAW lines over TCP
const net=require('net'),{pgnToYdgwRawFormat}=require('@canboat/canboatjs')
const K=273.15,R=Math.PI/180
const eng=(i,src,rpm,h)=>[
 {pgn:127488,src,prio:2,dst:255,fields:{instance:i,speed:rpm}},
 {pgn:127489,src,prio:2,dst:255,fields:{instance:i,oilPressure:(424-i*20)*1000,oilTemperature:88+K,temperature:81-i+K,alternatorPotential:26.3+i/10,fuelRate:127+4*i,totalEngineHours:h*3600,fuelPressure:780000-i*20000,engineLoad:47+i}},
 {pgn:127493,src,prio:2,dst:255,fields:{instance:i,oilPressure:2272000-i*80000,oilTemperature:48+K}}]
const temp=(i,c)=>({pgn:130316,src:60,prio:5,dst:255,fields:{instance:i,source:'Exhaust Gas Temperature',temperature:c+K}})
const tank=(i,l,c)=>({pgn:127505,src:50,prio:6,dst:255,fields:{instance:i,type:'Fuel',level:l,capacity:c}})
const all=()=>{const d=new Date();return[...eng(0,30,1721,1948.1),...eng(1,31,1720,1951.1),
 {pgn:127488,src:40,prio:2,dst:255,fields:{instance:2,speed:1800}},{pgn:127489,src:40,prio:2,dst:255,fields:{instance:2,totalEngineHours:5120.5*3600}},
 tank(0,90,5000),tank(1,80.5,13000),tank(2,75.25),temp(0,478),temp(1,470),temp(2,486),temp(3,503),
 {pgn:129025,src:10,prio:2,dst:255,fields:{latitude:25.44746,longitude:-78.10975}},
 {pgn:129026,src:10,prio:2,dst:255,fields:{cogReference:'True',cog:115*R,sog:13.1*1852/3600}},
 {pgn:127250,src:12,prio:2,dst:255,fields:{heading:117*R,reference:'True'}},
 {pgn:126992,src:10,prio:3,dst:255,fields:{source:'GPS',date:d.toISOString().slice(0,10).replace(/-/g,'.'),time:d.toISOString().slice(11,23)}},
 {pgn:130306,src:14,prio:2,dst:255,fields:{windSpeed:10.5,windAngle:30*R,reference:'Apparent'}},
 {pgn:128267,src:16,prio:3,dst:255,fields:{depth:12.3,offset:0.8}}]}
if(process.argv[2]==='print'){for(const p of all())for(const l of pgnToYdgwRawFormat(p))console.log('12:00:00.000 R '+l.trim())}
else net.createServer(s=>{console.log('client');s.on('error',()=>{});s.on('data',d=>console.log('!! client sent',d));const t=setInterval(()=>{for(const p of all())for(const l of pgnToYdgwRawFormat(p))s.write('12:00:00.000 R '+l.trim()+'\r\n')},500);s.on('close',()=>clearInterval(t))}).listen(1457,()=>console.log('sim up'))
