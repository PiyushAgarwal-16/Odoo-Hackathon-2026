'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { UserPlus } from 'lucide-react';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { Navbar } from '@/components/layout/Navbar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AddEmployeeModal } from '@/components/employees/AddEmployeeModal';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';

interface EmployeeListItem {
    id: string;
    employeeCode?: string;
    firstName: string;
    lastName: string;
    department?: string;
    jobPosition?: string;
    user?: {
        email?: string;
        role?: string;
        loginId?: string;
    };
}

interface AttendanceSummary {
    employeeId: string;
    status: string;
}

export default function EmployeesPage() {
    const { user } = useAuthStore();
    const [employees, setEmployees] = useState<EmployeeListItem[]>([]);
    const [attendances, setAttendances] = useState<AttendanceSummary[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) return;
        // Redirect if not admin
        if (user.role !== 'ADMIN' && user.role !== 'HR') {
            window.location.href = '/dashboard';
            return;
        }

        fetchEmployees();
    }, [user]);

    const fetchEmployees = async () => {
        try {
            const startOfToday = new Date();
            startOfToday.setHours(0, 0, 0, 0);
            const endOfToday = new Date();
            endOfToday.setHours(23, 59, 59, 999);

            const [empResp, attResp] = await Promise.all([
                api.get('/employees'),
                api.get('/attendance', {
                    params: {
                        startDate: startOfToday.toISOString(),
                        endDate: endOfToday.toISOString(),
                    },
                }),
            ]);

            setEmployees(empResp.data.employees || []);
            setAttendances(attResp.data.attendances || []);
        } catch (error) {
            console.error('Failed to fetch employees:', error);
        } finally {
            setLoading(false);
        }
    };

    const getEmployeeStatus = (employeeId: string) => {
        const attendance = attendances.find((a) => a.employeeId === employeeId);
        if (!attendance) return { icon: '🟡', text: 'Absent', variant: 'warning' as const };
        if (attendance.status === 'PRESENT') return { icon: '🟢', text: 'Present', variant: 'success' as const };
        if (attendance.status === 'HALF_DAY') return { icon: '🟠', text: 'Half Day', variant: 'warning' as const };
        if (attendance.status === 'LEAVE') return { icon: '✈️', text: 'On Leave', variant: 'secondary' as const };
        return { icon: '🟡', text: 'Absent', variant: 'warning' as const };
    };

    const filteredEmployees = employees.filter((emp) => {
        const query = searchTerm.toLowerCase();
        const fullName = `${emp.firstName} ${emp.lastName}`.toLowerCase();
        const email = (emp.user?.email || '').toLowerCase();
        const dept = (emp.department || '').toLowerCase();
        const code = (emp.employeeCode || emp.user?.loginId || '').toLowerCase();
        return (
            fullName.includes(query) ||
            email.includes(query) ||
            dept.includes(query) ||
            code.includes(query)
        );
    });

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-gray-50">
                <Navbar />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                        <h1 className="text-3xl font-bold text-gray-900">Employees</h1>
                        <Button size="sm" onClick={() => setIsAddOpen(true)}>
                            <UserPlus className="h-4 w-4 mr-2" />
                            Add Employee
                        </Button>
                    </div>

                    <div className="mb-6">
                        <Input
                            placeholder="Search by name, email, department, or code..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="max-w-md"
                        />
                    </div>

                    {loading ? (
                        <div className="text-center py-12">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                        </div>
                    ) : filteredEmployees.length === 0 ? (
                        <Card>
                            <CardContent className="text-center py-12">
                                <p className="text-gray-500">No employees found</p>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {filteredEmployees.map((employee) => {
                                const status = getEmployeeStatus(employee.id);
                                return (
                                    <Link key={employee.id} href={`/employees/${employee.id}`}>
                                        <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                                            <CardHeader>
                                                <div className="flex items-start justify-between">
                                                    <div className="flex items-center space-x-3">
                                                        <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold text-lg">
                                                            {employee.firstName[0]}{employee.lastName[0]}
                                                        </div>
                                                        <div>
                                                            <CardTitle className="text-lg">
                                                                {employee.firstName} {employee.lastName}
                                                            </CardTitle>
                                                            <CardDescription>{employee.jobPosition || 'Employee'}</CardDescription>
                                                        </div>
                                                    </div>
                                                    <Badge variant={status.variant}>
                                                        {status.icon} {status.text}
                                                    </Badge>
                                                </div>
                                            </CardHeader>
                                            <CardContent>
                                                <div className="space-y-2 text-sm">
                                                    <p className="text-gray-600">
                                                        <span className="font-medium">Code:</span>{' '}
                                                        {employee.employeeCode || employee.user?.loginId || 'N/A'}
                                                    </p>
                                                    <p className="text-gray-600">
                                                        <span className="font-medium">Department:</span> {employee.department || 'N/A'}
                                                    </p>
                                                    <p className="text-gray-600">
                                                        <span className="font-medium">Email:</span> {employee.user?.email}
                                                    </p>
                                                    <div className="text-gray-600 flex items-center gap-2">
                                                        <span className="font-medium">Role:</span>
                                                        <Badge variant="outline">{employee.user?.role}</Badge>
                                                    </div>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </div>

                <AddEmployeeModal
                    isOpen={isAddOpen}
                    onClose={() => setIsAddOpen(false)}
                    managers={employees}
                    onSuccess={fetchEmployees}
                />
            </div>
        </ProtectedRoute>
    );
}
