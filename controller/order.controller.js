import mongoose from "mongoose";
import { Order } from "../model/order.model.js";
import { Cart } from "../model/cart.model.js";
import { transporter } from "../utils/email.util.js";

// 1. Checkout: Convert user's pending cart into a confirmed Order
export const createOrder = async (req, res) => {
    try {
        const customerId = req.user.id || req.user._id;
        const { shippingAddress, paymentMethod = 'COD' } = req.body;

        // Validate shipping details
        if (
            !shippingAddress ||
            !shippingAddress.fullName?.trim() ||
            !shippingAddress.phone?.trim() ||
            !shippingAddress.address?.trim() ||
            !shippingAddress.city?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Full name, phone, address, and city are required.'
            });
        }

        // Fetch user's pending cart items with live book prices
        const cartItems = await Cart.find({ customer_id: customerId, status: 'pending' })
            .populate('book_id', 'name price image');

        const validItems = cartItems.filter((item) => item.book_id !== null);

        if (validItems.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Your cart is empty.'
            });
        }

        // Build immutable order item snapshots & compute totals on the server
        const orderItems = validItems.map((item) => ({
            book_id: item.book_id._id,
            name: item.book_id.name,
            price: item.book_id.price,
            quantity: item.quantity,
            image: item.book_id.image || null
        }));

        const subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
        const shippingFee = subtotal >= 2000 ? 0 : 200; // Free shipping above 2000, flat 200 otherwise
        const totalAmount = subtotal + shippingFee;

        // Create the order
        const order = await Order.create({
            customer_id: customerId,
            items: orderItems,
            shippingAddress: {
                fullName: shippingAddress.fullName.trim(),
                phone: shippingAddress.phone.trim(),
                address: shippingAddress.address.trim(),
                city: shippingAddress.city.trim(),
                postalCode: shippingAddress.postalCode?.trim() || ""
            },
            paymentMethod: ['COD', 'Card'].includes(paymentMethod) ? paymentMethod : 'COD',
            paymentStatus: 'unpaid',
            orderStatus: 'pending',
            subtotal,
            shippingFee,
            totalAmount
        });

        // Mark cart items as 'ordered' so the user's active cart is cleared
        await Cart.updateMany(
            { _id: { $in: validItems.map((item) => item._id) } },
            { $set: { status: 'ordered' } }
        );

        // Send confirmation email asynchronously (non-blocking so email issues don't fail checkout)
        if (req.user.email) {
            transporter.sendMail({
                from: `"Library Store" <${process.env.EMAIL}>`,
                to: req.user.email,
                subject: `Order Confirmed (#${order._id.toString().slice(-6).toUpperCase()})`,
                text: `Hello ${shippingAddress.fullName},\n\nThank you for your order!\nOrder ID: ${order._id}\nTotal Amount: Rs. ${totalAmount}\nPayment Method: ${order.paymentMethod}\nShipping To: ${shippingAddress.address}, ${shippingAddress.city}\n\nWe will notify you once your books are shipped.`
            }).catch((err) => console.error('Order email failed:', err.message));
        }

        return res.status(201).json({
            success: true,
            message: 'Order placed successfully!',
            order
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

// 2. Get all orders for the currently logged-in customer ("My Orders")
export const getMyOrders = async (req, res) => {
    try {
        const customerId = req.user.id || req.user._id;
        const orders = await Order.find({ customer_id: customerId }).sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            message: 'Your orders',
            orders
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

// 3. Get single order details (Customer can view own order; Admin can view any order)
export const getSingleOrder = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id || req.user._id;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid order ID.' });
        }

        const order = await Order.findById(id).populate('customer_id', 'username email');
        if (!order) {
            return res.status(404).json({ success: false, message: 'Order not found.' });
        }

        // Prevent regular users from viewing someone else's order
        if (req.user.role !== 'admin' && order.customer_id._id.toString() !== userId.toString()) {
            return res.status(403).json({ success: false, message: 'Access denied.' });
        }

        return res.status(200).json({
            success: true,
            order
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

// 4. Customer cancel order (only allowed while order is still 'pending')
export const cancelMyOrder = async (req, res) => {
    try {
        const { id } = req.params;
        const customerId = req.user.id || req.user._id;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid order ID.' });
        }

        const order = await Order.findOne({ _id: id, customer_id: customerId });
        if (!order) {
            return res.status(404).json({ success: false, message: 'Order not found.' });
        }

        if (order.orderStatus !== 'pending') {
            return res.status(400).json({
                success: false,
                message: `Cannot cancel order because it is already ${order.orderStatus}.`
            });
        }

        order.orderStatus = 'cancelled';
        await order.save();

        return res.status(200).json({
            success: true,
            message: 'Order cancelled successfully.',
            order
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

// 5. ADMIN: Get all orders across the store
export const getAllOrdersAdmin = async (req, res) => {
    try {
        const { status } = req.query;
        const filter = status ? { orderStatus: status } : {};

        const orders = await Order.find(filter)
            .populate('customer_id', 'username email')
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            totalOrders: orders.length,
            orders
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};

// 6. ADMIN: Update orderStatus or paymentStatus
export const updateOrderStatusAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const { orderStatus, paymentStatus } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: 'Invalid order ID.' });
        }

        const order = await Order.findById(id);
        if (!order) {
            return res.status(404).json({ success: false, message: 'Order not found.' });
        }

        if (orderStatus) {
            order.orderStatus = orderStatus;
            // Automatically mark COD orders as 'paid' once delivered
            if (orderStatus === 'delivered' && order.paymentMethod === 'COD' && !paymentStatus) {
                order.paymentStatus = 'paid';
            }
        }

        if (paymentStatus) {
            order.paymentStatus = paymentStatus;
        }

        await order.save();

        return res.status(200).json({
            success: true,
            message: 'Order status updated.',
            order
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Server error: ' + error.message });
    }
};
