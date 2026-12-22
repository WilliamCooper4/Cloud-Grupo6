import { Router } from 'express'
import { verifyToken } from '../middlewares/auth.middlewares.js';
import { AddControlo, EditControlo, GetAllControlos, GetControloWithRelations, DeleteControler } from '../controllers/controlo.routes.controllers.js';

const router = Router()

router.get('/', verifyToken, GetAllControlos)

router.post('/', verifyToken, AddControlo)

router.get('/:id', verifyToken, GetControloWithRelations)

router.put('/:id', verifyToken, EditControlo)

router.delete('/:id', verifyToken, DeleteControler)

export default router
