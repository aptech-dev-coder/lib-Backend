import mongoose from "mongoose";
import { Book } from "../model/book.model.js";
import { Author } from "../model/author.model.js";
import { Category } from "../model/category.model.js";
import { deleteFromCloud, uploadOnCloud } from "../utils/cloudinary.utli.js";

// Compatible regex escaper for all Node.js versions (replaces RegExp.escape)
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getBook = async (req, res) => {
   try {
      const { search, category, author, minPrice, maxPrice, sort, page, limit } = req.query;
      const filter = {};

      // 1. Search by book name (case-insensitive)
      if (search && search.trim()) {
         const safeSearch = escapeRegex(search.trim());
         filter.name = { $regex: safeSearch, $options: "i" };
      }

      // 2. Filter by category_id (if valid ObjectId)
      if (category && mongoose.Types.ObjectId.isValid(category)) {
         filter.category_id = category;
      }

      // 3. Filter by author_id (if valid ObjectId)
      if (author && mongoose.Types.ObjectId.isValid(author)) {
         filter.author_id = author;
      }

      // 4. Filter by price range (minPrice / maxPrice)
      if (minPrice !== undefined || maxPrice !== undefined) {
         filter.price = {};
         if (minPrice !== undefined && !isNaN(Number(minPrice))) {
            filter.price.$gte = Number(minPrice);
         }
         if (maxPrice !== undefined && !isNaN(Number(maxPrice))) {
            filter.price.$lte = Number(maxPrice);
         }
         if (Object.keys(filter.price).length === 0) delete filter.price;
      }

      // 5. Pagination (safe positive integers)
      const currentPage = Math.max(1, parseInt(page, 10) || 1);
      const perPage = Math.max(1, parseInt(limit, 10) || 10);
      const skip = (currentPage - 1) * perPage;

      // 6. Sorting (newest by default, or price ascending/descending)
      let sortOption = { createdAt: -1 };
      if (sort === 'asc') {
         sortOption = { price: 1 };
      } else if (sort === 'des' || sort === 'desc') {
         sortOption = { price: -1 };
      }

      const books = await Book.find(filter)
         .populate('author_id', 'name')
         .populate('category_id', 'name')
         .sort(sortOption)
         .skip(skip)
         .limit(perPage);

      const totalBook = await Book.countDocuments(filter);
      const totalPage = Math.ceil(totalBook / perPage);

      return res.status(200).json({
         status: true,
         message: 'All books data',
         books,
         currentPage,
         totalBook,
         totalPage
      });
   } catch (error) {
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};

export const addBook = async (req, res) => {
   let uploadedPublicId = null;
   try {
      // Explicitly destructure allowed fields to prevent mass-assignment
      const { name, author_id, category_id, price, description } = req.body;
      const file = req.file;

      // FIX: Validate all required schema fields properly (handles undefined & empty strings)
      if (!name || !name.trim() || !price || !author_id || !category_id) {
         return res.status(400).json({
            status: false,
            message: 'Name, price, author_id, and category_id are required'
         });
      }

      if (!mongoose.Types.ObjectId.isValid(author_id) || !mongoose.Types.ObjectId.isValid(category_id)) {
         return res.status(400).json({ status: false, message: 'Invalid author_id or category_id' });
      }

      const trimmedName = name.trim();

      // Check duplicate book name (case-insensitive)
      const existingBook = await Book.findOne({
         name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: 'i' }
      });
      if (existingBook) {
         return res.status(400).json({ status: false, message: 'Book with the same name already exists' });
      }

      // Verify author and category actually exist in the database
      const [authorExists, categoryExists] = await Promise.all([
         Author.findById(author_id),
         Category.findById(category_id)
      ]);
      if (!authorExists) {
         return res.status(404).json({ status: false, message: 'Selected author does not exist' });
      }
      if (!categoryExists) {
         return res.status(404).json({ status: false, message: 'Selected category does not exist' });
      }

      // FIX: Safely handle optional image upload without crashing when `result` is null
      let imageUrl = null;
      if (file) {
         const result = await uploadOnCloud(file.buffer);
         imageUrl = result.secure_url;
         uploadedPublicId = result.public_id;
      }

      const newBook = await Book.create({
         name: trimmedName,
         author_id,
         category_id,
         price: Number(price),
         description: description ? description.trim() : undefined,
         image: imageUrl,
         public_id: uploadedPublicId
      });

      return res.status(201).json({
         status: true,
         message: 'Book created successfully',
         newBook
      });
   } catch (error) {
      if (uploadedPublicId) {
         await deleteFromCloud(uploadedPublicId).catch(() => { });
      }
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};

export const findOneBook = async (req, res) => {
   try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
         return res.status(400).json({ status: false, message: 'Invalid book ID' });
      }

      // Populated author and category details to match `getBook`
      const book = await Book.findById(id)
         .populate('author_id', 'name image bio')
         .populate('category_id', 'name image');

      if (!book) {
         return res.status(404).json({ status: false, message: 'No such book found' });
      }

      return res.status(200).json({
         status: true,
         message: 'Book found',
         book
      });
   } catch (error) {
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};

