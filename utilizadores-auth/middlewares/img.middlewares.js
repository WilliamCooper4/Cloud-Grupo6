import multer from 'multer';
// no disk storage of files
let storage = multer.memoryStorage();

// Filter to accept only images
const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) 
    cb(null, true);
  else 
    cb(new Error('Only images allowed!'), false);
};

// Export MULTER middleware
export const uploadAvatar = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: { fileSize: 2 * 1024 * 1024 }
});
