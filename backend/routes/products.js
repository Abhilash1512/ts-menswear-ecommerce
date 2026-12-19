
const express = require("express");
const supabase = require("../database");

const router = express.Router();

// GET ALL ACTIVE PRODUCTS

router.get("/", async (req, res) => {
    try {
        const { data, error } = await supabase
            .from("products")
            .select(`
                id,
                name,
                description,
                category,
                price,
                image_url,
                product_variants (
                    id,
                    size,
                    colour,
                    stock
                )
            `)
            .eq("is_active", true)
            .order("created_at", { ascending: false });

        if (error) throw error;

        res.json({
            success: true,
            count: data.length,
            products: data
        });

    } catch (error) {
        console.error("Products API error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to fetch products"
        });
    }
});


// GET SINGLE PRODUCT

router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const uuidPattern =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (!uuidPattern.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID"
            });
        }

        const { data, error } = await supabase
            .from("products")
            .select(`
                id,
                name,
                description,
                category,
                price,
                image_url,
                product_variants (
                    id,
                    size,
                    colour,
                    stock
                )
            `)
            .eq("id", id)
            .eq("is_active", true)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        res.json({
            success: true,
            product: data
        });

    } catch (error) {
        console.error("Product API error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to fetch product"
        });
    }
});

module.exports = router;
