import React from 'react';

export const HistoryModal = ({ isOpen, onClose, title, historyList = [], currentStatus = 'Active' }) => {
  if (!isOpen) return null;

  function formatDateFull(isoString) {
    if (!isoString) return '—';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
    } catch (e) {
      return isoString;
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: '580px' }}>
        <div className="modal-header">
          <h3>{title || 'Status History'}</h3>
        </div>
        <div className="modal-body">
          {historyList.length === 0 ? (
            <div className="empty-state" style={{ padding: '1.5rem 0' }}>
              No status change recorded.<br />
              <small className="text-muted">Current status: {currentStatus}</small>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Action</th>
                    <th>Date &amp; Time</th>
                    <th>Performed by</th>
                  </tr>
                </thead>
                <tbody>
                  {historyList.slice().reverse().map((h, idx) => {
                    const isDesact = h.action === 'desactivation';
                    const actionBadge = isDesact
                      ? <span className="status-pill status-recu" style={{ background: '#ffffff', color: '#b3261e' }}>Deactivation</span>
                      : <span className="status-pill status-recu" style={{ background: '#ffffff', color: '#2e7d32' }}>Reactivation</span>;
                    return (
                      <tr key={idx}>
                        <td>{actionBadge}</td>
                        <td>{formatDateFull(h.date)}</td>
                        <td><strong>{h.parNom || 'Not specified'}</strong></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
};