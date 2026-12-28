import express from 'express';
import { addAuthor, deleteAuthor, findOneAuthor, getAuthor, updateAuthor } from '../controller/author.controller.js';
import { upload } from '../utils/imageUpload.utils.js';
import { isAdmin, tokenVerify } from '../middleware/auth.middleware.js';

const router = express.Router();

// Public routes
router.get('/', getAuthor);
router.get('/:id', findOneAuthor);

// Admin-only routes: verify token -> check admin role -> validate & parse image -> run controller
router.post('/', tokenVerify, isAdmin, upload.single('image'), addAuthor);
router.put('/:id', tokenVerify, isAdmin, upload.single('image'), updateAuthor);
router.delete('/:id', tokenVerify, isAdmin, deleteAuthor);

export default router;
