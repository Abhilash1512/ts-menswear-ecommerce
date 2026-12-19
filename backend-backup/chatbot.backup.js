
async function startChatbot(client) {
    console.log("Starting chatbot listener...");

    try {
        const registered = await client.onMessage(async (msg) => {
            console.log("MESSAGE RECEIVED:", {
                from: msg.from,
                type: msg.type,
                fromMe: msg.fromMe
            });

            if (
                msg.fromMe ||
                msg.isGroupMsg ||
                typeof msg.from !== "string" ||
                !/@(c\.us|lid)$/.test(msg.from)
            ) return;

            if (msg.body?.trim().toLowerCase() !== "hi") return;

            try {
                const result = await client.sendText(
                    msg.from,
                    "Hello! TS Menswear chatbot is working."
                );

                console.log("SEND RESULT:", result);

            } catch (error) {
                console.error("SEND ERROR:", error);
            }
        });

        console.log("LISTENER RESULT:", registered);

    } catch (error) {
        console.error("LISTENER ERROR:", error);
    }
}

module.exports = { startChatbot };
