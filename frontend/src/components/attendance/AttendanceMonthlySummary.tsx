'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import api from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

export interface AttendanceRecordItem {
    id: string;
    date: string;
    checkIn: string | null;
    checkOut: string | null;
    workHours: number;
    extraHours: number;
    status: string;
}

export interface AttendanceStatsItem {
    totalDays: number;
    presentDays: number;
    absentDays: number;
    halfDays: number;
    leaveDays: number;
    totalWorkHours: number;
    totalExtraHours: number;
}

interface AttendanceMonthlySummaryProps {
    employeeId?: string;
    refreshKey?: number;
    title?: string;
    description?: string;
}

const MONTH_NAMES = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];

const getStatusBadgeVariant = (status: string) => {
    if (status === 'PRESENT') return 'success' as const;
    if (status === 'LEAVE') return 'secondary' as const;
    return 'warning' as const;
};

export function AttendanceMonthlySummary({
    employeeId,
    refreshKey = 0,
    title = 'Attendance History',
    description = 'Monthly attendance breakdown and logged work hours',
}: AttendanceMonthlySummaryProps) {
    const now = new Date();
    const currentYear = now.getFullYear();
    const [month, setMonth] = useState<number>(now.getMonth() + 1);
    const [year, setYear] = useState<number>(currentYear);
    const [attendances, setAttendances] = useState<AttendanceRecordItem[]>([]);
    const [stats, setStats] = useState<AttendanceStatsItem | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchMonthlyData();
    }, [employeeId, month, year, refreshKey]);

    const fetchMonthlyData = async () => {
        setLoading(true);
        try {
            const params: Record<string, string | number> = { month, year };
            if (employeeId) {
                params.employeeId = employeeId;
            }
            const [listResp, statsResp] = await Promise.all([
                api.get('/attendance', { params }),
                api.get('/attendance/stats', { params }),
            ]);
            setAttendances(listResp.data.attendances || []);
            setStats(statsResp.data.stats || null);
        } catch (error) {
            console.error('Failed to fetch monthly attendance:', error);
        } finally {
            setLoading(false);
        }
    };

    const yearOptions = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];

    return (
        <div className="space-y-6">
            {/* Month / Year Filter Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                    <h2 className="text-xl font-semibold text-gray-900">
                        {MONTH_NAMES[month - 1]} {year} Summary
                    </h2>
                </div>
                <div className="flex items-center gap-2">
                    <select
                        aria-label="Attendance Month"
                        value={month}
                        onChange={(e) => setMonth(Number(e.target.value))}
                        className="h-10 rounded-lg border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {MONTH_NAMES.map((name, idx) => (
                            <option key={name} value={idx + 1}>
                                {name}
                            </option>
                        ))}
                    </select>
                    <select
                        aria-label="Attendance Year"
                        value={year}
                        onChange={(e) => setYear(Number(e.target.value))}
                        className="h-10 rounded-lg border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                        {yearOptions.map((y) => (
                            <option key={y} value={y}>
                                {y}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Monthly Stats */}
            {stats && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>Present Days</CardDescription>
                            <CardTitle className="text-3xl">{stats.presentDays}</CardTitle>
                        </CardHeader>
                        <CardContent className="text-xs text-gray-500">
                            Half Days: {stats.halfDays} • Leave Days: {stats.leaveDays}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>Absent Days</CardDescription>
                            <CardTitle className="text-3xl">{stats.absentDays}</CardTitle>
                        </CardHeader>
                        <CardContent className="text-xs text-gray-500">
                            Recorded Days: {stats.totalDays}
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>Total Work Hours</CardDescription>
                            <CardTitle className="text-3xl">{stats.totalWorkHours}h</CardTitle>
                        </CardHeader>
                        <CardContent className="text-xs text-gray-500">
                            Net after break deductions
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardDescription>Extra Hours</CardDescription>
                            <CardTitle className="text-3xl">{stats.totalExtraHours}h</CardTitle>
                        </CardHeader>
                        <CardContent className="text-xs text-gray-500">
                            Hours above 9h/day
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Monthly History Table */}
            <Card>
                <CardHeader>
                    <CardTitle>{title}</CardTitle>
                    <CardDescription>{description}</CardDescription>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="text-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                        </div>
                    ) : attendances.length === 0 ? (
                        <p className="text-center text-gray-500 py-8">
                            No attendance records found for {MONTH_NAMES[month - 1]} {year}
                        </p>
                    ) : (
                        <div className="rounded-md border overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Check In</TableHead>
                                        <TableHead>Check Out</TableHead>
                                        <TableHead>Work Hours</TableHead>
                                        <TableHead>Extra Hours</TableHead>
                                        <TableHead>Status</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {attendances.map((attendance) => (
                                        <TableRow key={attendance.id}>
                                            <TableCell className="font-medium">
                                                {format(new Date(attendance.date), 'MMM d, yyyy')}
                                            </TableCell>
                                            <TableCell>
                                                {attendance.checkIn
                                                    ? format(new Date(attendance.checkIn), 'h:mm a')
                                                    : '-'}
                                            </TableCell>
                                            <TableCell>
                                                {attendance.checkOut
                                                    ? format(new Date(attendance.checkOut), 'h:mm a')
                                                    : '-'}
                                            </TableCell>
                                            <TableCell>{attendance.workHours}h</TableCell>
                                            <TableCell>{attendance.extraHours}h</TableCell>
                                            <TableCell>
                                                <Badge variant={getStatusBadgeVariant(attendance.status)}>
                                                    {attendance.status}
                                                </Badge>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
