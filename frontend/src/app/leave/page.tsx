'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { Navbar } from '@/components/layout/Navbar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
    LeaveAllocationPanel,
    type EmployeeOption,
    type LeaveAllocationItem,
} from '@/components/leave/LeaveAllocationPanel';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';

interface LeaveRecord {
    id: string;
    employeeId: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    remarks?: string | null;
    employee?: {
        id: string;
        firstName: string;
        lastName: string;
    };
}

export default function LeavePage() {
    const { user } = useAuthStore();
    const [leaves, setLeaves] = useState<LeaveRecord[]>([]);
    const [allocations, setAllocations] = useState<LeaveAllocationItem[]>([]);
    const [employees, setEmployees] = useState<EmployeeOption[]>([]);

    const [statusFilter, setStatusFilter] = useState<string>('ALL');
    const [employeeFilter, setEmployeeFilter] = useState<string>('');

    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({
        leaveType: 'PAID',
        startDate: '',
        endDate: '',
        remarks: '',
    });
    const [submitting, setSubmitting] = useState(false);
    const [loading, setLoading] = useState(false);
    const [actionError, setActionError] = useState('');
    const [actionSuccess, setActionSuccess] = useState('');
    const [allocRefreshKey, setAllocRefreshKey] = useState(0);

    const isAdmin = user?.role === 'ADMIN' || user?.role === 'HR';

    useEffect(() => {
        if (!user) return;
        if (isAdmin) {
            fetchEmployees();
        } else {
            fetchMyAllocations();
        }
    }, [user, isAdmin]);

    useEffect(() => {
        if (!user) return;
        fetchLeaves();
    }, [user, statusFilter, employeeFilter]);

    const fetchEmployees = async () => {
        try {
            const resp = await api.get('/employees');
            setEmployees(resp.data.employees || []);
        } catch (error) {
            console.error('Failed to fetch employees:', error);
        }
    };

    const fetchMyAllocations = async () => {
        try {
            const allocResp = await api.get('/leaves/allocations');
            setAllocations(allocResp.data.allocations || []);
        } catch (error) {
            console.error('Failed to fetch leave allocations:', error);
        }
    };

    const fetchLeaves = async () => {
        setLoading(true);
        try {
            const params: Record<string, string> = {};
            if (statusFilter !== 'ALL') {
                params.status = statusFilter;
            }
            if (isAdmin && employeeFilter) {
                params.employeeId = employeeFilter;
            }
            const leavesResp = await api.get('/leaves', { params });
            setLeaves(leavesResp.data.leaves || []);
        } catch (error) {
            console.error('Failed to fetch leave requests:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setActionError('');
        setActionSuccess('');

        if (formData.startDate && formData.endDate && formData.endDate < formData.startDate) {
            setActionError('End date must be on or after start date');
            return;
        }

        setSubmitting(true);
        try {
            await api.post('/leaves', formData);
            setShowForm(false);
            setFormData({ leaveType: 'PAID', startDate: '', endDate: '', remarks: '' });
            setActionSuccess('Leave request submitted successfully.');
            await Promise.all([fetchLeaves(), fetchMyAllocations()]);
        } catch (error: unknown) {
            const err = error as { response?: { data?: { error?: string } } };
            setActionError(err.response?.data?.error || 'Failed to submit leave request');
        } finally {
            setSubmitting(false);
        }
    };

    const handleApprove = async (id: string) => {
        setActionError('');
        setActionSuccess('');
        try {
            await api.put(`/leaves/${id}/approve`);
            setActionSuccess('Leave request approved.');
            setAllocRefreshKey((k) => k + 1);
            await fetchLeaves();
        } catch (error: unknown) {
            const err = error as { response?: { data?: { error?: string } } };
            setActionError(err.response?.data?.error || 'Failed to approve leave');
        }
    };

    const handleReject = async (id: string) => {
        setActionError('');
        setActionSuccess('');
        try {
            await api.put(`/leaves/${id}/reject`);
            setActionSuccess('Leave request rejected.');
            await fetchLeaves();
        } catch (error: unknown) {
            const err = error as { response?: { data?: { error?: string } } };
            setActionError(err.response?.data?.error || 'Failed to reject leave');
        }
    };

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-gray-50">
                <Navbar />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="flex justify-between items-center mb-8">
                        <h1 className="text-3xl font-bold text-gray-900">Leave Management</h1>
                        {!isAdmin && (
                            <Button
                                size="sm"
                                onClick={() => {
                                    setShowForm(!showForm);
                                    setActionError('');
                                }}
                            >
                                {showForm ? 'Cancel' : 'Request Leave'}
                            </Button>
                        )}
                    </div>

                    {actionError && (
                        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                            {actionError}
                        </div>
                    )}

                    {actionSuccess && (
                        <div className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
                            {actionSuccess}
                        </div>
                    )}

                    {/* Leave Balances (Employee self view vs Admin Allocation Manager) */}
                    {isAdmin ? (
                        <LeaveAllocationPanel
                            employees={employees}
                            defaultEmployeeId={user?.employeeId}
                            refreshKey={allocRefreshKey}
                        />
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                            {allocations.map((allocation) => {
                                const remaining = Math.max(0, allocation.allocatedDays - allocation.usedDays);
                                const pct =
                                    allocation.allocatedDays > 0
                                        ? Math.min(100, Math.max(0, (remaining / allocation.allocatedDays) * 100))
                                        : 0;
                                return (
                                    <Card key={allocation.id}>
                                        <CardHeader>
                                            <CardTitle>{allocation.leaveType.replace('_', ' ')}</CardTitle>
                                            <CardDescription>
                                                {remaining} of {allocation.allocatedDays} days available
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="w-full bg-gray-200 rounded-full h-2">
                                                <div
                                                    className="bg-blue-600 h-2 rounded-full"
                                                    style={{ width: `${pct}%` }}
                                                ></div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                        </div>
                    )}

                    {/* Leave Request Form */}
                    {!isAdmin && showForm && (
                        <Card className="mb-8">
                            <CardHeader>
                                <CardTitle>Request Leave</CardTitle>
                                <CardDescription>Submit a new leave request</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <div>
                                        <Label htmlFor="leaveType">Leave Type</Label>
                                        <select
                                            id="leaveType"
                                            value={formData.leaveType}
                                            onChange={(e) => setFormData({ ...formData, leaveType: e.target.value })}
                                            className="flex h-12 w-full mt-1 rounded-lg border border-input bg-white px-4 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        >
                                            <option value="PAID">Paid Leave</option>
                                            <option value="SICK">Sick Leave</option>
                                            <option value="UNPAID">Unpaid Leave</option>
                                        </select>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <Label htmlFor="startDate">Start Date</Label>
                                            <Input
                                                id="startDate"
                                                type="date"
                                                value={formData.startDate}
                                                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                                                required
                                                className="mt-1"
                                            />
                                        </div>
                                        <div>
                                            <Label htmlFor="endDate">End Date</Label>
                                            <Input
                                                id="endDate"
                                                type="date"
                                                value={formData.endDate}
                                                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                                                required
                                                className="mt-1"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <Label htmlFor="remarks">Remarks (Optional)</Label>
                                        <textarea
                                            id="remarks"
                                            value={formData.remarks}
                                            onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                                            className="w-full mt-1 px-4 py-3 border border-input rounded-lg text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            rows={3}
                                        />
                                    </div>

                                    <Button type="submit" size="sm" disabled={submitting}>
                                        {submitting ? 'Submitting...' : 'Submit Request'}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    )}

                    {/* Leave Requests List */}
                    <Card>
                        <CardHeader>
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                                <div>
                                    <CardTitle>Leave Requests</CardTitle>
                                    <CardDescription>
                                        {isAdmin ? 'All employee leave requests' : 'Your leave requests'}
                                    </CardDescription>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <select
                                        aria-label="Filter by Status"
                                        value={statusFilter}
                                        onChange={(e) => setStatusFilter(e.target.value)}
                                        className="h-10 rounded-lg border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                        <option value="ALL">All Statuses</option>
                                        <option value="PENDING">Pending</option>
                                        <option value="APPROVED">Approved</option>
                                        <option value="REJECTED">Rejected</option>
                                    </select>

                                    {isAdmin && (
                                        <select
                                            aria-label="Filter by Employee"
                                            value={employeeFilter}
                                            onChange={(e) => setEmployeeFilter(e.target.value)}
                                            className="h-10 rounded-lg border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                        >
                                            <option value="">All Employees</option>
                                            {employees.map((emp) => (
                                                <option key={emp.id} value={emp.id}>
                                                    {emp.firstName} {emp.lastName}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent>
                            {loading ? (
                                <div className="text-center py-8">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                                </div>
                            ) : leaves.length === 0 ? (
                                <p className="text-center text-gray-500 py-8">No leave requests found</p>
                            ) : (
                                <div className="space-y-4">
                                    {leaves.map((leave) => (
                                        <div key={leave.id} className="border rounded-lg p-4">
                                            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                                                <div>
                                                    {isAdmin && (
                                                        <p className="font-medium text-sm mb-1">
                                                            {leave.employee?.firstName} {leave.employee?.lastName}
                                                        </p>
                                                    )}
                                                    <p className="text-sm text-gray-600">
                                                        <span className="font-medium">{leave.leaveType.replace('_', ' ')}</span>
                                                        {' • '}
                                                        {format(new Date(leave.startDate), 'MMM d')} -{' '}
                                                        {format(new Date(leave.endDate), 'MMM d, yyyy')}
                                                    </p>
                                                    {leave.remarks && (
                                                        <p className="text-sm text-gray-600 mt-1">{leave.remarks}</p>
                                                    )}
                                                </div>
                                                <div className="flex items-center space-x-2">
                                                    <Badge
                                                        variant={
                                                            leave.status === 'APPROVED' ? 'success' :
                                                                leave.status === 'REJECTED' ? 'destructive' : 'warning'
                                                        }
                                                    >
                                                        {leave.status}
                                                    </Badge>
                                                    {isAdmin && leave.status === 'PENDING' && (
                                                        <>
                                                            <Button
                                                                size="sm"
                                                                variant="default"
                                                                onClick={() => handleApprove(leave.id)}
                                                            >
                                                                Approve
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="destructive"
                                                                onClick={() => handleReject(leave.id)}
                                                            >
                                                                Reject
                                                            </Button>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </ProtectedRoute>
    );
}
