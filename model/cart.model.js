import mongoose from "mongoose";

const cartSchema = new mongoose.Schema({
    customer_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    book_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'book',
        required: true
    },
    quantity: {
        type: Number,
        required: true,
        min: [1, "Quantity must be at least 1"],
        default: 1
    },
    status: {
        type: String,
        enum: ['pending', 'ordered'], // 'ordered' marks items converted into an order at checkout
        default: 'pending'
    }
}, { timestamps: true });

export const Cart = mongoose.model('cart', cartSchema);
