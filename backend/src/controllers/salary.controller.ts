import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import prisma from '../config/database';
import { calculateSalaryComponents, validateSalaryComponents } from '../utils/salary';

export const getSalaryInfo = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { employeeId } = req.params;

        // Check permissions
        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
        });

        if (!employee) {
            res.status(404).json({ error: 'Employee not found' });
            return;
        }

        // Employees can only view their own salary
        if (req.user.role === 'EMPLOYEE' && employee.userId !== req.user.userId) {
            res.status(403).json({ error: 'Access denied' });
            return;
        }

        const salaryInfo = await prisma.salaryInfo.findUnique({
            where: { employeeId },
        });

        if (!salaryInfo) {
            res.status(404).json({ error: 'Salary information not found' });
            return;
        }

        res.json({ salaryInfo });
    } catch (error) {
        console.error('Get salary info error:', error);
        res.status(500).json({ error: 'Failed to fetch salary information' });
    }
};

export const updateSalaryInfo = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { employeeId } = req.params;
        const { monthlyWage } = req.body;

        // Validate monthly wage
        if (!monthlyWage || monthlyWage <= 0) {
            res.status(400).json({ error: 'Monthly wage must be greater than 0' });
            return;
        }

        // Check if employee exists
        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
        });

        if (!employee) {
            res.status(404).json({ error: 'Employee not found' });
            return;
        }

        // Calculate all salary components
        const components = calculateSalaryComponents(monthlyWage);

        // Validate components
        const validation = validateSalaryComponents(components);
        if (!validation.valid) {
            res.status(400).json({ error: validation.message });
            return;
        }

        // Upsert salary info
        const salaryInfo = await prisma.salaryInfo.upsert({
            where: { employeeId },
            update: components,
            create: {
                employeeId,
                ...components,
            },
        });

        res.json({
            message: 'Salary information updated successfully',
            salaryInfo,
        });
    } catch (error) {
        console.error('Update salary info error:', error);
        res.status(500).json({ error: 'Failed to update salary information' });
    }
};

export const calculateSalary = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { monthlyWage } = req.body;

        if (!monthlyWage || monthlyWage <= 0) {
            res.status(400).json({ error: 'Monthly wage must be greater than 0' });
            return;
        }

        const components = calculateSalaryComponents(monthlyWage);

        const validation = validateSalaryComponents(components);
        if (!validation.valid) {
            res.status(400).json({ error: validation.message });
            return;
        }

        res.json({ components });
    } catch (error) {
        console.error('Calculate salary error:', error);
        res.status(500).json({ error: 'Failed to calculate salary' });
    }
};
// ... existing methods ...

export const getSalarySlip = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { employeeId } = req.params;
        const { month, year } = req.query;

        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
        });

        if (!employee) {
            res.status(404).json({ error: 'Employee not found' });
            return;
        }

        // Check permissions (Admin, HR, or Self)
        if (req.user.role !== 'ADMIN' && req.user.role !== 'HR' && employee.userId !== req.user.userId) {
            res.status(403).json({ error: 'Access denied' });
            return;
        }

        const now = new Date();
        const targetYear = year ? parseInt(year as string, 10) : now.getFullYear();
        const targetMonth = month ? parseInt(month as string, 10) : now.getMonth() + 1; // 1-indexed (1..12)

        const firstDay = new Date(targetYear, targetMonth - 1, 1);
        const lastDay = new Date(targetYear, targetMonth, 0, 23, 59, 59, 999);
        const totalDaysInMonth = lastDay.getDate();

        // Get salary info (contractual)
        const salaryInfo = await prisma.salaryInfo.findUnique({
            where: { employeeId },
        });

        if (!salaryInfo) {
            res.status(404).json({ error: 'Salary information not found' });
            return;
        }

        // Get attendance records
        const attendances = await prisma.attendance.findMany({
            where: {
                employeeId,
                date: {
                    gte: firstDay,
                    lte: lastDay,
                },
            },
        });

        // Get approved leaves that overlap with this month
        const leaves = await prisma.leave.findMany({
            where: {
                employeeId,
                status: 'APPROVED',
                startDate: { lte: lastDay },
                endDate: { gte: firstDay },
            },
        });

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const joiningDate = new Date(employee.dateOfJoining);
        joiningDate.setHours(0, 0, 0, 0);

        const isCurrentMonth = targetYear === today.getFullYear() && targetMonth - 1 === today.getMonth();

        let payableDays = 0;
        const attendanceMap = new Map<string, typeof attendances[number]>();
        attendances.forEach((a) => {
            const d = new Date(a.date);
            attendanceMap.set(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`, a);
        });

        for (let day = 1; day <= totalDaysInMonth; day++) {
            const currentDate = new Date(targetYear, targetMonth - 1, day);
            if (currentDate < joiningDate) {
                continue;
            }

            const key = `${currentDate.getFullYear()}-${currentDate.getMonth()}-${currentDate.getDate()}`;
            const attendance = attendanceMap.get(key);
            const dayOfWeek = currentDate.getDay(); // 0 = Sun, 6 = Sat

            if (attendance) {
                if (attendance.status === 'PRESENT') {
                    payableDays += 1;
                } else if (attendance.status === 'HALF_DAY') {
                    payableDays += 0.5;
                } else if (attendance.status === 'LEAVE') {
                    const isPaidLeave = leaves.some((leave) => {
                        const start = new Date(leave.startDate);
                        const end = new Date(leave.endDate);
                        start.setHours(0, 0, 0, 0);
                        end.setHours(23, 59, 59, 999);

                        return (
                            currentDate >= start &&
                            currentDate <= end &&
                            (leave.leaveType === 'PAID' || leave.leaveType === 'SICK')
                        );
                    });

                    if (isPaidLeave) {
                        payableDays += 1;
                    }
                }
            } else if (currentDate > today) {
                // Project remaining days in the current month as payable unless marked absent/unpaid leave
                if (isCurrentMonth) {
                    payableDays += 1;
                }
            } else {
                // Past/today without attendance record: weekends are paid (5-day week), weekdays are unpaid absences
                if (dayOfWeek === 0 || dayOfWeek === 6) {
                    payableDays += 1;
                }
            }
        }

        const calculatedComponents = calculateSalaryComponents(
            salaryInfo.monthlyWage,
            payableDays,
            totalDaysInMonth
        );

        res.json({
            meta: {
                month: targetMonth,
                year: targetYear,
                totalDays: totalDaysInMonth,
                payableDays,
            },
            contractualSalary: salaryInfo,
            payableSalary: calculatedComponents,
        });
    } catch (error) {
        console.error('Get salary slip error:', error);
        res.status(500).json({ error: 'Failed to generate salary slip' });
    }
};
