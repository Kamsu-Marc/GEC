import React, { useState } from 'react';

// Confirmation de decharge : le responsable retape son mot de passe.
export const PasswordConfirmModal = ({ isOpen, courrier, onConfirm, onClose }) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen || !courrier) return null;

  const close = () => {
    setPassword('');
    setError('');
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!password) {
      setError('Enter your password.');
      return;
    }
    setLoading(true);
    setError('');
    const res = await onConfirm(courrier.id, password);
    setLoading(false);
    if (res.ok) {
      setPassword('');
      onClose();
    } else {
      setError(res.message || 'Confirmation failed.');
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <form onSubmit={submit}>
          <div className="modal-header">
            <h3>Confirm receipt</h3>
          </div>
          <div className="modal-body">
            <div className="modal-detail-box" style={{ marginBottom: '1rem' }}>
              <strong>{courrier.cotation}</strong><br />
              {courrier.objet}<br />
              <small className="text-muted">From: {courrier.expediteur}</small>
            </div>
            <div className="form-group">
              <label htmlFor="confirm-pwd">Enter your password to confirm that you received this mail</label>
              <input
                id="confirm-pwd"
                type="password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                autoFocus
              />
            </div>
            {error && <div className="login-error">{error}</div>}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={close} disabled={loading}>Cancel</button>
            <button type="submit" className="btn btn-success" disabled={loading}>
              {loading ? 'Checking...' : 'Confirm receipt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
