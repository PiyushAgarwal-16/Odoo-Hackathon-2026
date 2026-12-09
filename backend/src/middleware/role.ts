import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import prisma from '../config/database';

export const checkAdmin = (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
    }

    if (req.user.role !== 'ADMIN' && req.user.role !== 'HR') {
        res.status(403).json({ error: 'Access denied. Admin or HR role required.' });
        return;
    }

    next();
};

export const checkEmployee = (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
    }

    next();
};

export const checkAdminOrSelf = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        if (req.user.role === 'ADMIN' || req.user.role === 'HR') {
            next();
            return;
        }

        const targetEmployeeId = req.params.id || req.params.employeeId;

        const employee = await prisma.employee.findUnique({
            where: { userId: req.user.userId },
            select: { id: true },
        });

        if (employee && employee.id === targetEmployeeId) {
            next();
            return;
        }

        res.status(403).json({ error: 'Access denied' });
    } catch (error) {
        console.error('Authorization check error:', error);
        res.status(500).json({ error: 'Authorization check failed' });
    }
};
