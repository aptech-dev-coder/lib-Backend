import mongoose from "mongoose";
import { Cart } from "../model/cart.model.js";
import { Book } from "../model/book.model.js";

// 1. Get all pending cart items for the logged-in user (populated with book info + subtotal)
export const getCart = async (req, res) => {
    try {
        // FIX: JWT payload stores user ID as `req.user.id` (not `req.user._id`)
        const customerId = req.user.id 

        const carts = await Cart.find({ customer_id: customerId, status: 'pending' })
            .populate('book_id', 'name price image author_id category_id')
            .sort({ createdAt: -1 });

        // Filter out any cart rows whose book was deleted, and calculate total amount
        const validCarts = carts.filter((item) => item.book_id !== null);
        const totalAmount = validCarts.reduce(
            (sum, item) => sum + item.book_id.price * item.quantity,
            0
        );

        return res.status(200).json({
            success: true,
            message: 'All cart items',
            carts: validCarts,
            totalItems: validCarts.reduce((sum, item) => sum + item.quantity, 0),
            totalAmount
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

// 2. Add a book to cart (or increment quantity if it already exists in pending cart)
export const postCart = async (req, res) => {
    try {
        const { book_id, quantity = 1 } = req.body;
        const customerId = req.user.id 

        if (!book_id || !mongoose.Types.ObjectId.isValid(book_id)) {
            return res.status(400).json({ success: false, message: 'Valid book_id is required.' });
        }

        const qty = Number(quantity);
        if (!Number.isInteger(qty) || qty < 1) {
            return res.status(400).json({ success: false, message: 'Quantity must be at least 1.' });
        }

        // Verify book exists
        const bookExists = await Book.findById(book_id);
        if (!bookExists) {
            return res.status(404).json({ success: false, message: 'Book not found.' });
        }

        // Check if this book is already in the user's pending cart -> increment instead of duplicating
        const existingItem = await Cart.findOne({
            customer_id: customerId,
            book_id,
            status: 'pending'
        });

        if (existingItem) {
            existingItem.quantity += qty;
            await existingItem.save();
            return res.status(200).json({
                success: true,
                message: 'Cart item quantity updated.',
                cartItem: existingItem
            });
        }

        const cartItem = await Cart.create({
            book_id,
            quantity: qty,
            customer_id: customerId
        });

        return res.status(201).json({
            success: true,
            message: 'Item added to cart.',
            cartItem
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

// 3. Update quantity of a specific cart item (+ / - buttons in UI)
export const updateCartQuantity = async (req, res) => {
    try {
        const { id } = req.params;
        const { quantity } = req.body;
        const customerId = req.user.id 

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid cart item ID.' });
        }

        const qty = Number(quantity);
        if (!Number.isInteger(qty) || qty < 1) {
            return res.status(400).json({ success: false, message: 'Quantity must be at least 1.' });
        }

        const updatedItem = await Cart.findOneAndUpdate(
            { _id: id, customer_id: customerId, status: 'pending' },
            { quantity: qty },
            { new: true }
        ).populate('book_id', 'name price image');

        if (!updatedItem) {
            return res.status(404).json({ success: false, message: 'Cart item not found.' });
        }

        return res.status(200).json({
            success: true,
            message: 'Cart quantity updated.',
            cartItem: updatedItem
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

// 4. Remove a single item from cart
export const deleteCartItem = async (req, res) => {
    try {
        const { id } = req.params;
        const customerId = req.user.id || req.user._id;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid cart item ID.' });
        }

        const deleted = await Cart.findOneAndDelete({
            _id: id,
            customer_id: customerId,
            status: 'pending'
        });

        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Cart item not found.' });
        }

        return res.status(200).json({
            success: true,
            message: 'Item removed from cart.'
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};
