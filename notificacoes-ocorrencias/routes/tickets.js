import { Router } from 'express';
import { occurrence } from '../controllers/occurrences.js';

const router = Router();
/**
 * @openapi
 * /tickets:
 *   get:
 *     tags: [Tickets]
 *     summary: "[Provisório] Listar tickets"
 *     description: Rota provisória sem persistência. A resposta não contém dados.
 *     responses:
 *       '200':
 *         description: Resposta vazia provisória
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.get('/', occurrence);
/**
 * @openapi
 * /tickets:
 *   post:
 *     tags: [Tickets]
 *     summary: "[Provisório] Criar ticket"
 *     description: Rota provisória sem persistência. A resposta não contém dados.
 *     responses:
 *       '501':
 *         description: Operação por implementar
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.post('/', occurrence);
/**
 * @openapi
 * /tickets/{id}:
 *   get:
 *     tags: [Tickets]
 *     summary: "[Provisório] Consultar ticket"
 *     description: Rota provisória sem persistência. A resposta não contém dados.
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       '501':
 *         description: Operação por implementar
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.get('/:id', occurrence);
/**
 * @openapi
 * /tickets/{id}:
 *   put:
 *     tags: [Tickets]
 *     summary: "[Provisório] Substituir ticket"
 *     description: Rota provisória sem persistência. A resposta não contém dados.
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       '501':
 *         description: Operação por implementar
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.put('/:id', occurrence);
/**
 * @openapi
 * /tickets/{id}:
 *   patch:
 *     tags: [Tickets]
 *     summary: "[Provisório] Editar ticket"
 *     description: Rota provisória sem persistência. A resposta não contém dados.
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       '501':
 *         description: Operação por implementar
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.patch('/:id', occurrence);
/**
 * @openapi
 * /tickets/{id}:
 *   delete:
 *     tags: [Tickets]
 *     summary: "[Provisório] Eliminar ticket"
 *     description: Rota provisória sem persistência. A resposta não contém dados.
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       '501':
 *         description: Operação por implementar
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.delete('/:id', occurrence);

export default router;
