import mongoose from 'mongoose';

export const usersSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, 'Username is necessary']
  },
  name: {
    type: String,
    required: [true, 'Name is necessary']
  },
  email: {
    type: String,
    required: [true, 'Email is necessary']
  },
  password: {
    type: String,
    required: [true, 'Password is necessary']
  },
  active: {
    type: Boolean,
    default: true
  },
  accessAdmin: {
    type: String,
    default: null
  },
  refreshToken: {
    type: String,
    default: null
  },
  profile_image: {
    type: String,
    default: null
  },
  cloudinary_id: {
    type: String,
    default: null
  }
}, {
  timestamps: false
});
