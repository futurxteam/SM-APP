import React, { useState, useEffect } from 'react';
import dayjs from 'dayjs';
import api from '../../services/api';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { AlertTriangle, ExternalLink } from 'lucide-react';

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
                    const w = (workersList || []).find((item) => item._id === val);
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
                {(workersList || []).map((w) => (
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
