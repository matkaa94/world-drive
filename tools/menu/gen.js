// Makes the main screen pictures: assets/logo/menu-planet.webp and assets/cars/*-hero.webp (big) + *.webp (lists) (run again for every new car).
// 1. unpack three@0.187.0 (npm pack) here as ./package   2. ln -s ../.. wd
// 3. roads.json = road rows of a district, as the game holds them (field "r" of worldData; © OpenStreetMap contributors)
// 4. python3 -m http.server 8124 in this folder   5. node gen.js [cars|bg] [car file names …, e.g. orvan-hop36: only these]
// package/, wd and roads.json are working files: do not commit them.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');const A=path.join(__dirname,'../../assets/');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage();p.on('pageerror',e=>console.log(e.message));
const sv=(f,u)=>{fs.writeFileSync(f,Buffer.from(u.split(',')[1],'base64'));console.log(f,fs.statSync(f).size)};
if(process.argv[2]!=='cars'){await p.goto('http://localhost:8124/bg.html');sv(A+'logo/menu-planet.webp',await p.evaluate(()=>go()))}
if(process.argv[2]!=='bg'){await p.goto('http://localhost:8124/car.html');await p.waitForFunction('window.ok');for(const f of fs.readdirSync(A+'cars').filter(f=>/^orvan-.*glb$/.test(f)&&(!process.argv[3]||process.argv.includes(f.slice(0,-4)))))for(const small of[false,true])sv(A+'cars/'+f.replace('.glb',small?'.webp':'-hero.webp'),await p.evaluate(([u,s])=>go(u,s),['wd/assets/cars/'+f,small]))}
await b.close()})()
