const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const load = name => fs.readFileSync(path.join(__dirname, '..', name),'utf8');
const app = load('dist/app.js');
const files = [], notices = [];
let active, rejectWrite = false, shared = 0, aborted = 0;
const bridge = {
  reset() { files.length = 0; },
  begin(name, mime, size) { active = {name,mime,size,parts:[]}; return true; },
  chunk(text) {
    if (rejectWrite) return false;
    assert.ok(text.length <= 131072);
    active.parts.push(Buffer.from(text, 'base64'));
    return true;
  },
  finish() {
    active.bytes = Buffer.concat(active.parts);
    assert.equal(active.bytes.length, active.size);
    files.push(active);
    return true;
  },
  abort() { aborted++; },
  share() { shared++; return true; }
};
const controls = { '#format': { value:'jpeg' }, '#extent': {value:'all'}, '#progress': {} };
const context = {
  console, FliqDevice:bridge, Blob, File, TextEncoder, btoa,
  document:{addEventListener(){}}, dialog:{addEventListener(){},close(){}},
  P:{n:3,layers:[]}, nameBase:()=>'Trip', busy:false,
  $:q=>controls[q], $$:()=>[], toast:s=>notices.push(s),
  can:()=>({}), num:i=>String(i+1).padStart(2,'0'),
  render(c,p,i,w,n) { return {i,w,n}; },
  imageBlob:async (c,mime)=>new Blob([JSON.stringify(c)],{type:mime})
};
vm.createContext(context);
vm.runInContext(app.slice(app.indexOf('function crc32'),app.indexOf('async function exportFiles')),context);
vm.runInContext(load('android/mobile.js'),context);

(async () => {
  // Mock the Android storage boundary to test ordering, errors and byte fidelity.
  const source = Buffer.alloc(250003);
  for (let j=0;j<source.length;j++) source[j] = j % 256;
  await context.sendBlob(new Blob([source]), 'test.png', 'image/png');
  assert.deepEqual(files[0].bytes, source);
  assert.equal(files[0].parts.length, 4);
  rejectWrite = true;
  await assert.rejects(context.sendBlob(new Blob([source]), 'test.png', 'image/png'));
  assert.equal(aborted, 1);
  rejectWrite = false;
  await context.exportFiles(true);
  assert.equal(shared,1);
  assert.deepEqual(files.map(f=>f.name), ['Trip-01.jpg','Trip-02.jpg','Trip-03.jpg']);
  controls['#format'].value = 'png';
  controls['#extent'].value = 'strip';
  await context.exportFiles(false);
  assert.equal(files[0].name,'Trip-panorama.png');
  assert.equal(JSON.parse(files[0].bytes).n,3);
  await context.exportFiles(false,true);
  assert.equal(files[0].name,'Trip.zip');
  assert.equal(files[0].bytes.readUInt32LE(0),0x04034b50);
  await context.saveProject();
  assert.equal(files.at(-1).name,'Trip.fliq');
  assert.equal(JSON.parse(files.at(-1).bytes).fliq,1);
  console.log('OK: Android JS export adapter, exact chunks, failure cleanup, gallery order, share, strip, ZIP, project.');
})().catch(error=>{ console.error(error); process.exitCode=1; });
