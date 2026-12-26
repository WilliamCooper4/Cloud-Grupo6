import { Router } from 'express';
import { expressMiddleware } from '@as-integrations/express5';
import { verifyToken } from '../../middlewares/auth.middlewares.js';
import server from '../controllers/graphql.js';

const router = Router();
/**
 * @openapi
 * /graphql:
 *   post:
 *     tags: [Locais]
 *     summary: Consultar um local por GraphQL (proprietário, ADM ou MNT)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [query]
 *             properties:
 *               query: { type: string }
 *               variables: { type: object }
 *               operationName: { type: string }
 *           example:
 *             query: 'query Local($id: ID!) { location(id: $id) { nome contadores { id tipo leituras { leitura createdAt } } } }'
 *             variables: { id: '000000000000000000000001' }
 *     responses:
 *       '200': { description: Resultado GraphQL com data e eventuais errors }
 *       '400': { description: Pedido GraphQL inválido }
 *       '401': { $ref: '#/components/responses/Error401' }
 *       '429': { $ref: '#/components/responses/Error429' }
 */
router.post('/', verifyToken, expressMiddleware(server, {
  context: async ({ req }) => ({ user: req.user })
}));
export default router;
