'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { Navbar } from '@/components/layout/Navbar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';
import { AdminAttendanceView } from '@/components/attendance/AdminAttendanceView';
import {
    AttendanceMonthlySummary,
    type AttendanceRecordItem,
} from '@/components/attendance/AttendanceMonthlySummary';

export default function AttendancePage() {
    const { user } = useAuthStore();
    const [todayAttendance, setTodayAttendance] = useState<AttendanceRecordItem | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);
    const [actionError, setActionError] = useState('');

    const isAdmin = user?.role === 'ADMIN' || user?.role === 'HR';

    useEffect(() => {
        if (!user || isAdmin) return;
        fetchTodayAttendance();
    }, [user, isAdmin]);

    const fetchTodayAttendance = async () => {
        try {
            const todayResp = await api.get('/attendance/today');
            setTodayAttendance(todayResp.data.attendance || null);
        } catch (error) {
            console.error('Failed to fetch today attendance:', error);
        }
    };

    const handleCheckIn = async () => {
        setActionError('');
        try {
            await api.post('/attendance/check-in');
            await fetchTodayAttendance();
            setRefreshKey((k) => k + 1);
        } catch (error: unknown) {
            const err = error as { response?: { data?: { error?: string } } };
            setActionError(err.response?.data?.error || 'Check-in failed');
        }
    };

    const handleCheckOut = async () => {
        setActionError('');
        try {
            await api.post('/attendance/check-out');
            await fetchTodayAttendance();
            setRefreshKey((k) => k + 1);
        } catch (error: unknown) {
            const err = error as { response?: { data?: { error?: string } } };
            setActionError(err.response?.data?.error || 'Check-out failed');
        }
    };

    if (isAdmin) {
        return (
            <ProtectedRoute>
                <div className="min-h-screen bg-gray-50">
                    <Navbar />
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                        <div className="flex justify-between items-center mb-8">
                            <h1 className="text-3xl font-bold text-gray-900">Attendance Management</h1>
                        </div>
                        <AdminAttendanceView />
                    </div>
                </div>
            </ProtectedRoute>
        );
    }

    const canCheckIn =
        (!todayAttendance || !todayAttendance.checkIn) && todayAttendance?.status !== 'LEAVE';
    const canCheckOut = Boolean(todayAttendance?.checkIn && !todayAttendance?.checkOut);
    const todayWorkHours = todayAttendance?.workHours ?? 0;

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-gray-50">
                <Navbar />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-8">My Attendance</h1>

                    {actionError && (
                        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                            {actionError}
                        </div>
                    )}

                    {/* Today's Attendance Card */}
                    <Card className="mb-8">
                        <CardHeader>
                            <CardTitle>Today&apos;s Attendance</CardTitle>
                            <CardDescription>{format(new Date(), 'EEEE, MMMM d, yyyy')}</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                                <div className="space-y-2">
                                    {todayAttendance?.status === 'LEAVE' && (
                                        <Badge variant="secondary">✈️ On Approved Leave Today</Badge>
                                    )}
                                    {todayAttendance?.checkIn && (
                                        <p className="text-sm">
                                            <span className="font-medium">Check In:</span>{' '}
                                            {format(new Date(todayAttendance.checkIn), 'h:mm a')}
                                        </p>
                                    )}
                                    {todayAttendance?.checkOut && (
                                        <p className="text-sm">
                                            <span className="font-medium">Check Out:</span>{' '}
                                            {format(new Date(todayAttendance.checkOut), 'h:mm a')}
                                        </p>
                                    )}
                                    {todayWorkHours > 0 && (
                                        <p className="text-sm">
                                            <span className="font-medium">Work Hours:</span> {todayWorkHours}h
                                        </p>
                                    )}
                                    {!todayAttendance && (
                                        <p className="text-sm text-gray-500">Not checked in yet today</p>
                                    )}
                                </div>

                                <div className="flex items-center space-x-2">
                                    {canCheckIn && (
                                        <Button size="sm" onClick={handleCheckIn} variant="default">
                                            Check In
                                        </Button>
                                    )}
                                    {canCheckOut && (
                                        <Button size="sm" onClick={handleCheckOut} variant="secondary">
                                            Check Out
                                        </Button>
                                    )}
                                    {todayAttendance?.checkOut && (
                                        <Badge variant="success">Completed</Badge>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Monthly Summary & History */}
                    <AttendanceMonthlySummary refreshKey={refreshKey} />
                </div>
            </div>
        </ProtectedRoute>
    );
}
