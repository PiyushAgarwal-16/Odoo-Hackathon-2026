'use client';

import { useEffect, useState } from 'react';
import { IndianRupee, Calculator, Pencil } from 'lucide-react';
import api from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface SalaryInfo {
    monthlyWage: number;
    yearlyWage: number;
    basicSalary: number;
    hra: number;
    standardAllowance: number;
    performanceBonus: number;
    lta: number;
    fixedAllowance: number;
    pfEmployee: number;
    pfEmployer: number;
    professionalTax: number;
}

interface SalarySlipData {
    meta: {
        month: number;
        year: number;
        totalDays: number;
        payableDays: number;
    };
    contractualSalary: SalaryInfo;
    payableSalary: SalaryInfo;
}

interface SalaryManagementCardProps {
    employeeId: string;
    salaryInfo: SalaryInfo | null | undefined;
    canEdit?: boolean;
    onUpdated: () => void;
    className?: string;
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

const computeTotals = (salary: SalaryInfo) => {
    const grossEarnings =
        salary.basicSalary +
        salary.hra +
        salary.standardAllowance +
        salary.performanceBonus +
        salary.lta +
        salary.fixedAllowance;
    const totalDeductions = salary.pfEmployee + salary.professionalTax;
    const netPay = grossEarnings - totalDeductions;
    return {
        grossEarnings: Math.round(grossEarnings * 100) / 100,
        totalDeductions: Math.round(totalDeductions * 100) / 100,
        netPay: Math.round(netPay * 100) / 100,
    };
};

function SalaryBreakdownGrid({ salary }: { salary: SalaryInfo }) {
    const { grossEarnings, totalDeductions, netPay } = computeTotals(salary);
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
                <h4 className="font-medium mb-3 text-gray-900">Earnings</h4>
                <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                        <span className="text-gray-600">Basic Salary (50%)</span>
                        <span className="font-medium">₹{salary.basicSalary.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-600">HRA (50% of Basic)</span>
                        <span className="font-medium">₹{salary.hra.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-600">Standard Allowance</span>
                        <span className="font-medium">₹{salary.standardAllowance.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-600">Performance Bonus (8.33%)</span>
                        <span className="font-medium">₹{salary.performanceBonus.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-600">LTA (8.33%)</span>
                        <span className="font-medium">₹{salary.lta.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-600">Fixed Allowance</span>
                        <span className="font-medium">₹{salary.fixedAllowance.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between border-t pt-2 font-semibold">
                        <span>Gross Earnings</span>
                        <span>₹{grossEarnings.toLocaleString()}</span>
                    </div>
                </div>
            </div>

            <div>
                <h4 className="font-medium mb-3 text-gray-900">Deductions & Employer PF</h4>
                <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                        <span className="text-gray-600">PF (Employee - 12%)</span>
                        <span className="font-medium text-red-600">-₹{salary.pfEmployee.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-600">Professional Tax</span>
                        <span className="font-medium text-red-600">-₹{salary.professionalTax.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                        <span className="text-gray-500">PF (Employer - 12%, non-deducted)</span>
                        <span className="font-medium text-gray-600">₹{salary.pfEmployer.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between border-t pt-2 font-semibold">
                        <span>Total Deductions</span>
                        <span className="text-red-600">-₹{totalDeductions.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between border-t pt-2 text-base font-bold text-gray-900">
                        <span>Net Pay</span>
                        <span>₹{netPay.toLocaleString()}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

export function SalaryManagementCard({
    employeeId,
    salaryInfo,
    canEdit = false,
    onUpdated,
    className,
}: SalaryManagementCardProps) {
    const now = new Date();
    const currentYear = now.getFullYear();
    const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState<number>(currentYear);

    const [salarySlip, setSalarySlip] = useState<SalarySlipData | null>(null);
    const [loadingSlip, setLoadingSlip] = useState(false);

    const [isEditing, setIsEditing] = useState(false);
    const [wageInput, setWageInput] = useState<string>(
        salaryInfo ? String(salaryInfo.monthlyWage) : ''
    );
    const [preview, setPreview] = useState<SalaryInfo | null>(null);
    const [previewing, setPreviewing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        if (salaryInfo) {
            setWageInput(String(salaryInfo.monthlyWage));
        }
    }, [salaryInfo]);

    useEffect(() => {
        if (!employeeId || !salaryInfo) {
            setSalarySlip(null);
            return;
        }
        fetchSlip();
    }, [employeeId, salaryInfo, selectedMonth, selectedYear]);

    const fetchSlip = async () => {
        setLoadingSlip(true);
        try {
            const response = await api.get(`/salary/${employeeId}/slip`, {
                params: {
                    month: selectedMonth,
                    year: selectedYear,
                },
            });
            setSalarySlip(response.data);
        } catch (err: unknown) {
            const axiosErr = err as { response?: { status?: number } };
            if (axiosErr.response?.status === 404) {
                setSalarySlip(null);
                return;
            }
            console.error('Failed to fetch salary slip:', err);
        } finally {
            setLoadingSlip(false);
        }
    };

    const handlePreview = async () => {
        const wage = Number(wageInput);
        if (!wage || wage <= 0) {
            setError('Monthly wage must be greater than 0');
            return;
        }
        setError('');
        setPreviewing(true);
        try {
            const response = await api.post('/salary/calculate', { monthlyWage: wage });
            setPreview(response.data.components);
        } catch (err: unknown) {
            const axiosErr = err as { response?: { data?: { error?: string } } };
            setError(axiosErr.response?.data?.error || 'Failed to calculate preview');
        } finally {
            setPreviewing(false);
        }
    };

    const handleSaveSalary = async (e: React.FormEvent) => {
        e.preventDefault();
        const wage = Number(wageInput);
        if (!wage || wage <= 0) {
            setError('Monthly wage must be greater than 0');
            return;
        }
        setError('');
        setSuccess('');
        setSaving(true);
        try {
            await api.put(`/salary/${employeeId}`, { monthlyWage: wage });
            setIsEditing(false);
            setPreview(null);
            setSuccess('Salary structure saved successfully.');
            onUpdated();
        } catch (err: unknown) {
            const axiosErr = err as { response?: { data?: { error?: string } } };
            setError(axiosErr.response?.data?.error || 'Failed to update salary');
        } finally {
            setSaving(false);
        }
    };

    const yearOptions = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];
    const slipTotals = salarySlip ? computeTotals(salarySlip.payableSalary) : null;

    return (
        <Card className={className}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div className="flex items-center space-x-3">
                    <IndianRupee className="h-5 w-5 text-primary" />
                    <div>
                        <CardTitle>Salary & Monthly Payslip</CardTitle>
                        <CardDescription>
                            Contractual compensation and attendance-adjusted monthly payout
                        </CardDescription>
                    </div>
                </div>
                {canEdit && !isEditing && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                            setWageInput(salaryInfo ? String(salaryInfo.monthlyWage) : '');
                            setPreview(null);
                            setError('');
                            setSuccess('');
                            setIsEditing(true);
                        }}
                    >
                        <Pencil className="h-4 w-4 mr-2" />
                        {salaryInfo ? 'Edit Salary' : 'Set Salary'}
                    </Button>
                )}
            </CardHeader>
            <CardContent className="space-y-6">
                {success && (
                    <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
                        {success}
                    </div>
                )}

                {error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {canEdit && isEditing && (
                    <form
                        onSubmit={handleSaveSalary}
                        className="rounded-xl border bg-muted/40 p-5 space-y-5"
                    >
                        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                            <div className="flex-1 max-w-xs space-y-1.5">
                                <Label htmlFor="monthlyWage">Monthly Wage (₹) *</Label>
                                <Input
                                    id="monthlyWage"
                                    type="number"
                                    min={1}
                                    step="1"
                                    placeholder="50000"
                                    value={wageInput}
                                    onChange={(e) => setWageInput(e.target.value)}
                                    required
                                />
                            </div>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-12"
                                disabled={previewing || saving}
                                onClick={handlePreview}
                            >
                                <Calculator className="h-4 w-4 mr-2" />
                                {previewing ? 'Calculating...' : 'Preview Breakdown'}
                            </Button>
                        </div>

                        {preview && (
                            <div className="rounded-xl border bg-white p-4 space-y-3">
                                <div className="flex items-center justify-between border-b pb-2">
                                    <span className="text-sm font-semibold text-gray-900">
                                        Calculated Component Preview
                                    </span>
                                    <span className="text-xs text-gray-500">
                                        Yearly: ₹{preview.yearlyWage.toLocaleString()}
                                    </span>
                                </div>
                                <SalaryBreakdownGrid salary={preview} />
                            </div>
                        )}

                        <div className="flex justify-end gap-2 pt-2 border-t">
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={saving}
                                onClick={() => {
                                    setIsEditing(false);
                                    setPreview(null);
                                    setError('');
                                }}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" size="sm" disabled={saving}>
                                {saving ? 'Saving...' : 'Save Salary'}
                            </Button>
                        </div>
                    </form>
                )}

                {!salaryInfo ? (
                    <p className="text-sm text-gray-500">
                        Salary information has not been configured for this account yet.
                    </p>
                ) : (
                    <div className="space-y-8">
                        {/* Payslip Month/Year Viewer */}
                        <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-5 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div>
                                    <h3 className="text-lg font-semibold text-blue-900">
                                        Payable Salary Slip ({MONTH_NAMES[selectedMonth - 1]} {selectedYear})
                                    </h3>
                                    <p className="text-xs text-blue-700">
                                        Pro-rated based on attendance, approved paid/unpaid leaves, and joining date
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <select
                                        aria-label="Payslip Month"
                                        value={selectedMonth}
                                        onChange={(e) => setSelectedMonth(Number(e.target.value))}
                                        className="h-10 rounded-lg border border-blue-200 bg-white px-3 text-sm text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                        {MONTH_NAMES.map((name, index) => (
                                            <option key={name} value={index + 1}>
                                                {name}
                                            </option>
                                        ))}
                                    </select>
                                    <select
                                        aria-label="Payslip Year"
                                        value={selectedYear}
                                        onChange={(e) => setSelectedYear(Number(e.target.value))}
                                        className="h-10 rounded-lg border border-blue-200 bg-white px-3 text-sm text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                        {yearOptions.map((y) => (
                                            <option key={y} value={y}>
                                                {y}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {loadingSlip ? (
                                <p className="text-sm text-blue-700 py-2">Loading payslip...</p>
                            ) : salarySlip && slipTotals ? (
                                <div className="space-y-4">
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-white rounded-lg border border-blue-100 p-4">
                                        <div className="space-y-1 text-sm">
                                            <p className="text-blue-800 font-medium">
                                                Payable Days: {salarySlip.meta.payableDays} / {salarySlip.meta.totalDays}
                                            </p>
                                            <div className="flex flex-wrap gap-4 text-xs text-gray-600">
                                                <span>Gross Earnings: ₹{slipTotals.grossEarnings.toLocaleString()}</span>
                                                <span>Deductions: -₹{slipTotals.totalDeductions.toLocaleString()}</span>
                                            </div>
                                        </div>
                                        <div className="sm:text-right">
                                            <p className="text-2xl font-bold text-blue-900">
                                                ₹{slipTotals.netPay.toLocaleString()}
                                            </p>
                                            <p className="text-xs text-blue-600">Net Payable</p>
                                        </div>
                                    </div>

                                    <details className="text-sm">
                                        <summary className="cursor-pointer font-medium text-blue-800 hover:underline">
                                            View pro-rated payslip components
                                        </summary>
                                        <div className="mt-3 rounded-lg border bg-white p-4">
                                            <SalaryBreakdownGrid salary={salarySlip.payableSalary} />
                                        </div>
                                    </details>
                                </div>
                            ) : null}
                        </div>

                        {/* Contractual Salary Structure */}
                        <div className="border-t pt-6 space-y-6">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                                <h3 className="text-lg font-semibold text-gray-900">
                                    Contractual Salary Structure
                                </h3>
                                <div className="flex gap-8">
                                    <div>
                                        <p className="text-xs text-gray-500">Monthly Wage</p>
                                        <p className="text-xl font-bold text-gray-900">
                                            ₹{salaryInfo.monthlyWage.toLocaleString()}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500">Yearly Wage</p>
                                        <p className="text-xl font-bold text-gray-900">
                                            ₹{salaryInfo.yearlyWage.toLocaleString()}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <SalaryBreakdownGrid salary={salaryInfo} />
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
