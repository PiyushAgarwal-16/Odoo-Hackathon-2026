import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import prisma from '../config/database';
import { hashPassword, comparePassword, generateRandomPassword, validatePassword } from '../utils/password';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { generateLoginId } from '../utils/loginId';

export const signup = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const {
            firstName,
            lastName,
            email,
            role = 'EMPLOYEE',
            dateOfJoining,
            phone,
            department,
            jobPosition,
            company,
            location,
            managerId,
        } = req.body;

        // Check if email already exists
        const existingUser = await prisma.user.findUnique({
            where: { email },
        });

        if (existingUser) {
            res.status(400).json({ error: 'Email already exists' });
            return;
        }

        if (managerId) {
            const manager = await prisma.employee.findUnique({
                where: { id: managerId },
                select: { id: true },
            });
            if (!manager) {
                res.status(400).json({ error: 'Selected manager not found' });
                return;
            }
        }

        const joiningDate = dateOfJoining ? new Date(dateOfJoining) : new Date();
        if (isNaN(joiningDate.getTime())) {
            res.status(400).json({ error: 'Invalid date of joining' });
            return;
        }

        // Generate random password
        const generatedPassword = generateRandomPassword();
        const hashedPassword = await hashPassword(generatedPassword);

        const currentYear = new Date().getFullYear();

        // Create user, employee, and default leave allocations in a transaction
        const result = await prisma.$transaction(async (tx) => {
            const loginId = await generateLoginId(firstName, lastName, joiningDate, tx);

            const user = await tx.user.create({
                data: {
                    loginId,
                    email,
                    password: hashedPassword,
                    role,
                },
            });

            const employee = await tx.employee.create({
                data: {
                    userId: user.id,
                    employeeCode: loginId,
                    firstName: firstName.trim(),
                    lastName: lastName.trim(),
                    phone: phone || null,
                    department: department || null,
                    jobPosition: jobPosition || null,
                    company: company || process.env.COMPANY_NAME || 'Odoo India',
                    location: location || null,
                    managerId: managerId || null,
                    dateOfJoining: joiningDate,
                },
            });

            await tx.leaveAllocation.createMany({
                data: [
                    { employeeId: employee.id, leaveType: 'PAID', allocatedDays: 24, usedDays: 0, year: currentYear },
                    { employeeId: employee.id, leaveType: 'SICK', allocatedDays: 7, usedDays: 0, year: currentYear },
                    { employeeId: employee.id, leaveType: 'UNPAID', allocatedDays: 5, usedDays: 0, year: currentYear },
                ],
            });

            return { user, employee, loginId };
        });

        res.status(201).json({
            message: 'Employee created successfully',
            loginId: result.loginId,
            generatedPassword,
            employee: {
                id: result.employee.id,
                employeeCode: result.employee.employeeCode,
                firstName: result.employee.firstName,
                lastName: result.employee.lastName,
                email: result.user.email,
                role: result.user.role,
                department: result.employee.department,
                jobPosition: result.employee.jobPosition,
            },
        });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ error: 'Failed to create employee' });
    }
};

export const signin = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { loginId, password } = req.body;

        // Find user by loginId or email
        const user = await prisma.user.findFirst({
            where: {
                OR: [
                    { loginId },
                    { email: loginId },
                ],
            },
            include: {
                employee: true,
            },
        });

        if (!user) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }

        // Verify password
        const isPasswordValid = await comparePassword(password, user.password);

        if (!isPasswordValid) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }

        // Generate tokens
        const tokenPayload = {
            userId: user.id,
            loginId: user.loginId,
            role: user.role,
        };

        const accessToken = generateAccessToken(tokenPayload);
        const refreshToken = generateRefreshToken(tokenPayload);

        // Save refresh token
        await prisma.user.update({
            where: { id: user.id },
            data: { refreshToken },
        });

        res.json({
            message: 'Login successful',
            accessToken,
            refreshToken,
            isFirstLogin: user.isFirstLogin,
            user: {
                id: user.id,
                loginId: user.loginId,
                email: user.email,
                role: user.role,
                employeeId: user.employee?.id,
                firstName: user.employee?.firstName,
                lastName: user.employee?.lastName,
            },
        });
    } catch (error) {
        console.error('Signin error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
};

export const refreshToken = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { refreshToken } = req.body;

        if (!refreshToken) {
            res.status(400).json({ error: 'Refresh token required' });
            return;
        }

        // Verify refresh token
        const payload = verifyRefreshToken(refreshToken);

        // Check if token matches stored token
        const user = await prisma.user.findUnique({
            where: { id: payload.userId },
        });

        if (!user || user.refreshToken !== refreshToken) {
            res.status(401).json({ error: 'Invalid refresh token' });
            return;
        }

        // Generate new access token
        const tokenPayload = {
            userId: user.id,
            loginId: user.loginId,
            role: user.role,
        };

        const accessToken = generateAccessToken(tokenPayload);

        res.json({ accessToken });
    } catch (error) {
        console.error('Refresh token error:', error);
        res.status(401).json({ error: 'Invalid refresh token' });
    }
};

export const logout = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        // Clear refresh token
        await prisma.user.update({
            where: { id: req.user.userId },
            data: { refreshToken: null },
        });

        res.json({ message: 'Logout successful' });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ error: 'Logout failed' });
    }
};

export const changePassword = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { currentPassword, newPassword } = req.body;

        // Validate new password
        const validation = validatePassword(newPassword);
        if (!validation.valid) {
            res.status(400).json({ error: validation.message });
            return;
        }

        // Get user
        const user = await prisma.user.findUnique({
            where: { id: req.user.userId },
        });

        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        // Verify current password
        const isPasswordValid = await comparePassword(currentPassword, user.password);

        if (!isPasswordValid) {
            res.status(401).json({ error: 'Current password is incorrect' });
            return;
        }

        // Hash new password
        const hashedPassword = await hashPassword(newPassword);

        // Update password and set isFirstLogin to false
        await prisma.user.update({
            where: { id: req.user.userId },
            data: {
                password: hashedPassword,
                isFirstLogin: false,
            },
        });

        res.json({ message: 'Password changed successfully' });
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ error: 'Password change failed' });
    }
};

export const resetEmployeePassword = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        const { employeeId } = req.params;

        const employee = await prisma.employee.findUnique({
            where: { id: employeeId },
            include: {
                user: {
                    select: {
                        id: true,
                        loginId: true,
                        email: true,
                    },
                },
            },
        });

        if (!employee || !employee.user) {
            res.status(404).json({ error: 'Employee not found' });
            return;
        }

        if (employee.userId === req.user.userId) {
            res.status(400).json({ error: 'Use change-password to update your own password' });
            return;
        }

        const generatedPassword = generateRandomPassword();
        const hashedPassword = await hashPassword(generatedPassword);

        await prisma.user.update({
            where: { id: employee.userId },
            data: {
                password: hashedPassword,
                isFirstLogin: true,
                refreshToken: null,
            },
        });

        res.json({
            message: 'Temporary password regenerated successfully',
            loginId: employee.user.loginId,
            generatedPassword,
        });
    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({ error: 'Failed to reset password' });
    }
};