export const updateBook = async (req, res) => {
   let newUploadedPublicId = null;
   try {
      const { id } = req.params;
      const { name, author_id, category_id, price, description } = req.body;
      const file = req.file;

      if (!mongoose.Types.ObjectId.isValid(id)) {
         return res.status(400).json({ status: false, message: 'Invalid book ID' });
      }

      const existingBook = await Book.findById(id);
      if (!existingBook) {
         return res.status(404).json({ status: false, message: 'No such book found' });
      }

      // Build safe update object only with provided fields
      const updateData = {};

      if (name && name.trim()) {
         const trimmedName = name.trim();
         if (trimmedName.toLowerCase() !== existingBook.name.toLowerCase()) {
            const duplicate = await Book.findOne({
               _id: { $ne: id },
               name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: 'i' }
            });
            if (duplicate) {
               return res.status(400).json({ status: false, message: 'Book with the same name already exists' });
            }
         }
         updateData.name = trimmedName;
      }

      if (author_id) {
         if (!mongoose.Types.ObjectId.isValid(author_id)) {
            return res.status(400).json({ status: false, message: 'Invalid author_id' });
         }
         const authorExists = await Author.findById(author_id);
         if (!authorExists) {
            return res.status(404).json({ status: false, message: 'Selected author does not exist' });
         }
         updateData.author_id = author_id;
      }

      if (category_id) {
         if (!mongoose.Types.ObjectId.isValid(category_id)) {
            return res.status(400).json({ status: false, message: 'Invalid category_id' });
         }
         const categoryExists = await Category.findById(category_id);
         if (!categoryExists) {
            return res.status(404).json({ status: false, message: 'Selected category does not exist' });
         }
         updateData.category_id = category_id;
      }

      if (price !== undefined && price !== '') {
         updateData.price = Number(price);
      }

      if (description !== undefined) {
         updateData.description = description.trim();
      }

      if (file) {
         const result = await uploadOnCloud(file.buffer);
         updateData.image = result.secure_url;
         newUploadedPublicId = result.public_id;

         if (existingBook.public_id) {
            await deleteFromCloud(existingBook.public_id);
         }
         updateData.public_id = newUploadedPublicId;
      }

      const updatedBook = await Book.findByIdAndUpdate(
         id,
         updateData,
         { new: true, runValidators: true }
      )
         .populate('author_id', 'name')
         .populate('category_id', 'name');

      return res.status(200).json({
         status: true,
         message: 'Book updated successfully',
         updateBook: updatedBook
      });
   } catch (error) {
      if (newUploadedPublicId) {
         await deleteFromCloud(newUploadedPublicId).catch(() => { });
      }
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};

export const deleteBook = async (req, res) => {
   try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
         return res.status(400).json({ status: false, message: 'Invalid book ID' });
      }

      const existingBook = await Book.findById(id);
      if (!existingBook) {
         return res.status(404).json({ status: false, message: 'No such book found' });
      }

      await Book.deleteOne({ _id: existingBook._id });
      if (existingBook.public_id) {
         await deleteFromCloud(existingBook.public_id);
      }
      return res.status(200).json({ status: true, message: 'Book deleted successfully' });
   } catch (error) {
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};