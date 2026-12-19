
const MENU = `👋 Welcome to TS Menswear!

Your personal fashion assistant. 👔

How can we help you today?

1️⃣ Product Collections
2️⃣ Price Details
3️⃣ Available Sizes
4️⃣ Available Colours
5️⃣ Track My Order
6️⃣ Delivery Information
7️⃣ Payment Options
8️⃣ Customer Support

Reply with a number or type your question.

English | Tamil | Tanglish

Type MENU anytime to return here.`;

function getReply(text) {

    const matches = (...words) =>
        words.some(word => text.includes(word));

    // Welcome message
    if (
        ["hi", "hello", "hey", "hai", "hii",
         "vanakkam", "menu", "start", "0",
         "வணக்கம்"].includes(text)
    ) {
        return MENU;
    }

    // Product collections
    if (
        text === "1" ||
        matches("product", "collection", "shirt",
                "dress", "catalog", "துணி")
    ) {
        return `👔 TS Menswear Collections

Explore our latest fashion collections
on the TS Menswear website.

Check each product for its price,
available sizes and colours.

Type MENU to return.`;
    }

    // Price details
    if (
        text === "2" ||
        matches("price", "cost", "rate",
                "evlo", "vilai", "விலை")
    ) {
        return `💰 Product Price Details

Please share the product name or screenshot.

Our team can help you confirm the
latest price and available offers.

Type MENU to return.`;
    }

    // Size enquiries
    if (
        text === "3" ||
        matches("size", "measurement", "அளவு")
    ) {
        return `📏 Size Selection

Common menswear sizes:

• S
• M
• L
• XL
• XXL

Availability depends on the product.

Please check the product page
before placing your order.

Type MENU to return.`;
    }

    // Colour enquiries
    if (
        text === "4" ||
        matches("colour", "color", "நிறம்")
    ) {
        return `🎨 Colour Selection

Available colours vary by product.

Please select your preferred product
on our website to view colour options.

Type MENU to return.`;
    }

    // Order tracking
    if (
        text === "5" ||
        matches("order", "track", "tracking",
                "ஆர்டர்")
    ) {
        return `📦 Order Tracking

Please share your order ID.

Our support team can help you
check your order status.

Never share your OTP or password.

Type MENU to return.`;
    }

    // Delivery enquiries
    if (
        text === "6" ||
        matches("delivery", "shipping",
                "courier", "eppo varum")
    ) {
        return `🚚 Delivery Information

Delivery time depends on your
location and product availability.

Please share your PIN code to
enquire about delivery.

Type MENU to return.`;
    }

    // Payment enquiries
    if (
        text === "7" ||
        matches("payment", "upi", "cod",
                "cash", "gpay", "phonepe")
    ) {
        return `💳 Payment Information

Please check the available payment
options during website checkout.

Never share your UPI PIN, card PIN
or OTP through WhatsApp.

Type MENU to return.`;
    }

    // Human support
    if (
        text === "8" ||
        matches("support", "help", "admin",
                "complaint", "refund",
                "return", "உதவி")
    ) {
        return `🙋 TS Menswear Customer Support

Please describe your enquiry here.

Our support team can review
your message and assist you.

Type MENU to return.`;
    }

    // Thank-you message
    if (
        matches("thank", "nandri", "நன்றி")
    ) {
        return `❤️ Thank you for choosing TS Menswear!

Happy Shopping!

Type MENU whenever you need assistance.`;
    }

    // Default response
    return `Thank you for contacting TS Menswear!

I am your automatic shopping assistant.

Please select an option from our menu.

${MENU}`;
}

async function startChatbot(client) {

    console.log("Starting TS Menswear chatbot...");

    try {

        const registered = await client.onMessage(
            async (msg) => {

                try {

                    console.log("MESSAGE RECEIVED:", {
                        type: msg.type,
                        fromMe: msg.fromMe
                    });

                    // Ignore outgoing and group messages
                    if (
                        msg.fromMe ||
                        msg.isGroupMsg ||
                        typeof msg.from !== "string" ||
                        !/@(c\.us|lid)$/.test(msg.from)
                    ) return;

                    // Ignore non-text messages
                    if (
                        typeof msg.body !== "string" ||
                        !msg.body.trim()
                    ) return;

                    const text = msg.body
                        .trim()
                        .toLowerCase();

                    let reply = getReply(text);
                    if (["1","2","3","4"].includes(text)) {
                        try {
                            const {data,error}=await require("./database").from("products").select("name,price,product_variants(size,colour,stock)").eq("is_active",true).limit(20);
                            if(error)throw error;
                            reply=data.map(p=>p.name+" — Rs."+p.price+"\n"+p.product_variants.filter(v=>v.stock>0).map(v=>v.size+"/"+v.colour+": "+v.stock).join(", ")).join("\n\n")||"No products available";
                        }catch(e){reply="Live inventory temporarily unavailable. Please try again.";}
                        reply+="\n\nType MENU to return.";
                    }

                    console.log("Sending automatic reply...");

                    const result = await client.sendText(
                        msg.from,
                        reply
                    );

                    console.log("SEND RESULT:", result);

                } catch (error) {

                    console.error("SEND ERROR:", error);

                }
            }
        );

        console.log("LISTENER RESULT:", registered);
        console.log("TS Menswear chatbot started!");

    } catch (error) {

        console.error("LISTENER ERROR:", error);
        throw error;

    }
}

module.exports = { startChatbot };
