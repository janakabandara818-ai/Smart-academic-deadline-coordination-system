import { Router } from 'express';
import { getDeadlines, createDeadline } from '../controllers/deadlineController.js';

const router = Router();

router.get('/', getDeadlines);
router.post('/', createDeadline);

export default router;
