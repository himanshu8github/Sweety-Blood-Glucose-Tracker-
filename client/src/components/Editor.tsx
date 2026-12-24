import React, { useEffect, useRef, useState } from 'react';
import { X, AlertCircle, Trash2 } from 'lucide-react';
import type { ReadingRecord } from '../../../shared.ts';
import { slots, today, validate } from '../../../shared.ts';
import { api } from '../api.ts';
import { formatDate } from '../utils.ts';

export type ReadingDraft = Pick<ReadingRecord, 'day' | 'slot'> &
  Partial<ReadingRecord> & { remove?: boolean };

interface EditorProps {
  draft: ReadingDraft;
  onClose: () => void;
  onSaved: (day: string) => void;
}

export function Editor({ draft, onClose, onSaved }: EditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const isDelete = Boolean(draft.remove);
  const isEdit = Boolean(draft.id) && !isDelete;

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');

    if (isDelete) {
      setSaving(true);
      try {
        await api(`readings/${draft.id}`, 'DELETE');
        onSaved(draft.day);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Request failed.');
      } finally {
        setSaving(false);
      }
      return;
    }

    const form = new FormData(e.currentTarget);
    const rawValue = String(form.get('value') ?? '').trim();
    const data = {
      day: String(form.get('day') ?? ''),
      slot: Number(form.get('slot')),
      value: rawValue === '' ? '' : Number(rawValue),
    };

    const validationError = validate(data);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      await api(
        draft.id ? `readings/${draft.id}` : 'readings',
        draft.id ? 'PUT' : 'POST',
        data,
      );
      onSaved(data.day);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <form
        className="modal-card"
        onSubmit={handleSubmit}
        onChange={() => setError('')}
        noValidate
      >
        <div className="modal-header">
          <div>
            <h2>
              {isDelete
                ? 'Delete reading'
                : isEdit
                  ? 'Edit reading'
                  : 'Add reading'}
            </h2>
            <p className="muted">
              {isDelete
                ? 'This action cannot be undone.'
                : 'Enter a whole number between 40 and 600 mg/dl.'}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close modal"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {isDelete ? (
          <div className="delete-summary">
            <div className="delete-icon">
              <Trash2 size={20} />
            </div>
            <div>
              <strong>{draft.value} mg/dl</strong>
              <span>
                {slots[draft.slot]} · {formatDate(draft.day)}
              </span>
            </div>
          </div>
        ) : (
          <div className="modal-fields">
            <label className="field">
              <span>Date</span>
              <input
                type="date"
                name="day"
                max={today()}
                defaultValue={draft.day}
              />
            </label>

            <label className="field">
              <span>Time slot</span>
              <select name="slot" defaultValue={draft.slot}>
                {slots.map((label, index) => (
                  <option key={label} value={index}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Glucose value (mg/dl)</span>
              <input
                name="value"
                inputMode="numeric"
                autoFocus
                defaultValue={draft.value ?? ''}
                placeholder="e.g. 108"
              />
            </label>
          </div>
        )}

        {error && (
          <div className="alert" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className={isDelete ? 'btn-danger' : 'btn-primary'}
            disabled={saving}
          >
            {saving
              ? 'Saving...'
              : isDelete
                ? 'Delete reading'
                : isEdit
                  ? 'Update reading'
                  : 'Save reading'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
