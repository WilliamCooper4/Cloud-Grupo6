import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middlewares.js";
import { AddCounter, EditCounter, DeleteCounter, GetCounter } from "../controllers/counters.routes.controller.js";


const router = Router();

/**
 * @openapi
 * /counters/{id}:
 *   get:
 *     tags: [Contadores]
 *     summary: Consultar contador (ADM ou MNT)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       '200': { $ref: '#/components/responses/CounterResult' }
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '404': { $ref: '#/components/responses/Error404' }
 */
router.get('/:id', verifyToken, GetCounter);

/**
 * @openapi
 * /counters:
 *   post:
 *     tags: [Contadores]
 *     summary: "Criar contador (ADM ou MNT)"
 *     description: Indica id_local ou id_controlo, nunca ambos.
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       $ref: '#/components/requestBodies/CreateCounter'
 *     responses:
 *       '201':
 *         $ref: '#/components/responses/CounterResult'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.post('/', verifyToken, AddCounter);

/**
 * @openapi
 * /counters/{id}:
 *   patch:
 *     tags: [Contadores]
 *     summary: "Editar contador (ADM ou MNT)"
 *     description: Ao mudar a associação, a anterior é removida.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     requestBody:
 *       $ref: '#/components/requestBodies/EditCounter'
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/CounterResult'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '404': { $ref: '#/components/responses/Error404' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.patch('/:id', verifyToken, EditCounter);

/**
 * @openapi
 * /counters/{id}:
 *   delete:
 *     tags: [Contadores]
 *     summary: "Eliminar contador (ADM ou MNT)"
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
router.delete('/:id', verifyToken, DeleteCounter);

export default router;
