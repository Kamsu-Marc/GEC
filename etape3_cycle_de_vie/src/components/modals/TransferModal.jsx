import React, { useState } from 'react';

export const TransferModal = ({ isOpen, courrier, services, onConfirm, onClose }) => {
  const [serviceId, setServiceId] = useState('');
  const [motif, setMotif] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen || !courrier) return null;

  const close = () => {
    setServiceId('');
    setMotif('');
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!serviceId) return;
    setLoading(true);
    const ok = await onConfirm(courrier.id, serviceId, motif);
    setLoading(false);
    if (ok) close();
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <form onSubmit={submit}>
          <div className="modal-header">
            <h3>Transfer to another department</h3>
          </div>
          <div className="modal-body">
            <div className="modal-detail-box" style={{ marginBottom: '1rem' }}>
              <strong>{courrier.cotation}</strong><br />
              {courrier.objet}
            </div>
            <div className="form-group">
              <label htmlFor="transfer-service">New department *</label>
              <select
                id="transfer-service"
                className="form-control"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
              >
                <option value="">Choose a department</option>
                {services.map(s => (
                  <option key={s.id} value={s.id}>{s.nom}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="transfer-motif">Reason (optional)</label>
              <input
                id="transfer-motif"
                type="text"
                className="form-control"
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
              />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={close} disabled={loading}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading || !serviceId}>Transfer</button>
          </div>
        </form>
      </div>
    </div>
  );
};
