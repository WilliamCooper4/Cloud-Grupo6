import { Router } from 'express';
import { occurrence } from '../controllers/occurrences.js';

const router = Router();
router.get('/', occurrence);
router.post('/', occurrence);
router.get('/:id', occurrence);
router.put('/:id', occurrence);
router.patch('/:id', occurrence);
router.delete('/:id', occurrence);
export default router;
