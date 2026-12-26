import { Router } from 'express'
import { verifyToken } from '../../middlewares/auth.middlewares.js';
import { AddControlo, EditControlo, GetAllControlos, GetControloWithRelations, DeleteControler } from '../controllers/controlo.routes.controllers.js';

const router = Router()

/**
 * @openapi
 * /controllers:
 *   get:
 *     tags: [Controladores]
 *     summary: "Listar controladores por domínio"
 *     description: ADM e MNT veem todos os domínios.
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Controllers'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 */
router.get('/', verifyToken, GetAllControlos)

/**
 * @openapi
 * /controllers:
 *   post:
 *     tags: [Controladores]
 *     summary: "Criar controlador (ADM ou MNT)"
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       $ref: '#/components/requestBodies/CreateController'
 *     responses:
 *       '201':
 *         $ref: '#/components/responses/ControllerResult'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.post('/', verifyToken, AddControlo)

/**
 * @openapi
 * /controllers/{id}:
 *   get:
 *     tags: [Controladores]
 *     summary: "Consultar controlador e relações (ADM ou MNT)"
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Controllers'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '404': { $ref: '#/components/responses/Error404' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 */
router.get('/:id', verifyToken, GetControloWithRelations)

/**
 * @openapi
 * /controllers/{id}:
 *   put:
 *     tags: [Controladores]
 *     summary: "Editar controlador (ADM ou MNT)"
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     requestBody:
 *       $ref: '#/components/requestBodies/Controller'
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/ControllerResult'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '404': { $ref: '#/components/responses/Error404' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.put('/:id', verifyToken, EditControlo)

/**
 * @openapi
 * /controllers/{id}:
 *   delete:
 *     tags: [Controladores]
 *     summary: "Eliminar controlador sem locais ou controladores dependentes (ADM ou MNT)"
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
 */
router.delete('/:id', verifyToken, DeleteControler)

export default router
