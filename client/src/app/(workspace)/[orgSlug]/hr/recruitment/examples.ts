const stages=["In Screening","In Interview","Offer Stage","Hired","Rejected"];
const sample=[
 ["Rohit Sharma","rohit.sharma@gmail.com","Frontend Developer",2.5,1,4,"LinkedIn","Today, 11:24 AM"],
 ["Priya Deshmukh","priya.d@outlook.com","UI/UX Designer",3,0,4.5,"Naukri","Today, 10:02 AM"],
 ["Aman Verma","aman.verma@gmail.com","Backend Developer",4,1,4,"Referral","Yesterday, 6:18 PM"],
 ["Sneha Kulkarni","sneha.kulkarni@gmail.com","Product Manager",5.5,2,4.8,"Company Website","Yesterday, 3:47 PM"],
 ["Aditya Patil","aditya.patil@outlook.com","Full Stack Developer",3.2,0,3.5,"LinkedIn","Dec 26, 2:10 PM"],
 ["Neha Joshi","neha.joshi@gmail.com","QA Engineer",2.8,1,4.2,"Indeed","Dec 26, 11:03 AM"],
 ["Karan Borkar","karan.borkar@gmail.com","DevOps Engineer",4.5,4,3,"Naukri","Dec 25, 5:40 PM"],
 ["Riya Thakur","riya.thakur@gmail.com","HR Executive",1.8,0,4,"Referral","Dec 25, 1:22 PM"]
] as const;
export const examples=sample.map(([name,email,role,experience,index,rating,source,at],i)=>({id:String(i),name,email,role,experience,stage:stages[index],rating,source,at,phone:""}));
