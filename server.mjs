import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { run } from './agent.mjs'
import { examples } from './cases.mjs'
import { evaluate } from './evaluate.mjs'

const host='127.0.0.1', port=8794
const assets = new Map([['/',['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/style.css',['style.css','text/css']]])
const valid = (s,limit)=>typeof s==='string' && s.trim() && s.length<=limit
createServer(async (req,res)=>{
  const send = (data,status=200,type='application/json')=>{
    res.writeHead(status, {'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"})
    res.end(Buffer.isBuffer(data) ? data : JSON.stringify(data))
  }
  try {
    if (req.headers.host!==host+':'+port) return send({error:'Invalid host'},403)
    if (req.method==='GET') {
      if (assets.has(req.url)) {
        const [file,type]=assets.get(req.url)
        return send(await readFile(new URL(file,import.meta.url)),200,type)
      }
      if (req.url==='/examples') return send(examples)
    }
    if (req.method==='POST' && req.headers['content-type']==='application/json') {
      if (req.headers.origin && req.headers.origin!=='http://'+req.headers.host) return send({error:'Invalid origin'},403)
      const chunks=[]
      let bytes=0
      for await (const chunk of req) {
        if ((bytes+=chunk.length)>12000) return send({error:'Too long'},413)
        chunks.push(chunk)
      }
      const {scenario,question,quotes,useModel}=JSON.parse(Buffer.concat(chunks))
      if (req.url==='/evals') return send(await evaluate())
      if (req.url==='/run' && Object.hasOwn(examples,scenario) && valid(question,250)) {
        let {docs}=examples[scenario]
        if (scenario==='custom') {
          if (!Array.isArray(quotes) || quotes.length<1 || quotes.length>4 || !quotes.every(s=>valid(s,500))) return send({error:'Supply one to four short excerpts.'},400)
          docs=quotes.map((quote,i)=>({quote,name:'Pasted excerpt '+(i+1)}))
        }
        return send(await run({docs,question},useModel!==false))
      }
    }
    send({error:'Unknown request'},400)
  } catch { send({error:'The request could not be verified.'},400) }
}).listen(port,host,()=>console.log('Deadline Lens · http://'+host+':'+port+'/'))

