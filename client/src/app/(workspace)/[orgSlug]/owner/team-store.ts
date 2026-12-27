import { readResource, saveResource, subscribe } from "@/lib/workspace-state";
import { getWorkspace, workspaceAction } from "@/lib/workspace-state";
import { api } from "@/lib/api";

﻿export type TeamStatus="Active"|"Pending"|"Suspended";
export type TeamActivity={text:string;when:string};
export type TeamMember={id:string;name:string;email:string;role:string;roleId?:string;department:string;lastActive:string;status:TeamStatus;title?:string;scope?:string;permissions?:string[];expiry?:string;invitedAt?:string;welcomeMessage?:string;phone?:string;employeeId?:string;joinedDate?:string;securityMfa?:boolean;activities?:TeamActivity[];expensesReviewed?:number;expensesApproved?:number;invoicesManaged?:number;invoiceTotal?:number;activeTasks?:number;resetRequestedAt?:string};
export const teamStorageKey="founder-os-owner-team";
export const initialTeam:TeamMember[]=[
{id:"MEM-1001",name:"Aarav Sharma",email:"aarav@technova.in",role:"Owner",department:"Executive",lastActive:"Online now",status:"Active",title:"Founder",phone:"+91 98201 44510",employeeId:"EMP-001",joinedDate:"Jan 10, 2023",securityMfa:true,scope:"All Organization Records"},
{id:"MEM-1002",name:"Priya Nair",email:"priya@technova.in",role:"Finance Admin",department:"Finance & Ops",lastActive:"12 mins ago",status:"Active",title:"Senior Finance Manager",phone:"+91 98204 71290",employeeId:"EMP-002",joinedDate:"Mar 15, 2023",securityMfa:true,expensesReviewed:28,expensesApproved:485000,invoicesManaged:19,invoiceTotal:850000,scope:"All Organization Records",activities:[{text:"Approved expense #EXP-2084 (₹85,000)",when:"12 mins ago"},{text:"Recorded payment for Invoice #INV-1042",when:"3 hours ago"},{text:"Exported Monthly GST Summary CSV",when:"Yesterday"}]},
{id:"MEM-1003",name:"Rohan Verma",email:"rohan@technova.in",role:"Accountant",department:"Accounting",lastActive:"2 hours ago",status:"Active",title:"Accountant",employeeId:"EMP-003",joinedDate:"Jun 02, 2023",securityMfa:true},
{id:"MEM-1004",name:"Sneha Kulkarni",email:"sneha@technova.in",role:"Member",department:"Operations",lastActive:"1 day ago",status:"Active",title:"Operations Associate",employeeId:"EMP-004",joinedDate:"Aug 20, 2023",securityMfa:false},
{id:"INV-1005",name:"Vikram Desai",email:"vikram@technova.in",role:"Finance Viewer",department:"Advisory / CA",lastActive:"Invited 2d ago",status:"Pending"},
{id:"INV-1006",name:"Ananya Iyer",email:"ananya@technova.in",role:"Member",department:"Growth",lastActive:"Invited 4d ago",status:"Pending"}];
const empty: TeamMember[] = [];
export function readTeam(_fallback?: TeamMember[]) {
  return readResource(teamStorageKey, empty);
}
export const subscribeToTeam = subscribe;
export function saveTeam(members: TeamMember[]) {
  return saveResource(teamStorageKey, members);
}

export function resendInvitation(member: TeamMember) {
  const workspace = getWorkspace();
  return workspace && workspaceAction(() => api(`/workspaces/${workspace.slug}/team/${encodeURIComponent(member.id)}/resend`, "POST"));
}
