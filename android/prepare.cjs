// Stage the website in APK assets. Keep Android-only changes out of the web deployment.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const dest = path.join(__dirname, 'out/assets');
fs.cpSync(path.join(root, 'dist'), dest, { recursive: true });
fs.copyFileSync(path.join(__dirname, 'mobile.js'), path.join(dest,'mobile.js'));

function patch(name, a, b) {
  const file = path.join(dest, name);
  const source = fs.readFileSync(file, 'utf8');
  if (!source.includes(a)) throw Error('Android staging failed for ' + name + ' at ' + a);
  fs.writeFileSync(file, source.replace(a, b));
}
patch('index.html', '</body>', '<script src="mobile.js"></script></body>');
patch('app.js', 'Unzip them and select in order on Instagram.', 'Choose Save to gallery or Save &amp; share to post your slides in order.');
patch('app.js', 'Auto-save keeps one project in this browser.', 'Auto-save keeps one project on this phone.');
patch('app.js', 'before clearing browser storage', 'before clearing app data');
patch('app.js', 'Your photos stay in this browser.', 'Your photos stay on your phone.');
patch('app.js', 'max=list.length>15?1800:3000', 'max=list.length>12?1600:list.length>5?2000:2800');
patch('app.js', 'P.n>10?650:1250', 'P.n>10?550:P.n>5?760:1080');
patch('app.js', 'P.n>10?540:900', 'P.n>10?460:820');
patch('app.js', 'let im=await loadImage(src),c=can();c.width=im.width;c.height=im.height;', 'let im=await loadImage(src),c=can();let ratio=Math.min(1,2800/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*ratio));c.height=Math.max(1,Math.round(im.height*ratio));');
patch('app.js', 'drawImage(im,0,0);let id=', 'drawImage(im,0,0,c.width,c.height);let id=');
fs.appendFileSync(path.join(dest,'style.css'), `
html,body{overscroll-behavior:none}
body{height:100vh;height:100dvh}
#app{height:calc(100vh - var(--head));height:calc(100dvh - var(--head))}
@media(max-width:810px){.handle{width:21px;height:21px} #panel{padding-bottom:26px} #panelhead button{padding:9px} nav button{min-height:58px} input,select,textarea{font-size:16px} }
@media(max-height:580px) and (max-width:810px){aside{height:55dvh}body:not(.closed) main{margin-bottom:55dvh}#quick{max-width:65%}}
`);
