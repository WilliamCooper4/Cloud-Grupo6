import { Router } from 'express'
import {AddLeitura, DeleteLeitura} from '../controllers/leituras.routes.controllers.js'
import { verifyToken } from '../middlewares/auth.middlewares.js'

const router = Router()

router.post('/', verifyToken, AddLeitura)

router.delete('/:id', verifyToken, DeleteLeitura)

export default router
