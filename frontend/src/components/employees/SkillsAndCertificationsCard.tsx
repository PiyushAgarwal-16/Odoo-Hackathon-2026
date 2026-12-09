'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { Award, Plus, X } from 'lucide-react';
import api from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface SkillItem {
    id: string;
    skillName: string;
}

export interface CertificationItem {
    id: string;
    certName: string;
    issueDate?: string | null;
    expiryDate?: string | null;
}

interface SkillsAndCertificationsCardProps {
    employeeId: string;
    skills: SkillItem[];
    certifications: CertificationItem[];
    canEdit?: boolean;
    onUpdated: () => void;
    className?: string;
}

const formatCertDate = (value?: string | null) => {
    if (!value) return null;
    const d = new Date(value);
    if (isNaN(d.getTime())) return null;
    return format(d, 'MMM d, yyyy');
};

export function SkillsAndCertificationsCard({
    employeeId,
    skills,
    certifications,
    canEdit = false,
    onUpdated,
    className,
}: SkillsAndCertificationsCardProps) {
    const [skillInput, setSkillInput] = useState('');
    const [addingSkill, setAddingSkill] = useState(false);
    const [removingSkillId, setRemovingSkillId] = useState<string | null>(null);

    const [showCertForm, setShowCertForm] = useState(false);
    const [certForm, setCertForm] = useState({
        certName: '',
        issueDate: '',
        expiryDate: '',
    });
    const [addingCert, setAddingCert] = useState(false);

    const [error, setError] = useState('');

    const handleAddSkill = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = skillInput.trim();
        if (!trimmed) return;

        setError('');
        setAddingSkill(true);
        try {
            await api.post(`/employees/${employeeId}/skills`, { skillName: trimmed });
            setSkillInput('');
            onUpdated();
        } catch (err: unknown) {
            const axiosErr = err as { response?: { data?: { error?: string } } };
            setError(axiosErr.response?.data?.error || 'Failed to add skill');
        } finally {
            setAddingSkill(false);
        }
    };

    const handleRemoveSkill = async (skillId: string) => {
        setError('');
        setRemovingSkillId(skillId);
        try {
            await api.delete(`/employees/${employeeId}/skills/${skillId}`);
            onUpdated();
        } catch (err: unknown) {
            const axiosErr = err as { response?: { data?: { error?: string } } };
            setError(axiosErr.response?.data?.error || 'Failed to remove skill');
        } finally {
            setRemovingSkillId(null);
        }
    };

    const handleAddCertification = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = certForm.certName.trim();
        if (!trimmed) return;

        if (certForm.issueDate && certForm.expiryDate && certForm.expiryDate < certForm.issueDate) {
            setError('Expiry date must be on or after issue date');
            return;
        }

        setError('');
        setAddingCert(true);
        try {
            const payload: Record<string, string> = { certName: trimmed };
            if (certForm.issueDate) payload.issueDate = certForm.issueDate;
            if (certForm.expiryDate) payload.expiryDate = certForm.expiryDate;

            await api.post(`/employees/${employeeId}/certifications`, payload);
            setCertForm({ certName: '', issueDate: '', expiryDate: '' });
            setShowCertForm(false);
            onUpdated();
        } catch (err: unknown) {
            const axiosErr = err as { response?: { data?: { error?: string } } };
            setError(axiosErr.response?.data?.error || 'Failed to add certification');
        } finally {
            setAddingCert(false);
        }
    };

    return (
        <Card className={className}>
            <CardHeader>
                <div className="flex items-center space-x-3">
                    <Award className="h-5 w-5 text-primary" />
                    <div>
                        <CardTitle>Skills & Certifications</CardTitle>
                        <CardDescription>Technical competencies and credentials</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="space-y-6">
                {error && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {/* Skills Section */}
                <div>
                    <h4 className="font-medium text-gray-900 mb-3">Skills</h4>
                    {canEdit && (
                        <form onSubmit={handleAddSkill} className="flex gap-2 mb-4 max-w-md">
                            <Input
                                placeholder="Add a skill (e.g. TypeScript, PostgreSQL)"
                                value={skillInput}
                                onChange={(e) => setSkillInput(e.target.value)}
                                disabled={addingSkill}
                            />
                            <Button
                                type="submit"
                                size="sm"
                                disabled={addingSkill || !skillInput.trim()}
                                className="h-12 shrink-0"
                            >
                                <Plus className="h-4 w-4 mr-1" />
                                {addingSkill ? 'Adding...' : 'Add'}
                            </Button>
                        </form>
                    )}

                    <div className="flex flex-wrap gap-2">
                        {skills.length > 0 ? (
                            skills.map((skill) => (
                                <Badge
                                    key={skill.id}
                                    variant="secondary"
                                    className="inline-flex items-center gap-1.5 py-1.5 px-3"
                                >
                                    <span>{skill.skillName}</span>
                                    {canEdit && (
                                        <button
                                            type="button"
                                            aria-label={`Remove ${skill.skillName}`}
                                            disabled={removingSkillId === skill.id}
                                            onClick={() => handleRemoveSkill(skill.id)}
                                            className="rounded-full p-0.5 text-gray-500 hover:bg-gray-200 hover:text-gray-900 transition-colors disabled:opacity-50"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </Badge>
                            ))
                        ) : (
                            <p className="text-sm text-gray-500">No skills added yet</p>
                        )}
                    </div>
                </div>

                {/* Certifications Section */}
                <div className="border-t pt-6">
                    <div className="flex items-center justify-between mb-3">
                        <h4 className="font-medium text-gray-900">Certifications</h4>
                        {canEdit && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    setShowCertForm(!showCertForm);
                                    setError('');
                                }}
                            >
                                {showCertForm ? 'Cancel' : '+ Add Certification'}
                            </Button>
                        )}
                    </div>

                    {canEdit && showCertForm && (
                        <form
                            onSubmit={handleAddCertification}
                            className="rounded-xl border bg-muted/40 p-4 mb-4 space-y-4"
                        >
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="certName">Certification Name *</Label>
                                    <Input
                                        id="certName"
                                        placeholder="AWS Solutions Architect"
                                        value={certForm.certName}
                                        onChange={(e) =>
                                            setCertForm({ ...certForm, certName: e.target.value })
                                        }
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="issueDate">Issue Date</Label>
                                    <Input
                                        id="issueDate"
                                        type="date"
                                        value={certForm.issueDate}
                                        onChange={(e) =>
                                            setCertForm({ ...certForm, issueDate: e.target.value })
                                        }
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="expiryDate">Expiry Date</Label>
                                    <Input
                                        id="expiryDate"
                                        type="date"
                                        value={certForm.expiryDate}
                                        onChange={(e) =>
                                            setCertForm({ ...certForm, expiryDate: e.target.value })
                                        }
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end">
                                <Button type="submit" size="sm" disabled={addingCert}>
                                    {addingCert ? 'Saving...' : 'Save Certification'}
                                </Button>
                            </div>
                        </form>
                    )}

                    {certifications.length > 0 ? (
                        <div className="space-y-2">
                            {certifications.map((cert) => {
                                const issued = formatCertDate(cert.issueDate);
                                const expires = formatCertDate(cert.expiryDate);
                                return (
                                    <div
                                        key={cert.id}
                                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between rounded-lg border bg-white px-4 py-3 text-sm"
                                    >
                                        <span className="font-medium text-gray-900">{cert.certName}</span>
                                        {(issued || expires) && (
                                            <span className="text-xs text-gray-500 mt-1 sm:mt-0">
                                                {issued ? `Issued: ${issued}` : ''}
                                                {issued && expires ? ' • ' : ''}
                                                {expires ? `Expires: ${expires}` : ''}
                                            </span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-sm text-gray-500">No certifications added yet</p>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
