import express from 'express';
import { tokenVerify, isAdmin } from '../middleware/auth.middleware.js';
import {
    createOrder,
    getMyOrders,
    getSingleOrder,
    cancelMyOrder,
    getAllOrdersAdmin,
    updateOrderStatusAdmin
} from '../controller/order.controller.js';

const router = express.Router();

// Customer routes
router.post('/checkout', tokenVerify, createOrder);
router.get('/my-orders', tokenVerify, getMyOrders);
router.put('/:id/cancel', tokenVerify, cancelMyOrder);

// Admin routes (keep `/admin/all` ABOVE `/:id` so Express doesn't treat "admin" as an ID)
router.get('/admin/all', tokenVerify, isAdmin, getAllOrdersAdmin);
router.put('/admin/:id/status', tokenVerify, isAdmin, updateOrderStatusAdmin);

// Shared single-order route (checks ownership or admin role inside controller)
router.get('/:id', tokenVerify, getSingleOrder);

export default router;
