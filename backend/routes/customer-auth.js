const router = require("express").Router();
const { auth } = require("../firebase");
const db = require("../database");

// Allowed website origins
const origin = (req, res, next) => {
    const p = process.env.PORT || 3001;

    const allowedOrigins = [
        `http://127.0.0.1:${p}`,
        `http://localhost:${p}`,
        "https://tsmenwear.netlify.app"
    ];

    if (!allowedOrigins.includes(req.get("origin"))) {
        return res.sendStatus(403);
    }

    next();
};

const run = (req, method) =>
    new Promise((resolve, reject) =>
        req.session[method](e =>
            e ? reject(e) : resolve()
        )
    );

router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});

// Google Sign-In
router.post("/google", origin, async (req, res) => {
    try {
        const token = req.body?.idToken;

        if (
            typeof token !== "string" ||
            token.length > 20000
        ) {
            return res.sendStatus(400);
        }

        let u;

        try {
            u = await auth.verifyIdToken(token, true);
        } catch {
            return res.sendStatus(401);
        }

        if (
            u.firebase?.sign_in_provider !== "google.com" ||
            !u.email_verified ||
            !u.email ||
            !u.auth_time ||
            Math.floor(Date.now() / 1000) - u.auth_time > 300
        ) {
            return res.sendStatus(401);
        }

        const { data, error } = await db
            .from("customer_identities")
            .upsert({
                provider: "google",
                provider_user_id: u.uid,
                name: u.name || "",
                email: u.email,
                last_login_at: new Date().toISOString()
            }, {
                onConflict: "provider,provider_user_id"
            })
            .select("id,name,email")
            .single();

        if (error) throw error;

        await run(req, "regenerate");

        req.session.customer = {
            id: data.id,
            uid: u.uid,
            provider: "google",
            authTime: u.auth_time,
            expires: Date.now() + 86400000
        };

        await run(req, "save");

        res.json({
            success: true,
            user: {
                uid: u.uid,
                name: data.name,
                email: data.email,
                provider: "google"
            }
        });

    } catch (e) {
        console.error(
            "Google session failed",
            e.code || "Unknown"
        );

        res.status(500).json({
            success: false,
            message: "Customer session failed"
        });
    }
});

// Check customer login session
router.get("/me", async (req, res) => {
    try {
        const c = req.session?.customer;

        if (!c || Date.now() >= c.expires) {
            return res.sendStatus(401);
        }

        // Existing phone login remains local-only
        if (c.provider === "phone") {
            if (
                !require("./phone-auth").localPhoneRequest(req)
            ) {
                return res.sendStatus(403);
            }

            const { data, error } = await db
                .from("customer_identities")
                .select("name,phone")
                .eq("id", c.id)
                .eq("provider", "phone")
                .eq("provider_user_id", c.uid)
                .single();

            if (error || !data) {
                return res.sendStatus(401);
            }

            return res.json({
                success: true,
                user: {
                    uid: c.uid,
                    name: data.name,
                    phone: data.phone,
                    provider: "phone"
                }
            });
        }

        const u = await auth.getUser(c.uid);

        if (
            u.disabled ||
            Date.parse(u.tokensValidAfterTime) / 1000 >
                c.authTime
        ) {
            return res.sendStatus(401);
        }

        const { data, error } = await db
            .from("customer_identities")
            .select("name,email")
            .eq("id", c.id)
            .eq("provider", "google")
            .eq("provider_user_id", c.uid)
            .single();

        if (error || !data) {
            return res.sendStatus(401);
        }

        res.json({
            success: true,
            user: {
                uid: c.uid,
                name: data.name,
                email: data.email,
                provider: "google"
            }
        });

    } catch {
        return res.sendStatus(401);
    }
});

// Customer logout
router.post("/logout", origin, async (req, res) => {
    try {
        await run(req, "destroy");

        res.clearCookie("ts_customer_session", {
            path: "/",
            httpOnly: true,
            sameSite: "strict",
            secure: req.secure
        });

        res.json({
            success: true
        });

    } catch {
        res.sendStatus(500);
    }
});

module.exports = router;