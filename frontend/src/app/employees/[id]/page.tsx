'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { KeyRound, Copy, Check, Pencil, Landmark, ArrowLeft } from 'lucide-react';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { Navbar } from '@/components/layout/Navbar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';
import {
    SkillsAndCertificationsCard,
    type SkillItem,
    type CertificationItem,
} from '@/components/employees/SkillsAndCertificationsCard';
import {
    SalaryManagementCard,
    type SalaryInfo,
} from '@/components/employees/SalaryManagementCard';

interface ResetResult {
    loginId: string;
    generatedPassword: string;
}

interface ManagerSummary {
    id: string;
    firstName: string;
    lastName: string;
    jobPosition?: string;
}

interface EmployeeDetail {
    id: string;
    userId: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    phone?: string | null;
    dateOfJoining?: string | null;
    department?: string | null;
    jobPosition?: string | null;
    managerId?: string | null;
    company?: string | null;
    location?: string | null;
    dateOfBirth?: string | null;
    residingAddress?: string | null;
    personalEmail?: string | null;
    gender?: string | null;
    nationality?: string | null;
    maritalStatus?: string | null;
    panNo?: string | null;
    uanNo?: string | null;
    workingDaysPerWeek?: number;
    breakTimeHours?: number;
    user?: {
        id: string;
        loginId: string;
        email: string;
        role: string;
    };
    manager?: {
        id: string;
        firstName: string;
        lastName: string;
    } | null;
    bankDetails?: {
        id: string;
        accountNumber: string;
        bankName: string;
        ifscCode: string;
    } | null;
    salaryInfo?: SalaryInfo | null;
    skills?: SkillItem[];
    certifications?: CertificationItem[];
}

const toDateInput = (value?: string | null) => {
    if (!value) return '';
    const d = new Date(value);
    if (isNaN(d.getTime())) return '';
    return format(d, 'yyyy-MM-dd');
};

const formatDisplayDate = (value?: string | null) => {
    if (!value) return 'N/A';
    const d = new Date(value);
    if (isNaN(d.getTime())) return 'N/A';
    return format(d, 'MMM d, yyyy');
};

