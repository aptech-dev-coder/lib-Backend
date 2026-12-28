import mongoose from "mongoose";

const authorSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, "Author name is required"],
        trim: true,
        minLength: [2, "Author name must be at least 2 characters long"], // Prevents 1-char names
        unique: true
    },
    bio: {
        type: String,
        trim: true, // Removes accidental leading/trailing whitespace
        maxLength: [2000, "Bio cannot exceed 2000 characters"],
        default: ""
    },
    image: {
        type: String,
        default: null // Explicit default so null-checks are predictable
    },
    public_id: {
        type: String,
        default: null
    }
}, { timestamps: true });



// Kept lowercase 'author' to match `ref: 'author'` in bookSchema
export const Author = mongoose.model('author', authorSchema);
