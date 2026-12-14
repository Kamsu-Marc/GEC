import React, { useEffect, useState } from 'react';
import { statutLabel, formatDate } from '../../utils/statuts';

const METHODS = {
  password_reentry: 'password re-entered',
  manual: '',
  transfer: 'transfer',
};

export const MailHistoryModal = ({ isOpen, courrier, loadHistory, onClose }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !courrier) return;
    let alive = true;
    setLoading(true);
    loadHistory(courrier.id).then(data => {
      if (alive) {
        setRows(data);
        setLoading(false);
      }
    });
    return () => { alive = false; };
  }, [isOpen, courrier, loadHistory]);

  if (!isOpen || !courrier) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: '640px' }}>
        <div className="modal-header">
          <h3>History of {courrier.cotation}</h3>
        </div>
        <div className="modal-body" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
          {loading ? (
            <div className="empty-state">Loading...</div>
          ) : rows.length === 0 ? (
            <div className="empty-state">No history recorded.</div>
          ) : (
            rows.map(r => (
              <div key={r.id} className="history-line">
                <strong>{statutLabel(r.nouveau_statut)}</strong>
                {r.ancien_statut && r.ancien_statut !== r.nouveau_statut && (
                  <span className="text-muted"> (was {statutLabel(r.ancien_statut)})</span>
                )}
                <br />
                {r.acteur_nom} ({r.acteur_role}) — {formatDate(r.date_action)}
                {METHODS[r.methode] ? <><br /><small>Method: {METHODS[r.methode]}</small></> : null}
                {r.commentaire ? <><br /><small>{r.commentaire}</small></> : null}
              </div>
            ))
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
};
