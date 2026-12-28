import {useHr,panel,control} from "../hr-shell";
import {primary} from "../attendance/attendance-utils";
export const types=["Sick Leave","Casual Leave","Earned Leave","Maternity Leave","Annual Leave","Paid Leave","Work From Home","Unpaid Leave","Other"];
export function LeaveForm({day,busy,onSave,onCancel}:{day:string;busy:boolean;onSave:(change:object)=>Promise<void>;onCancel:()=>void}){
  const {data}=useHr();
  return <form className={panel+" grid gap-3 p-5 sm:grid-cols-2"} action={form=>onSave({action:"leaveRequest",...Object.fromEntries(form)})}>
      <label>Employee<select className={control+" block w-full"} name="employee" required><option value="">Select employee</option>{data.members.filter(m=>m.status==="Active").map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      <label>Leave Type<select className={control+" block w-full"} name="leaveType">{data.leaveTypes.filter(t=>t.active).map(t=>t.name).map(t=><option key={t}>{t}</option>)}</select></label>
      {["start","end"].map(key=><label key={key} className="capitalize">{key} Date<input type="date" name={key} required defaultValue={day} className={control+" block w-full"}/></label>)}
      <textarea name="detail" required maxLength={200} placeholder="Reason" className={control+" sm:col-span-2"}/>
      <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" className={control} onClick={onCancel}>Cancel</button><button disabled={busy} className={primary}>Create Leave Request</button></div>
    </form>;
}