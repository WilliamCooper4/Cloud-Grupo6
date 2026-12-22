import mongoose from "mongoose";

export const avisoSchema = mongoose.Schema({
  userId: {
    type: String,
    required: [true, 'user is required']
  },
  titulo: {
    type: String,
    required: [true, 'titulo is necessary']
  },
  text: {
    type: String,
    required: [true, 'text is necessary']
  },
  visivel: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: false // remove createdAt and updatedAt fields
});
