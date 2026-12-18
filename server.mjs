import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {randomBytes} from 'node:crypto'
if(!fs.existsSync('accesos.local.json'))fs.writeFileSync('accesos.local.json',JSON.stringify(Object.fromEntries(['admin','organizador','secret'].map(k=>[k,randomBytes(24).toString('base64url')])),null,2))
process.env.LOCAL_CLUB='1'
const {default:api}=await import('./api/club.mjs')
http.createServer((req,res)=>{
 const url=req.url.split('?')[0]
 if(url==='/api/club')return api(req,res)
 const file=path.resolve('dist',url==='/'?'index.html':'.'+url)
 if(!file.startsWith(path.resolve('dist')+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.woff2':'font/woff2','.jpg':'image/jpeg','.png':'image/png'})[path.extname(file)]||'application/octet-stream')
 fs.createReadStream(file).pipe(res)
}).listen(4180,'127.0.0.1',()=>console.log('http://127.0.0.1:4180'))
