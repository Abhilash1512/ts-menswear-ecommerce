require("dotenv").config();

const express = require("express");
const {
    startWhatsApp,
    sendWhatsApp,
    isReady
} = require("./whatsapp");

const app = express();
app.set("trust proxy", "loopback");
const adminRoutes = require("./routes/admin");

app.use("/api/admin", adminRoutes);

app.get("/admin", (req, res) => {

    if (
        req.get("cf-connecting-ip") ||
        req.get("x-forwarded-host") ||
        !["127.0.0.1", "localhost"].includes(req.hostname)
    ) {
        return res.sendStatus(403);
    }

    res.set("Cache-Control", "no-store");

    res.sendFile(
        require("node:path").join(
            __dirname,
            "admin",
            "index.html"
        )
    );
});
const productRoutes = require("./routes/products");

app.use("/api/products", productRoutes);
app.use(express.static(
    require("path").join(__dirname, "../frontend")
));

app.get("/", (req, res) => {
    res.sendFile(
        require("path").join(__dirname, "../frontend/index.html")
    );
});

const supabase = require("./database");

app.use(express.json({limit:"32kb"}));

// Customer authentication
app.use("/api/auth", require("./session"));
const customerAuthRoutes = require("./routes/customer-auth");
app.use("/api/auth", customerAuthRoutes);
const phoneAuthRoutes = require("./routes/phone-auth");
app.use("/api/auth", phoneAuthRoutes);

app.use((req,res,next)=>{
    res.set("X-Content-Type-Options","nosniff");
    next();
});

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
app.post("/api/orders", async (req,res) => {
 const origin=req.get("origin");
 if(req.get("cf-connecting-ip") || req.get("x-forwarded-host") || !origin)return res.sendStatus(403);
 if(origin && ![`http://127.0.0.1:${PORT}`,`http://localhost:${PORT}`].includes(origin)) return res.sendStatus(403);
 const b=req.body||{}, c=b.cust||{};
 const method=b.method||"cod";
 if(!["cod","upi"].includes(method))return res.status(400).json({success:false,message:"Unsupported payment method"});
 const vpa=process.env.UPI_ID||"";
 if(method==="upi" && (!/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(vpa)||b.consent!==true))return res.status(400).json({success:false,message:"UPI requires configured merchant ID and WhatsApp consent"});
 const fields=["name","email","phone","addr","city","state","pin"];
 if(!uuid.test(b.requestId||"") || fields.some(k=>typeof c[k]!=="string" || !c[k].trim() || c[k].length>300 || /[\r\n]/.test(c[k])) || !/^[6-9]\d{9}$/.test(c.phone) || !/^[1-9]\d{5}$/.test(c.pin) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email) || !Number.isFinite(b.total) || !Array.isArray(b.items) || !b.items.length || b.items.length>50 || b.items.some(i=>!i || !uuid.test(i.id||"") || !Number.isInteger(i.qty) || i.qty<1 || i.qty>20 || typeof i.size!=="string" || typeof i.colour!=="string")) return res.status(400).json({success:false,message:"Invalid checkout details"});
 const {data,error}=await supabase.rpc(method==="upi"?"place_upi":"place_cod",{p_request:b.requestId,p_customer:Object.fromEntries(fields.map(k=>[k,c[k]])),p_items:b.items.map(({id,size,colour,qty})=>({id,size,colour,qty})),p_total:b.total,p_consent:b.consent===true});
 if(error){console.error("Checkout error",error.code);return res.status(409).json({success:false,message:error.code==="P0001"?error.message:"Unable to save order"});}
 const payUri=method==="upi"?"upi://pay?"+new URLSearchParams({pa:vpa,pn:"TS Menswear",am:Number(data.total).toFixed(2),cu:"INR",tn:"TS-"+data.number}).toString().replace(/\+/g,"%20"):null;
 res.json({success:true,id:"TS-"+data.number,notification:data.new?"pending":"existing",payUri,upiId:method==="upi"?vpa:null});
 if(!data.new)return;
 const message=[method==="upi"?"TS Menswear - UPI order awaiting payment":"TS Menswear - COD order confirmed","Order: TS-"+data.number,...data.lines.map(i=>`${i.name} | ${i.size} | ${i.colour} | Qty ${i.qty}`),"Total: Rs."+data.total].join("\n")+(payUri?"\nPay to: "+vpa+"\n"+payUri+"\nUse your UPI app if the link is not clickable. Reply with order ID and transaction reference. Payment is pending until verified.":"");
 for(const [type,phone] of [["Admin",process.env.ADMIN_PHONE],...(b.consent===true?[["Customer","91"+c.phone]]:[])]){
 if(!phone)continue;
 try{
 const {data:log,error:le}=await supabase.from("whatsapp_logs").insert({order_id:data.id,recipient_phone:phone,recipient_type:type,message_type:"order_confirmation",message,status:"Pending"}).select("id").single();
 if(le)throw le;
 let status="Submitted";try{await sendWhatsApp(phone,message);}catch(e){status="Unknown";}
 const {error:ue}=await supabase.from("whatsapp_logs").update({status,sent_at:status==="Submitted"?new Date().toISOString():null}).eq("id",log.id);if(ue)throw ue;
 }catch(e){console.error("Notification logging failed",e.code||e.message);}
 }
});

const PORT = process.env.PORT || 3001;

app.get("/health", (req, res) => {
    res.json({
        server: "Running",
        ready: isReady()
    });
});

app.post("/test", async (req, res) => {
    if(process.env.ENABLE_LOCAL_TEST!=="true")return res.sendStatus(403);
    try {
        if (!isReady()) {
            return res.status(503).json({
                success: false,
                message: "WhatsApp is not connected"
            });
        }

     const result = await sendWhatsApp(
    process.env.ADMIN_PHONE,
    "TS Menswear: OpenWA test notification"
);

console.log("Message result:", result);

       res.json({
    success: true,
    message: "WhatsApp submission attempted",
    result: result
});

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

app.listen(PORT, "127.0.0.1", () => {
    console.log(`Server running on http://127.0.0.1:${PORT}`);
    startWhatsApp();
});
let checking=false;
setInterval(async()=>{
 if(checking||!isReady())return;checking=true;
 try{
 const {data:orders,error}=await supabase.from("orders").select("id,order_number,total_amount,customer_phone,whatsapp_consent").eq("payment_method","UPI").eq("payment_status","Paid").not("payment_verified_at","is",null);
 if(error)throw error;
 for(const o of orders){
 const message=`TS Menswear: Payment verified for TS-${o.order_number}. Amount: Rs.${o.total_amount}. Order confirmed.`;
 for(const [type,phone] of [["Admin",process.env.ADMIN_PHONE],...(o.whatsapp_consent?[["Customer","91"+o.customer_phone]]:[])]){
 if(!phone)continue;
 const {data:log,error:le}=await supabase.from("whatsapp_logs").insert({order_id:o.id,recipient_type:type,recipient_phone:phone,message_type:"upi_verified",message,status:"Pending"}).select("id").single();
 if(le){if(le.code!=="23505")console.error("UPI log",le.code);continue;}
 let status="Submitted";try{await sendWhatsApp(phone,message);}catch(e){status="Unknown";}
 await supabase.from("whatsapp_logs").update({status,sent_at:status==="Submitted"?new Date().toISOString():null}).eq("id",log.id);
 }
 }
 }catch(e){console.error("UPI confirmation check",e.code||e.message);}finally{checking=false;}
},15000);
