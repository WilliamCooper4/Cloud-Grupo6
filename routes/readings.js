import { Router } from 'express'
import {AddLeitura, DeleteLeitura} from '../controllers/leituras.routes.controllers.js'
import { verifyToken } from '../middlewares/auth.middlewares.js'

const router = Router()

/**
 * @openapi
 * /readings:
 *   post:
 *     tags: [Leituras]
 *     summary: "Registar leitura (ADM ou MNT)"
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       $ref: '#/components/requestBodies/CreateReading'
 *     responses:
 *       '201':
 *         $ref: '#/components/responses/ReadingResult'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '404': { $ref: '#/components/responses/Error404' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.post('/', verifyToken, AddLeitura)

/**
 * @openapi
 * /readings/{id}:
 *   delete:
 *     tags: [Leituras]
 *     summary: "Eliminar leitura (ADM ou MNT)"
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
router.delete('/:id', verifyToken, DeleteLeitura)

export default router
