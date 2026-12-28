import express from 'express';
import { addCategory, deleteCategory, findOneCategory, getCategory, updateCategory } from '../controller/category.controller.js';
import { upload } from '../utils/imageUpload.utils.js';
import { isAdmin, tokenVerify } from '../middleware/auth.middleware.js';

const router = express.Router();

// Public routes
router.get('/', getCategory);
router.get('/:id', findOneCategory);

// Admin-only routes
router.post('/', tokenVerify, isAdmin, upload.single('image'), addCategory);
router.put('/:id', tokenVerify, isAdmin, upload.single('image'), updateCategory);
router.delete('/:id', tokenVerify, isAdmin, deleteCategory);

export default router;
