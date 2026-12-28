import mongoose from "mongoose";
import { Category } from "../model/category.model.js";
import { Book } from "../model/book.model.js";
import { deleteFromCloud, uploadOnCloud } from "../utils/cloudinary.utli.js";

// Helper to escape special regex characters safely across all Node.js versions
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getCategory = async (req, res) => {
   try {
      const categories = await Category.find().sort({ createdAt: -1 });
      return res.status(200).json({
         status: true,
         message: 'All categories data',
         categories
      });
   } catch (error) {
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};

export const addCategory = async (req, res) => {
   let uploadedPublicId = null;
   try {
      const { name } = req.body;
      const file = req.file;

      if (!name || !name.trim()) {
         return res.status(400).json({ status: false, message: 'Please provide category name' });
      }

      const trimmedName = name.trim();

      // Case-insensitive duplicate check so "Fiction" and "fiction" don't collide
      const existingCategory = await Category.findOne({
         name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: 'i' }
      });
      if (existingCategory) {
         return res.status(400).json({ status: false, message: 'Category name already exists' });
      }

      let imageUrl = null;
      if (file) {
         const uploadedImage = await uploadOnCloud(file.buffer);
         imageUrl = uploadedImage.secure_url;
         uploadedPublicId = uploadedImage.public_id;
      }

      const newCategory = await Category.create({
         name: trimmedName,
         image: imageUrl,
         public_id: uploadedPublicId
      });

      return res.status(201).json({
         status: true,
         message: 'Category created successfully',
         newCategory
      });
   } catch (error) {
      // Clean up Cloudinary image if DB creation fails after upload
      if (uploadedPublicId) {
         await deleteFromCloud(uploadedPublicId).catch(() => {});
      }
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};

export const findOneCategory = async (req, res) => {
   try {
      const { id } = req.params;

      // Validate MongoDB ObjectId before querying to avoid CastError 500s
      if (!mongoose.Types.ObjectId.isValid(id)) {
         return res.status(400).json({ status: false, message: 'Invalid category ID' });
      }

      // FIX: Renamed local variable from `Category` to `category` to avoid shadowing the imported model
      const category = await Category.findById(id);
      if (!category) {
         return res.status(404).json({ status: false, message: 'No such category found' });
      }

      return res.status(200).json({
         status: true,
         message: 'Category found',
         category
      });
   } catch (error) {
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};

export const updateCategory = async (req, res) => {
   let newUploadedPublicId = null;
   try {
      const { id } = req.params;
      const { name } = req.body;
      const file = req.file;

      if (!mongoose.Types.ObjectId.isValid(id)) {
         return res.status(400).json({ status: false, message: 'Invalid category ID' });
      }

      const existingCategory = await Category.findById(id);
      if (!existingCategory) {
         return res.status(404).json({ status: false, message: 'No such category found' });
      }

      // Keep existing name if none is provided (e.g., image-only update)
      const updatedName = name && name.trim() ? name.trim() : existingCategory.name;

      // Check if another category already uses the new name
      if (updatedName.toLowerCase() !== existingCategory.name.toLowerCase()) {
         const duplicate = await Category.findOne({
            _id: { $ne: id },
            name: { $regex: `^${escapeRegex(updatedName)}$`, $options: 'i' }
         });
         if (duplicate) {
            return res.status(400).json({ status: false, message: 'Category name already exists' });
         }
      }

      let cloudImage = existingCategory.image;
      let publicId = existingCategory.public_id;

      if (file) {
         const uploadedImage = await uploadOnCloud(file.buffer);
         cloudImage = uploadedImage.secure_url;
         newUploadedPublicId = uploadedImage.public_id;

         // FIX: Only delete old image if publicId exists, and await it
         if (publicId) {
            await deleteFromCloud(publicId);
         }
         publicId = newUploadedPublicId;
      }

      const updatedCategory = await Category.findByIdAndUpdate(
         id,
         { name: updatedName, image: cloudImage, public_id: publicId },
         { new: true, runValidators: true }
      );

      return res.status(200).json({
         status: true,
         message: 'Category updated successfully',
         updateCategory: updatedCategory
      });
   } catch (error) {
      if (newUploadedPublicId) {
         await deleteFromCloud(newUploadedPublicId).catch(() => {});
      }
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};

export const deleteCategory = async (req, res) => {
   try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
         return res.status(400).json({ status: false, message: 'Invalid category ID' });
      }

      const existingCategory = await Category.findById(id);
      if (!existingCategory) {
         return res.status(404).json({ status: false, message: 'No such category found' });
      }

      // Prevent deleting a category that still has books assigned to it
      const linkedBooksCount = await Book.countDocuments({ category_id: id });
      if (linkedBooksCount > 0) {
         return res.status(400).json({
            status: false,
            message: `Cannot delete category because ${linkedBooksCount} book(s) are linked to it`
         });
      }

      await Category.deleteOne({ _id: existingCategory._id });

      // FIX: Guard against null public_id before calling Cloudinary delete
      if (existingCategory.public_id) {
         await deleteFromCloud(existingCategory.public_id);
      }

      return res.status(200).json({ status: true, message: 'Category deleted successfully' });
   } catch (error) {
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};