export default function EmployeeDetailPage() {
    const params = useParams();
    const { user } = useAuthStore();
    const [employee, setEmployee] = useState<EmployeeDetail | null>(null);
    const [managers, setManagers] = useState<ManagerSummary[]>([]);
    const [loading, setLoading] = useState(true);

    // Password reset state
    const [confirmReset, setConfirmReset] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [resetError, setResetError] = useState('');
    const [resetResult, setResetResult] = useState<ResetResult | null>(null);
    const [copiedField, setCopiedField] = useState<string | null>(null);

    // Employee edit state
    const [isEditingEmployee, setIsEditingEmployee] = useState(false);
    const [savingEmployee, setSavingEmployee] = useState(false);
    const [employeeError, setEmployeeError] = useState('');
    const [employeeSuccess, setEmployeeSuccess] = useState('');
    const [empForm, setEmpForm] = useState({
        firstName: '',
        lastName: '',
        phone: '',
        personalEmail: '',
        residingAddress: '',
        department: '',
        jobPosition: '',
        managerId: '',
        company: '',
        location: '',
        dateOfJoining: '',
        dateOfBirth: '',
        gender: '',
        maritalStatus: '',
        nationality: '',
        panNo: '',
        uanNo: '',
        workingDaysPerWeek: '5',
        breakTimeHours: '1',
    });

    // Bank details edit state
    const [isEditingBank, setIsEditingBank] = useState(false);
    const [savingBank, setSavingBank] = useState(false);
    const [bankError, setBankError] = useState('');
    const [bankSuccess, setBankSuccess] = useState('');
    const [bankForm, setBankForm] = useState({
        bankName: '',
        accountNumber: '',
        ifscCode: '',
    });

    const isAdmin = user?.role === 'ADMIN' || user?.role === 'HR';

    useEffect(() => {
        if (params.id) {
            fetchEmployee();
        }
    }, [params.id, isAdmin]);

    const syncFormsFromEmployee = (emp: EmployeeDetail) => {
        setEmpForm({
            firstName: emp.firstName || '',
            lastName: emp.lastName || '',
            phone: emp.phone || '',
            personalEmail: emp.personalEmail || '',
            residingAddress: emp.residingAddress || '',
            department: emp.department || '',
            jobPosition: emp.jobPosition || '',
            managerId: emp.managerId || '',
            company: emp.company || '',
            location: emp.location || '',
            dateOfJoining: toDateInput(emp.dateOfJoining),
            dateOfBirth: toDateInput(emp.dateOfBirth),
            gender: emp.gender || '',
            maritalStatus: emp.maritalStatus || '',
            nationality: emp.nationality || '',
            panNo: emp.panNo || '',
            uanNo: emp.uanNo || '',
            workingDaysPerWeek: String(emp.workingDaysPerWeek ?? 5),
            breakTimeHours: String(emp.breakTimeHours ?? 1),
        });
        setBankForm({
            bankName: emp.bankDetails?.bankName || '',
            accountNumber: emp.bankDetails?.accountNumber || '',
            ifscCode: emp.bankDetails?.ifscCode || '',
        });
    };

    const fetchEmployee = async () => {
        try {
            const empResp = await api.get(`/employees/${params.id}`);
            const empData: EmployeeDetail = empResp.data.employee;
            setEmployee(empData);
            syncFormsFromEmployee(empData);

            if (isAdmin) {
                const listResp = await api.get('/employees');
                setManagers(listResp.data.employees || []);
            }
        } catch (error) {
            console.error('Failed to fetch employee:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async () => {
        if (!employee?.id) return;
        setResetting(true);
        setResetError('');
        try {
            const response = await api.post(`/auth/reset-password/${employee.id}`);
            setResetResult({
                loginId: response.data.loginId,
                generatedPassword: response.data.generatedPassword,
            });
            setConfirmReset(false);
        } catch (error: unknown) {
            const err = error as { response?: { data?: { error?: string } } };
            setResetError(err.response?.data?.error || 'Failed to reset password');
        } finally {
            setResetting(false);
        }
    };

    const handleSaveEmployee = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!employee?.id) return;
        setSavingEmployee(true);
        setEmployeeError('');
        setEmployeeSuccess('');

        try {
            await api.put(`/employees/${employee.id}`, {
                firstName: empForm.firstName.trim(),
                lastName: empForm.lastName.trim(),
                phone: empForm.phone.trim(),
                personalEmail: empForm.personalEmail.trim(),
                residingAddress: empForm.residingAddress.trim(),
                department: empForm.department.trim(),
                jobPosition: empForm.jobPosition.trim(),
                managerId: empForm.managerId,
                company: empForm.company.trim(),
                location: empForm.location.trim(),
                dateOfJoining: empForm.dateOfJoining || undefined,
                dateOfBirth: empForm.dateOfBirth,
                gender: empForm.gender,
                maritalStatus: empForm.maritalStatus,
                nationality: empForm.nationality.trim(),
                panNo: empForm.panNo.trim().toUpperCase(),
                uanNo: empForm.uanNo.trim(),
                workingDaysPerWeek: Number(empForm.workingDaysPerWeek),
                breakTimeHours: Number(empForm.breakTimeHours),
            });
            await fetchEmployee();
            setIsEditingEmployee(false);
            setEmployeeSuccess('Employee details updated successfully.');
        } catch (error: unknown) {
            const err = error as { response?: { data?: { error?: string } } };
            setEmployeeError(err.response?.data?.error || 'Failed to update employee details');
        } finally {
            setSavingEmployee(false);
        }
    };

    const handleSaveBankDetails = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!employee?.id) return;
        setSavingBank(true);
        setBankError('');
        setBankSuccess('');

        try {
            await api.put(`/employees/${employee.id}/bank-details`, {
                bankName: bankForm.bankName.trim(),
                accountNumber: bankForm.accountNumber.trim(),
                ifscCode: bankForm.ifscCode.trim().toUpperCase(),
            });
            await fetchEmployee();
            setIsEditingBank(false);
            setBankSuccess('Bank details saved successfully.');
        } catch (error: unknown) {
            const err = error as {
                response?: {
                    data?: { error?: string; details?: Array<{ msg?: string }> };
                };
            };
            const detailMsg = err.response?.data?.details?.[0]?.msg;
            setBankError(detailMsg || err.response?.data?.error || 'Failed to save bank details');
        } finally {
            setSavingBank(false);
        }
    };

    const handleCopy = async (text: string, key: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedField(key);
            setTimeout(() => setCopiedField(null), 2000);
        } catch (err) {
            console.error('Copy failed:', err);
        }
    };

    if (loading) {
        return (
            <ProtectedRoute>
                <div className="flex items-center justify-center min-h-screen">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                </div>
            </ProtectedRoute>
        );
    }

    if (!employee) {
        return (
            <ProtectedRoute>
                <div className="min-h-screen bg-gray-50">
                    <Navbar />
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                        <p className="text-center text-gray-500">Employee not found</p>
                    </div>
                </div>
            </ProtectedRoute>
        );
    }

    const canResetPassword = isAdmin && employee.userId !== user?.id;
    const availableManagers = managers.filter((m) => m.id !== employee.id);

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-gray-50">
                <Navbar />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="mb-4">
                        <Link
                            href="/employees"
                            className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900"
                        >
                            <ArrowLeft className="h-4 w-4 mr-1" />
                            Back to Employees
                        </Link>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                        <h1 className="text-3xl font-bold text-gray-900">Employee Details</h1>
                        <div className="flex flex-wrap items-center gap-2">
                            {isAdmin && !isEditingEmployee && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        syncFormsFromEmployee(employee);
                                        setEmployeeError('');
                                        setEmployeeSuccess('');
                                        setIsEditingEmployee(true);
                                    }}
                                >
                                    <Pencil className="h-4 w-4 mr-2" />
                                    Edit Details
                                </Button>
                            )}
                            {canResetPassword && !confirmReset && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        setConfirmReset(true);
                                        setResetError('');
                                    }}
                                >
                                    <KeyRound className="h-4 w-4 mr-2" />
                                    Reset Password
                                </Button>
                            )}
                        </div>
                    </div>

                    {confirmReset && (
                        <Card className="mb-6 border-amber-200 bg-amber-50">
                            <CardContent className="pt-6">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                                    <div>
                                        <p className="font-semibold text-amber-900">
                                            Regenerate temporary password for {employee.firstName} {employee.lastName}?
                                        </p>
                                        <p className="text-sm text-amber-800 mt-1">
                                            This replaces their current password, signs out active sessions, and requires a password change on next login.
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={resetting}
                                            onClick={() => setConfirmReset(false)}
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="destructive"
                                            disabled={resetting}
                                            onClick={handleResetPassword}
                                        >
                                            {resetting ? 'Resetting...' : 'Confirm Reset'}
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {resetError && (
                        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                            {resetError}
                        </div>
                    )}

                    {resetResult && (
                        <Card className="mb-6 border-green-200 bg-green-50">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-lg text-green-900">
                                    Temporary Password Regenerated
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="flex items-center justify-between bg-white rounded-lg border px-4 py-3">
                                        <div>
                                            <p className="text-xs text-muted-foreground">Login ID</p>
                                            <code className="text-sm font-bold">{resetResult.loginId}</code>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleCopy(resetResult.loginId, 'loginId')}
                                        >
                                            {copiedField === 'loginId' ? (
                                                <Check className="h-4 w-4 text-green-600" />
                                            ) : (
                                                <Copy className="h-4 w-4" />
                                            )}
                                        </Button>
                                    </div>
                                    <div className="flex items-center justify-between bg-white rounded-lg border px-4 py-3">
                                        <div>
                                            <p className="text-xs text-muted-foreground">New Temporary Password</p>
                                            <code className="text-sm font-bold">{resetResult.generatedPassword}</code>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleCopy(resetResult.generatedPassword, 'password')}
                                        >
                                            {copiedField === 'password' ? (
                                                <Check className="h-4 w-4 text-green-600" />
                                            ) : (
                                                <Copy className="h-4 w-4" />
                                            )}
                                        </Button>
                                    </div>
                                </div>
                                <div className="flex items-center justify-between pt-1">
                                    <p className="text-xs text-green-800">
                                        Share these credentials with the employee. They will be asked to change it on sign in.
                                    </p>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            handleCopy(
                                                `Login ID: ${resetResult.loginId}\nPassword: ${resetResult.generatedPassword}`,
                                                'all'
                                            )
                                        }
                                    >
                                        {copiedField === 'all' ? 'Copied Both' : 'Copy Both'}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Profile & Work Details Card */}
                    <Card className="mb-6">
                        <CardContent className="pt-6">
                            <div className="flex items-center space-x-4 mb-6">
                                <div className="w-20 h-20 rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold text-2xl">
                                    {employee.firstName[0]}{employee.lastName[0]}
                                </div>
                                <div>
                                    <h2 className="text-2xl font-bold">
                                        {employee.firstName} {employee.lastName}
                                    </h2>
                                    <p className="text-gray-600">{employee.jobPosition || 'Employee'}</p>
                                    <Badge variant="outline" className="mt-1">{employee.user?.role}</Badge>
                                </div>
                            </div>

                            {employeeSuccess && (
                                <div className="mb-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
                                    {employeeSuccess}
                                </div>
                            )}

                            {employeeError && (
                                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                                    {employeeError}
                                </div>
                            )}

                            {isEditingEmployee ? (
                                <form onSubmit={handleSaveEmployee} className="space-y-6 mt-4 border-t pt-6">
                                    <div>
                                        <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-3">
                                            Work & Organization
                                        </h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="firstName">First Name *</Label>
                                                <Input
                                                    id="firstName"
                                                    value={empForm.firstName}
                                                    onChange={(e) => setEmpForm({ ...empForm, firstName: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="lastName">Last Name *</Label>
                                                <Input
                                                    id="lastName"
                                                    value={empForm.lastName}
                                                    onChange={(e) => setEmpForm({ ...empForm, lastName: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="department">Department</Label>
                                                <Input
                                                    id="department"
                                                    value={empForm.department}
                                                    onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="jobPosition">Job Position</Label>
                                                <Input
                                                    id="jobPosition"
                                                    value={empForm.jobPosition}
                                                    onChange={(e) => setEmpForm({ ...empForm, jobPosition: e.target.value })}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="managerId">Reporting Manager</Label>
                                                <select
                                                    id="managerId"
                                                    value={empForm.managerId}
                                                    onChange={(e) => setEmpForm({ ...empForm, managerId: e.target.value })}
                                                    className="flex h-12 w-full rounded-lg border border-input bg-white px-4 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                >
                                                    <option value="">None</option>
                                                    {availableManagers.map((mgr) => (
                                                        <option key={mgr.id} value={mgr.id}>
                                                            {mgr.firstName} {mgr.lastName}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="dateOfJoining">Date of Joining</Label>
                                                <Input
                                                    id="dateOfJoining"
                                                    type="date"
                                                    value={empForm.dateOfJoining}
                                                    onChange={(e) => setEmpForm({ ...empForm, dateOfJoining: e.target.value })}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="company">Company</Label>
                                                <Input
                                                    id="company"
                                                    value={empForm.company}
                                                    onChange={(e) => setEmpForm({ ...empForm, company: e.target.value })}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="location">Location</Label>
                                                <Input
                                                    id="location"
                                                    value={empForm.location}
                                                    onChange={(e) => setEmpForm({ ...empForm, location: e.target.value })}
                                                />
                                            </div>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div className="space-y-1.5">
                                                    <Label htmlFor="workingDaysPerWeek">Work Days/Wk</Label>
                                                    <Input
                                                        id="workingDaysPerWeek"
                                                        type="number"
                                                        min={1}
                                                        max={7}
                                                        value={empForm.workingDaysPerWeek}
                                                        onChange={(e) => setEmpForm({ ...empForm, workingDaysPerWeek: e.target.value })}
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <Label htmlFor="breakTimeHours">Break (hrs)</Label>
                                                    <Input
                                                        id="breakTimeHours"
                                                        type="number"
                                                        step="0.5"
                                                        min={0}
                                                        max={8}
                                                        value={empForm.breakTimeHours}
                                                        onChange={(e) => setEmpForm({ ...empForm, breakTimeHours: e.target.value })}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="border-t pt-5">
                                        <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-3">
                                            Personal & Statutory Details
                                        </h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="phone">Phone</Label>
                                                <Input
                                                    id="phone"
                                                    value={empForm.phone}
                                                    onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="personalEmail">Personal Email</Label>
                                                <Input
                                                    id="personalEmail"
                                                    type="email"
                                                    value={empForm.personalEmail}
                                                    onChange={(e) => setEmpForm({ ...empForm, personalEmail: e.target.value })}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="dateOfBirth">Date of Birth</Label>
                                                <Input
                                                    id="dateOfBirth"
                                                    type="date"
                                                    value={empForm.dateOfBirth}
                                                    onChange={(e) => setEmpForm({ ...empForm, dateOfBirth: e.target.value })}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="gender">Gender</Label>
                                                <select
                                                    id="gender"
                                                    value={empForm.gender}
                                                    onChange={(e) => setEmpForm({ ...empForm, gender: e.target.value })}
                                                    className="flex h-12 w-full rounded-lg border border-input bg-white px-4 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                >
                                                    <option value="">Not specified</option>
                                                    <option value="MALE">Male</option>
                                                    <option value="FEMALE">Female</option>
                                                    <option value="OTHER">Other</option>
                                                </select>
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="maritalStatus">Marital Status</Label>
                                                <select
                                                    id="maritalStatus"
                                                    value={empForm.maritalStatus}
                                                    onChange={(e) => setEmpForm({ ...empForm, maritalStatus: e.target.value })}
                                                    className="flex h-12 w-full rounded-lg border border-input bg-white px-4 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                >
                                                    <option value="">Not specified</option>
                                                    <option value="SINGLE">Single</option>
                                                    <option value="MARRIED">Married</option>
                                                    <option value="DIVORCED">Divorced</option>
                                                    <option value="WIDOWED">Widowed</option>
                                                </select>
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="nationality">Nationality</Label>
                                                <Input
                                                    id="nationality"
                                                    value={empForm.nationality}
                                                    onChange={(e) => setEmpForm({ ...empForm, nationality: e.target.value })}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="panNo">PAN Number</Label>
                                                <Input
                                                    id="panNo"
                                                    value={empForm.panNo}
                                                    onChange={(e) => setEmpForm({ ...empForm, panNo: e.target.value })}
                                                    placeholder="ABCDE1234F"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label htmlFor="uanNo">UAN Number</Label>
                                                <Input
                                                    id="uanNo"
                                                    value={empForm.uanNo}
                                                    onChange={(e) => setEmpForm({ ...empForm, uanNo: e.target.value })}
                                                />
                                            </div>
                                            <div className="space-y-1.5 md:col-span-2 lg:col-span-3">
                                                <Label htmlFor="residingAddress">Residing Address</Label>
                                                <Input
                                                    id="residingAddress"
                                                    value={empForm.residingAddress}
                                                    onChange={(e) => setEmpForm({ ...empForm, residingAddress: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex justify-end gap-3 pt-4 border-t">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={savingEmployee}
                                            onClick={() => {
                                                syncFormsFromEmployee(employee);
                                                setEmployeeError('');
                                                setIsEditingEmployee(false);
                                            }}
                                        >
                                            Cancel
                                        </Button>
                                        <Button type="submit" size="sm" disabled={savingEmployee}>
                                            {savingEmployee ? 'Saving...' : 'Save Changes'}
                                        </Button>
                                    </div>
                                </form>
                            ) : (
                                <div className="space-y-6 mt-6">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                        <div>
                                            <p className="text-sm text-gray-500">Employee Code</p>
                                            <p className="font-medium">{employee.employeeCode}</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">Work Email</p>
                                            <p className="font-medium">{employee.user?.email}</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">Department</p>
                                            <p className="font-medium">{employee.department || 'N/A'}</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">Reporting Manager</p>
                                            <p className="font-medium">
                                                {employee.manager
                                                    ? `${employee.manager.firstName} ${employee.manager.lastName}`
                                                    : 'None'}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">Company</p>
                                            <p className="font-medium">{employee.company || 'N/A'}</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">Location</p>
                                            <p className="font-medium">{employee.location || 'N/A'}</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">Date of Joining</p>
                                            <p className="font-medium">{formatDisplayDate(employee.dateOfJoining)}</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">Working Schedule</p>
                                            <p className="font-medium">
                                                {employee.workingDaysPerWeek ?? 5} days/wk • {employee.breakTimeHours ?? 1}h break
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">Phone</p>
                                            <p className="font-medium">{employee.phone || 'N/A'}</p>
                                        </div>
                                    </div>

                                    <div className="border-t pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                        <div>
                                            <p className="text-sm text-gray-500">Personal Email</p>
                                            <p className="font-medium">{employee.personalEmail || 'N/A'}</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">Date of Birth</p>
                                            <p className="font-medium">{formatDisplayDate(employee.dateOfBirth)}</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">Gender / Marital Status</p>
                                            <p className="font-medium">
                                                {employee.gender || 'N/A'} / {employee.maritalStatus || 'N/A'}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">Nationality</p>
                                            <p className="font-medium">{employee.nationality || 'N/A'}</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">PAN Number</p>
                                            <p className="font-medium">{employee.panNo || 'N/A'}</p>
                                        </div>
                                        <div>
                                            <p className="text-sm text-gray-500">UAN Number</p>
                                            <p className="font-medium">{employee.uanNo || 'N/A'}</p>
                                        </div>
                                        <div className="sm:col-span-2 lg:col-span-3">
                                            <p className="text-sm text-gray-500">Residing Address</p>
                                            <p className="font-medium">{employee.residingAddress || 'N/A'}</p>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Bank Details */}
                    <Card className="mb-6">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0">
                            <div className="flex items-center space-x-3">
                                <Landmark className="h-5 w-5 text-primary" />
                                <div>
                                    <CardTitle>Bank Details</CardTitle>
                                    <CardDescription>Payroll bank account information</CardDescription>
                                </div>
                            </div>
                            {isAdmin && !isEditingBank && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        setBankForm({
                                            bankName: employee.bankDetails?.bankName || '',
                                            accountNumber: employee.bankDetails?.accountNumber || '',
                                            ifscCode: employee.bankDetails?.ifscCode || '',
                                        });
                                        setBankError('');
                                        setBankSuccess('');
                                        setIsEditingBank(true);
                                    }}
                                >
                                    <Pencil className="h-4 w-4 mr-2" />
                                    {employee.bankDetails ? 'Edit Bank Details' : 'Add Bank Details'}
                                </Button>
                            )}
                        </CardHeader>
                        <CardContent>
                            {bankSuccess && (
                                <div className="mb-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
                                    {bankSuccess}
                                </div>
                            )}
                            {bankError && (
                                <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                                    {bankError}
                                </div>
                            )}

                            {isEditingBank ? (
                                <form onSubmit={handleSaveBankDetails} className="space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="bankName">Bank Name *</Label>
                                            <Input
                                                id="bankName"
                                                value={bankForm.bankName}
                                                onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                                                placeholder="HDFC Bank"
                                                required
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="accountNumber">Account Number *</Label>
                                            <Input
                                                id="accountNumber"
                                                value={bankForm.accountNumber}
                                                onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                                                placeholder="123456789012"
                                                required
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="ifscCode">IFSC Code *</Label>
                                            <Input
                                                id="ifscCode"
                                                value={bankForm.ifscCode}
                                                onChange={(e) => setBankForm({ ...bankForm, ifscCode: e.target.value })}
                                                placeholder="HDFC0001234"
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className="flex justify-end gap-2 pt-2">
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={savingBank}
                                            onClick={() => {
                                                setIsEditingBank(false);
                                                setBankError('');
                                            }}
                                        >
                                            Cancel
                                        </Button>
                                        <Button type="submit" size="sm" disabled={savingBank}>
                                            {savingBank ? 'Saving...' : 'Save Bank Details'}
                                        </Button>
                                    </div>
                                </form>
                            ) : employee.bankDetails ? (
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <p className="text-sm text-gray-500">Bank Name</p>
                                        <p className="font-medium">{employee.bankDetails.bankName}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">Account Number</p>
                                        <p className="font-medium">{employee.bankDetails.accountNumber}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">IFSC Code</p>
                                        <p className="font-medium">{employee.bankDetails.ifscCode}</p>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-gray-500">No bank details configured yet</p>
                            )}
                        </CardContent>
                    </Card>

                    {/* Skills & Certifications */}
                    <SkillsAndCertificationsCard
                        employeeId={employee.id}
                        skills={employee.skills || []}
                        certifications={employee.certifications || []}
                        canEdit={isAdmin || employee.userId === user?.id}
                        onUpdated={fetchEmployee}
                        className="mb-6"
                    />

                    {/* Salary & Payslip Management */}
                    <SalaryManagementCard
                        employeeId={employee.id}
                        salaryInfo={employee.salaryInfo}
                        canEdit={isAdmin}
                        onUpdated={fetchEmployee}
                    />
                </div>
            </div>
        </ProtectedRoute>
    );
}
