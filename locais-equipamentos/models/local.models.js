import mongoose from "mongoose";

export const localSchema = mongoose.Schema({
  nome: {
    type: String,
    required: [true, 'Name is necessary']
  },
  local: {
    type: String,
    required: [true, 'local is necessary']
  },
  domain: {
    type: String,
    required: [true, 'Domain is necessary']
  },
  userId: {
    type: String,
    required: [true, 'User is necessary']
  },
  controllerId: {
    type: String,
    required: [true, 'This location needs a controller']
  }
}, {
  timestamps: false
});
