import express from 'express';
import { addBook, deleteBook, findOneBook, getBook, updateBook } from '../controller/book.controller.js';
import { isAdmin, tokenVerify } from '../middleware/auth.middleware.js';
import { upload } from '../utils/imageUpload.utils.js';

const router = express.Router();

// Public routes
router.get('/', getBook);
router.get('/:id', findOneBook);

// Admin-only routes
router.post('/', tokenVerify, isAdmin, upload.single('image'), addBook);
router.put('/:id', tokenVerify, isAdmin, upload.single('image'), updateBook);
router.delete('/:id', tokenVerify, isAdmin, deleteBook);

export default router;
