import React, { useState, useEffect, useMemo } from 'react';
import dayjs from 'dayjs';
import api from '../../services/api';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { AlertTriangle, ExternalLink, Search, X } from 'lucide-react';

const EXPENSE_CATEGORIES = [
  { value: 'material', label: 'Material charges' },
  { value: 'tools_rental', label: 'Rental (Tools / Equipment / Material Rental)' },
  { value: 'labour', label: 'Labour / Contractor Charges' },
  { value: 'transportation', label: 'Transportation charges' },
  { value: 'fuel', label: 'Fuel expenses' },
  { value: 'accommodation', label: 'Accommodation expenses' },
  { value: 'tools', label: 'Tools charges' },
  { value: 'stationery', label: 'Stationery' },
  { value: 'travel', label: 'Travel expenses' },
  { value: 'food', label: 'Food expenses' },
  { value: 'custom', label: 'Custom expense' },
];

const SUBDIVISIONS = [
  'Civil', 'Electrical', 'Plumbing', 'Carpentry', 'Painting',
  'Welding', 'Tiles', 'Partition', 'Glazing', 'Gypsum', 'Unloading', 'Cleaning', 'General',
];

export default function EditExpenseModal({ isOpen, onClose, projectId, transaction, workersList = [], onSaved }) {
  const [form, setForm] = useState({
    category: 'material',
    customCategoryName: '',
    subDivision: 'General',
    description: '',
    amount: '',
    selectedWorkerId: '',
    workerName: '',
    isNewWorker: false,
    newWorkerName: '',
    newWorkerPhone: '',
    newWorkerSkill: 'General',
    newWorkerType: 'contractor',
    newWorkerDailyRate: '',
    newWorkerVendorName: '',
  });
  const [receiptFile, setReceiptFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);
  const [workerSearchQuery, setWorkerSearchQuery] = useState('');
  const [workerSearchResults, setWorkerSearchResults] = useState([]);
  const [isSearchingWorkers, setIsSearchingWorkers] = useState(false);
  const [extraWorkers, setExtraWorkers] = useState([]);
  const [fallbackProjectWorkers, setFallbackProjectWorkers] = useState([]);

  const baseProjectWorkers = workersList.length > 0 ? workersList : fallbackProjectWorkers;
  const availableWorkers = useMemo(() => {
    const map = new Map();
    baseProjectWorkers.forEach((w) => {
      if (w?._id) map.set(String(w._id), w);
    });
    extraWorkers.forEach((w) => {
      if (w?._id && !map.has(String(w._id))) map.set(String(w._id), w);
    });
    return Array.from(map.values());
  }, [baseProjectWorkers, extraWorkers]);

  useEffect(() => {
    if (!isOpen || form.category !== 'labour' || workersList.length > 0 || !projectId) return;
    let cancelled = false;
    api.get(`/workers?projectId=${projectId}`)
      .then((res) => {
        if (!cancelled) setFallbackProjectWorkers(res.data?.data || []);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isOpen, form.category, workersList.length, projectId]);

  useEffect(() => {
    const q = workerSearchQuery.trim();
    if (!isOpen || form.category !== 'labour' || !q) {
      setWorkerSearchResults([]);
      setIsSearchingWorkers(false);
      return;
    }
    let cancelled = false;
    setIsSearchingWorkers(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/workers?search=${encodeURIComponent(q)}&limit=30`);
        if (!cancelled) setWorkerSearchResults(res.data?.data || []);
      } catch {
        if (!cancelled) setWorkerSearchResults([]);
      } finally {
        if (!cancelled) setIsSearchingWorkers(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [workerSearchQuery, isOpen, form.category]);

  useEffect(() => {
    if (transaction && isOpen) {
      const linkedId = transaction.linkedWorker?._id || transaction.linkedWorker || '';
      setForm({
        category: transaction.category || 'material',
        customCategoryName: transaction.customCategoryName || '',
        subDivision: transaction.subDivision || transaction.materialSubDivision || 'General',
        description: transaction.description || '',
        amount: transaction.amount ?? '',
        selectedWorkerId: linkedId ? String(linkedId) : '',
        workerName: transaction.workerName || transaction.linkedWorker?.name || '',
        isNewWorker: false,
        newWorkerName: '',
        newWorkerPhone: '',
        newWorkerSkill: transaction.subDivision || 'General',
        newWorkerType: 'contractor',
        newWorkerDailyRate: '',
        newWorkerVendorName: '',
      });
      if (linkedId && transaction.linkedWorker && typeof transaction.linkedWorker === 'object') {
        setExtraWorkers([transaction.linkedWorker]);
      } else {
        setExtraWorkers([]);
      }
      setWorkerSearchQuery('');
      setWorkerSearchResults([]);
      setReceiptFile(null);
      setError(null);
    }
  }, [transaction, isOpen]);

  if (!transaction) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }
    if (form.category === 'labour' && form.isNewWorker && !form.newWorkerName.trim()) {
      setError('Please enter the new worker / contractor name.');
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('category', form.category);
      fd.append('customCategoryName', form.customCategoryName || '');
      fd.append('subDivision', form.subDivision || 'General');
      fd.append('description', form.description || '');
      fd.append('amount', form.amount);
      if (form.category === 'labour') {
        fd.append('selectedWorkerId', form.selectedWorkerId || '');
        fd.append('workerName', form.workerName || '');
        fd.append('isNewWorker', String(Boolean(form.isNewWorker)));
        if (form.isNewWorker) {
          fd.append('newWorkerName', form.newWorkerName.trim());
          fd.append('newWorkerPhone', form.newWorkerPhone || '');
          fd.append('newWorkerSkill', form.newWorkerSkill || form.subDivision || 'General');
          fd.append('newWorkerType', form.newWorkerType || 'contractor');
          fd.append('newWorkerDailyRate', form.newWorkerDailyRate || '');
          fd.append('newWorkerVendorName', form.newWorkerVendorName || '');
        }
      }
      if (receiptFile) {
        fd.append('receiptImage', receiptFile);
      }

      await api.put(`/projects/${projectId}/pettycash/expenses/${transaction._id}`, fd);
      if (onSaved) onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update expense.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !isSaving && onClose()}
      title={`Edit Expense — ${dayjs(transaction.date).format('DD MMM YYYY')}`}
      maxWidth="500px"
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="button" variant="primary" onClick={handleSubmit} isLoading={isSaving} loadingText="Saving...">
            Save Changes
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{
          backgroundColor: '#EFF6FF',
          border: '1px solid #BFDBFE',
          borderRadius: '8px',
          padding: '8px 12px',
          fontSize: '12px',
          color: '#1E40AF',
        }}>
          Editing expense recorded on <strong>{dayjs(transaction.date).format('DD MMM YYYY')}</strong>. The original transaction date will be preserved.
        </div>

        {error && (
          <div style={{
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            borderRadius: '8px',
            padding: '8px 12px',
            color: '#DC2626',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}>
            <AlertTriangle size={14} />
            <span>{error}</span>
          </div>
        )}

        <div className="form-group">
          <label>Category *</label>
          <select
            className="input"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>

        {form.category === 'custom' && (
          <div className="form-group">
            <label>Custom Category Name *</label>
            <input
              className="input"
              value={form.customCategoryName}
              onChange={(e) => setForm({ ...form, customCategoryName: e.target.value })}
              required
            />
          </div>
        )}

        {(form.category === 'material' || form.category === 'labour') && (
          <div className="form-group">
            <label>Trade / Sub-Division</label>
            <select
              className="input"
              value={form.subDivision || 'General'}
              onChange={(e) => {
                const trade = e.target.value;
                setForm({
                  ...form,
                  subDivision: trade,
                  ...(form.isNewWorker ? { newWorkerSkill: trade } : {}),
                });
              }}
            >
              {SUBDIVISIONS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        )}

        {form.category === 'labour' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', backgroundColor: '#F0F9FF', padding: '10px', borderRadius: '8px', border: '1px solid #BAE6FD' }}>
            <div className="form-group">
              <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>
                Search All Workers (Unlinked / Other Projects)
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Search size={14} style={{ position: 'absolute', left: '10px', color: '#64748B', pointerEvents: 'none' }} />
                <input
                  className="input"
                  style={{ paddingLeft: '30px', paddingRight: workerSearchQuery ? '30px' : '10px', backgroundColor: '#FFFFFF' }}
                  placeholder="Search by worker name, skill, or phone..."
                  value={workerSearchQuery}
                  onChange={(e) => setWorkerSearchQuery(e.target.value)}
                />
                {workerSearchQuery && (
                  <button
                    type="button"
                    onClick={() => { setWorkerSearchQuery(''); setWorkerSearchResults([]); }}
                    style={{ position: 'absolute', right: '8px', background: 'none', border: 'none', cursor: 'pointer', color: '#64748B', display: 'flex', padding: '2px' }}
                    aria-label="Clear worker search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {workerSearchQuery.trim() && (
                <div style={{
                  marginTop: '6px',
                  maxHeight: '160px',
                  overflowY: 'auto',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #BAE6FD',
                  borderRadius: '6px',
                }}>
                  {isSearchingWorkers ? (
                    <div style={{ padding: '8px 10px', fontSize: '12px', color: '#64748B' }}>Searching all workers...</div>
                  ) : workerSearchResults.length === 0 ? (
                    <div style={{ padding: '8px 10px', fontSize: '12px', color: '#64748B' }}>No matching workers found.</div>
                  ) : (
                    workerSearchResults.map((w) => {
                      const inCurrentProject = baseProjectWorkers.some((pw) => String(pw._id) === String(w._id));
                      return (
                        <button
                          key={w._id}
                          type="button"
                          onClick={() => {
                            if (!inCurrentProject) {
                              setExtraWorkers((prev) => (prev.some((p) => String(p._id) === String(w._id)) ? prev : [...prev, w]));
                            }
                            const matchedTrade = SUBDIVISIONS.find((t) => w?.skill && t.toLowerCase() === w.skill.toLowerCase()) || form.subDivision || 'General';
                            setForm({
                              ...form,
                              selectedWorkerId: String(w._id),
                              workerName: w.name || '',
                              subDivision: matchedTrade,
                              isNewWorker: false,
                            });
                            setWorkerSearchQuery('');
                            setWorkerSearchResults([]);
                          }}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '8px 10px',
                            border: 'none',
                            borderBottom: '1px solid #F1F5F9',
                            background: 'transparent',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '8px',
                            fontSize: '12px',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 600, color: '#0F172A' }}>{w.name}</div>
                            <div style={{ fontSize: '11px', color: '#64748B' }}>
                              {w.skill || 'General'} • {(w.workerType || 'daily_wage').replace('_', ' ')}
                              {w.phone ? ` • ${w.phone}` : ''}
                            </div>
                          </div>
                          <span style={{
                            fontSize: '10px',
                            fontWeight: 600,
                            padding: '2px 6px',
                            borderRadius: '999px',
                            backgroundColor: inCurrentProject ? '#DCFCE7' : '#E0F2FE',
                            color: inCurrentProject ? '#166534' : '#0369A1',
                            whiteSpace: 'nowrap',
                          }}>
                            {inCurrentProject ? 'This Site' : 'Link to Site'}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <div className="form-group">
              <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>
                Worker / Contractor
              </label>
              <select
                className="input"
                value={form.isNewWorker ? '__new_worker__' : (form.selectedWorkerId || '')}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__new_worker__') {
                    setForm({
                      ...form,
                      selectedWorkerId: '',
                      workerName: '',
                      isNewWorker: true,
                      newWorkerName: '',
                      newWorkerPhone: '',
                      newWorkerSkill: form.subDivision || 'General',
                      newWorkerType: 'contractor',
                      newWorkerDailyRate: '',
                      newWorkerVendorName: '',
                    });
                  } else if (val === '') {
                    setForm({
                      ...form,
                      selectedWorkerId: '',
                      isNewWorker: false,
                    });
                  } else {
                    const w = availableWorkers.find((item) => String(item._id) === String(val));
                    const matchedTrade = SUBDIVISIONS.find((t) => w?.skill && t.toLowerCase() === w.skill.toLowerCase()) || form.subDivision || 'General';
                    setForm({
                      ...form,
                      selectedWorkerId: val,
                      workerName: w?.name || '',
                      subDivision: matchedTrade,
                      isNewWorker: false,
                    });
                  }
                }}
              >
                <option value="">— None / Manual Labour Name —</option>
                {availableWorkers.map((w) => (
                  <option key={w._id} value={w._id}>
                    {w.name} ({w.skill || 'General'} • {(w.workerType || 'daily_wage').replace('_', ' ')}{w.vendorName ? ` • ${w.vendorName}` : ''})
                  </option>
                ))}
                <option value="__new_worker__">+ Create New Worker / Contractor & Link</option>
              </select>
            </div>

            {!form.isNewWorker && !form.selectedWorkerId && (
              <div className="form-group">
                <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>
                  Labour / Contractor Name (Manual)
                </label>
                <input
                  className="input"
                  placeholder="Enter worker or contractor name"
                  value={form.workerName}
                  onChange={(e) => setForm({ ...form, workerName: e.target.value })}
                />
              </div>
            )}

            {form.isNewWorker && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', backgroundColor: '#FFFFFF', padding: '10px', borderRadius: '6px', border: '1px solid #BAE6FD' }}>
                <div className="responsive-grid-2col" style={{ gap: '8px' }}>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Worker / Contractor Name *</label>
                    <input
                      className="input"
                      placeholder="e.g. Dinu and team"
                      value={form.newWorkerName}
                      onChange={(e) => setForm({ ...form, newWorkerName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Skill / Trade</label>
                    <select
                      className="input"
                      value={form.newWorkerSkill || form.subDivision || 'General'}
                      onChange={(e) => setForm({ ...form, newWorkerSkill: e.target.value, subDivision: e.target.value })}
                    >
                      {SUBDIVISIONS.map((trade) => (
                        <option key={trade} value={trade}>{trade}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="responsive-grid-2col" style={{ gap: '8px' }}>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Worker Type</label>
                    <select
                      className="input"
                      value={form.newWorkerType}
                      onChange={(e) => setForm({ ...form, newWorkerType: e.target.value })}
                    >
                      <option value="contractor">Contractor</option>
                      <option value="daily_wage">Daily Wage</option>
                      <option value="permanent">Permanent</option>
                      <option value="vendor_supplied">Vendor Supplied</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Phone (Optional)</label>
                    <input
                      className="input"
                      placeholder="10-digit mobile"
                      value={form.newWorkerPhone}
                      onChange={(e) => setForm({ ...form, newWorkerPhone: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="form-group">
          <label>Amount (₹) *</label>
          <input
            type="number"
            min="1"
            step="any"
            className="input"
            value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })}
            required
          />
        </div>

        <div className="form-group">
          <label>Description / Remarks</label>
          <textarea
            className="input"
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label>Receipt Image (Optional replacement)</label>
          {transaction.receiptImage && (
            <div style={{ marginBottom: '6px', fontSize: '12px' }}>
              <a
                href={transaction.receiptImage}
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--color-brand)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}
              >
                <ExternalLink size={12} /> View current receipt
              </a>
            </div>
          )}
          <input
            type="file"
            accept="image/*,application/pdf"
            className="input"
            onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
          />
        </div>
      </form>
    </Modal>
  );
}
