import {requireChatGPTUser} from "../../chatgpt-auth";
import {isOwner} from "./owner";
import Desk from "./desk";
export const dynamic="force-dynamic";
export const metadata={title:"Session requests · Floviate",robots:{index:false,follow:false}};
export default async function Manage(){
  const user=await requireChatGPTUser("/sessions/manage");
  if(!isOwner(user))return <main style={{padding:"10vw"}}><h2>Private booking desk</h2><p>Use the Floviate owner account to see requests.</p><a className="textlink" href="/sessions">Return to sessions</a></main>;
  return <Desk/>;
}
