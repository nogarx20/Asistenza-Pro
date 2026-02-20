
import { Router } from 'express';
import { CompanyController } from './companies.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

const router = Router();
const controller = new CompanyController();

// Ruta pública para registro
router.post('/', controller.create);

// Rutas protegidas
router.get('/', authMiddleware, controller.list);
router.get('/me', authMiddleware, controller.getMe);
router.patch('/me/settings', authMiddleware, rbacMiddleware('settings.manage'), controller.updateSettings);

// Fix: Added missing routes for company update and delete to support Companies.tsx management view
router.patch('/:id', authMiddleware, controller.update);
router.delete('/:id', authMiddleware, controller.delete);

export default router;
