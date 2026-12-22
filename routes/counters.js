import { Router } from "express";
import { verifyToken } from "../middlewares/auth.middlewares.js";
import { AddCounter, EditCounter, DeleteCounter } from "../controllers/counters.routes.controller.js";


const router = Router();

router.post('/', verifyToken, AddCounter);

router.patch('/:id', verifyToken, EditCounter);

router.delete('/:id', verifyToken, DeleteCounter);

export default router;
