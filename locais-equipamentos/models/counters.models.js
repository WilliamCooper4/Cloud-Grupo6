import mongoose from "mongoose";

export const counterSchema = new mongoose.Schema({
  tipo: {
    type: String,
    required: [true, 'modelo do contador é necessario']
  },
  id_local: {
    type: String,
    default: null
  },
  id_controlo: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});
