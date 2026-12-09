'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { Navbar } from '@/components/layout/Navbar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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

interface BankDetails {
    bankName: string;
    accountNumber: string;
    ifscCode: string;
}

interface EmployeeData {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    jobPosition?: string | null;
    department?: string | null;
    company?: string | null;
    location?: string | null;
    phone?: string | null;
    residingAddress?: string | null;
    personalEmail?: string | null;
    user?: {
        id: string;
        loginId: string;
        email: string;
        role: string;
    };
    bankDetails?: BankDetails | null;
    salaryInfo?: SalaryInfo | null;
    skills?: SkillItem[];
    certifications?: CertificationItem[];
}

export default function ProfilePage() {
    const [employee, setEmployee] = useState<EmployeeData | null>(null);
    const [activeTab, setActiveTab] = useState('info');
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchProfile();
    }, []);

    const fetchProfile = async () => {
        try {
            const response = await api.get('/employees/me');
            setEmployee(response.data.employee);
            setFormData({
                phone: response.data.employee.phone || '',
                residingAddress: response.data.employee.residingAddress || '',
                personalEmail: response.data.employee.personalEmail || '',
            });
        } catch (error) {
            console.error('Failed to fetch profile:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdate = async () => {
        if (!employee?.id) return;
        try {
            await api.put(`/employees/${employee.id}`, formData);
            fetchProfile();
            setIsEditing(false);
        } catch (error) {
            const err = error as { response?: { data?: { error?: string } } };
            alert(err.response?.data?.error || 'Update failed');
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

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-gray-50">
                <Navbar />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-8">My Profile</h1>

                    {/* Profile Header */}
                    <Card className="mb-6">
                        <CardContent className="pt-6">
                            <div className="flex items-center space-x-4">
                                <div className="w-20 h-20 rounded-full bg-blue-600 text-white flex items-center justify-center font-semibold text-2xl">
                                    {employee?.firstName?.[0]}{employee?.lastName?.[0]}
                                </div>
                                <div>
                                    <h2 className="text-2xl font-bold">
                                        {employee?.firstName} {employee?.lastName}
                                    </h2>
                                    <p className="text-gray-600">{employee?.jobPosition || 'Employee'}</p>
                                    <p className="text-sm text-gray-500">{employee?.department || 'No Department'}</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Tabs */}
                    <div className="mb-6 border-b border-gray-200">
                        <nav className="-mb-px flex space-x-8">
                            {['info', 'skills', 'salary'].map((tab) => (
                                <button
                                    key={tab}
                                    onClick={() => setActiveTab(tab)}
                                    className={`${activeTab === tab
                                        ? 'border-blue-500 text-blue-600'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                        } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm capitalize`}
                                >
                                    {tab}
                                </button>
                            ))}
                        </nav>
                    </div>

                    {/* Tab Content */}
                    {activeTab === 'info' && (
                        <Card>
                            <CardHeader>
                                <div className="flex justify-between items-center">
                                    <CardTitle>Personal Information</CardTitle>
                                    {!isEditing ? (
                                        <Button variant="outline" onClick={() => setIsEditing(true)}>
                                            Edit
                                        </Button>
                                    ) : (
                                        <div className="space-x-2">
                                            <Button variant="outline" onClick={() => setIsEditing(false)}>
                                                Cancel
                                            </Button>
                                            <Button onClick={handleUpdate}>Save</Button>
                                        </div>
                                    )}
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label>Employee Code</Label>
                                        <p className="text-sm mt-1 text-gray-900">{employee?.employeeCode}</p>
                                    </div>
                                    <div>
                                        <Label>Email</Label>
                                        <p className="text-sm mt-1 text-gray-900">{employee?.user?.email}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label htmlFor="phone">Phone</Label>
                                        {isEditing ? (
                                            <Input
                                                id="phone"
                                                value={formData.phone}
                                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                                className="mt-1"
                                            />
                                        ) : (
                                            <p className="text-sm mt-1 text-gray-900">{employee?.phone || '-'}</p>
                                        )}
                                    </div>
                                    <div>
                                        <Label htmlFor="personalEmail">Personal Email</Label>
                                        {isEditing ? (
                                            <Input
                                                id="personalEmail"
                                                value={formData.personalEmail}
                                                onChange={(e) => setFormData({ ...formData, personalEmail: e.target.value })}
                                                className="mt-1"
                                            />
                                        ) : (
                                            <p className="text-sm mt-1 text-gray-900">{employee?.personalEmail || '-'}</p>
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <Label htmlFor="residingAddress">Residing Address</Label>
                                    {isEditing ? (
                                        <Input
                                            id="residingAddress"
                                            value={formData.residingAddress}
                                            onChange={(e) => setFormData({ ...formData, residingAddress: e.target.value })}
                                            className="mt-1"
                                        />
                                    ) : (
                                        <p className="text-sm mt-1 text-gray-900">{employee?.residingAddress || '-'}</p>
                                    )}
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label>Company</Label>
                                        <p className="text-sm mt-1 text-gray-900">{employee?.company || '-'}</p>
                                    </div>
                                    <div>
                                        <Label>Location</Label>
                                        <p className="text-sm mt-1 text-gray-900">{employee?.location || '-'}</p>
                                    </div>
                                </div>

                                <div className="border-t pt-4 mt-4">
                                    <div className="flex items-center justify-between mb-3">
                                        <h4 className="font-medium text-gray-900">Bank Details</h4>
                                        <span className="text-xs text-gray-500">Managed by Admin / HR</span>
                                    </div>
                                    {employee?.bankDetails ? (
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <div>
                                                <Label>Bank Name</Label>
                                                <p className="text-sm mt-1 text-gray-900">{employee.bankDetails.bankName}</p>
                                            </div>
                                            <div>
                                                <Label>Account Number</Label>
                                                <p className="text-sm mt-1 text-gray-900">{employee.bankDetails.accountNumber}</p>
                                            </div>
                                            <div>
                                                <Label>IFSC Code</Label>
                                                <p className="text-sm mt-1 text-gray-900">{employee.bankDetails.ifscCode}</p>
                                            </div>
                                        </div>
                                    ) : (
                                        <p className="text-sm text-gray-500">No bank details configured yet</p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {activeTab === 'skills' && employee?.id && (
                        <SkillsAndCertificationsCard
                            employeeId={employee.id}
                            skills={employee.skills || []}
                            certifications={employee.certifications || []}
                            canEdit={true}
                            onUpdated={fetchProfile}
                        />
                    )}

                    {activeTab === 'salary' && employee?.id && (
                        <SalaryManagementCard
                            employeeId={employee.id}
                            salaryInfo={employee.salaryInfo}
                            canEdit={false}
                            onUpdated={fetchProfile}
                        />
                    )}
                </div>
            </div>
        </ProtectedRoute>
    );
}
