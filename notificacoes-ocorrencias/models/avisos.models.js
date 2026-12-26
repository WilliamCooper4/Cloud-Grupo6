import mongoose from 'mongoose';

const fields = {
  userId: { type: String, default: null },
  titulo: { type: String, required: true, trim: true, maxlength: 150 },
  text: { type: String, required: true, trim: true, maxlength: 4000 }
};
const options = { timestamps: true, versionKey: false };
export const Warning = mongoose.model('Warning', new mongoose.Schema({
  ...fields, visivel: { type: Boolean, default: true },
  readingId: String, id_contador: String, leitura: Number, limite: Number
}, options), 'avisos');

export const Ticket = mongoose.model('Ticket', new mongoose.Schema({
  ...fields, warningId: mongoose.Schema.Types.ObjectId,
  estado: { type: String, enum: ['aberto', 'em_tratamento', 'resolvido'], default: 'aberto' }
}, options), 'tickets');
