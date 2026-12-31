import {sql,desc} from "drizzle-orm";
import {getDb} from "../../../../db";
import {sessions} from "../../../../db/schema";
import {getChatGPTUser} from "../../../chatgpt-auth";
import {isOwner} from "../../../sessions/manage/owner";
import {manageRequest,slotLength} from "../../../sessions/rules";
import {fail,reply,jsonBody} from "../shared";
export const dynamic="force-dynamic";

export async function GET(){
  if(!isOwner(await getChatGPTUser()))return fail(403,"Owner sign-in required.");
  try{
    const items=await getDb().select().from(sessions).orderBy(desc(sessions.createdAt)).all();
    return reply({items});
  }catch{return fail(503,"Couldn’t load session requests. Please try again.");}
}
export async function POST(request:Request){
  if(!isOwner(await getChatGPTUser()))return fail(403,"Owner sign-in required.");
  const raw=await jsonBody(request);
  if(raw instanceof Response)return raw;
  const parsed=manageRequest.safeParse(raw);
  if(!parsed.success)return fail(400,"Check the request and use a live buy.stripe.com link without extra parameters.");
  const data=parsed.data;
  try{
    const db=getDb();
    // Test for overlapping 20-minute holds and reused links in the same
    // statement as the transition. An elapsed request cannot be offered.
    const invitation=crypto.randomUUID();
    const update=data.action==="offer"?sql`
      UPDATE ${sessions} AS target SET status='offered',invitation=${invitation},payment_url=${data.paymentUrl}
      WHERE target.id=${data.id} AND target.status='requested' AND target.preferred_ms>${Date.now()}
      AND NOT EXISTS (SELECT 1 FROM ${sessions} AS other WHERE
        other.payment_url=${data.paymentUrl} OR
        (other.status IN ('offered','paid') AND
        other.preferred_ms>target.preferred_ms-${slotLength} AND other.preferred_ms<target.preferred_ms+${slotLength}))
    `:data.action==="paid"?sql`
      UPDATE ${sessions} SET status='paid' WHERE id=${data.id} AND status='offered' AND payment_url IS NOT NULL
    `:sql`
      UPDATE ${sessions} SET status='closed' WHERE id=${data.id} AND status=${data.expected}
    `;
    const result=await db.run(update);
    if(!result.meta.changes)return fail(409,data.action==="offer"?
      "Check for a past or overlapping time, a link already used, or an updated request. Refresh and try again.":
      "This request has changed. Refresh and check its status.");
    return reply(data.action==="offer"?{ok:true,invitation}:{ok:true});
  }catch{return fail(503,"Couldn’t save that change. Refresh and try again.");}
}
