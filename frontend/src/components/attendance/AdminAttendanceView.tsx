'use client';

import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import api from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { AttendanceMonthlySummary } from '@/components/attendance/AttendanceMonthlySummary';

interface Employee {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode?: string;
    jobPosition?: string;
}

interface Attendance {
    id: string;
    employeeId?: string;
    date: string;
    checkIn: string | null;
    checkOut: string | null;
    workHours: number;
    extraHours: number;
    status: string;
    employee?: Employee;
}

export function AdminAttendanceView() {
    const [viewMode, setViewMode] = useState<'daily' | 'monthly'>('daily');
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');

    const [attendances, setAttendances] = useState<Attendance[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [date, setDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
    const [loading, setLoading] = useState(false);
    const [markingId, setMarkingId] = useState<string | null>(null);
    const [error, setError] = useState('');

    const getDateRange = (dateStr: string) => {
        const [year, month, day] = dateStr.split('-').map(Number);
        const startDate = new Date(year, month - 1, day, 0, 0, 0, 0);
        const endDate = new Date(year, month - 1, day, 23, 59, 59, 999);
        return { startDate, endDate };
    };

    const fetchAttendances = async () => {
        setLoading(true);
        setError('');
        try {
            const { startDate, endDate } = getDateRange(date);

            const [empResponse, attResponse] = await Promise.all([
                api.get('/employees'),
                api.get('/attendance', {
                    params: {
                        startDate: startDate.toISOString(),
                        endDate: endDate.toISOString(),
                    },
                }),
            ]);
            const empList: Employee[] = empResponse.data.employees || [];
            setEmployees(empList);
            if (!selectedEmployeeId && empList.length > 0) {
                setSelectedEmployeeId(empList[0].id);
            }
            setAttendances(attResponse.data.attendances || []);
        } catch (err) {
            console.error('Failed to fetch attendances:', err);
            setError('Failed to fetch attendance data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAttendances();
    }, [date]);

    const handleMarkAttendance = async (
        employeeId: string,
        status: 'PRESENT' | 'ABSENT' | 'HALF_DAY'
    ) => {
        setMarkingId(employeeId);
        setError('');
        try {
            const { startDate } = getDateRange(date);
            await api.post('/attendance/mark', {
                employeeId,
                date: startDate.toISOString(),
                status,
            });
            await fetchAttendances();
        } catch (err: unknown) {
            const axiosErr = err as { response?: { data?: { error?: string } } };
            setError(axiosErr.response?.data?.error || 'Failed to mark attendance');
        } finally {
            setMarkingId(null);
        }
    };

    const rows = employees.map((emp) => {
        const record = attendances.find(
            (a) => a.employeeId === emp.id || a.employee?.id === emp.id
        );
        return {
            employee: emp,
            attendance: record || null,
            status: record?.status || 'ABSENT',
        };
    });

    const filteredRows = rows.filter(({ employee }) => {
        const fullName = `${employee.firstName} ${employee.lastName}`.toLowerCase();
        return fullName.includes(searchTerm.toLowerCase());
    });

    return (
        <div className="space-y-6">
            {/* View Switcher */}
            <div className="flex flex-wrap items-center gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant={viewMode === 'daily' ? 'default' : 'outline'}
                    onClick={() => setViewMode('daily')}
                >
                    Daily Overview & Marking
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant={viewMode === 'monthly' ? 'default' : 'outline'}
                    onClick={() => setViewMode('monthly')}
                >
                    Monthly Employee History
                </Button>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {viewMode === 'daily' ? (
                <Card>
                    <CardHeader>
                        <CardTitle>Employee Attendance Overview</CardTitle>
                        <CardDescription>View and mark daily attendance for all employees</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-col md:flex-row gap-4 mb-6">
                            <div className="flex-1">
                                <Input
                                    placeholder="Search by employee name..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="max-w-sm"
                                />
                            </div>
                            <div className="w-full md:w-auto">
                                <Input
                                    type="date"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                />
                            </div>
                        </div>

                        {loading ? (
                            <div className="text-center py-8">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                            </div>
                        ) : (
                            <div className="rounded-md border overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Employee</TableHead>
                                            <TableHead>Check In</TableHead>
                                            <TableHead>Check Out</TableHead>
                                            <TableHead>Work Hours</TableHead>
                                            <TableHead>Extra Hours</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Mark Attendance</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredRows.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                                                    No employees found
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            filteredRows.map(({ employee, attendance, status }) => {
                                                const isUpdating = markingId === employee.id;
                                                return (
                                                    <TableRow key={employee.id}>
                                                        <TableCell className="font-medium">
                                                            {employee.firstName} {employee.lastName}
                                                        </TableCell>
                                                        <TableCell>
                                                            {attendance?.checkIn
                                                                ? format(new Date(attendance.checkIn), 'h:mm a')
                                                                : '-'}
                                                        </TableCell>
                                                        <TableCell>
                                                            {attendance?.checkOut
                                                                ? format(new Date(attendance.checkOut), 'h:mm a')
                                                                : '-'}
                                                        </TableCell>
                                                        <TableCell>{attendance ? `${attendance.workHours}h` : '0h'}</TableCell>
                                                        <TableCell>{attendance ? `${attendance.extraHours}h` : '0h'}</TableCell>
                                                        <TableCell>
                                                            <Badge
                                                                variant={
                                                                    status === 'PRESENT'
                                                                        ? 'success'
                                                                        : status === 'LEAVE'
                                                                            ? 'secondary'
                                                                            : 'warning'
                                                                }
                                                            >
                                                                {status}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="flex items-center gap-2">
                                                                <Button
                                                                    size="sm"
                                                                    variant={attendance?.status === 'PRESENT' ? 'default' : 'outline'}
                                                                    disabled={isUpdating || attendance?.status === 'PRESENT'}
                                                                    onClick={() => handleMarkAttendance(employee.id, 'PRESENT')}
                                                                >
                                                                    Present
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    variant={attendance?.status === 'HALF_DAY' ? 'secondary' : 'outline'}
                                                                    disabled={isUpdating || attendance?.status === 'HALF_DAY'}
                                                                    onClick={() => handleMarkAttendance(employee.id, 'HALF_DAY')}
                                                                >
                                                                    Half Day
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    variant={attendance?.status === 'ABSENT' ? 'destructive' : 'outline'}
                                                                    disabled={isUpdating || attendance?.status === 'ABSENT'}
                                                                    onClick={() => handleMarkAttendance(employee.id, 'ABSENT')}
                                                                >
                                                                    Absent
                                                                </Button>
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        )}
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-4">
                    <Card>
                        <CardContent className="pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                                <p className="font-medium text-gray-900">Select Employee</p>
                                <p className="text-xs text-gray-500">
                                    View monthly attendance statistics and logs for any team member
                                </p>
                            </div>
                            <select
                                aria-label="Select Employee for Monthly Attendance"
                                value={selectedEmployeeId}
                                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                                className="h-10 rounded-lg border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                {employees.map((emp) => (
                                    <option key={emp.id} value={emp.id}>
                                        {emp.firstName} {emp.lastName}
                                        {emp.employeeCode ? ` (${emp.employeeCode})` : ''}
                                    </option>
                                ))}
                            </select>
                        </CardContent>
                    </Card>

                    {selectedEmployeeId && (
                        <AttendanceMonthlySummary
                            employeeId={selectedEmployeeId}
                            title="Employee Monthly Attendance Log"
                            description="Filtered daily records for the selected employee and month"
                        />
                    )}
                </div>
            )}
        </div>
    );
}
