'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { X, Copy, Check, UserPlus, CheckCircle2 } from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface ManagerOption {
    id: string;
    firstName: string;
    lastName: string;
    jobPosition?: string;
}

interface CreatedCredentials {
    loginId: string;
    generatedPassword: string;
    employee: {
        id: string;
        firstName: string;
        lastName: string;
        email: string;
        role: string;
        department?: string;
        jobPosition?: string;
    };
}

interface AddEmployeeModalProps {
    isOpen: boolean;
    onClose: () => void;
    managers: ManagerOption[];
    onSuccess: () => void;
}

const getInitialFormState = () => ({
    firstName: '',
    lastName: '',
    email: '',
    role: 'EMPLOYEE',
    department: '',
    jobPosition: '',
    phone: '',
    dateOfJoining: format(new Date(), 'yyyy-MM-dd'),
    company: 'Odoo India',
    location: '',
    managerId: '',
});

export function AddEmployeeModal({
    isOpen,
    onClose,
    managers,
    onSuccess,
}: AddEmployeeModalProps) {
    const [formData, setFormData] = useState(getInitialFormState);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [created, setCreated] = useState<CreatedCredentials | null>(null);
    const [copiedField, setCopiedField] = useState<string | null>(null);

    if (!isOpen) return null;

    const handleClose = () => {
        setFormData(getInitialFormState());
        setError('');
        setCreated(null);
        setCopiedField(null);
        onClose();
    };

    const handleAddAnother = () => {
        setFormData(getInitialFormState());
        setError('');
        setCreated(null);
        setCopiedField(null);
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

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const payload: Record<string, string> = {
                firstName: formData.firstName.trim(),
                lastName: formData.lastName.trim(),
                email: formData.email.trim(),
                role: formData.role,
            };

            if (formData.department.trim()) payload.department = formData.department.trim();
            if (formData.jobPosition.trim()) payload.jobPosition = formData.jobPosition.trim();
            if (formData.phone.trim()) payload.phone = formData.phone.trim();
            if (formData.dateOfJoining) payload.dateOfJoining = formData.dateOfJoining;
            if (formData.company.trim()) payload.company = formData.company.trim();
            if (formData.location.trim()) payload.location = formData.location.trim();
            if (formData.managerId) payload.managerId = formData.managerId;

            const response = await api.post('/auth/signup', payload);
            setCreated({
                loginId: response.data.loginId,
                generatedPassword: response.data.generatedPassword,
                employee: response.data.employee,
            });
            onSuccess();
        } catch (err: unknown) {
            const axiosErr = err as {
                response?: {
                    data?: {
                        error?: string;
                        details?: Array<{ msg?: string }>;
                    };
                };
            };
            const detailMsg = axiosErr.response?.data?.details?.[0]?.msg;
            setError(detailMsg || axiosErr.response?.data?.error || 'Failed to onboard employee');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-black/50 p-4 overflow-y-auto"
            onClick={handleClose}
        >
            <div
                className="w-full max-w-2xl my-8"
                onClick={(e) => e.stopPropagation()}
            >
                <Card className="relative shadow-soft-lg">
                    <button
                        type="button"
                        onClick={handleClose}
                        aria-label="Close modal"
                        className="absolute right-6 top-6 rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    >
                        <X className="h-5 w-5" />
                    </button>

                    {created ? (
                        <>
                            <CardHeader>
                                <div className="flex items-center space-x-3">
                                    <div className="h-10 w-10 rounded-full bg-green-100 text-green-700 flex items-center justify-center">
                                        <CheckCircle2 className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <CardTitle>Employee Onboarded</CardTitle>
                                        <CardDescription>
                                            Share these login credentials with{' '}
                                            {created.employee.firstName} {created.employee.lastName}
                                        </CardDescription>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <div className="rounded-xl border bg-muted/50 p-5 space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                                        <div>
                                            <p className="text-muted-foreground">Name</p>
                                            <p className="font-semibold">
                                                {created.employee.firstName} {created.employee.lastName}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-muted-foreground">Email & Role</p>
                                            <p className="font-semibold">
                                                {created.employee.email} ({created.employee.role})
                                            </p>
                                        </div>
                                    </div>

                                    <div className="border-t pt-4 space-y-3">
                                        <div className="flex items-center justify-between bg-white rounded-lg border px-4 py-3">
                                            <div>
                                                <p className="text-xs text-muted-foreground">Login ID</p>
                                                <code className="text-base font-bold text-foreground">
                                                    {created.loginId}
                                                </code>
                                            </div>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleCopy(created.loginId, 'loginId')}
                                            >
                                                {copiedField === 'loginId' ? (
                                                    <>
                                                        <Check className="h-4 w-4 mr-1 text-green-600" />
                                                        Copied
                                                    </>
                                                ) : (
                                                    <>
                                                        <Copy className="h-4 w-4 mr-1" />
                                                        Copy
                                                    </>
                                                )}
                                            </Button>
                                        </div>

                                        <div className="flex items-center justify-between bg-white rounded-lg border px-4 py-3">
                                            <div>
                                                <p className="text-xs text-muted-foreground">Temporary Password</p>
                                                <code className="text-base font-bold text-foreground">
                                                    {created.generatedPassword}
                                                </code>
                                            </div>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() =>
                                                    handleCopy(created.generatedPassword, 'password')
                                                }
                                            >
                                                {copiedField === 'password' ? (
                                                    <>
                                                        <Check className="h-4 w-4 mr-1 text-green-600" />
                                                        Copied
                                                    </>
                                                ) : (
                                                    <>
                                                        <Copy className="h-4 w-4 mr-1" />
                                                        Copy
                                                    </>
                                                )}
                                            </Button>
                                        </div>
                                    </div>
                                </div>

                                <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                                    They will be prompted to set a new password on first login. Default yearly leave balances (24 Paid, 7 Sick, 5 Unpaid) have been initialized automatically.
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            handleCopy(
                                                `Login ID: ${created.loginId}\nPassword: ${created.generatedPassword}`,
                                                'all'
                                            )
                                        }
                                    >
                                        {copiedField === 'all' ? (
                                            <>
                                                <Check className="h-4 w-4 mr-1 text-green-600" />
                                                Copied Both
                                            </>
                                        ) : (
                                            <>
                                                <Copy className="h-4 w-4 mr-1" />
                                                Copy Both
                                            </>
                                        )}
                                    </Button>

                                    <div className="flex items-center gap-3">
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            onClick={handleAddAnother}
                                        >
                                            Add Another Employee
                                        </Button>
                                        <Button type="button" size="sm" onClick={handleClose}>
                                            Done
                                        </Button>
                                    </div>
                                </div>
                            </CardContent>
                        </>
                    ) : (
                        <>
                            <CardHeader>
                                <div className="flex items-center space-x-3">
                                    <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                                        <UserPlus className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <CardTitle>Onboard New Employee</CardTitle>
                                        <CardDescription>
                                            Create an employee account and auto-generate their login credentials
                                        </CardDescription>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {error && (
                                    <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                                        {error}
                                    </div>
                                )}

                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="firstName">First Name *</Label>
                                            <Input
                                                id="firstName"
                                                value={formData.firstName}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, firstName: e.target.value })
                                                }
                                                placeholder="John"
                                                required
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="lastName">Last Name *</Label>
                                            <Input
                                                id="lastName"
                                                value={formData.lastName}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, lastName: e.target.value })
                                                }
                                                placeholder="Doe"
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="email">Work Email *</Label>
                                            <Input
                                                id="email"
                                                type="email"
                                                value={formData.email}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, email: e.target.value })
                                                }
                                                placeholder="john.doe@dayflow.com"
                                                required
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="role">Role</Label>
                                            <select
                                                id="role"
                                                value={formData.role}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, role: e.target.value })
                                                }
                                                className="flex h-12 w-full rounded-lg border border-input bg-white px-4 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            >
                                                <option value="EMPLOYEE">Employee</option>
                                                <option value="HR">HR</option>
                                                <option value="ADMIN">Admin</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="department">Department</Label>
                                            <Input
                                                id="department"
                                                value={formData.department}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, department: e.target.value })
                                                }
                                                placeholder="Engineering"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="jobPosition">Job Position</Label>
                                            <Input
                                                id="jobPosition"
                                                value={formData.jobPosition}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, jobPosition: e.target.value })
                                                }
                                                placeholder="Software Developer"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="phone">Phone</Label>
                                            <Input
                                                id="phone"
                                                type="tel"
                                                value={formData.phone}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, phone: e.target.value })
                                                }
                                                placeholder="+91 9876543210"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="dateOfJoining">Date of Joining</Label>
                                            <Input
                                                id="dateOfJoining"
                                                type="date"
                                                value={formData.dateOfJoining}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, dateOfJoining: e.target.value })
                                                }
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="company">Company</Label>
                                            <Input
                                                id="company"
                                                value={formData.company}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, company: e.target.value })
                                                }
                                                placeholder="Odoo India"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="location">Location</Label>
                                            <Input
                                                id="location"
                                                value={formData.location}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, location: e.target.value })
                                                }
                                                placeholder="Mumbai"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="managerId">Reporting Manager</Label>
                                            <select
                                                id="managerId"
                                                value={formData.managerId}
                                                onChange={(e) =>
                                                    setFormData({ ...formData, managerId: e.target.value })
                                                }
                                                className="flex h-12 w-full rounded-lg border border-input bg-white px-4 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            >
                                                <option value="">None</option>
                                                {managers.map((mgr) => (
                                                    <option key={mgr.id} value={mgr.id}>
                                                        {mgr.firstName} {mgr.lastName}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="flex justify-end gap-3 pt-4 border-t">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={handleClose}
                                            disabled={loading}
                                        >
                                            Cancel
                                        </Button>
                                        <Button type="submit" size="sm" disabled={loading}>
                                            {loading ? 'Creating Employee...' : 'Create Employee'}
                                        </Button>
                                    </div>
                                </form>
                            </CardContent>
                        </>
                    )}
                </Card>
            </div>
        </div>
    );
}
