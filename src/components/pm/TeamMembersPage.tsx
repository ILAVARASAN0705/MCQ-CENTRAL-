import React, { useMemo, useState } from 'react';
import {
  Edit3,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { usePM } from '../../context/PMContext';
import {
  MEMBER_STATUSES,
  MemberStatus,
  TeamMember,
} from '../../types/pm';
import { formatCurrency } from '../../utils/format';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  getMemberStatusColor,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from './ui';

interface MemberFormState {
  fullName: string;
  role: string;
  department: string;
  email: string;
  phone: string;
  weeklyCapacityHours: string;
  hourlyRate: string;
  status: MemberStatus;
}

const emptyMemberForm = (): MemberFormState => ({
  fullName: '',
  role: '',
  department: '',
  email: '',
  phone: '',
  weeklyCapacityHours: '40',
  hourlyRate: '',
  status: 'Active',
});

export const TeamMembersPage: React.FC = () => {
  const {
    teamMembers,
    tasks,
    timeLogs,
    settings,
    addTeamMember,
    updateTeamMember,
    deleteTeamMember,
  } = usePM();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | MemberStatus>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [form, setForm] = useState<MemberFormState>(emptyMemberForm);
  const [deleting, setDeleting] = useState<TeamMember | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teamMembers.filter((m) => {
      if (statusFilter !== 'All' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      );
    });
  }, [teamMembers, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyMemberForm());
    setIsModalOpen(true);
  };

  const openEdit = (member: TeamMember) => {
    setEditing(member);
    setForm({
      fullName: member.fullName,
      role: member.role,
      department: member.department,
      email: member.email,
      phone: member.phone,
      weeklyCapacityHours: String(member.weeklyCapacityHours || 40),
      hourlyRate: member.hourlyRate ? String(member.hourlyRate) : '',
      status: member.status,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) return;
    const payload = {
      fullName: form.fullName.trim(),
      role: form.role.trim() || 'Team Member',
      department: form.department.trim() || 'General',
      email: form.email.trim(),
      phone: form.phone.trim(),
      weeklyCapacityHours: Math.max(0, Number(form.weeklyCapacityHours) || 40),
      hourlyRate: Math.max(0, Number(form.hourlyRate) || 0),
      status: form.status,
    };
    if (editing) {
      updateTeamMember(editing.id, payload);
    } else {
      addTeamMember(payload);
    }
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Members"
        subtitle="Manage project contributors, roles, weekly capacity, and assigned workload."
        actions={
          <button type="button" onClick={openCreate} className={primaryBtnClassName}>
            <Plus className="w-4 h-4" />
            <span>Add Member</span>
          </button>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 w-fit">
          {(['All', ...MEMBER_STATUSES] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === status
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search team members..."
            className={`${inputClassName} pl-9`}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title={teamMembers.length === 0 ? 'No team members added yet' : 'No matching members'}
          description="Add team members so you can assign tasks, project leads, milestones, and track individual capacity."
          action={
            teamMembers.length === 0 ? (
              <button type="button" onClick={openCreate} className={primaryBtnClassName}>
                <Plus className="w-4 h-4" />
                <span>Add First Member</span>
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((member) => {
            const memberTasks = tasks.filter((t) => t.assigneeId === member.id);
            const openCount = memberTasks.filter((t) => t.status !== 'Done').length;
            const doneCount = memberTasks.filter((t) => t.status === 'Done').length;
            const loggedHrs = timeLogs
              .filter((l) => l.memberId === member.id)
              .reduce((acc, l) => acc + l.hours, 0);
            const initials = member.fullName
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return (
              <div
                key={member.id}
                className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {member.fullName}
                        </h3>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          <span className="truncate">{member.role}</span>
                          <span aria-hidden="true">·</span>
                          <span className={getMemberStatusColor(member.status)}>
                            {member.status}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(member)}
                        aria-label="Edit team member"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(member)}
                        aria-label="Remove team member"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <div>
                      Department:{' '}
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        {member.department}
                      </span>
                    </div>
                    {member.email && (
                      <div className="flex items-center gap-1.5 truncate">
                        <Mail className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{member.email}</span>
                      </div>
                    )}
                    {member.phone && (
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                        <span className="font-mono tabular-nums">{member.phone}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-[11px] text-slate-400 block">Open / Done</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {openCount} / {doneCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">Logged</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {loggedHrs.toFixed(1)}h
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-slate-400 block">Capacity</span>
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {member.weeklyCapacityHours}h/wk
                    </span>
                  </div>
                </div>

                {member.hourlyRate > 0 && (
                  <div className="text-[11px] font-mono tabular-nums text-slate-400 -mt-2">
                    Rate: {formatCurrency(member.hourlyRate, settings.currency)}/hr
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? 'Edit Team Member' : 'Add Team Member'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. Priya Sharma"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Role / Title</label>
              <input
                type="text"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder="e.g. Product Designer"
                className={inputClassName}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Department</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="e.g. Engineering, Design"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as MemberStatus })}
                className={inputClassName}
              >
                {MEMBER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="name@company.com"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className={inputClassName}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Weekly Capacity (Hours)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={form.weeklyCapacityHours}
                onChange={(e) => setForm({ ...form, weeklyCapacityHours: e.target.value })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Default Rate ({settings.currency}/hr)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.hourlyRate}
                onChange={(e) => setForm({ ...form, hourlyRate: e.target.value })}
                placeholder="0"
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className={secondaryBtnClassName}
            >
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              {editing ? 'Save Changes' : 'Add Member'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteTeamMember(deleting.id)}
        title="Remove Team Member"
        message={`Remove ${deleting?.fullName} from the team? Their tasks will become unassigned.`}
      />
    </div>
  );
};
