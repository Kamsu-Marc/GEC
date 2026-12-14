import React from 'react';
import { formatDate } from '../../utils/statuts';

export const AlertsPanel = ({ alertes, onMarkRead }) => {
  if (!alertes || alertes.length === 0) return null;
  return (
    <div className="card-panel alert-panel">
      <h3>Alerts ({alertes.length})</h3>
      {alertes.map(a => (
        <div key={a.id} className="alert-row">
          <div>
            <strong>{a.message}</strong><br />
            <small className="text-muted">{formatDate(a.created_at)}</small>
          </div>
          <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => onMarkRead(a.id)}>
            Mark as read
          </button>
        </div>
      ))}
    </div>
  );
};
