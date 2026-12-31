export function reply(body:unknown,status=200){
  return Response.json(body,{status,headers:{
    "Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex",
    "Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"
  }});
}
export const fail=(status:number,error:string)=>reply({error},status);
export async function jsonBody(request:Request){
  const source=request.headers.get("sec-fetch-site");
  const origin=request.headers.get("origin");
  if((source && source!=="same-origin") || (origin && origin!==new URL(request.url).origin))
    return fail(403,"Open this form directly on Floviate.");
  if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")
    return fail(415,"Please use the Floviate form.");
  const stream=request.body?.getReader();
  if(!stream)return fail(400,"Missing details.");
  try{
    let length=0,raw="";
    const decoder=new TextDecoder("utf-8",{fatal:true});
    for(;;){
      const {done,value}=await stream.read();
      if(done)break;
      length+=value.byteLength;
      if(length>4096){await stream.cancel();return fail(413,"Please shorten the details.");}
      raw+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(raw+decoder.decode()) as unknown;
  }catch{return fail(400,"We couldn’t read the details. Try again.");}
}
