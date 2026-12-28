import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
    cloud_name: process.env.CLOUD_NAME,
    api_key: process.env.API_KEY,
    api_secret: process.env.API_SECRET
});

export const uploadOnCloud = (fileBuffer) => {
    return new Promise((resolve, reject) => {
        if (!fileBuffer) {
            return reject(new Error('No file buffer provided for Cloudinary upload.'));
        }

        const stream = cloudinary.uploader.upload_stream(
            {
                folder: 'book-library',
                resource_type: 'image',
                // FIX: Removed raw `uploadFile` buffer from options object and removed video format `webm`
                allowed_formats: ['png', 'jpeg', 'jpg', 'gif', 'avif', 'webp']
            },
            (err, result) => {
                // FIX: Reject with an Error instance so `error.message` works in controller catch blocks
                if (err) {
                    return reject(new Error(err.message || 'Cloudinary upload failed'));
                }
                return resolve(result);
            }
        );

        stream.end(fileBuffer);
    });
};

export const deleteFromCloud = async (publicId) => {
    try {
        if (!publicId) return null; // Guard against null/undefined publicId
        return await cloudinary.uploader.destroy(publicId);
    } catch (error) {
        console.error('Cloudinary delete error:', error.message);
        return null;
    }
};
