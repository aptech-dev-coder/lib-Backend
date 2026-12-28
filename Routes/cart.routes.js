import express from 'express';
// FIX: Added `.js` extensions (required for ES Modules) and imported all CRUD handlers
import { tokenVerify } from '../middleware/auth.middleware.js';
import {
    getCart,
    postCart,
    updateCartQuantity,
    deleteCartItem
} from '../controller/cart.controller.js';

const router = express.Router();

router.get('/', tokenVerify, getCart);
router.post('/', tokenVerify, postCart);
router.put('/:id', tokenVerify, updateCartQuantity);
router.delete('/:id', tokenVerify, deleteCartItem);

// FIX: Added missing default export
export default router;
