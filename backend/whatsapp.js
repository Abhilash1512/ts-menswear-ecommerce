
const { startChatbot } = require("./chatbot");
const { create } = require("@open-wa/wa-automate");

let client = null;

async function startWhatsApp() {
    try {
        console.log("Starting WhatsApp...");

        client = await create({
            sessionId: "ts-menswear-new",
            headless: false,
            qrTimeout: 0,
            authTimeout: 0
        });

        console.log("WhatsApp client initialized!");

        console.log("Checking chatbot connection...");
        console.log("onMessage type:", typeof client.onMessage);
        console.log("sendText type:", typeof client.sendText);

        try {
            await startChatbot(client);
            console.log("Chatbot initialization finished!");
        } catch (error) {
            console.error("Chatbot startup failed:", error);
        }

    } catch (error) {
        console.error("WhatsApp connection failed:", error);
    }
}

function isReady() {
    return client !== null;
}

async function sendWhatsApp(phone, message) {
    if (!client) {
        throw new Error("WhatsApp is not connected");
    }

    if (!phone) {
        throw new Error("Admin phone number is missing");
    }

    const number = phone.replace(/\D/g, "");
    const chatId = `${number}@c.us`;

    console.log("Sending message to:", chatId);

    try {
        const result = await client.sendText(chatId, message);

        console.log("OpenWA response:", result);

        if (!result || result === false) {
            throw new Error(
                "OpenWA did not confirm message submission"
            );
        }

        return result;

    } catch (error) {
        console.error("Message sending failed:", error);
        throw error;
    }
}

module.exports = {
    startWhatsApp,
    sendWhatsApp,
    isReady
};
