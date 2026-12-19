require("dotenv").config();

const express = require("express");
const {
    startWhatsApp,
    sendWhatsApp,
    isReady
} = require("./whatsapp");

const app = express();
app.use(express.static(
    require("path").join(__dirname, "../frontend")
));

app.get("/", (req, res) => {
    res.sendFile(
        require("path").join(__dirname, "../frontend/index.html")
    );
});
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const catalog = new Map(require("./catalog.json").map(p => [p.id,p]));
const dataDir = path.join(__dirname,"private-orders");
fs.mkdirSync(dataDir,{recursive:true});
app.use(express.json({limit:"32kb"}));
app.use(express.static(path.join(__dirname,"../frontend")));

function clean(value,max){
    if(typeof value !== "string" || value.length > max || /[\r\n]/.test(value)) throw new Error("Invalid order details");
    return value.trim();
}
app.post("/api/orders", (req,res) => {
    // Local demo only: reject cross-origin browser requests.
    const origin = req.get("origin");
    if(origin && origin !== `http://127.0.0.1:${PORT}` && origin !== `http://localhost:${PORT}`) return res.status(403).json({success:false,message:"Origin not allowed"});
    let order, file;
    try {
        const b = req.body;
        if(!/^[a-f0-9-]{36}$/i.test(b.requestId || "")) throw new Error("Invalid request ID");
        const c = b.cust;
        const cust = {name:clean(c.name,100),email:clean(c.email,150),phone:clean(c.phone,15),addr:clean(c.addr,300),city:clean(c.city,100),state:clean(c.state,100),pin:clean(c.pin,6)};
        if(cust.name.length<2 || !/^[6-9]\d{9}$/.test(cust.phone) || !/^[1-9]\d{5}$/.test(cust.pin) || !cust.addr || !cust.city || !cust.state || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cust.email)) throw new Error("Invalid customer details");
        if(!Array.isArray(b.items) || !b.items.length || b.items.length>50) throw new Error("Invalid cart");
        const items = b.items.map(i=>{
            const p=catalog.get(i.id);
            if(!p || !Number.isInteger(i.qty) || i.qty<1 || i.qty>20) throw new Error("Unknown product or invalid quantity");
            return {...p,qty:i.qty,size:clean(i.size,60),colour:clean(i.colour,60)};
        });
        const sub=items.reduce((n,i)=>n+i.price*i.qty,0), ship=sub>=2999?0:99;
        if(b.total!==sub+ship) throw new Error("Catalog price mismatch; contact store admin");
        file=path.join(dataDir,b.requestId.toLowerCase()+".json");
        if(fs.existsSync(file)){
            const old=JSON.parse(fs.readFileSync(file,"utf8"));
            if(JSON.stringify([old.cust,old.items])!==JSON.stringify([cust,items])) return res.status(409).json({success:false,message:"Request ID already used"});
            return res.json({success:true,id:old.id,notification:old.notification});
        }
        order={id:"TS-"+crypto.randomUUID().slice(0,12).toUpperCase(),t:Date.now(),cust,items,sub,ship,total:sub+ship,method:"cod",status:"cod",notification:"pending"};
    } catch(e){return res.status(400).json({success:false,message:e.message});}
    try {fs.writeFileSync(file,JSON.stringify(order,null,2),{flag:"wx"});}
    catch(e){return res.status(500).json({success:false,message:"Unable to save order"});}
    res.status(201).json({success:true,id:order.id,notification:"pending"});
    const message=["TS Menswear - NEW COD ORDER", "Order: "+order.id,"Customer: "+order.cust.name,"Phone: "+order.cust.phone,...order.items.map(i=>`${i.name} | Size: ${i.size||"N/A"} | Colour: ${i.colour||"N/A"} | Qty: ${i.qty} | Rs.${i.price*i.qty}`),"Shipping: Rs."+order.ship,"Total: Rs."+order.total,"Payment: Cash on delivery"].join("\n");
    (async()=>{
        try {await sendWhatsApp(process.env.ADMIN_PHONE,message);order.notification="submitted";}
        catch(e){order.notification="unconfirmed";console.error("Order notification unconfirmed:",order.id,e.message);}
        try {fs.writeFileSync(file,JSON.stringify(order,null,2));} catch(e){console.error("Could not save notification status",order.id);}
    })();
});

const PORT = process.env.PORT || 3001;

app.get("/health", (req, res) => {
    res.json({
        server: "Running",
        ready: isReady()
    });
});

app.post("/test", async (req, res) => {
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