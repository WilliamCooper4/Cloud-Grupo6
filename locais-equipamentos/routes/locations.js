import express from 'express';
import {AddLocal, EditLocal, GetLocalById, GetyourLocals, DeleteLocals} from '../controllers/local.routes.controllers.js'
import { verifyToken } from '../../middlewares/auth.middlewares.js'

const router = express.Router();

// GET all user locations
/**
 * @openapi
 * /locations:
 *   get:
 *     tags: [Locais]
 *     summary: Listar locais do utilizador
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/Page'
 *       - $ref: '#/components/parameters/Maintenance'
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/Locations'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 */
router.get('/', verifyToken, GetyourLocals);

//GET location
/**
 * @openapi
 * /locations/{id}:
 *   get:
 *     tags: [Locais]
 *     summary: Consultar local com contadores e leituras
 *     description: Sem filtros, consulta o mês anterior em UTC. Acesso do proprietário, ADM ou MNT.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *       - $ref: '#/components/parameters/Month'
 *       - $ref: '#/components/parameters/Year'
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/LocationResult'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '404': { $ref: '#/components/responses/Error404' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.get('/:id', verifyToken, GetLocalById);

// POST a new location
/**
 * @openapi
 * /locations:
 *   post:
 *     tags: [Locais]
 *     summary: Criar local (ADM ou MNT)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       $ref: '#/components/requestBodies/CreateLocation'
 *     responses:
 *       '201':
 *         $ref: '#/components/responses/CreatedLocation'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.post('/', verifyToken, AddLocal);

// PUT to update a location
/**
 * @openapi
 * /locations/{id}:
 *   put:
 *     tags: [Locais]
 *     summary: Editar local
 *     description: Proprietário, ADM ou MNT. Só ADM pode alterar domain, userId e controllerId.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     requestBody:
 *       $ref: '#/components/requestBodies/Location'
 *     responses:
 *       '200':
 *         $ref: '#/components/responses/LocationResult'
 *       '400': { $ref: '#/components/responses/Error400' }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '403': { $ref: '#/components/responses/Error403' }
 *       '404': { $ref: '#/components/responses/Error404' }
 *       '500': { $ref: '#/components/responses/Error500' }
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.put('/:id', verifyToken, EditLocal);

// DELETE a location
/**
 * @openapi
 * /locations/{id}:
 *   delete:
 *     tags: [Locais]
 *     summary: Eliminar local, contadores e leituras (ADM ou MNT)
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
router.delete('/:id', verifyToken, DeleteLocals);

export default router;
