import mongoose from "mongoose";
import { Author } from "../model/author.model.js";
import { Book } from "../model/book.model.js";
import { deleteFromCloud, uploadOnCloud } from "../utils/cloudinary.utli.js";

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getAuthor = async (req, res) => {
   try {
      const authors = await Author.find().sort({ createdAt: -1 });
      return res.status(200).json({
         status: true,
         message: 'All authors data',
         authors
      });
   } catch (error) {
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};

export const addAuthor = async (req, res) => {
   let uploadedPublicId = null;
   try {
      const { name, bio } = req.body;
      const file = req.file;

      if (!name || !name.trim()) {
         return res.status(400).json({ status: false, message: 'Please provide author name' });
      }

      const trimmedName = name.trim();

      // Case-insensitive duplicate check
      const existingAuthor = await Author.findOne({
         name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: 'i' }
      });
      if (existingAuthor) {
         return res.status(400).json({ status: false, message: 'Author name already exists' });
      }

      let imageUrl = null;
      if (file) {
         const uploadedImage = await uploadOnCloud(file.buffer);
         imageUrl = uploadedImage.secure_url;
         uploadedPublicId = uploadedImage.public_id;
      }

      const newAuthor = await Author.create({
         name: trimmedName,
         bio: bio ? bio.trim() : "",
         image: imageUrl,
         public_id: uploadedPublicId
      });

      return res.status(201).json({
         status: true,
         message: 'Author created successfully',
         newAuthor
      });
   } catch (error) {
      if (uploadedPublicId) {
         await deleteFromCloud(uploadedPublicId).catch(() => {});
      }
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};

export const findOneAuthor = async (req, res) => {
   try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
         return res.status(400).json({ status: false, message: 'Invalid author ID' });
      }

      const author = await Author.findById(id);
      if (!author) {
         return res.status(404).json({ status: false, message: 'No such author found' });
      }

      return res.status(200).json({
         status: true,
         message: 'Author found',
         author
      });
   } catch (error) {
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};

export const updateAuthor = async (req, res) => {
   let newUploadedPublicId = null;
   try {
      const { id } = req.params;
      const { name, bio } = req.body;
      const file = req.file;

      if (!mongoose.Types.ObjectId.isValid(id)) {
         return res.status(400).json({ status: false, message: 'Invalid author ID' });
      }

      const existingAuthor = await Author.findById(id);
      if (!existingAuthor) {
         return res.status(404).json({ status: false, message: 'No such author found' });
      }

      const updatedName = name && name.trim() ? name.trim() : existingAuthor.name;
      const updatedBio = bio !== undefined ? bio.trim() : existingAuthor.bio;

      // Check duplicate name on other authors
      if (updatedName.toLowerCase() !== existingAuthor.name.toLowerCase()) {
         const duplicate = await Author.findOne({
            _id: { $ne: id },
            name: { $regex: `^${escapeRegex(updatedName)}$`, $options: 'i' }
         });
         if (duplicate) {
            return res.status(400).json({ status: false, message: 'Author name already exists' });
         }
      }

      let cloudImage = existingAuthor.image;
      let publicId = existingAuthor.public_id;

      if (file) {
         const uploadedImage = await uploadOnCloud(file.buffer);
         cloudImage = uploadedImage.secure_url;
         newUploadedPublicId = uploadedImage.public_id;

         if (publicId) {
            await deleteFromCloud(publicId);
         }
         publicId = newUploadedPublicId;
      }

      const updatedAuthor = await Author.findByIdAndUpdate(
         id,
         { name: updatedName, bio: updatedBio, image: cloudImage, public_id: publicId },
         { new: true, runValidators: true }
      );

      return res.status(200).json({
         status: true,
         message: 'Author updated successfully',
         updateAuthor: updatedAuthor
      });
   } catch (error) {
      if (newUploadedPublicId) {
         await deleteFromCloud(newUploadedPublicId).catch(() => {});
      }
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};

export const deleteAuthor = async (req, res) => {
   try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
         return res.status(400).json({ status: false, message: 'Invalid author ID' });
      }

      const existingAuthor = await Author.findById(id);
      if (!existingAuthor) {
         return res.status(404).json({ status: false, message: 'No such author found' });
      }

      // Prevent deleting an author who still has books in the database
      const linkedBooksCount = await Book.countDocuments({ author_id: id });
      if (linkedBooksCount > 0) {
         return res.status(400).json({
            status: false,
            message: `Cannot delete author because ${linkedBooksCount} book(s) are linked to them`
         });
      }

      await Author.deleteOne({ _id: existingAuthor._id });

      if (existingAuthor.public_id) {
         await deleteFromCloud(existingAuthor.public_id);
      }

      return res.status(200).json({ status: true, message: 'Author deleted successfully' });
   } catch (error) {
      return res.status(500).json({ status: false, message: 'Server error: ' + error.message });
   }
};
