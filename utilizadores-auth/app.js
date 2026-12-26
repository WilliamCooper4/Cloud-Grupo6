import { application } from '../shared/server.js';
import { v2 as cloudinary } from 'cloudinary';
import users from './routes/users.js';

cloudinary.config({
  cloud_name: process.env.C_CLOUD_NAME, api_key: process.env.C_API_KEY, api_secret: process.env.C_API_SECRET
});
export const app = application('utilizadores-auth');
app.use('/users', users);
