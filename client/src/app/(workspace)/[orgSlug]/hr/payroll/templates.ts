export const defaults=[
 ["Engineering – L3 & Above","Senior engineering salary structure","Basic,HRA,Allowance,Bonus,PF,ESI,Gratuity,Medical,Travel,LTA,Insurance,TDS"],
 ["Engineering – L1 & L2","Junior & mid-level engineering structure","Basic,HRA,Conveyance,PF,ESI,Allowance,Bonus,Medical,Gratuity,TDS"],
 ["Design & Product","Design, Product & UX roles","Basic,HRA,LTA,Bonus,PF,ESI,Allowance,Insurance,TDS"],
 ["Sales & Marketing","Sales, Growth & Marketing team","Basic,HRA,Performance Incentive,PF,ESI,Travel,Bonus,Allowance,Insurance,Gratuity,TDS"],
 ["Operations & Support","Operations, HR, Admin & Support","Basic,HRA,Conveyance,PF,ESI,Allowance,Bonus,TDS"],
 ["Contract / Consultant","Fixed CTC structure for contract roles","Fixed Pay,Allowance,Reimbursement,Bonus,TDS"]
].map(([name,description,list],i)=>({id:"template-"+i,name,description,components:list.split(","),active:i!==5,employees:[] as string[]}));
