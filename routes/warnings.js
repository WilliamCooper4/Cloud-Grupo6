import { Router } from 'express';

const router =  Router();

router.get('/', (req, res) => { res.status(200).send(); });

router.post('/', (req, res) => { res.status(201).send(); });

router.delete('/:id', (req, res) => { res.status(201).send(); });

export default router
