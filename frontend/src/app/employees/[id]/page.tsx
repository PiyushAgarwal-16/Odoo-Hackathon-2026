'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { KeyRound, Copy, Check } from 'lucide-react';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { Navbar } from '@/components/layout/Navbar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';

interface ResetResult {
    loginId: string;
    generatedPassword: string;
}

export default function EmployeeDetailPage() {
    const params = useParams();
    const { user } = useAuthStore();
    const [employee, setEmployee] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [confirmReset, setConfirmReset] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [resetError, setResetError] = useState('');
    const [resetResult, setResetResult] = useState<ResetResult | null>(null);
    const [copiedField, setCopiedField] = useState<string | null>(null);

    const isAdmin = user?.role === 'ADMIN' || user?.role === 'HR';

    useEffect(() => {
        if (params.id) {
            fetchEmployee();
        }
    }, [params.id]);

    const fetchEmployee = async () => {
        try {
            const response = await api.get(`/employees/${params.id}`);
            setEmployee(response.data.employee);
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

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-gray-50">
                <Navbar />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                        <h1 className="text-3xl font-bold text-gray-900">Employee Details</h1>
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

                    {/* Profile Card */}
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

                            <div className="grid grid-cols-2 gap-4 mt-6">
                                <div>
                                    <p className="text-sm text-gray-500">Employee Code</p>
                                    <p className="font-medium">{employee.employeeCode}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500">Email</p>
                                    <p className="font-medium">{employee.user?.email}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500">Department</p>
                                    <p className="font-medium">{employee.department || 'N/A'}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500">Phone</p>
                                    <p className="font-medium">{employee.phone || 'N/A'}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500">Location</p>
                                    <p className="font-medium">{employee.location || 'N/A'}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500">Company</p>
                                    <p className="font-medium">{employee.company || 'N/A'}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Skills */}
                    {employee.skills && employee.skills.length > 0 && (
                        <Card className="mb-6">
                            <CardHeader>
                                <CardTitle>Skills</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="flex flex-wrap gap-2">
                                    {employee.skills.map((skill: any) => (
                                        <Badge key={skill.id} variant="secondary">
                                            {skill.skillName}
                                        </Badge>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Salary Information */}
                    {employee.salaryInfo && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Salary Information</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-2 gap-6">
                                    <div>
                                        <p className="text-sm text-gray-500">Monthly Wage</p>
                                        <p className="text-2xl font-bold">₹{employee.salaryInfo.monthlyWage.toLocaleString()}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-gray-500">Yearly Wage</p>
                                        <p className="text-2xl font-bold">₹{employee.salaryInfo.yearlyWage.toLocaleString()}</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </ProtectedRoute>
    );
}
