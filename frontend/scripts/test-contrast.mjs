// Qualification visuelle locale du build public et de l'écran d'accès administration (PD-04).
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'

const origin = 'http://127.0.0.1:4188'
const dist = resolve('dist')
const wait = ms => new Promise(r => setTimeout(r, ms))
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.ttf': 'font/ttf', '.otf': 'font/otf', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' }
const packs = process.argv.includes('--packs')
const server = createServer(async (req, res) => {
  const path = new URL(req.url, origin).pathname
  if (req.method !== 'GET') return res.writeHead(405).end()
  if(packs && ['/api/v1/public/catalog','/api/v1/catalog/packs'].includes(path)){
    const url = 'http://127.0.0.1:18090/api/v1/catalog'+(path.endsWith('/packs')?'/packs':'')
    const body = await (await fetch(url,{redirect:'error'})).json()
    return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({...body,source:'core',account:{url:'http://127.0.0.1:4187'}}))
  }
  if (path === '/api/v1/admin/config') return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ configured: false }))
  if (path.startsWith('/api/')) return res.writeHead(503, { 'Content-Type': 'application/json' }).end('{"error":{"code":"unavailable"}}')
  const file = resolve(dist, '.' + path)
  let selected = join(dist, 'index.html')
  if (path === '/admin') selected = join(dist, 'admin.html')
  else if (file.startsWith(dist + sep)) {
    if (extname(file) && existsSync(file)) selected = file
    else if (existsSync(file + '.html')) selected = file + '.html'
  }
  res.writeHead(200, { 'Content-Type': mime[extname(selected)] ?? 'application/octet-stream' })
  res.end(readFileSync(selected))
})
await new Promise(r => server.listen(4188, '127.0.0.1', r))
const chromePath = process.env.PDS_E2E_CHROME || join(process.env.ProgramFiles || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe')
const chrome = spawn(chromePath, ['--headless=new', '--remote-debugging-port=9348', '--no-first-run', '--disable-gpu', '--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'pdv-contrast-'))}`, '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore', windowsHide: true })
let ws
try {
  for (let i=0; i<80 && !ws; i++) {
    await wait(250)
    try { const tab = (await (await fetch('http://127.0.0.1:9348/json')).json()).find(x => x.type === 'page'); if (tab) ws = new WebSocket(tab.webSocketDebuggerUrl) } catch {}
  }
  assert.ok(ws)
  if (ws.readyState !== WebSocket.OPEN) await new Promise(r => ws.addEventListener('open', r, { once: true }))
  let id = 0
  const pending = new Map(), errors = []
  ws.addEventListener('message', e => {
    const m=JSON.parse(String(e.data))
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id) }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text)
  })
  const send = (method, params = {}) => new Promise(r => { const n=++id; pending.set(n,r); ws.send(JSON.stringify({ id:n,method,params })) })
  const evaluate = async expression => (await send('Runtime.evaluate', {expression,returnByValue:true,awaitPromise:true})).result?.value
  const until = async predicate => { for (let i=0;i<100;i++) { if (await predicate()) return; await wait(80) } throw new Error('Element not rendered') }
  const contrast = async selector => evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null;
    const rgb = value => value.match(/[\\d.]+/g).slice(0,3).map(Number);
    const lum = value => rgb(value).map(c => c/255).map(c => c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4).reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);
    let node=el, bg; while(node) {bg=getComputedStyle(node).backgroundColor;if(bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent')break;node=node.parentElement}
    const fg=getComputedStyle(el).color, a=lum(fg), b=lum(bg||'rgb(255,255,255)');
    return { ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05), color:fg, background:bg, font:getComputedStyle(el).fontSize }
  })()`)
  const screenshot = async file => {
    if (!process.env.PDS_E2E_OUT) return
    mkdirSync(process.env.PDS_E2E_OUT, { recursive: true })
    writeFileSync(join(process.env.PDS_E2E_OUT,file), Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'))
  }
  await send('Runtime.enable'); await send('Page.enable')
  await send('Page.navigate', {url:origin+'/admin'})
  await until(() => evaluate("!!document.querySelector('.a-brand small')"))
  const admin = await contrast('.a-brand small')
  assert.ok(admin.ratio >= 4.5, JSON.stringify(admin))
  console.log('PASS admin label', JSON.stringify(admin))
  await screenshot('vitrine-admin-contraste.png')
  await send('Page.navigate', {url:origin+'/formations'})
  await until(() => evaluate("!!document.querySelector('.preview-top small')"))
  const preview = await contrast('.preview-top small')
  assert.ok(preview.ratio >= 4.5, JSON.stringify(preview))
  assert.equal(preview.font, '10px')
  console.log('PASS preview label', JSON.stringify(preview))
  await screenshot('vitrine-formations-contraste.png')
  for (const width of [768,375]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<500})
    await wait(200)
    assert.ok(await evaluate(`document.documentElement.scrollWidth <= ${width}`), 'overflow '+width)
    console.log('PASS viewport',width)
  }
  await screenshot('vitrine-formations-mobile.png')
  if(packs){
    await send('Page.navigate',{url:origin+'/logiciels'})
    await until(()=>evaluate("document.body.innerText.includes('Duo local')"))
    assert.ok(await evaluate("!!document.querySelector('a[href=\"http://127.0.0.1:4187/packs?pack=duolab\"]')"))
    await evaluate("document.querySelector('a[href*=\"/packs?pack=\"]').closest('article').scrollIntoView({block:'center'})")
    await wait(500)
    assert.ok(await evaluate("document.documentElement.scrollWidth <= 375"))
    await screenshot('vitrine-packs.png')
    console.log('PASS catalogue Core local et lien Account')
  }
  assert.deepEqual(errors,[])
} finally {
  ws?.close()
  chrome.kill()
  server.closeAllConnections()
  server.close()
}
