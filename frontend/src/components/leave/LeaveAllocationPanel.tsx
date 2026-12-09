'use client';

import { useEffect, useState } from 'react';
import { CalendarCog } from 'lucide-react';
import api from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface EmployeeOption {
    id: string;
    firstName: string;
    lastName: string;
    employeeCode?: string;
}

export interface LeaveAllocationItem {
    id: string;
    employeeId: string;
    leaveType: 'PAID' | 'SICK' | 'UNPAID';
    allocatedDays: number;
    usedDays: number;
    year: number;
}

interface LeaveAllocationPanelProps {
    employees: EmployeeOption[];
    defaultEmployeeId?: string;
    refreshKey?: number;
    onAllocationSaved?: () => void;
}

export function LeaveAllocationPanel({
    employees,
    defaultEmployeeId,
    refreshKey = 0,
    onAllocationSaved,
}: LeaveAllocationPanelProps) {
    const currentYear = new Date().getFullYear();
    const [selectedEmployeeId, setSelectedEmployeeId] = useState(defaultEmployeeId || '');
    const [selectedYear, setSelectedYear] = useState<number>(currentYear);
    const [allocations, setAllocations] = useState<LeaveAllocationItem[]>([]);
    const [loading, setLoading] = useState(false);

    const [leaveType, setLeaveType] = useState<'PAID' | 'SICK' | 'UNPAID'>('PAID');
    const [allocatedDays, setAllocatedDays] = useState<string>('24');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        if (!selectedEmployeeId && employees.length > 0) {
            setSelectedEmployeeId(defaultEmployeeId || employees[0].id);
        }
    }, [employees, defaultEmployeeId, selectedEmployeeId]);

    useEffect(() => {
        if (selectedEmployeeId) {
            fetchAllocations();
        }
    }, [selectedEmployeeId, selectedYear, refreshKey]);

    useEffect(() => {
        const match = allocations.find((a) => a.leaveType === leaveType);
        if (match) {
            setAllocatedDays(String(match.allocatedDays));
        } else {
            setAllocatedDays(leaveType === 'PAID' ? '24' : leaveType === 'SICK' ? '7' : '5');
        }
    }, [leaveType, allocations]);

    const fetchAllocations = async () => {
        if (!selectedEmployeeId) return;
        setLoading(true);
        setError('');
        try {
            const response = await api.get('/leaves/allocations', {
                params: { employeeId: selectedEmployeeId, year: selectedYear },
            });
            setAllocations(response.data.allocations || []);
        } catch (err) {
            console.error('Failed to fetch employee allocations:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedEmployeeId) return;

        const daysNum = Number(allocatedDays);
        if (isNaN(daysNum) || daysNum < 0) {
            setError('Allocated days must be 0 or greater');
            return;
        }

        setSaving(true);
        setError('');
        setSuccess('');
        try {
            await api.put('/leaves/allocations', {
                employeeId: selectedEmployeeId,
                leaveType,
                allocatedDays: daysNum,
                year: selectedYear,
            });
            setSuccess(`Saved ${leaveType} leave allocation (${daysNum} days) for ${selectedYear}.`);
            await fetchAllocations();
            onAllocationSaved?.();
        } catch (err: unknown) {
            const axiosErr = err as { response?: { data?: { error?: string } } };
            setError(axiosErr.response?.data?.error || 'Failed to update leave allocation');
        } finally {
            setSaving(false);
        }
    };

    const yearOptions = [currentYear - 1, currentYear, currentYear + 1];

    return (
        <Card className="mb-8">
            <CardHeader>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex items-center space-x-3">
                        <CalendarCog className="h-5 w-5 text-primary" />
                        <div>
                            <CardTitle>Employee Leave Allocations</CardTitle>
                            <CardDescription>
                                Inspect leave balances and assign or adjust yearly leave quotas
                            </CardDescription>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            aria-label="Select Employee for Allocations"
                            value={selectedEmployeeId}
                            onChange={(e) => {
                                setSelectedEmployeeId(e.target.value);
                                setSuccess('');
                                setError('');
                            }}
                            className="h-10 rounded-lg border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            {employees.map((emp) => (
                                <option key={emp.id} value={emp.id}>
                                    {emp.firstName} {emp.lastName}
                                    {emp.employeeCode ? ` (${emp.employeeCode})` : ''}
                                </option>
                            ))}
                        </select>
                        <select
                            aria-label="Allocation Year"
                            value={selectedYear}
                            onChange={(e) => setSelectedYear(Number(e.target.value))}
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
            </CardHeader>
            <CardContent className="space-y-6">
                {/* Balance Cards for Selected Employee */}
                {loading ? (
                    <p className="text-sm text-gray-500">Loading balances...</p>
                ) : allocations.length === 0 ? (
                    <p className="text-sm text-gray-500">
                        No allocations configured for this employee in {selectedYear}. Use the form below to assign quotas.
                    </p>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {allocations.map((allocation) => {
                            const remaining = Math.max(0, allocation.allocatedDays - allocation.usedDays);
                            const pct =
                                allocation.allocatedDays > 0
                                    ? Math.min(100, Math.max(0, (remaining / allocation.allocatedDays) * 100))
                                    : 0;
                            return (
                                <div key={allocation.id} className="rounded-xl border bg-muted/30 p-4 space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="font-semibold text-gray-900">
                                            {allocation.leaveType}
                                        </span>
                                        <span className="text-xs text-gray-500">
                                            Used: {allocation.usedDays}d
                                        </span>
                                    </div>
                                    <p className="text-sm text-gray-600">
                                        {remaining} of {allocation.allocatedDays} days available
                                    </p>
                                    <div className="w-full bg-gray-200 rounded-full h-2">
                                        <div
                                            className="bg-blue-600 h-2 rounded-full"
                                            style={{ width: `${pct}%` }}
                                        ></div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {success && (
                    <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
                        {success}
                    </div>
                )}

                {/* Create or Update Allocation Form */}
                <form
                    onSubmit={handleSave}
                    className="border-t pt-5 flex flex-col sm:flex-row sm:items-end gap-4"
                >
                    <div className="space-y-1.5 flex-1">
                        <Label htmlFor="allocLeaveType">Leave Type</Label>
                        <select
                            id="allocLeaveType"
                            value={leaveType}
                            onChange={(e) => setLeaveType(e.target.value as 'PAID' | 'SICK' | 'UNPAID')}
                            className="flex h-12 w-full rounded-lg border border-input bg-white px-4 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            <option value="PAID">Paid Leave</option>
                            <option value="SICK">Sick Leave</option>
                            <option value="UNPAID">Unpaid Leave</option>
                        </select>
                    </div>
                    <div className="space-y-1.5 flex-1">
                        <Label htmlFor="allocatedDays">Allocated Days ({selectedYear})</Label>
                        <Input
                            id="allocatedDays"
                            type="number"
                            min={0}
                            step="0.5"
                            value={allocatedDays}
                            onChange={(e) => setAllocatedDays(e.target.value)}
                            required
                        />
                    </div>
                    <Button type="submit" size="sm" className="h-12" disabled={saving || !selectedEmployeeId}>
                        {saving ? 'Saving...' : 'Save Allocation'}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}
