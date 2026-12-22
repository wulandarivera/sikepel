import { chromium } from '@playwright/test';
import { launchBrowser } from './lib/launch-browser.mjs';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
// The editor must work on plain HTTP over the network, where the page is not
// a secure context and crypto.randomUUID is missing. Chromium counts
// localhost and 127.0.0.1 as secure, so by default the browser reaches the
// loopback server through a made-up host name that it maps to 127.0.0.1, and
// nothing listens on a network interface. SIKEPEL_BROWSER_HOST serves and
// tests on a real address of this machine instead, for example its
// Tailscale IP.
const realHost = process.env.SIKEPEL_BROWSER_HOST;
const serverHost = realHost || '127.0.0.1';
const pageHost = realHost || 'sikepel-http.test';
const serverUrl = `http://${serverHost}:3098`;
const base = `http://${pageHost}:3098`;
const browserArgs = realHost ? [] : [`--host-resolver-rules=MAP ${pageHost} 127.0.0.1`];
const root = path.resolve('.data/test-requirements-editor-' + Date.now());
const env = {...process.env, SIKEPEL_DATA_DIR:root, SIKEPEL_TEST_FIXTURES:'1', DATABASE_URL:'', SUPABASE_URL:'', PDF_CONVERTER_URL:''};
execFileSync(process.execPath, ['--import','tsx','tests/seed-fixtures.ts'], {env,stdio:'pipe'});
execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',"import {getDB} from './src/server/db.ts'; import {initializeSetup} from './src/server/setup.ts'; const db=await getDB(); await initializeSetup(db,'isolated-fixture-only'); await db.close();"],{env,stdio:'pipe'});
const access = await fs.readFile(path.join(root,'AKSES-LOKAL.txt'),'utf8');
const password = access.match(/Kata sandi semua akun contoh: (.+)/)[1];
const server = spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname',serverHost,'--port','3098'],{env,stdio:'pipe'});
let serverOutput='';
server.stdout.on('data',d=>{serverOutput+=d;});server.stderr.on('data',d=>{serverOutput+=d;});
let browser;
const report = {base, server:serverUrl, passed:false, cases:[]};
try {
 let ready=false;
 // Stop waiting as soon as our server exits (port in use, address not on this
 // machine), and only trust an answer after it has logged Ready, so another
 // server on the same port is never tested by mistake.
 for(let i=0;i<100&&server.exitCode===null&&server.signalCode===null;i++){
  if(/\bReady\b/.test(serverOutput)){try{if((await fetch(serverUrl+'/login',{signal:AbortSignal.timeout(3000)})).ok){ready=true;break;}}catch{}}
  await new Promise(r=>setTimeout(r,300));
 }
 assert.ok(ready,'isolated server ready: '+serverOutput);
 browser=await launchBrowser(chromium,{headless:true,args:browserArgs},{prefer:'chromium'});
 for(const role of ['ADMIN','SUPER_ADMIN']) for(const viewport of [{width:1440,height:1050},{width:390,height:844}]) {
  const context=await browser.newContext({viewport});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // API calls run inside the page, so they use the browser's host mapping
  // and its session cookie; Node cannot resolve the made-up host name.
  const api=(method,url,data)=>page.evaluate(async([method,url,data])=>{
   const res=await fetch(url,{method,headers:data?{'content-type':'application/json'}:undefined,body:data?JSON.stringify(data):undefined});
   return {status:res.status,body:await res.json().catch(()=>null)};
  },[method,url,data]);
  await page.goto(base+'/login');
  assert.equal((await api('POST','/api/login',{username:role==='ADMIN'?'admin.kelurahan':'admin',password})).status,200);
  let boot=(await api('GET','/api/bootstrap')).body;
  if(role==='SUPER_ADMIN') {
   assert.equal((await api('POST','/api/scope',{village_id:boot.villages.find(v=>v.name==='Sukamaju').id})).status,200);
   boot=(await api('GET','/api/bootstrap')).body;
  }
  const type=boot.types.find(t=>t.slug==='domisili');
  await page.goto(base+(role==='ADMIN'?'/app/kelurahan':'/app/jenis-surat'));
  await page.getByLabel('Jenis surat persyaratan').selectOption(type.id);
  const runtime=await page.evaluate(()=>({secure:window.isSecureContext,randomUUID:typeof crypto.randomUUID,getRandomValues:typeof crypto.getRandomValues}));
  assert.equal(runtime.secure,false,'must exercise non-secure HTTP, not localhost');
  const labels=page.locator('input[aria-label^="Label persyaratan "]');
  const initial=await labels.count();
  await page.getByRole('button',{name:'Tambah Persyaratan',exact:true}).click();
  try {await labels.nth(initial).waitFor({timeout:3000});}catch{throw new Error(`Add failed: ${JSON.stringify({role,viewport,runtime,errors})}`);}
  await labels.nth(initial).fill('Persyaratan HTTP '+role+' '+viewport.width);
  await page.getByRole('button',{name:'Simpan Persyaratan',exact:true}).click();
  await page.getByText('Persyaratan disimpan.',{exact:true}).waitFor();
  const saved=(await api('GET','/api/bootstrap')).body.types.find(t=>t.id===type.id).requirements;
  const added=saved.at(-1);assert.ok(added.id);assert.equal(added.label,'Persyaratan HTTP '+role+' '+viewport.width);
  await page.reload();await page.getByLabel('Jenis surat persyaratan').selectOption(type.id);
  await labels.nth(initial).fill('Label diubah');
  await page.getByRole('button',{name:'Tambah Persyaratan',exact:true}).click();
  await labels.nth(initial+1).fill('Sementara');
  await page.getByRole('button',{name:`Hapus persyaratan ${initial+2}`,exact:true}).click();
  assert.equal(await labels.count(),initial+1);
  await page.getByRole('button',{name:'Simpan Persyaratan',exact:true}).click();await page.getByText('Persyaratan disimpan.',{exact:true}).waitFor();
  await page.reload();await page.getByLabel('Jenis surat persyaratan').selectOption(type.id);await labels.nth(initial).waitFor();
  assert.equal(await labels.nth(initial).inputValue(),'Label diubah');
  const reloaded=(await api('GET','/api/bootstrap')).body.types.find(t=>t.id===type.id).requirements;
  assert.equal(reloaded.at(-1).id,added.id,'editing preserves ID');assert.equal(reloaded.length,initial+1);assert.deepEqual(errors,[]);
  report.cases.push({role,viewport,runtime,checks:['add','edit','remove','save','reload','stable ID'],pageErrors:errors});
  await context.close();
 }
 report.passed=true;console.log(JSON.stringify(report,null,2));
} catch(e) {report.error=e.message;throw e;}
finally {
 await fs.mkdir('reference/verification',{recursive:true});await fs.writeFile('reference/verification/requirements-editor-browser.json',JSON.stringify(report,null,2));
 await browser?.close();server.kill();if(server.exitCode===null)await new Promise(r=>server.once('exit',r));await fs.rm(root,{recursive:true,force:true});
}
