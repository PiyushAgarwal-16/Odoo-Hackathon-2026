import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { PrismaClient } from '@prisma/client';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
    process.env.TEST_DATABASE_URL || 'postgresql://piyushagarwal@localhost:5432/hrms_test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.COMPANY_CODE = 'OI';
process.env.COMPANY_NAME = 'Odoo India';

let server: Server;
let baseUrl: string;
let prisma: PrismaClient;

async function api(
    path: string,
    options: { method?: string; token?: string; body?: unknown } = {}
): Promise<{ status: number; data: any }> {
    const res = await fetch(`${baseUrl}${path}`, {
        method: options.method || 'GET',
        headers: {
            'Content-Type': 'application/json',
            ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : {};
    return { status: res.status, data };
}

function formatLocalYMD(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

describe('Dayflow HRMS Backend - Comprehensive Integration & Edge-Case Tests', () => {
    let adminToken = '';
    let adminEmployeeId = '';

    let emp1Id = '';
    let emp1LoginId = '';
    let emp1TempPassword = '';
    let emp1Token = '';
    let emp1RefreshToken = '';
    let emp1SkillId = '';

    let emp2Id = '';
    let emp2LoginId = '';
    let emp2Token = '';

    let emp3Id = '';

    before(async () => {
        const [{ default: app }, { default: db }, { hashPassword }] = await Promise.all([
            import('../src/index'),
            import('../src/config/database'),
            import('../src/utils/password'),
        ]);
        prisma = db;

        // Clean test database in FK-safe order
        await prisma.certification.deleteMany();
        await prisma.skill.deleteMany();
        await prisma.leave.deleteMany();
        await prisma.leaveAllocation.deleteMany();
        await prisma.attendance.deleteMany();
        await prisma.salaryInfo.deleteMany();
        await prisma.bankDetails.deleteMany();
        await prisma.employee.deleteMany();
        await prisma.user.deleteMany();

        // Seed Admin user directly in test DB
        const currentYear = new Date().getFullYear();
        const adminPassword = await hashPassword('Admin@123');
        const adminUser = await prisma.user.create({
            data: {
                loginId: `OIADMI${currentYear}0001`,
                email: 'admin@test.com',
                password: adminPassword,
                role: 'ADMIN',
                isFirstLogin: false,
            },
        });
        const adminEmp = await prisma.employee.create({
            data: {
                userId: adminUser.id,
                employeeCode: `OIADMI${currentYear}0001`,
                firstName: 'Admin',
                lastName: 'User',
                department: 'Management',
                jobPosition: 'Admin',
                company: 'Odoo India',
                dateOfJoining: new Date(currentYear, 0, 1),
            },
        });
        adminEmployeeId = adminEmp.id;

        server = app.listen(0);
        const addr = server.address();
        if (!addr || typeof addr === 'string') {
            throw new Error('Failed to bind test server');
        }
        baseUrl = `http://127.0.0.1:${addr.port}/api`;

        const loginRes = await api('/auth/signin', {
            method: 'POST',
            body: { loginId: adminUser.loginId, password: 'Admin@123' },
        });
        assert.equal(loginRes.status, 200);
        adminToken = loginRes.data.accessToken;
    });

    after(async () => {
        if (server) {
            await new Promise<void>((resolve) => server.close(() => resolve()));
        }
        if (prisma) {
            await prisma.$disconnect();
        }
    });

    describe('1. Onboarding (POST /api/auth/signup) & Auth Flow', () => {
        const year = new Date().getFullYear();

        it('rejects unauthenticated signup with 401', async () => {
            const res = await api('/auth/signup', {
                method: 'POST',
                body: { firstName: 'Test', lastName: 'User', email: 'unauth@test.com' },
            });
            assert.equal(res.status, 401);
        });

        it('creates employee with sequential Login ID and default leave allocations', async () => {
            const res = await api('/auth/signup', {
                method: 'POST',
                token: adminToken,
                body: {
                    firstName: 'John',
                    lastName: 'Doe',
                    email: 'john@test.com',
                    department: 'Engineering',
                    jobPosition: 'Developer',
                },
            });
            assert.equal(res.status, 201);
            assert.equal(res.data.loginId, `OIJODO${year}0002`);
            assert.ok(res.data.generatedPassword.length >= 10);

            emp1Id = res.data.employee.id;
            emp1LoginId = res.data.loginId;
            emp1TempPassword = res.data.generatedPassword;

            // Verify default leave allocations were created automatically
            const allocRes = await api(`/leaves/allocations?employeeId=${emp1Id}`, {
                token: adminToken,
            });
            assert.equal(allocRes.status, 200);
            assert.equal(allocRes.data.allocations.length, 3);
            const byType = Object.fromEntries(
                allocRes.data.allocations.map((a: any) => [a.leaveType, a.allocatedDays])
            );
            assert.equal(byType.PAID, 24);
            assert.equal(byType.SICK, 7);
            assert.equal(byType.UNPAID, 5);
        });

        it('avoids Login ID serial collisions when initials are alphabetically earlier or identical', async () => {
            // Alice Adams (ALAD) < JODO alphabetically; must still get 0003, not 0001/0002
            const res2 = await api('/auth/signup', {
                method: 'POST',
                token: adminToken,
                body: {
                    firstName: 'Alice',
                    lastName: 'Adams',
                    email: 'alice@test.com',
                },
            });
            assert.equal(res2.status, 201);
            assert.equal(res2.data.loginId, `OIALAD${year}0003`);
            emp2Id = res2.data.employee.id;
            emp2LoginId = res2.data.loginId;

            // Same initials (Alan Adler -> ALAD) + 1-letter name edge case
            const res3 = await api('/auth/signup', {
                method: 'POST',
                token: adminToken,
                body: {
                    firstName: 'Alan',
                    lastName: 'Adler',
                    email: 'alan@test.com',
                },
            });
            assert.equal(res3.status, 201);
            assert.equal(res3.data.loginId, `OIALAD${year}0004`);
            emp3Id = res3.data.employee.id;

            const res4 = await api('/auth/signup', {
                method: 'POST',
                token: adminToken,
                body: {
                    firstName: 'A',
                    lastName: "O'Connor",
                    email: 'aoconnor@test.com',
                },
            });
            assert.equal(res4.status, 201);
            assert.equal(res4.data.loginId, `OIAXOC${year}0005`);

            // Sign in emp2 for later tests
            const emp2Login = await api('/auth/signin', {
                method: 'POST',
                body: { loginId: emp2LoginId, password: res2.data.generatedPassword },
            });
            assert.equal(emp2Login.status, 200);
            emp2Token = emp2Login.data.accessToken;
        });

        it('rejects duplicate email and invalid managerId', async () => {
            const dup = await api('/auth/signup', {
                method: 'POST',
                token: adminToken,
                body: { firstName: 'Dup', lastName: 'User', email: 'john@test.com' },
            });
            assert.equal(dup.status, 400);

            const badMgr = await api('/auth/signup', {
                method: 'POST',
                token: adminToken,
                body: {
                    firstName: 'Bad',
                    lastName: 'Mgr',
                    email: 'badmgr@test.com',
                    managerId: 'non-existent-id',
                },
            });
            assert.equal(badMgr.status, 400);
        });

        it('handles first-time login, password change validation, token refresh, and logout revocation', async () => {
            const signInRes = await api('/auth/signin', {
                method: 'POST',
                body: { loginId: emp1LoginId, password: emp1TempPassword },
            });
            assert.equal(signInRes.status, 200);
            assert.equal(signInRes.data.isFirstLogin, true);
            emp1Token = signInRes.data.accessToken;
            emp1RefreshToken = signInRes.data.refreshToken;

            // Regular employee cannot create new employees
            const forbiddenSignup = await api('/auth/signup', {
                method: 'POST',
                token: emp1Token,
                body: { firstName: 'Hack', lastName: 'User', email: 'hack@test.com' },
            });
            assert.equal(forbiddenSignup.status, 403);

            // Weak password rejected
            const weakPwd = await api('/auth/change-password', {
                method: 'POST',
                token: emp1Token,
                body: { currentPassword: emp1TempPassword, newPassword: 'weak' },
            });
            assert.equal(weakPwd.status, 400);

            // Wrong current password rejected
            const wrongPwd = await api('/auth/change-password', {
                method: 'POST',
                token: emp1Token,
                body: { currentPassword: 'Wrong@123', newPassword: 'Strong@123' },
            });
            assert.equal(wrongPwd.status, 401);

            // Valid password change flips isFirstLogin -> false
            const okPwd = await api('/auth/change-password', {
                method: 'POST',
                token: emp1Token,
                body: { currentPassword: emp1TempPassword, newPassword: 'Strong@123' },
            });
            assert.equal(okPwd.status, 200);

            const reSignIn = await api('/auth/signin', {
                method: 'POST',
                body: { loginId: emp1LoginId, password: 'Strong@123' },
            });
            assert.equal(reSignIn.status, 200);
            assert.equal(reSignIn.data.isFirstLogin, false);
            emp1Token = reSignIn.data.accessToken;
            emp1RefreshToken = reSignIn.data.refreshToken;

            // Refresh works before logout
            const refOk = await api('/auth/refresh', {
                method: 'POST',
                body: { refreshToken: emp1RefreshToken },
            });
            assert.equal(refOk.status, 200);
            assert.ok(refOk.data.accessToken);

            // Logout revokes refresh token
            const logoutRes = await api('/auth/logout', { method: 'POST', token: emp1Token });
            assert.equal(logoutRes.status, 200);

            const refRevoked = await api('/auth/refresh', {
                method: 'POST',
                body: { refreshToken: emp1RefreshToken },
            });
            assert.equal(refRevoked.status, 401);

            // Re-login emp1 for remaining suites
            const loginAgain = await api('/auth/signin', {
                method: 'POST',
                body: { loginId: emp1LoginId, password: 'Strong@123' },
            });
            emp1Token = loginAgain.data.accessToken;
        });

        it('allows Admin to regenerate temporary password for an employee, revokes old sessions, and enforces guards', async () => {
            // Non-admin cannot reset password
            const forbiddenReset = await api(`/auth/reset-password/${emp3Id}`, {
                method: 'POST',
                token: emp1Token,
            });
            assert.equal(forbiddenReset.status, 403);

            // Non-existent employee -> 404
            const missingEmp = await api('/auth/reset-password/non-existent-id', {
                method: 'POST',
                token: adminToken,
            });
            assert.equal(missingEmp.status, 404);

            // Admin cannot self-reset via this endpoint -> 400
            const selfReset = await api(`/auth/reset-password/${adminEmployeeId}`, {
                method: 'POST',
                token: adminToken,
            });
            assert.equal(selfReset.status, 400);

            // Admin resets emp3 password
            const resetRes = await api(`/auth/reset-password/${emp3Id}`, {
                method: 'POST',
                token: adminToken,
            });
            assert.equal(resetRes.status, 200);
            assert.equal(resetRes.data.loginId, `OIALAD${year}0004`);
            assert.ok(resetRes.data.generatedPassword.length >= 10);

            // Employee can sign in with regenerated temporary password and isFirstLogin is true
            const loginNew = await api('/auth/signin', {
                method: 'POST',
                body: {
                    loginId: resetRes.data.loginId,
                    password: resetRes.data.generatedPassword,
                },
            });
            assert.equal(loginNew.status, 200);
            assert.equal(loginNew.data.isFirstLogin, true);
        });
    });

    describe('2. RBAC (checkAdminOrSelf), Employee Profile, Bank Details, Skills & Certifications', () => {
        it('allows employee to read/update own profile by Employee ID while blocking access to others', async () => {
            // Self read by Employee ID (previously failed 403!)
            const selfGet = await api(`/employees/${emp1Id}`, { token: emp1Token });
            assert.equal(selfGet.status, 200);
            assert.equal(selfGet.data.employee.id, emp1Id);

            // Self update allowed fields + attempt to tamper restricted fields
            const selfPut = await api(`/employees/${emp1Id}`, {
                method: 'PUT',
                token: emp1Token,
                body: {
                    phone: '+91 9000011111',
                    personalEmail: 'john.personal@test.com',
                    residingAddress: 'Pune, India',
                    department: 'HackedDept',
                    workingDaysPerWeek: 1,
                },
            });
            assert.equal(selfPut.status, 200);
            assert.equal(selfPut.data.employee.phone, '+91 9000011111');
            assert.equal(selfPut.data.employee.department, 'Engineering'); // unchanged
            assert.equal(selfPut.data.employee.workingDaysPerWeek, 5); // unchanged

            // Accessing or editing another employee -> 403
            const otherGet = await api(`/employees/${emp2Id}`, { token: emp1Token });
            assert.equal(otherGet.status, 403);

            const otherPut = await api(`/employees/${emp2Id}`, {
                method: 'PUT',
                token: emp1Token,
                body: { phone: '000' },
            });
            assert.equal(otherPut.status, 403);
        });

        it('handles Admin employee updates including empty strings, manager validation, and invalid numbers', async () => {
            // Empty strings on optional fields should become null without Prisma 500 error
            const okUpdate = await api(`/employees/${emp1Id}`, {
                method: 'PUT',
                token: adminToken,
                body: {
                    department: 'Platform Engineering',
                    jobPosition: 'Senior Developer',
                    managerId: adminEmployeeId,
                    dateOfBirth: '',
                    gender: '',
                    maritalStatus: '',
                    panNo: 'ABCDE1234F',
                    workingDaysPerWeek: 5,
                    breakTimeHours: 1,
                },
            });
            assert.equal(okUpdate.status, 200);
            assert.equal(okUpdate.data.employee.department, 'Platform Engineering');
            assert.equal(okUpdate.data.employee.dateOfBirth, null);
            assert.equal(okUpdate.data.employee.gender, null);

            // Self-manager rejected
            const selfMgr = await api(`/employees/${emp1Id}`, {
                method: 'PUT',
                token: adminToken,
                body: { managerId: emp1Id },
            });
            assert.equal(selfMgr.status, 400);

            // Invalid workingDaysPerWeek rejected
            const badDays = await api(`/employees/${emp1Id}`, {
                method: 'PUT',
                token: adminToken,
                body: { workingDaysPerWeek: 8 },
            });
            assert.equal(badDays.status, 400);
        });

        it('enforces Admin-only bank details update', async () => {
            const empBankAttempt = await api(`/employees/${emp1Id}/bank-details`, {
                method: 'PUT',
                token: emp1Token,
                body: { accountNumber: '123456', bankName: 'HDFC', ifscCode: 'HDFC0001' },
            });
            assert.equal(empBankAttempt.status, 403);

            const adminBank = await api(`/employees/${emp1Id}/bank-details`, {
                method: 'PUT',
                token: adminToken,
                body: { accountNumber: '9876543210', bankName: 'HDFC Bank', ifscCode: 'HDFC0000123' },
            });
            assert.equal(adminBank.status, 200);

            const profileCheck = await api(`/employees/${emp1Id}`, { token: emp1Token });
            assert.equal(profileCheck.data.employee.bankDetails.accountNumber, '9876543210');
        });

        it('manages skills & certifications and blocks cross-employee skill deletion', async () => {
            const addSkill = await api(`/employees/${emp1Id}/skills`, {
                method: 'POST',
                token: emp1Token,
                body: { skillName: 'TypeScript' },
            });
            assert.equal(addSkill.status, 201);
            emp1SkillId = addSkill.data.skill.id;

            const addCert = await api(`/employees/${emp1Id}/certifications`, {
                method: 'POST',
                token: emp1Token,
                body: { certName: 'AWS Solutions Architect', issueDate: '2026-01-15' },
            });
            assert.equal(addCert.status, 201);

            // Employee 2 tries to delete Employee 1's skill via Employee 2's URL -> must fail 404
            const crossDelete = await api(`/employees/${emp2Id}/skills/${emp1SkillId}`, {
                method: 'DELETE',
                token: emp2Token,
            });
            assert.equal(crossDelete.status, 404);

            // Employee 1 deletes own skill -> 200
            const ownDelete = await api(`/employees/${emp1Id}/skills/${emp1SkillId}`, {
                method: 'DELETE',
                token: emp1Token,
            });
            assert.equal(ownDelete.status, 200);
        });
    });

    describe('3. Leave Management & Attendance Cross-Module Consistency', () => {
        const now = new Date();
        const year = now.getFullYear();
        const tomorrow = new Date(year, now.getMonth(), now.getDate() + 1);
        const dayAfterTomorrow = new Date(year, now.getMonth(), now.getDate() + 2);
        const todayStr = formatLocalYMD(now);
        const tomorrowStr = formatLocalYMD(tomorrow);
        const dayAfterStr = formatLocalYMD(dayAfterTomorrow);

        it('validates reversed dates, cross-year spans, overlaps, and pending leave over-booking', async () => {
            // Reversed dates
            const reversed = await api('/leaves', {
                method: 'POST',
                token: emp1Token,
                body: { leaveType: 'SICK', startDate: dayAfterStr, endDate: tomorrowStr },
            });
            assert.equal(reversed.status, 400);

            // Multi-year span
            const crossYear = await api('/leaves', {
                method: 'POST',
                token: emp1Token,
                body: {
                    leaveType: 'PAID',
                    startDate: `${year}-12-30`,
                    endDate: `${year + 1}-01-02`,
                },
            });
            assert.equal(crossYear.status, 400);

            // Submit 5-day SICK leave (emp1 has 7 SICK days) in an unambiguous future 5-day block
            const futureStart = new Date(year, 11, 20);
            const futureEnd = new Date(year, 11, 24);
            // If test runs after Dec 20 of current year, pick Jan 10-14 of current year (safe same-year!)
            const sDate = futureStart.getFullYear() === year ? futureStart : new Date(year, 0, 10);
            const eDate = new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate() + 4);

            const req1 = await api('/leaves', {
                method: 'POST',
                token: emp1Token,
                body: {
                    leaveType: 'SICK',
                    startDate: formatLocalYMD(sDate),
                    endDate: formatLocalYMD(eDate),
                    remarks: 'Flu recovery',
                },
            });
            assert.equal(req1.status, 201);

            // Overlapping dates rejected
            const overlap = await api('/leaves', {
                method: 'POST',
                token: emp1Token,
                body: {
                    leaveType: 'PAID',
                    startDate: formatLocalYMD(new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate() + 2)),
                    endDate: formatLocalYMD(new Date(sDate.getFullYear(), sDate.getMonth(), sDate.getDate() + 3)),
                },
            });
            assert.equal(overlap.status, 400);

            // Over-booking: 5 SICK days already PENDING, requesting 3 more (5 + 3 = 8 > 7) -> rejected!
            const otherStart = new Date(year, sDate.getMonth() === 0 ? 1 : 0, 10);
            const otherEnd = new Date(year, otherStart.getMonth(), 12); // 3 days
            const overbook = await api('/leaves', {
                method: 'POST',
                token: emp1Token,
                body: {
                    leaveType: 'SICK',
                    startDate: formatLocalYMD(otherStart),
                    endDate: formatLocalYMD(otherEnd),
                },
            });
            assert.equal(overbook.status, 400);
        });

        it('resolves Admin leave allocations cleanly and supports PUT upsert with usedDays guard', async () => {
            // Admin querying allocations without employeeId should succeed (200)
            const adminAlloc = await api('/leaves/allocations', { token: adminToken });
            assert.equal(adminAlloc.status, 200);
            assert.ok(Array.isArray(adminAlloc.data.allocations));

            // Invalid employeeId on POST returns 404
            const badEmp = await api('/leaves/allocations', {
                method: 'POST',
                token: adminToken,
                body: { employeeId: 'missing-id', leaveType: 'PAID', allocatedDays: 10 },
            });
            assert.equal(badEmp.status, 404);

            // Update emp1 PAID allocation from 24 -> 20 via PUT
            const updateAlloc = await api('/leaves/allocations', {
                method: 'PUT',
                token: adminToken,
                body: { employeeId: emp1Id, leaveType: 'PAID', allocatedDays: 20, year },
            });
            assert.equal(updateAlloc.status, 200);
            assert.equal(updateAlloc.data.allocation.allocatedDays, 20);
        });

        it('prevents future approved leave from breaking today check-in, and blocks check-in on approved leave day', async () => {
            // Skip future-day test only if tomorrow crosses into next year on Dec 31
            const leaveDateStr = tomorrow.getFullYear() === year ? tomorrowStr : todayStr;
            if (tomorrow.getFullYear() === year) {
                const futureLeave = await api('/leaves', {
                    method: 'POST',
                    token: emp1Token,
                    body: {
                        leaveType: 'PAID',
                        startDate: leaveDateStr,
                        endDate: leaveDateStr,
                        remarks: 'Personal day',
                    },
                });
                assert.equal(futureLeave.status, 201);

                const approve = await api(`/leaves/${futureLeave.data.leave.id}/approve`, {
                    method: 'PUT',
                    token: adminToken,
                });
                assert.equal(approve.status, 200);

                // Today's attendance for emp1 must still be null (not tomorrow's LEAVE!)
                const todayAtt = await api('/attendance/today', { token: emp1Token });
                assert.equal(todayAtt.status, 200);
                assert.equal(todayAtt.data.attendance, null);

                // Check in today succeeds as PRESENT
                const checkInRes = await api('/attendance/check-in', {
                    method: 'POST',
                    token: emp1Token,
                });
                assert.equal(checkInRes.status, 200);
                assert.equal(checkInRes.data.attendance.status, 'PRESENT');

                // Check out today succeeds
                const checkOutRes = await api('/attendance/check-out', {
                    method: 'POST',
                    token: emp1Token,
                });
                assert.equal(checkOutRes.status, 200);

                // Tomorrow's LEAVE record must still be intact!
                const tomorrowAtt = await api(
                    `/attendance?employeeId=${emp1Id}&startDate=${tomorrowStr}&endDate=${tomorrowStr}`,
                    { token: adminToken }
                );
                assert.equal(tomorrowAtt.status, 200);
                assert.equal(tomorrowAtt.data.attendances.length, 1);
                assert.equal(tomorrowAtt.data.attendances[0].status, 'LEAVE');

                // Cannot reduce emp1 PAID allocation below usedDays (1)
                const invalidReduce = await api('/leaves/allocations', {
                    method: 'PUT',
                    token: adminToken,
                    body: { employeeId: emp1Id, leaveType: 'PAID', allocatedDays: 0, year },
                });
                assert.equal(invalidReduce.status, 400);
            }

            // Emp2 has approved leave TODAY -> cannot check in today
            const todayLeave = await api('/leaves', {
                method: 'POST',
                token: emp2Token,
                body: { leaveType: 'PAID', startDate: todayStr, endDate: todayStr },
            });
            assert.equal(todayLeave.status, 201);
            const approveToday = await api(`/leaves/${todayLeave.data.leave.id}/approve`, {
                method: 'PUT',
                token: adminToken,
            });
            assert.equal(approveToday.status, 200);

            const blockedCheckIn = await api('/attendance/check-in', {
                method: 'POST',
                token: emp2Token,
            });
            assert.equal(blockedCheckIn.status, 400);
        });

        it('supports Admin attendance marking and employee stats lookup', async () => {
            // Regular employee blocked from marking attendance
            const empMark = await api('/attendance/mark', {
                method: 'POST',
                token: emp1Token,
                body: { employeeId: emp3Id, date: todayStr, status: 'PRESENT' },
            });
            assert.equal(empMark.status, 403);

            // Admin marks emp3 PRESENT then HALF_DAY
            const markPresent = await api('/attendance/mark', {
                method: 'POST',
                token: adminToken,
                body: { employeeId: emp3Id, date: todayStr, status: 'PRESENT' },
            });
            assert.equal(markPresent.status, 200);
            assert.equal(markPresent.data.attendance.status, 'PRESENT');

            const markHalf = await api('/attendance/mark', {
                method: 'POST',
                token: adminToken,
                body: { employeeId: emp3Id, date: todayStr, status: 'HALF_DAY' },
            });
            assert.equal(markHalf.status, 200);
            assert.equal(markHalf.data.attendance.status, 'HALF_DAY');

            const statsRes = await api(`/attendance/stats?employeeId=${emp3Id}`, {
                token: adminToken,
            });
            assert.equal(statsRes.status, 200);
            assert.equal(statsRes.data.stats.halfDays, 1);
        });
    });

    describe('4. Salary Setup & Attendance-Linked Payslip Pro-Rating', () => {
        it('allows Admin to set salary below ₹50,000 and blocks non-admin salary edits', async () => {
            const empAttempt = await api(`/salary/${emp1Id}`, {
                method: 'PUT',
                token: emp1Token,
                body: { monthlyWage: 30000 },
            });
            assert.equal(empAttempt.status, 403);

            // Previously failed with "Fixed allowance cannot be negative"!
            const setLow = await api(`/salary/${emp1Id}`, {
                method: 'PUT',
                token: adminToken,
                body: { monthlyWage: 30000 },
            });
            assert.equal(setLow.status, 200);
            assert.equal(setLow.data.salaryInfo.monthlyWage, 30000);
            assert.equal(setLow.data.salaryInfo.standardAllowance, 2502);
            assert.equal(setLow.data.salaryInfo.fixedAllowance, 0);

            // Employee can read own salary & slip, but not emp2's
            const ownSalary = await api(`/salary/${emp1Id}`, { token: emp1Token });
            assert.equal(ownSalary.status, 200);

            const ownSlip = await api(`/salary/${emp1Id}/slip`, { token: emp1Token });
            assert.equal(ownSlip.status, 200);
            assert.ok(ownSlip.data.meta.payableDays > 0);

            const otherSalary = await api(`/salary/${emp2Id}`, { token: emp1Token });
            assert.equal(otherSalary.status, 403);
        });

        it('computes accurate pro-rated past-month payslip respecting joining date, weekends, half-days, paid & unpaid leaves', async () => {
            // Configure emp2 salary = ₹50,000
            const setSal = await api(`/salary/${emp2Id}`, {
                method: 'PUT',
                token: adminToken,
                body: { monthlyWage: 50000 },
            });
            assert.equal(setSal.status, 200);

            // Use previous calendar month (100% in the past)
            const now = new Date();
            const prevMonthFirst = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const prevYear = prevMonthFirst.getFullYear();
            const prevMonth = prevMonthFirst.getMonth() + 1; // 1-indexed
            const totalDaysInPrevMonth = new Date(prevYear, prevMonth, 0).getDate();

            // Set emp2 joining date to the 10th of previous month
            const joinDate = new Date(prevYear, prevMonth - 1, 10, 0, 0, 0, 0);
            await prisma.employee.update({
                where: { id: emp2Id },
                data: { dateOfJoining: joinDate },
            });

            // Pick weekdays >= 10th for PRESENT, HALF_DAY, PAID leave, UNPAID leave
            const weekdays: number[] = [];
            let weekendsCount = 0;
            for (let d = 10; d <= totalDaysInPrevMonth; d++) {
                const dow = new Date(prevYear, prevMonth - 1, d).getDay();
                if (dow === 0 || dow === 6) {
                    weekendsCount += 1;
                } else {
                    weekdays.push(d);
                }
            }

            // Use first 4 weekdays >= 10th (there are always >= 14 weekdays in days 10..28/31)
            const [dPresent, dHalf, dPaidLeave, dUnpaidLeave] = weekdays;
            const mkDate = (day: number) => new Date(prevYear, prevMonth - 1, day, 0, 0, 0, 0);

            await prisma.attendance.create({
                data: { employeeId: emp2Id, date: mkDate(dPresent), status: 'PRESENT' },
            });
            await prisma.attendance.create({
                data: { employeeId: emp2Id, date: mkDate(dHalf), status: 'HALF_DAY' },
            });

            // Approved PAID leave + attendance LEAVE row
            await prisma.leave.create({
                data: {
                    employeeId: emp2Id,
                    leaveType: 'PAID',
                    startDate: mkDate(dPaidLeave),
                    endDate: mkDate(dPaidLeave),
                    status: 'APPROVED',
                },
            });
            await prisma.attendance.create({
                data: { employeeId: emp2Id, date: mkDate(dPaidLeave), status: 'LEAVE' },
            });

            // Approved UNPAID leave + attendance LEAVE row
            await prisma.leave.create({
                data: {
                    employeeId: emp2Id,
                    leaveType: 'UNPAID',
                    startDate: mkDate(dUnpaidLeave),
                    endDate: mkDate(dUnpaidLeave),
                    status: 'APPROVED',
                },
            });
            await prisma.attendance.create({
                data: { employeeId: emp2Id, date: mkDate(dUnpaidLeave), status: 'LEAVE' },
            });

            // Expected payableDays:
            // - Days 1..9 (before joining): 0
            // - Weekends in 10..end: +1 each
            // - dPresent: +1, dHalf: +0.5, dPaidLeave: +1, dUnpaidLeave: +0, remaining unmarked past weekdays: +0
            const expectedPayableDays = weekendsCount + 1 + 0.5 + 1;

            const slipRes = await api(
                `/salary/${emp2Id}/slip?month=${prevMonth}&year=${prevYear}`,
                { token: emp2Token }
            );
            assert.equal(slipRes.status, 200);
            assert.equal(slipRes.data.meta.month, prevMonth);
            assert.equal(slipRes.data.meta.year, prevYear);
            assert.equal(slipRes.data.meta.totalDays, totalDaysInPrevMonth);
            assert.equal(slipRes.data.meta.payableDays, expectedPayableDays);

            const expectedBasic = Math.round(((50000 / totalDaysInPrevMonth) * expectedPayableDays * 0.5) * 100) / 100;
            assert.equal(slipRes.data.payableSalary.basicSalary, expectedBasic);

            // Month before joining -> 0 payable days and 0 professionalTax!
            const twoMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1);
            const preJoinSlip = await api(
                `/salary/${emp2Id}/slip?month=${twoMonthsAgo.getMonth() + 1}&year=${twoMonthsAgo.getFullYear()}`,
                { token: emp2Token }
            );
            assert.equal(preJoinSlip.status, 200);
            assert.equal(preJoinSlip.data.meta.payableDays, 0);
            assert.equal(preJoinSlip.data.payableSalary.professionalTax, 0);
            assert.equal(preJoinSlip.data.payableSalary.basicSalary, 0);

            // Invalid month rejected by validation
            const badMonth = await api(`/salary/${emp2Id}/slip?month=13&year=${prevYear}`, {
                token: emp2Token,
            });
            assert.equal(badMonth.status, 400);
        });
    });
});
