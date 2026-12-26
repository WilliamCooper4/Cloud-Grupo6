import mongoose from 'mongoose';
import { localSchema } from './local.models.js';
import { controloSchema } from './controlo.models.js';
import { counterSchema } from './counters.models.js';
export const Local = mongoose.model('locals', localSchema, 'locals');
export const Controlo = mongoose.model('controlls', controloSchema, 'controlls');
export const Counter = mongoose.model('contadores', counterSchema, 'contadores');
