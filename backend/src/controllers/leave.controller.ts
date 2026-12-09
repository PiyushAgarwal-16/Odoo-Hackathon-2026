import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import prisma from '../config/database';
import { AppError } from '../middleware/error';

const parseLocalDate = (value: string | Date): Date => {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const [year, month, day] = value.split('-').map(Number);
        return new Date(year, month - 1, day, 0, 0, 0, 0);
    }
    const parsed = new Date(value);
    parsed.setHours(0, 0, 0, 0);
    return parsed;
};

const countLeaveDays = (start: Date, end: Date): number => {
    const startMidnight = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const endMidnight = new Date(end.getFullYear(), end.getMonth(), end.getDate());
    return Math.round((endMidnight.getTime() - startMidnight.getTime()) / (1000 * 60 * 60 * 24)) + 1;
};

export const requestLeave = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { leaveType, startDate, endDate, remarks } = req.body;

        // Get employee
        const employee = await prisma.employee.findUnique({
            where: { userId: req.user.userId },
        });

        if (!employee) {
            res.status(404).json({ error: 'Employee not found' });
            return;
        }

        const start = parseLocalDate(startDate);
        const end = parseLocalDate(endDate);

        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            res.status(400).json({ error: 'Invalid start or end date' });
            return;
        }

        if (end < start) {
            res.status(400).json({ error: 'End date must be on or after start date' });
            return;
        }

        if (start.getFullYear() !== end.getFullYear()) {
            res.status(400).json({ error: 'Leave request cannot span multiple calendar years. Please submit separate requests per year.' });
            return;
        }

        const days = countLeaveDays(start, end);
        const year = start.getFullYear();

        // Check for overlapping pending or approved leaves
        const overlappingLeave = await prisma.leave.findFirst({
            where: {
                employeeId: employee.id,
                status: { in: ['PENDING', 'APPROVED'] },
                startDate: { lte: end },
                endDate: { gte: start },
            },
        });

        if (overlappingLeave) {
            res.status(400).json({ error: 'You already have a pending or approved leave overlapping these dates' });
            return;
        }

        // Check leave allocation & reserve pending days
        const allocation = await prisma.leaveAllocation.findFirst({
            where: {
                employeeId: employee.id,
                leaveType,
                year,
            },
        });

        if (!allocation) {
            res.status(400).json({ error: `No leave allocation found for ${leaveType} in ${year}` });
            return;
        }

        const pendingLeaves = await prisma.leave.findMany({
            where: {
                employeeId: employee.id,
                leaveType,
                status: 'PENDING',
                startDate: { gte: new Date(year, 0, 1) },
                endDate: { lte: new Date(year, 11, 31, 23, 59, 59, 999) },
            },
        });

        const pendingDays = pendingLeaves.reduce(
            (sum, l) => sum + countLeaveDays(new Date(l.startDate), new Date(l.endDate)),
            0
        );

        const availableDays = allocation.allocatedDays - allocation.usedDays - pendingDays;

        if (days > availableDays) {
            res.status(400).json({
                error: `Insufficient leave balance. Requested: ${days} days, Available: ${Math.max(0, availableDays)} days (${pendingDays} pending)`,
            });
            return;
        }

        // Create leave request
        const leave = await prisma.leave.create({
            data: {
                employeeId: employee.id,
                leaveType,
                startDate: start,
                endDate: end,
                remarks,
                status: 'PENDING',
            },
        });

        res.status(201).json({
            message: 'Leave request submitted successfully',
            leave,
        });
    } catch (error) {
        console.error('Request leave error:', error);
        res.status(500).json({ error: 'Failed to submit leave request' });
    }
};

export const getLeaves = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { status, employeeId } = req.query;

        let whereClause: any = {};

        // Admin/HR can view all, employees can only view their own
        if (req.user.role === 'ADMIN' || req.user.role === 'HR') {
            if (employeeId) {
                whereClause.employeeId = employeeId as string;
            }
        } else {
            // Get employee ID for current user
            const employee = await prisma.employee.findUnique({
                where: { userId: req.user.userId },
            });

            if (!employee) {
                res.status(404).json({ error: 'Employee not found' });
                return;
            }

            whereClause.employeeId = employee.id;
        }

        if (status) {
            whereClause.status = status;
        }

        const leaves = await prisma.leave.findMany({
            where: whereClause,
            include: {
                employee: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        profilePicture: true,
                    },
                },
            },
            orderBy: {
                createdAt: 'desc',
            },
        });

        res.json({ leaves });
    } catch (error) {
        console.error('Get leaves error:', error);
        res.status(500).json({ error: 'Failed to fetch leave requests' });
    }
};

