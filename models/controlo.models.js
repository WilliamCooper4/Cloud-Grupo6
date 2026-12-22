import mongoose from "mongoose";

export const controloSchema = mongoose.Schema({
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
  controllerId: {
    type: String,
    default: null
  }
}, {
  timestamps: false // remove createdAt and updatedAt fields
});
