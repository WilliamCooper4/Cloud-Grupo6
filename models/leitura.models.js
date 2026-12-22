import mongoose from "mongoose";

export const leituraSchma = new mongoose.Schema({
  leitura: {
    type: Number,
    required: [true, 'a leituraprecisa de ter algum valor']
  },
  id_contador: {
    type: String,
    required: [true, 'qual o contador que mandou ésta leitura?']
  },
  Anomalo: {
    type: Boolean,
    default: false
  },
  Relatorio: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});
