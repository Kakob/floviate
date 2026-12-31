import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,existsSync,mkdirSync} from 'node:fs';
import {build} from 'esbuild';
import {resolve} from 'node:path';
mkdirSync('work',{recursive:true});
const db=new DatabaseSync(':memory:');
for(const f of readdirSync('drizzle').sort().filter(f=>f.endsWith('.sql')))db.exec(readFileSync('drizzle/'+f,'utf8'));
const owner={userId:'owner',email:'Owner@Example.net'};
globalThis.userid=null;
globalThis.binds={SESSION_OWNER_EMAIL:'owner@example.net', DB:{
 prepare(sql){
  const stmt=db.prepare(sql);
  return {bind(...values){return {
   async run(){return {meta:{changes:stmt.run(...values).changes}}},
   async raw(){stmt.setReturnArrays(true);return stmt.all(...values)},
   async all(){return {results:stmt.all(...values)}}
  }}}
 }
}};
const inviteReady=existsSync('app/api/sessions/invitation/route.ts');
await build({stdin:{contents:"export * as create from './app/api/sessions/route'; export * as manage from './app/api/sessions/manage/route';" + (inviteReady ? "export * as invite from './app/api/sessions/invitation/route';":""),resolveDir:resolve('.')},platform:'node',packages:'external',format:'esm',bundle:true,outfile:'work/booking-bundle.mjs',plugins:[{name:'stub',setup(b){
 b.onResolve({filter:/^(cloudflare:workers|.*chatgpt-auth)$/},args=>({path:args.path,namespace:'mock'}));
 b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:'export const env=globalThis.binds;export const getChatGPTUser=async()=>globalThis.userid;'}));
}}]});
const {create,manage,invite}=await import('../work/booking-bundle.mjs');
let n=0;
function post(handler,body,headers={}){return handler.POST(new Request('https://site.example/api/sessions',{method:'POST',headers:{'content-type':'application/json','origin':'https://site.example',...headers},body:JSON.stringify(body)}));}
async function check(resp,expected,label){
 const r=await resp, data=await r.json();
 assert.equal(r.status,expected,label+' '+JSON.stringify(data));
 assert.match(r.headers.get('cache-control'),/no-store/); n++;return data;
}
const pr=Math.floor(Date.now()/60000+3000)*60000;
const start={name:'Mock',email:'mock@example.net',zone:'America/Chicago',preferred:pr,id:crypto.randomUUID(),website:''};
const other={...start,id:crypto.randomUUID(),preferred:pr+19*60000};
const next={...start,id:crypto.randomUUID(),preferred:pr+20*60000};
const url='https://buy.stripe.com/SyntheticOfflineUrlOne',url2=url+'2';
const offer=(id,paymentUrl)=>post(manage,{action:'offer',id,paymentUrl});
const paid=id=>post(manage,{action:'paid',id});
const close=(id,expected)=>post(manage,{action:'close',id,expected});
const invitation=key=>post(invite,{invitation:key});
for(const r of [{...start,zone:'notARealZone'},{...start,preferred:pr-864000000},{...start,preferred:pr+100*86400000},{...start,email:'not an email'},{...start,website:'trap'},{...start,paymentUrl:url}])await check(post(create,r),400,'invalid request');
await check(post(create,start,{origin:'https://unrelated.example'}),403,'disallowed origin');
await check(post(create,start,{'content-type':'text/plain'}),415,'wrong content type');
await check(post(create,{...start,name:'y'.repeat(5000)}),413,'too large');
for(const r of [start,start,other,next])assert.deepEqual(await check(post(create,r),200,'booking and retry'),{ok:true});
assert.equal(db.prepare('select count(*) as n from session_requests').get().n,3);
await check(post(create,{...start,name:'second'}),429,'no overwrite');
for(const user of [null,{userId:'guest',email:'guest@example.net'},{email:owner.email}]){
 globalThis.userid=user;
 await check(manage.GET(),403,'list locked');
 await check(offer(start.id,url),403,'offer locked');
 await check(paid(start.id),403,'paid locked');
}
globalThis.userid=owner;
const old=globalThis.binds.SESSION_OWNER_EMAIL;delete globalThis.binds.SESSION_OWNER_EMAIL;
await check(manage.GET(),403,'missing env fails closed');globalThis.binds.SESSION_OWNER_EMAIL=old;
assert.equal((await check(manage.GET(),200,'owner list')).items.length,3);
for(const invalid of ['https://buy.stripe.com/test_mode123456','https://buy.stripe.com.evil.example/testPay1234','http://buy.stripe.com/SyntheticOfflineUrlOne',url+'?redirect=1',url+'#tag',url+'@evil.example',url+'/path','suspicious']) await check(offer(start.id,invalid),400,'invalid url');
await check(paid(start.id),409,'no paid without hold');
const [one,two]=await Promise.all([offer(start.id,url),offer(other.id,url2)]);
const receipt=await check(one,200,'first hold');
await check(two,409,'overlap');
assert.notEqual(receipt.invitation,start.id);
await check(offer(next.id,url),409,'single use');
const second=await check(offer(next.id,url2),200,'back to back');
await check(close(start.id,'requested'),409,'stale close');
if(inviteReady){
 globalThis.userid=null;
 await check(invitation(crypto.randomUUID()),404,'bogus invitation');
 await check(invitation(start.id),404,'request id distinct');
 const details=await check(invitation(receipt.invitation),200,'guest access');
 assert.equal(details.paymentUrl,url);assert.equal(details.status,'offered');
 for(const key of ['name','email','id','invitation'])assert(!Object.hasOwn(details,key));
 globalThis.userid=owner;
}
await check(paid(start.id),200,'paid');
await check(paid(start.id),409,'duplicate paid');
await check(close(start.id,'offered'),409,'cannot close paid from stale status');
await check(offer(other.id,url2+'3'),409,'paid keeps hold');
if(inviteReady){
 const result=await check(invitation(receipt.invitation),200,'paid status');
 assert.equal(result.status,'paid');assert(!result.paymentUrl);
 db.prepare('update session_requests set preferred_ms=1 where id=?').run(next.id);
 await check(invitation(second.invitation),404,'elapsed');
}
await check(close(next.id,'offered'),200,'cancelled');
await check(close(start.id,'paid'),200,'closed');
if(inviteReady)await check(invitation(receipt.invitation),404,'closed invitation');
await check(offer(other.id,url),409,'cannot reuse after closing');
await check(offer(other.id,url2+'3'),200,'released slot');
console.log(n+' handler responses and private cache headers passed, invitations tested='+inviteReady);
db.close();
