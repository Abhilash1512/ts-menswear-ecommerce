
const express = require("express");

const router = express.Router();
const db = require("../database");
const {createHash} = require("node:crypto");
const local = req => process.env.NODE_ENV !== "production" &&
    ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress) &&
    !Object.keys(req.headers).some(k => /^(cf-|x-forwarded-|forwarded$|via$)/i.test(k)) &&
    [`127.0.0.1:${process.env.PORT||3001}`, `localhost:${process.env.PORT||3001}`].includes(req.get("host"));
const run = (req, method) => new Promise((resolve,reject)=>req.session[method](e=>e?reject(e):resolve()));

router.post("/phone", async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!local(req) || ![`http://127.0.0.1:${process.env.PORT||3001}`, `http://localhost:${process.env.PORT||3001}`].includes(req.get("origin"))) return res.sendStatus(403);
    try {
        const { user_json_url } = req.body || {};

        if (
            typeof user_json_url !== "string" ||
            user_json_url.length > 2048
        ) {
            return res.status(400).json({
                success: false,
                message: "Verification URL required"
            });
        }

        let url;

        try {
            url = new URL(user_json_url);
        } catch {
            return res.status(400).json({
                success: false,
                message: "Invalid verification URL"
            });
        }

        // Only accept the official Phone.email JSON host.
        if (
            url.protocol !== "https:" ||
            url.hostname !== "user.phone.email" ||
            url.username ||
            url.password ||
            url.port ||
            url.search ||
            url.hash ||
            !/^\/user_[a-zA-Z0-9_-]+\.json$/.test(url.pathname)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid Phone.email URL"
            });
        }

        const response = await fetch(url.href, {
            redirect: "error",
            signal: AbortSignal.timeout(10000),
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Provider verification failed");
        }

        const data = await response.json();

        const countryCode = String(
            data.user_country_code || ""
        ).replace(/\D/g, "");

        const phoneNumber = String(
            data.user_phone_number || ""
        ).replace(/\D/g, "");

        if (
            !countryCode ||
            !phoneNumber ||
            !/^[1-9]\d{7,14}$/.test(
                countryCode + phoneNumber
            )
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid phone details"
            });
        }

        // Development only: provider expiry and audience are not established.
        const phone = "+" + countryCode + phoneNumber;
        const name = [data.user_first_name, data.user_last_name].filter(v=>typeof v==="string").join(" ").trim().slice(0,150) || "Phone customer";
        const receipt_hash = createHash("sha256").update(url.href).digest("hex");
        const receipt = await db.from("phone_login_receipts").insert({receipt_hash});
        if (receipt.error) {
            if(receipt.error.code === "23505") return res.status(409).json({success:false,message:"Verification already used. Start a new OTP verification."});
            throw receipt.error;
        }
        const identity = await db.from("customer_identities").upsert({provider:"phone",provider_user_id:phone,phone,name,last_login_at:new Date().toISOString()},{onConflict:"provider,provider_user_id"}).select("id,name,phone").single();
        if(identity.error) throw identity.error;
        await run(req,"regenerate");
        req.session.customer = {id:identity.data.id,uid:phone,provider:"phone",expires:Date.now()+86400000};
        await run(req,"save");
        return res.json({success:true,loginEnabled:true,user:{uid:phone,name:identity.data.name,phone,provider:"phone"}});

    } catch (error) {
        console.error("PHONE LOGIN ERROR:", {
    name: error.name,
    code: error.code,
    message: error.message,
    details: error.details,
    cause: error.cause?.code
});

        return res.status(502).json({
            success: false,
            message: "Unable to verify phone"
        });
    }
});

router.localPhoneRequest = local;
module.exports = router;
