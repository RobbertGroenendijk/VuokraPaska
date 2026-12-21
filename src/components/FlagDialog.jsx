import { useEffect, useState } from 'react';

const REASONS = [
  { id: 'personal', label: 'Names, contact details or faces of people' },
  { id: 'false', label: 'Seems false or misleading' },
  { id: 'offensive', label: 'Offensive, hateful or threatening' },
  { id: 'spam', label: 'Spam or advertising' },
  { id: 'place', label: 'Wrong address or building' },
  { id: 'other', label: 'Something else' },
];

// Asks why a post breaks the rules. Calls onSend("Reason: comment") and closes.
export default function FlagDialog({ report, onSend, onClose }) {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function send(e) {
    e.preventDefault();
    if (!reason) {
      setError('Pick a reason.');
      return;
    }
    if (reason === 'other' && !note.trim()) {
      setError('Tell us briefly what is wrong.');
      return;
    }
    setSending(true);
    const label = REASONS.find((r) => r.id === reason).label;
    try {
      await onSend([label, note.trim()].filter(Boolean).join(': '));
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  }

  return (
    <div className="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="flag-title" onSubmit={send}>
        <h2 id="flag-title">Report this post</h2>
        <p className="fine">“{report.title}”. Tell us what breaks the rules. Posts that are reported are checked and can be removed.</p>
        <div className="reason-list" role="radiogroup" aria-label="Reason">
          {REASONS.map((r) => (
            <label key={r.id} className={`reason${reason === r.id ? ' is-on' : ''}`}>
              <input type="radio" name="reason" value={r.id} checked={reason === r.id} onChange={() => (setReason(r.id), setError(''))} />
              <span>{r.label}</span>
            </label>
          ))}
        </div>
        <textarea
          className="dialog-note"
          rows={3}
          maxLength={400}
          value={note}
          placeholder={reason === 'other' ? 'What is wrong with this post?' : 'Anything else we should know? (optional)'}
          onChange={(e) => setNote(e.target.value)}
        />
        {error && <p className="field-error">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={sending}>
            {sending ? 'Sending…' : 'Send report'}
          </button>
        </div>
      </form>
    </div>
  );
}
