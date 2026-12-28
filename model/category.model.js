import mongoose from "mongoose";

const categorySchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, "Category name is required"],
        trim: true,
        minLength: [2, "Category name must be at least 2 characters long"], // Prevents 1-char names
        unique: true
    },
    image: {
        type: String,
        default: null
    },
    public_id: {
        type: String,
        default: null
    }
}, { timestamps: true });



// Kept lowercase 'category' to match `ref: 'category'` in bookSchema
export const Category = mongoose.model('category', categorySchema);
