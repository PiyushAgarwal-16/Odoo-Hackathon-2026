import { Router } from 'express';
import { body, query } from 'express-validator';
import * as attendanceController from '../controllers/attendance.controller';
import { authenticate } from '../middleware/auth';
import { checkAdmin } from '../middleware/role';
import { validate } from '../middleware/validation';

const router = Router();

// Check-in
router.post('/check-in', authenticate, attendanceController.checkIn);

// Check-out
router.post('/check-out', authenticate, attendanceController.checkOut);

// Mark attendance for an employee (Admin/HR)
router.post(
    '/mark',
    authenticate,
    checkAdmin,
    [
        body('employeeId').notEmpty().withMessage('Employee ID is required'),
        body('status').isIn(['PRESENT', 'ABSENT', 'HALF_DAY', 'LEAVE']).withMessage('Invalid attendance status'),
        body('date').optional().isISO8601().withMessage('Valid date is required'),
    ],
    validate,
    attendanceController.markAttendance
);

// Get today's attendance
router.get('/today', authenticate, attendanceController.getTodayAttendance);

// Get attendances (with filters)
router.get(
    '/',
    authenticate,
    [
        query('employeeId').optional().isString(),
        query('startDate').optional().isISO8601(),
        query('endDate').optional().isISO8601(),
        query('month').optional().isInt({ min: 1, max: 12 }),
        query('year').optional().isInt(),
    ],
    validate,
    attendanceController.getAttendances
);

// Get attendance stats
router.get(
    '/stats',
    authenticate,
    [
        query('employeeId').optional().isString(),
        query('month').optional().isInt({ min: 1, max: 12 }),
        query('year').optional().isInt(),
    ],
    validate,
    attendanceController.getAttendanceStats
);

export default router;
