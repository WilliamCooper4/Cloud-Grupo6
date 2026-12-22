import express from 'express';
import {AddLocal, EditLocal, GetLocalById, GetyourLocals, DeleteLocals} from '../controllers/local.routes.controllers.js'
import { verifyToken } from '../middlewares/auth.middlewares.js'

const router = express.Router();

// GET all user locations
router.get('/', verifyToken, GetyourLocals);

//GET location
router.get('/:id', verifyToken, GetLocalById);

// POST a new location
router.post('/', verifyToken, AddLocal);

// PUT to update a location
router.put('/:id', verifyToken, EditLocal);

// DELETE a location
router.delete('/:id', verifyToken, DeleteLocals);

export default router;
