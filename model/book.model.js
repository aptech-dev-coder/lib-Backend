import mongoose from "mongoose";

const bookSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, "Book name is required"],
        trim: true,
        minLength: [3, "Book name must be at least 3 characters long"],
        unique: true
    },
    author_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'author',
        required: [true, "Author is required"],
        index: true // Speeds up queries filtering books by author
    },
    category_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'category',
        required: [true, "Category is required"],
        index: true // Speeds up queries filtering books by category
    },
    image: {
        type: String,
        default: null
    },
    public_id: {
        type: String,
        default: null
    },
    price: {
        type: Number,
        required: [true, "Price is required"],
        min: [1, "Price must be at least 1"]
    },
    description: {
        type: String,
        trim: true, // Prevents whitespace-only strings from bypassing minLength
        maxLength: [5000, "Description cannot exceed 5000 characters"],
        // FIX: Allow empty string "" when description is omitted, while still enforcing 10 chars if provided
        validate: {
            validator: function (val) {
                return !val || val.length >= 10;
            },
            message: "Description must be at least 10 characters long if provided"
        }
    }
}, { timestamps: true });



export const Book = mongoose.model('book', bookSchema);
