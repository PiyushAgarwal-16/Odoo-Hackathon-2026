import { Prisma } from '@prisma/client';
import prisma from '../config/database';

const COMPANY_CODE = process.env.COMPANY_CODE || 'OI';

/**
 * Generate login ID in format: OIJODO20260001
 * OI = Company Code (Odoo India)
 * JODO = First two letters of first name + first two letters of last name
 * 2026 = Year of joining
 * 0001 = Serial number for that year
 */
export const generateLoginId = async (
    firstName: string,
    lastName: string,
    dateOfJoining: Date,
    tx?: Prisma.TransactionClient
): Promise<string> => {
    const db = tx || prisma;

    // Get first two letters of first name and last name (uppercase, padded if < 2 chars)
    const firstInitials = (firstName.replace(/[^a-zA-Z]/g, '') + 'XX').substring(0, 2).toUpperCase();
    const lastInitials = (lastName.replace(/[^a-zA-Z]/g, '') + 'XX').substring(0, 2).toUpperCase();
    const nameCode = firstInitials + lastInitials;

    // Get year of joining
    const year = dateOfJoining.getFullYear();
    const yearStr = year.toString();

    const startOfYear = new Date(year, 0, 1);
    const endOfYear = new Date(year, 11, 31, 23, 59, 59, 999);

    const employees = await db.employee.findMany({
        where: {
            OR: [
                {
                    dateOfJoining: {
                        gte: startOfYear,
                        lte: endOfYear,
                    },
                },
                {
                    employeeCode: {
                        startsWith: COMPANY_CODE,
                        contains: yearStr,
                    },
                },
            ],
        },
        select: {
            employeeCode: true,
        },
    });

    let maxSerial = 0;

    for (const emp of employees) {
        const codeYear = emp.employeeCode.slice(-8, -4);
        if (codeYear === yearStr) {
            const serial = parseInt(emp.employeeCode.slice(-4), 10);
            if (!isNaN(serial) && serial > maxSerial) {
                maxSerial = serial;
            }
        }
    }

    const serialNumber = maxSerial + 1;
    const serialStr = serialNumber.toString().padStart(4, '0');

    return `${COMPANY_CODE}${nameCode}${yearStr}${serialStr}`;
};
