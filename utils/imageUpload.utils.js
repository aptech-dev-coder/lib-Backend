// import multer from 'multer'
// import path from 'node:path'
// const storage = multer.diskStorage({
//    destination:function(req,file,cb){
//       cb(null,'./public/upload')
//    },
//    filename:(req,file,cb)=>{
//       cb(null, file.fieldname  + "-" + Date.now()  + path.extname(file.originalname) )
//    }
// })
// const storage = multer.memoryStorage();
//only images are allowed.
// limit to 5mb per image.

// export const upload = multer({
//    storage : multer.memoryStorage()
// })

import multer from 'multer';

// Allowed image MIME types
const ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/avif'
];

// Completed the unfinished rules from your comments:
// 1. Only image files allowed
// 2. Max 5MB per image
const multerUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024 // 5 MB in bytes
    },
    fileFilter: (req, file, cb) => {
        if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only JPEG, PNG, GIF, WEBP, and AVIF images are allowed.'), false);
        }
    }
});

export const upload = multerUpload