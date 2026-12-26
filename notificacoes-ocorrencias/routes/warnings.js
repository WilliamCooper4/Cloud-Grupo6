import { Router } from 'express';
import { occurrence } from '../controllers/occurrences.js';

const router = Router();
/**
 * @openapi
 * /warnings:
 *   get:
 *     tags: [Avisos]
 *     summary: "[Provisório] Listar avisos"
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
 * /warnings:
 *   post:
 *     tags: [Avisos]
 *     summary: "[Provisório] Criar aviso"
 *     description: Rota provisória sem persistência. A resposta não contém dados.
 *     responses:
 *       '201':
 *         description: Resposta vazia provisória
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.post('/', occurrence);
/**
 * @openapi
 * /warnings/{id}:
 *   delete:
 *     tags: [Avisos]
 *     summary: "[Provisório] Eliminar aviso"
 *     description: Rota provisória sem persistência. A resposta não contém dados.
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       '201':
 *         description: Resposta vazia provisória
 *       '429': { $ref: '#/components/responses/Error429' }
 *       '503': { $ref: '#/components/responses/Error503' }
 */
router.delete('/:id', occurrence);

export default router;
