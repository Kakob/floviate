import {eq} from "drizzle-orm";
import {z} from "zod";
import {getDb} from "../../../../db";
import {sessions} from "../../../../db/schema";
import {liveLink} from "../../../sessions/rules";
import {fail,reply,jsonBody} from "../shared";

const schema=z.object({invitation:z.string().uuid()}).strict();
const missing=()=>fail(404,"This invitation is unavailable. Reply to your invitation email for help.");
// Access requires a server-generated private invitation. Only the time,
// payment status and active Stripe link are returned. No customer identity.
export async function POST(request:Request){
  const body=await jsonBody(request);
  if(body instanceof Response)return body;
  const result=schema.safeParse(body);
  if(!result.success)return missing();
  try{
    const row=await getDb().select({
      status:sessions.status,preferred:sessions.preferred,paymentUrl:sessions.paymentUrl
    }).from(sessions).where(eq(sessions.invitation,result.data.invitation)).get();
    if(!row)return missing();
    if(row.status==="paid")return reply({status:row.status,preferred:row.preferred});
    if(row.status!=="offered"||row.preferred<=Date.now()||!liveLink.safeParse(row.paymentUrl).success)return missing();
    return reply(row);
  }catch{return fail(503,"Can't check this invitation right now. Try again shortly.");}
}
