import { Router } from 'express';
import {
  login, logout, getMe, createUser, getUsers, updateUserStatus,
} from '../controllers/authController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.post('/login', login);
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);

router.get('/users', protect, authorize('admin'), getUsers);
router.post('/users', protect, authorize('admin'), createUser);
router.patch('/users/:id/status', protect, authorize('admin'), updateUserStatus);

export default router;
