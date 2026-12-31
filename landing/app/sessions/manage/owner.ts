import {env} from "cloudflare:workers";
import type { ChatGPTUser } from "../../chatgpt-auth";
export function isOwner(user:ChatGPTUser|null) {
  const owner=(env as Cloudflare.Env & { SESSION_OWNER_EMAIL?:string }).SESSION_OWNER_EMAIL?.trim().toLowerCase();
  return !!owner && !!user?.userId && user.email.trim().toLowerCase()===owner;
}
