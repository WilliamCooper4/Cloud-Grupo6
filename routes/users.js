import { Router } from 'express'
import { LogIn, register, GetUsersById, PutUsersById, DeleteUsers, GetAllUsers, refresh, logout} from '../controllers/users.routes.controllers.js';
import { verifyToken } from '../middlewares/auth.middlewares.js'
import { uploadAvatar } from '../middlewares/img.middlewares.js'

const router = Router()

router.get('/', verifyToken, GetAllUsers)

router.post('/register', uploadAvatar.single('image'), register);

router.post('/login', LogIn);

router.post('/refresh', refresh);
router.post('/logout', logout);

router.get('/:id', verifyToken, GetUsersById)

router.put('/:id', verifyToken, uploadAvatar.single('image'), PutUsersById)

router.delete('/:id', verifyToken, uploadAvatar.single('image'), DeleteUsers)

export default router