export const approveLeave = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { id } = req.params;
        const approverUserId = req.user.userId;

        await prisma.$transaction(async (tx) => {
            const leave = await tx.leave.findUnique({
                where: { id },
            });

            if (!leave) {
                throw new AppError('Leave request not found', 404);
            }

            if (leave.status !== 'PENDING') {
                throw new AppError('Leave request already processed', 400);
            }

            const start = parseLocalDate(leave.startDate);
            const end = parseLocalDate(leave.endDate);
            const days = countLeaveDays(start, end);
            const year = start.getFullYear();

            const allocation = await tx.leaveAllocation.findFirst({
                where: {
                    employeeId: leave.employeeId,
                    leaveType: leave.leaveType,
                    year,
                },
            });

            if (!allocation) {
                throw new AppError(`No leave allocation found for ${leave.leaveType} in ${year}`, 400);
            }

            const remainingDays = allocation.allocatedDays - allocation.usedDays;
            if (days > remainingDays) {
                throw new AppError(
                    `Insufficient leave balance to approve. Requested: ${days} days, Remaining: ${remainingDays} days`,
                    400
                );
            }

            await tx.leave.update({
                where: { id },
                data: {
                    status: 'APPROVED',
                    approvedBy: approverUserId,
                    approvedAt: new Date(),
                },
            });

            await tx.leaveAllocation.update({
                where: { id: allocation.id },
                data: {
                    usedDays: {
                        increment: days,
                    },
                },
            });

            for (let i = 0; i < days; i++) {
                const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 0, 0, 0, 0);
                await tx.attendance.upsert({
                    where: {
                        employeeId_date: {
                            employeeId: leave.employeeId,
                            date,
                        },
                    },
                    create: {
                        employeeId: leave.employeeId,
                        date,
                        status: 'LEAVE',
                    },
                    update: {
                        status: 'LEAVE',
                    },
                });
            }
        });

        res.json({ message: 'Leave approved successfully' });
    } catch (error) {
        if (error instanceof AppError) {
            res.status(error.statusCode).json({ error: error.message });
            return;
        }
        console.error('Approve leave error:', error);
        res.status(500).json({ error: 'Failed to approve leave' });
    }
};

export const rejectLeave = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { id } = req.params;

        const leave = await prisma.leave.findUnique({
            where: { id },
        });

        if (!leave) {
            res.status(404).json({ error: 'Leave request not found' });
            return;
        }

        if (leave.status !== 'PENDING') {
            res.status(400).json({ error: 'Leave request already processed' });
            return;
        }

        await prisma.leave.update({
            where: { id },
            data: {
                status: 'REJECTED',
                approvedBy: req.user!.userId,
                approvedAt: new Date(),
            },
        });

        res.json({ message: 'Leave rejected successfully' });
    } catch (error) {
        console.error('Reject leave error:', error);
        res.status(500).json({ error: 'Failed to reject leave' });
    }
};

export const getLeaveAllocations = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { employeeId, year } = req.query;

        let targetEmployeeId: string;

        if ((req.user.role === 'ADMIN' || req.user.role === 'HR') && employeeId) {
            const emp = await prisma.employee.findFirst({
                where: {
                    OR: [
                        { id: employeeId as string },
                        { userId: employeeId as string },
                    ],
                },
            });

            if (!emp) {
                res.status(404).json({ error: 'Employee not found' });
                return;
            }

            targetEmployeeId = emp.id;
        } else {
            const employee = await prisma.employee.findUnique({
                where: { userId: req.user.userId },
            });

            if (!employee) {
                res.status(404).json({ error: 'Employee not found' });
                return;
            }

            targetEmployeeId = employee.id;
        }

        const targetYear = year ? parseInt(year as string, 10) : new Date().getFullYear();

        const allocations = await prisma.leaveAllocation.findMany({
            where: {
                employeeId: targetEmployeeId,
                year: targetYear,
            },
        });

        res.json({ allocations });
    } catch (error) {
        console.error('Get leave allocations error:', error);
        res.status(500).json({ error: 'Failed to fetch leave allocations' });
    }
};

export const createLeaveAllocation = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { employeeId, leaveType, allocatedDays, year } = req.body;
        const targetYear = year || new Date().getFullYear();

        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
            select: { id: true },
        });

        if (!employee) {
            res.status(404).json({ error: 'Employee not found' });
            return;
        }

        const existing = await prisma.leaveAllocation.findFirst({
            where: {
                employeeId,
                leaveType,
                year: targetYear,
            },
        });

        if (existing) {
            res.status(400).json({ error: 'Leave allocation already exists for this type and year' });
            return;
        }

        const allocation = await prisma.leaveAllocation.create({
            data: {
                employeeId,
                leaveType,
                allocatedDays,
                year: targetYear,
            },
        });

        res.status(201).json({
            message: 'Leave allocation created successfully',
            allocation,
        });
    } catch (error) {
        console.error('Create leave allocation error:', error);
        res.status(500).json({ error: 'Failed to create leave allocation' });
    }
};

export const upsertLeaveAllocation = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { employeeId, leaveType, allocatedDays, year } = req.body;
        const targetYear = year || new Date().getFullYear();

        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
            select: { id: true },
        });

        if (!employee) {
            res.status(404).json({ error: 'Employee not found' });
            return;
        }

        const existing = await prisma.leaveAllocation.findUnique({
            where: {
                employeeId_leaveType_year: {
                    employeeId,
                    leaveType,
                    year: targetYear,
                },
            },
        });

        if (existing && allocatedDays < existing.usedDays) {
            res.status(400).json({
                error: `Allocated days (${allocatedDays}) cannot be less than already used days (${existing.usedDays})`,
            });
            return;
        }

        const allocation = await prisma.leaveAllocation.upsert({
            where: {
                employeeId_leaveType_year: {
                    employeeId,
                    leaveType,
                    year: targetYear,
                },
            },
            create: {
                employeeId,
                leaveType,
                allocatedDays,
                year: targetYear,
            },
            update: {
                allocatedDays,
            },
        });

        res.json({
            message: 'Leave allocation saved successfully',
            allocation,
        });
    } catch (error) {
        console.error('Upsert leave allocation error:', error);
        res.status(500).json({ error: 'Failed to save leave allocation' });
    }
};
