
const supabase = require("./database");
const readline = require("node:readline/promises");

async function resetPassword() {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    try {
        const email = "asanthikaarul@gmail.com";

        const { data, error } = await supabase
            .auth.admin.listUsers({
                page: 1,
                perPage: 1000
            });

        if (error) throw error;

        const user = data.users.find(
            u => u.email === email
        );

        if (!user) {
            throw new Error("Admin account not found");
        }

        const { data: admin, error: adminError } =
            await supabase
                .from("admin_users")
                .select("user_id")
                .eq("user_id", user.id)
                .maybeSingle();

        if (adminError) throw adminError;

        if (!admin) {
            throw new Error("Admin permission missing");
        }

        const password = await rl.question(
            "Enter your new strong password: "
        );

        if (password.length < 12) {
            throw new Error(
                "Password must have at least 12 characters"
            );
        }

        const { error: updateError } =
            await supabase.auth.admin.updateUserById(
                user.id,
                { password: password }
            );

        if (updateError) throw updateError;

        console.log("Password reset successfully!");
        console.log("Admin email:", email);

    } catch (error) {
        console.error("Error:", error.message);
    } finally {
        rl.close();
    }
}

resetPassword();
