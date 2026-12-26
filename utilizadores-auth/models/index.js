import mongoose from 'mongoose';
import { usersSchema } from './Users.models.js';
export const User = mongoose.model('utilizadores', usersSchema, 'utilizadores');
