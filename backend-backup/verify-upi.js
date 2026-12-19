require("dotenv").config();
const db=require("./database");
const readline=require("node:readline/promises");
(async()=>{
 const [number,reference]=process.argv.slice(2);
 if(!/^\d+$/.test(number||"")||!/^\d{12}$/.test(reference||""))throw Error("Usage: node verify-upi.js ORDER_NUMBER 12_DIGIT_REFERENCE");
 const {data:o,error}=await db.from("orders").select("id,order_number,total_amount,payment_method,payment_status,order_status").eq("order_number",number).single();
 if(error)throw error;
 if(o.payment_method!=="UPI"||o.payment_status!=="Pending"||o.order_status!=="Pending")throw Error("Not an unpaid UPI order");
 console.log("Order TS-"+number+" | Amount INR "+o.total_amount+" | Reference "+reference);
 const rl=readline.createInterface({input:process.stdin,output:process.stdout});
 const answer=await rl.question("Check actual bank credit, amount, recipient and reference. Type VERIFIED to confirm: ");rl.close();
 if(answer!=="VERIFIED")return;
 const {data,error:e}=await db.from("orders").update({payment_status:"Paid",order_status:"Confirmed",upi_reference:reference,payment_verified_at:new Date().toISOString()}).eq("id",o.id).eq("payment_status","Pending").eq("order_status","Pending").select("id").maybeSingle();
 if(e)throw e;if(!data)throw Error("Order changed; review again");console.log("Payment verified. Backend will attempt WhatsApp confirmation when connected.");
})().catch(e=>{console.error(e.message);process.exitCode=1;});
