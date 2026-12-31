import { sql } from "drizzle-orm";
import {getDb} from "../../../db";
import {sessions} from "../../../db/schema";
import {sessionRequest,inRange,limitDays} from "../../sessions/rules";
import {fail,reply,jsonBody} from "./shared";

export async function POST(request:Request){
  const raw=await jsonBody(request);
  if(raw instanceof Response)return raw;
  const data=sessionRequest.safeParse(raw);
  if(!data.success)return fail(400,"Check your first name, email and preferred time.");
  const {id,name,email,preferred,zone}=data.data;
  if(!inRange(preferred))return fail(400,`Choose a future time within the next ${limitDays} days.`);
  try{
    const db=getDb();
    // Multiple people can request a time. Only one can get a payment offer.
    const result=await db.run(sql`
      INSERT INTO ${sessions} (id,name,email,preferred_ms,zone)
      SELECT ${id},${name},${email},${preferred},${zone}
      WHERE (SELECT count(*) FROM ${sessions} WHERE created_at>=datetime('now','-1 minute'))<20
        AND (SELECT count(*) FROM ${sessions} WHERE created_at>=datetime('now','-1 day'))<300
        AND (SELECT count(*) FROM ${sessions} WHERE created_at>=datetime('now','-1 day') AND email=${email})<5
      ON CONFLICT(id) DO NOTHING
    `);
    if(!result.meta.changes){
      const retry=await db.get(sql`SELECT 1 FROM ${sessions} WHERE id=${id} AND name=${name} AND email=${email}
        AND preferred_ms=${preferred} AND zone=${zone}`);
      if(!retry)return fail(429,"We can’t take another request right now. Please try again later.");
    }
    return reply({ok:true});
  }catch{return fail(503,"We couldn’t save your request. Please try again.");}
}
