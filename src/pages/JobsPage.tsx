import React, { useState } from 'react';
import {
  Bell,
  Briefcase,
  Download,
  ExternalLink,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { JobApplication, JobStatus, LeadStage, NetworkLead } from '../types/paila';
import { usePaila } from '../store/usePailaStore';
import { Badge, EmptyState, Modal, SectionHeader } from '../components/UI';
import { formatShortDate, offsetDate, toISODate, uid } from '../utils/dates';
import { downloadCSV } from '../utils/csv';

const STATUS_META: { key: JobStatus; label: string; tone: 'neutral' | 'water' | 'amber' | 'forest' | 'sage' | 'terra' }[] = [
  { key: 'saved', label: 'Saved', tone: 'neutral' },
  { key: 'applied', label: 'Applied', tone: 'water' },
  { key: 'screening', label: 'Screening', tone: 'amber' },
  { key: 'interview', label: 'Interview', tone: 'forest' },
  { key: 'offer', label: 'Offer', tone: 'sage' },
  { key: 'rejected', label: 'Closed', tone: 'terra' },
];

const LEAD_STAGES: { key: LeadStage; label: string; tone: 'neutral' | 'water' | 'amber' | 'forest' | 'sage' }[] = [
  { key: 'identified', label: 'Identified', tone: 'neutral' },
  { key: 'connected', label: 'Connected', tone: 'water' },
  { key: 'chatted', label: 'Chatted', tone: 'amber' },
  { key: 'referral', label: 'Referral', tone: 'forest' },
  { key: 'dormant', label: 'Dormant', tone: 'sage' },
];

export const JobsPage: React.FC = () => {
  const { state, update, addLinkedReminder, notify } = usePaila();
  const [tab, setTab] = useState<'apps' | 'leads'>('apps');
  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');

  // Job modal
  const [jobModal, setJobModal] = useState(false);
  const [editingJob, setEditingJob] = useState<JobApplication | null>(null);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<JobStatus>('applied');
  const [appliedDate, setAppliedDate] = useState(toISODate());
  const [followUpDate, setFollowUpDate] = useState(offsetDate(5));
  const [salary, setSalary] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');

  // Lead modal
  const [leadModal, setLeadModal] = useState(false);
  const [editingLead, setEditingLead] = useState<NetworkLead | null>(null);
  const [lName, setLName] = useState('');
  const [lCompany, setLCompany] = useState('');
  const [lRole, setLRole] = useState('');
  const [lStage, setLStage] = useState<LeadStage>('identified');
  const [lContact, setLContact] = useState('');
  const [lLast, setLLast] = useState('');
  const [lFollow, setLFollow] = useState(offsetDate(3));
  const [lNotes, setLNotes] = useState('');

  const openJobNew = (defaultStatus: JobStatus = 'applied') => {
    setEditingJob(null);
    setCompany('');
    setRole('');
    setLocation('Remote');
    setStatus(defaultStatus);
    setAppliedDate(toISODate());
    setFollowUpDate(offsetDate(5));
    setSalary('');
    setUrl('');
    setNotes('');
    setJobModal(true);
  };

  const openJobEdit = (j: JobApplication) => {
    setEditingJob(j);
    setCompany(j.company);
    setRole(j.role);
    setLocation(j.location);
    setStatus(j.status);
    setAppliedDate(j.appliedDate);
    setFollowUpDate(j.followUpDate);
    setSalary(j.salary);
    setUrl(j.url);
    setNotes(j.notes);
    setJobModal(true);
  };

  const saveJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    const payload = {
      company: company.trim(),
      role: role.trim(),
      location: location.trim(),
      status,
      appliedDate,
      followUpDate,
      salary: salary.trim(),
      url: url.trim(),
      notes: notes.trim(),
    };
    if (editingJob) {
      update('jobs', (prev) => prev.map((j) => (j.id === editingJob.id ? { ...j, ...payload } : j)));
      notify('Application updated');
    } else {
      update('jobs', (prev) => [{ id: uid('job'), ...payload }, ...prev]);
      notify('Application added');
    }
    setJobModal(false);
  };

  const moveJobStatus = (id: string, nextStatus: JobStatus) => {
    update('jobs', (prev) => prev.map((j) => (j.id === id ? { ...j, status: nextStatus } : j)));
  };

  const deleteJob = (id: string) => {
    const deleted = state.jobs.find((j) => j.id === id);
    if (!deleted) return;
    update('jobs', (prev) => prev.filter((j) => j.id !== id));
    notify(`Deleted "${deleted.role} — ${deleted.company}"`, () => {
      update('jobs', (prev) => (prev.some((j) => j.id === deleted.id) ? prev : [deleted, ...prev]));
    });
  };

  const openLeadNew = () => {
    setEditingLead(null);
    setLName('');
    setLCompany('');
    setLRole('');
    setLStage('identified');
    setLContact('');
    setLLast(toISODate());
    setLFollow(offsetDate(4));
    setLNotes('');
    setLeadModal(true);
  };

  const openLeadEdit = (l: NetworkLead) => {
    setEditingLead(l);
    setLName(l.name);
    setLCompany(l.company);
    setLRole(l.role);
    setLStage(l.stage);
    setLContact(l.contactInfo);
    setLLast(l.lastContacted);
    setLFollow(l.followUpDate);
    setLNotes(l.notes);
    setLeadModal(true);
  };

  const saveLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lName.trim()) return;
    const payload = {
      name: lName.trim(),
      company: lCompany.trim(),
      role: lRole.trim(),
      stage: lStage,
      contactInfo: lContact.trim(),
      lastContacted: lLast,
      followUpDate: lFollow,
      notes: lNotes.trim(),
    };
    if (editingLead) {
      update('leads', (prev) => prev.map((l) => (l.id === editingLead.id ? { ...l, ...payload } : l)));
      notify('Contact updated');
    } else {
      update('leads', (prev) => [{ id: uid('lead'), ...payload }, ...prev]);
      notify('Networking lead added');
    }
    setLeadModal(false);
  };

  const deleteLead = (id: string) => {
    const deleted = state.leads.find((l) => l.id === id);
    if (!deleted) return;
    update('leads', (prev) => prev.filter((l) => l.id !== id));
    notify(`Removed "${deleted.name}"`, () => {
      update('leads', (prev) => (prev.some((l) => l.id === deleted.id) ? prev : [deleted, ...prev]));
    });
  };

  const exportJobsCsv = () => {
    downloadCSV(
      `paila-jobs-${toISODate()}.csv`,
      ['Company', 'Role', 'Location', 'Status', 'Applied Date', 'Follow-Up Date', 'Salary', 'URL', 'Notes'],
      state.jobs.map((j) => [j.company, j.role, j.location, j.status, j.appliedDate, j.followUpDate, j.salary, j.url, j.notes])
    );
    notify('Job applications exported as CSV');
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <SectionHeader
        overline="Career & Opportunities"
        title="Job Applications & Leads"
        subtitle="Track applications through every stage and nurture warm networking contacts."
        action={
          tab === 'apps' ? (
            <>
              <button type="button" onClick={exportJobsCsv} className="paila-btn-secondary !text-xs">
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <div className="inline-flex rounded-xl bg-[#F1EFE6] p-1 border border-[#E3E1D7]">
                <button
                  type="button"
                  onClick={() => setViewMode('board')}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    viewMode === 'board' ? 'bg-white text-[#1E352B] shadow-xs' : 'text-[#5A7263]'
                  }`}
                  aria-label="Board view"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    viewMode === 'table' ? 'bg-white text-[#1E352B] shadow-xs' : 'text-[#5A7263]'
                  }`}
                  aria-label="Table view"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
              <button type="button" onClick={() => openJobNew('applied')} className="paila-btn-primary">
                <Plus className="w-4 h-4" /> Add Application
              </button>
            </>
          ) : (
            <button type="button" onClick={openLeadNew} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Add Lead
            </button>
          )
        }
      />

      {/* Tabs */}
      <div className="flex gap-2 border-b border-[#E3E1D7] pb-3">
        <button
          type="button"
          onClick={() => setTab('apps')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
            tab === 'apps' ? 'bg-[#2F5541] text-[#F8F7F2]' : 'text-[#5A7263] hover:bg-[#F1EFE6]'
          }`}
        >
          <Briefcase className="w-4 h-4" /> Applications ({state.jobs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('leads')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
            tab === 'leads' ? 'bg-[#2F5541] text-[#F8F7F2]' : 'text-[#5A7263] hover:bg-[#F1EFE6]'
          }`}
        >
          <Users className="w-4 h-4" /> Networking CRM ({state.leads.length})
        </button>
      </div>

      {tab === 'apps' ? (
        state.jobs.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="w-6 h-6" />}
            title="No job applications yet"
            description="Track companies, roles, salaries, and follow-up dates in one calm pipeline."
            action={
              <button type="button" onClick={() => openJobNew('applied')} className="paila-btn-primary">
                <Plus className="w-4 h-4" /> Add first application
              </button>
            }
          />
        ) : viewMode === 'board' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {STATUS_META.map((col) => {
              const items = state.jobs.filter((j) => j.status === col.key);
              return (
                <div key={col.key} className="rounded-2xl bg-[#F2F0E8] border border-[#E6E3D9] p-3.5 flex flex-col gap-3">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <Badge tone={col.tone}>{col.label}</Badge>
                      <span className="text-xs font-bold text-[#5A7263] tabular-nums">{items.length}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openJobNew(col.key)}
                      className="p-1 rounded-md text-[#5A7263] hover:bg-[#E7E4D8] cursor-pointer"
                      aria-label={`Add to ${col.label}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {items.length === 0 && (
                      <div className="text-xs text-[#8A978F] italic px-2 py-4 text-center">No roles</div>
                    )}
                    {items.map((j) => (
                      <div key={j.id} className="paila-card p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[#1E352B] leading-snug">{j.role}</div>
                            <div className="text-xs font-medium text-[#5A7263]">{j.company}</div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              title="Add follow-up reminder"
                              onClick={() =>
                                addLinkedReminder({
                                  title: `Follow up: ${j.company} (${j.role})`,
                                  category: 'Career',
                                  dueDate: j.followUpDate || toISODate(),
                                  dueTime: '10:00',
                                  priority: j.status === 'interview' ? 'high' : 'medium',
                                  recurrence: 'none',
                                  notes: j.notes,
                                  smsAlert: Boolean(state.settings.defaultSmsAlerts),
                                })
                              }
                              className="p-1 rounded-md text-[#5A7263] hover:bg-[#EDF2E6] hover:text-[#2F5541] cursor-pointer"
                              aria-label="Add follow-up reminder"
                            >
                              <Bell className="w-3.5 h-3.5" />
                            </button>
                            {j.url && (
                              <a
                                href={j.url}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1 rounded-md text-[#5A7263] hover:bg-[#F1EFE6]"
                                aria-label="Open job link"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openJobEdit(j)}
                              className="p-1 rounded-md text-[#5A7263] hover:bg-[#F1EFE6] cursor-pointer"
                              aria-label="Edit job"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="text-[11px] text-[#6B7E72] flex flex-wrap gap-x-2 gap-y-0.5">
                          {j.location && <span>{j.location}</span>}
                          {j.salary && <span className="font-semibold text-[#2F5541]">{j.salary}</span>}
                        </div>
                        {j.followUpDate && (
                          <div className="text-[11px] text-[#5A7263]">
                            Follow up: <span className="font-semibold">{formatShortDate(j.followUpDate)}</span>
                          </div>
                        )}
                        <div className="pt-2 border-t border-[#F0EEE6] flex items-center justify-between gap-2">
                          <select
                            className="text-[11px] font-semibold bg-[#F8F7F2] border border-[#E3E1D7] rounded-lg px-2 py-1 text-[#1E352B] outline-none"
                            value={j.status}
                            onChange={(e) => moveJobStatus(j.id, e.target.value as JobStatus)}
                          >
                            {STATUS_META.map((s) => (
                              <option key={s.key} value={s.key}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => deleteJob(j.id)}
                            className="p-1 rounded-md text-[#8A978F] hover:text-[#B45646] cursor-pointer"
                            aria-label="Delete job"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="paila-card overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#ECEAE1] text-[11px] uppercase tracking-[0.08em] text-[#5A7263]">
                  <th className="py-3 px-4">Role & Company</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Salary</th>
                  <th className="py-3 px-4">Follow Up</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EEE6] text-sm">
                {state.jobs.map((j) => {
                  const meta = STATUS_META.find((s) => s.key === j.status)!;
                  return (
                    <tr key={j.id} className="hover:bg-[#FAF9F5]">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#1E352B]">{j.role}</div>
                        <div className="text-xs text-[#5A7263]">{j.company}</div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5A7263]">{j.location || '—'}</td>
                      <td className="py-3 px-4 text-xs font-medium text-[#2F5541]">{j.salary || '—'}</td>
                      <td className="py-3 px-4 text-xs text-[#5A7263]">{formatShortDate(j.followUpDate)}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openJobEdit(j)}
                          className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#F1EFE6] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteJob(j.id)}
                          className="p-1.5 rounded-lg text-[#5A7263] hover:text-[#B45646] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : state.leads.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="No networking leads yet"
          description="Keep track of mentors, recruiters, alumni, and warm referrals."
          action={
            <button type="button" onClick={openLeadNew} className="paila-btn-primary">
              <Plus className="w-4 h-4" /> Add first lead
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {state.leads.map((l) => {
            const meta = LEAD_STAGES.find((s) => s.key === l.stage)!;
            return (
              <div key={l.id} className="paila-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <h3 className="text-base font-bold text-[#1E352B] mt-2">{l.name}</h3>
                    <div className="text-xs text-[#5A7263]">
                      {l.role} {l.company ? `· ${l.company}` : ''}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openLeadEdit(l)}
                      className="p-1.5 rounded-lg text-[#5A7263] hover:bg-[#F1EFE6] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteLead(l.id)}
                      className="p-1.5 rounded-lg text-[#5A7263] hover:text-[#B45646] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {l.contactInfo && (
                  <div className="text-xs font-medium text-[#2F5541] truncate">{l.contactInfo}</div>
                )}
                {l.notes && <p className="text-xs text-[#5A7263] leading-relaxed">{l.notes}</p>}
                <div className="pt-2 border-t border-[#F0EEE6] flex justify-between text-[11px] text-[#6B7E72]">
                  <span>Last: {l.lastContacted ? formatShortDate(l.lastContacted) : 'Not yet'}</span>
                  <span>Follow up: {formatShortDate(l.followUpDate)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Job Modal */}
      <Modal
        open={jobModal}
        onClose={() => setJobModal(false)}
        title={editingJob ? 'Edit Application' : 'Add Job Application'}
      >
        <form onSubmit={saveJob} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Company</label>
              <input className="paila-input" required value={company} onChange={(e) => setCompany(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Role</label>
              <input className="paila-input" required value={role} onChange={(e) => setRole(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Status</label>
              <select
                className="paila-input"
                value={status}
                onChange={(e) => setStatus(e.target.value as JobStatus)}
              >
                {STATUS_META.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="paila-label">Location</label>
              <input className="paila-input" placeholder="Remote / City" value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Applied Date</label>
              <input type="date" className="paila-input" value={appliedDate} onChange={(e) => setAppliedDate(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Follow-up Date</label>
              <input type="date" className="paila-input" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Salary Range</label>
              <input className="paila-input" placeholder="$70k – $85k" value={salary} onChange={(e) => setSalary(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Job Posting URL</label>
              <input className="paila-input" placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="paila-label">Notes</label>
            <textarea className="paila-input min-h-[70px]" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setJobModal(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">{editingJob ? 'Save' : 'Add Application'}</button>
          </div>
        </form>
      </Modal>

      {/* Lead Modal */}
      <Modal
        open={leadModal}
        onClose={() => setLeadModal(false)}
        title={editingLead ? 'Edit Contact' : 'Add Networking Lead'}
      >
        <form onSubmit={saveLead} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="paila-label">Full Name</label>
              <input className="paila-input" required value={lName} onChange={(e) => setLName(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Stage</label>
              <select
                className="paila-input"
                value={lStage}
                onChange={(e) => setLStage(e.target.value as LeadStage)}
              >
                {LEAD_STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="paila-label">Company</label>
              <input className="paila-input" value={lCompany} onChange={(e) => setLCompany(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Role</label>
              <input className="paila-input" value={lRole} onChange={(e) => setLRole(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="paila-label">Email or LinkedIn</label>
              <input className="paila-input" value={lContact} onChange={(e) => setLContact(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Last Contacted</label>
              <input type="date" className="paila-input" value={lLast} onChange={(e) => setLLast(e.target.value)} />
            </div>
            <div>
              <label className="paila-label">Follow-up Date</label>
              <input type="date" className="paila-input" value={lFollow} onChange={(e) => setLFollow(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="paila-label">Notes</label>
            <textarea className="paila-input min-h-[70px]" value={lNotes} onChange={(e) => setLNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setLeadModal(false)} className="paila-btn-secondary">Cancel</button>
            <button type="submit" className="paila-btn-primary">{editingLead ? 'Save' : 'Add Lead'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
