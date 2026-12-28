import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema({
    book_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'book',
        required: true
    },
    name: {
        type: String,
        required: true // Snapshot of book title at purchase time
    },
    price: {
        type: Number,
        required: true // Snapshot of book price at purchase time
    },
    quantity: {
        type: Number,
        required: true,
        min: 1
    },
    image: {
        type: String,
        default: null
    }
}, { _id: false });

const orderSchema = new mongoose.Schema({
    customer_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    items: {
        type: [orderItemSchema],
        required: true,
        validate: [(val) => val.length > 0, "Order must contain at least one book"]
    },
    shippingAddress: {
        fullName: { type: String, required: [true, "Full name is required"], trim: true },
        phone: { type: String, required: [true, "Phone number is required"], trim: true },
        address: { type: String, required: [true, "Street address is required"], trim: true },
        city: { type: String, required: [true, "City is required"], trim: true },
        postalCode: { type: String, trim: true, default: "" }
    },
    paymentMethod: {
        type: String,
        enum: ['COD', 'Card'],
        default: 'COD'
    },
    paymentStatus: {
        type: String,
        enum: ['unpaid', 'paid', 'refunded'],
        default: 'unpaid'
    },
    orderStatus: {
        type: String,
        enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'],
        default: 'pending'
    },
    subtotal: {
        type: Number,
        required: true,
        min: 0
    },
    shippingFee: {
        type: Number,
        default: 0,
        min: 0
    },
    totalAmount: {
        type: Number,
        required: true,
        min: 0
    }
}, { timestamps: true });

export const Order = mongoose.model('order', orderSchema);
