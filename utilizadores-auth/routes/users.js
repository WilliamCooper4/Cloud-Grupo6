import { Router } from 'express'
import { LogIn, register, GetUsersById, PutUsersById, DeleteUsers, GetAllUsers, refresh, logout} from '../controllers/users.routes.controllers.js';
import { verifyToken } from '../../middlewares/auth.middlewares.js'
import { uploadAvatar } from '../middlewares/img.middlewares.js'

const router = Router()

/**
 * @openapi
 * /users:
 *   get:
 *     tags: [Utilizadores]
 *     summary: Listar utilizadores (ADM)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/Page'
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Users'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 */
router.get('/', verifyToken, GetAllUsers)

/**
 * @openapi
 * /users/register:
 *   post:
 *     tags: [Utilizadores]
 *     summary: Registar utilizador e iniciar sessão
 *     description: Admite imagem até 2 MB. O registo pode enviar email.
 *     requestBody:
 *       $ref: '#/components/requestBodies/Register'
 *     responses:
 *       '201':
 *         $ref: '#/components/responses/Session'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '409': { $ref: '#/components/responses/Error409' }
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.post('/register', uploadAvatar.single('image'), register);

/**
 * @openapi
 * /users/login:
 *   post:
 *     tags: [Utilizadores]
 *     summary: Iniciar sessão
 *     description: Copia accessToken para Authorize, sem o prefixo Bearer. A resposta também define o cookie jwt.
 *     requestBody:
 *       $ref: '#/components/requestBodies/Login'
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Session'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.post('/login', LogIn);

/**
 * @openapi
 * /users/refresh:
 *   post:
 *     tags: [Utilizadores]
 *     summary: Renovar o token de acesso
 *     description: Usa o cookie jwt enviado pelo navegador. O cookie Secure pode exigir HTTPS.
 *     security: [{ jwtCookie: [] }]
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Access'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '429': { $ref: '#/components/responses/Error429' }
 */
router.post('/refresh', refresh);
/**
 * @openapi
 * /users/logout:
 *   post:
 *     tags: [Utilizadores]
 *     summary: Terminar a sessão
 *     description: Revoga o refresh token do cookie jwt. Sem cookie, a sessão já está desligada.
 *     security: [{ jwtCookie: [] }, {}]
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Message'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '429': { $ref: '#/components/responses/Error429' }
 */
router.post('/logout', logout);

/**
 * @openapi
 * /users/{id}:
 *   get:
 *     tags: [Utilizadores]
 *     summary: Consultar o próprio perfil ou outro perfil (ADM)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/UserResult'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '404': { $ref: '#/components/responses/Error404' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 */
router.get('/:id', verifyToken, GetUsersById)

/**
 * @openapi
 * /users/{id}:
 *   put:
 *     tags: [Utilizadores]
 *     summary: Atualizar perfil
 *     description: O próprio utilizador ou um ADM pode editar o perfil. Só ADM pode alterar active e accessAdmin.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     requestBody:
 *       $ref: '#/components/requestBodies/UpdateUser'
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/UserResult'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '404': { $ref: '#/components/responses/Error404' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.put('/:id', verifyToken, uploadAvatar.single('image'), PutUsersById)

/**
 * @openapi
 * /users/{id}:
 *   delete:
 *     tags: [Utilizadores]
 *     summary: Eliminar perfil sem locais associados
 *     description: Apenas o próprio ou ADM. Pode remover a imagem e enviar email.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Result'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '404': { $ref: '#/components/responses/Error404' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.delete('/:id', verifyToken, uploadAvatar.single('image'), DeleteUsers)

export default router
