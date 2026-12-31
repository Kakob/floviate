import {z} from "zod";
export const slotLength = 20 * 60_000;
export const limitDays = 60;
const timeZone = z.string().min(1).max(80).refine(zone=>{
  try { new Intl.DateTimeFormat("en-US",{timeZone:zone}); return true; }
  catch {return false;}
});
export const sessionRequest = z.object({
  id:z.string().uuid(),
  name:z.string().trim().min(1).max(70).regex(/^[^\p{Cc}\p{Cf}\u2028\u2029<>]+$/u),
  email:z.string().trim().email().max(254).toLowerCase(),
  preferred:z.number().int().safe().positive().multipleOf(60_000),
  zone:timeZone,
  website:z.literal(""),
}).strict();
export function inRange(preferred:number,now=Date.now()){
  return preferred>now && preferred<=now+limitDays*86_400_000;
}
// Accept only a bare, live Stripe-hosted Payment Link. No sandbox links,
// redirects, query values, private credentials or lookalike domains.
export const liveLink=z.string().trim().max(200).regex(/^https:\/\/buy\.stripe\.com\/[a-zA-Z0-9]{10,120}$/);
const id=z.string().uuid();
export const manageRequest=z.discriminatedUnion('action',[
  z.object({id,action:z.literal('offer'),paymentUrl:liveLink}).strict(),
  z.object({id,action:z.literal('paid')}).strict(),
  z.object({id,action:z.literal('close'),expected:z.enum(['requested','offered','paid'])}).strict(),
]);
