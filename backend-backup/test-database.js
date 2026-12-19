
const supabase = require("./database");

async function testDatabase() {
    try {
        const { data, error } = await supabase
            .from("products")
            .select("id, name, category, price")
            .limit(10);

        if (error) throw error;

        console.log("Supabase connected successfully!");
        console.log("Total products returned:", data.length);

        console.table(data);

    } catch (error) {
        console.error("Database connection failed:", error.message);
        process.exitCode = 1;
    }
}

testDatabase();
