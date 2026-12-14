import React, { useContext, useState } from 'react';
import { StatCard } from '../components/common/StatCard';
import { AuthContext } from '../context/AuthContext';
import { DataContext } from '../context/DataContext';
import { supabase } from '../config/supabaseClient';
import { useCourriers } from '../hooks/useCourriers';
import { statutLabel, statutClass, isLate, formatDate } from '../utils/statuts';
import { AlertsPanel } from '../components/common/AlertsPanel';
import { useAlertes } from '../hooks/useAlertes';
import { exportCourriersCsv } from '../utils/exportCsv';
import { MailHistoryModal } from '../components/modals/MailHistoryModal';

export const RafView = () => {
  const { activeSiteId } = useContext(AuthContext);
  const { sites, services, courriers, showToast } = useContext(DataContext);

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [historyTarget, setHistoryTarget] = useState(null);
  const { updateStatutCourrier, fetchHistorique } = useCourriers();
  const { alertes, markRead } = useAlertes();

  const activeSite = sites.find(s => s.id === activeSiteId);
  const siteCourriers = courriers.filter(c => c.siteId === activeSiteId);
  

  const totalCourriers = siteCourriers.length;
  const enRetard = siteCourriers.filter(c => isLate(c)).length;
  const enAttente = siteCourriers.filter(c => c.statut === 'recu').length;
  const enCours = siteCourriers.filter(c => c.statut === 'distribue' || c.statut === 'en_cours').length;
  const termines = siteCourriers.filter(c => c.statut === 'traite' || c.statut === 'archive').length;

  const filteredCourriers = siteCourriers
    .filter(c => {
      if (statusFilter === 'late') return isLate(c);
      if (statusFilter !== 'all' && c.statut !== statusFilter) return false;
      return true;
    })
    .filter(c => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      const haystack = [c.cotation, c.expediteur, c.objet].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(q);
    });

  async function handleViewFichier(fichierPath) {
    if (!fichierPath) return;
    const { data, error } = await supabase.storage
      .from('courriers-fichiers')
      .createSignedUrl(fichierPath, 60);

    if (error || !data?.signedUrl) {
      showToast('Cannot open the file.', '');
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="dashboard-view active">
      <div className="view-header">
        <div>
          <h2>Admin &amp; Finance Manager ({activeSite ? activeSite.nom : '—'})</h2>
          <p className="view-subtitle">All mail received on this site. You can archive finished mail.</p>
        </div>
      </div>

      <AlertsPanel alertes={alertes} onMarkRead={markRead} />

      <div className="kpi-grid">
        <StatCard label="Mail registered" value={totalCourriers} />
        <StatCard label="Late mail" value={enRetard} type={enRetard > 0 ? 'danger' : 'default'} />
        <StatCard label="Waiting for delivery" value={enAttente} type="warning" />
        <StatCard label="Being handled" value={enCours} />
        <StatCard label="Done or archived" value={termines} type="success" />
      </div>

      <div className="card-panel">
        <div className="flex-between" style={{ marginBottom: '1rem' }}>
          <h3>Mail register ({filteredCourriers.length})</h3>
          <div className="btn-group-wrap no-print">
            <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => exportCourriersCsv(filteredCourriers, sites, services, `mail-${activeSite ? activeSite.nom : 'site'}.csv`)}>
              Export CSV
            </button>
            <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => window.print()}>
              Print / PDF
            </button>
          </div>
          <div className="filter-pills">
            <button type="button" className={`pill-filter ${statusFilter === 'all' ? 'active' : ''}`} onClick={() => setStatusFilter('all')}>
              All ({totalCourriers})
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'recu' ? 'active' : ''}`} onClick={() => setStatusFilter('recu')}>
              Received
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'distribue' ? 'active' : ''}`} onClick={() => setStatusFilter('distribue')}>
              Delivered
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'en_cours' ? 'active' : ''}`} onClick={() => setStatusFilter('en_cours')}>
              In progress
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'traite' ? 'active' : ''}`} onClick={() => setStatusFilter('traite')}>
              Done
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'archive' ? 'active' : ''}`} onClick={() => setStatusFilter('archive')}>
              Archived
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'late' ? 'active' : ''}`} onClick={() => setStatusFilter('late')}>
              Late
            </button>
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: '1rem' }}>
          <input
            type="text"
            className="form-control"
            placeholder="Search by code, sender or subject..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Subject</th>
                <th>Sender</th>
                <th>Department(s)</th>
                <th>Status</th>
                <th>File</th>
                <th>Deadline</th>
                <th>Delivery</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCourriers.length === 0 ? (
                <tr>
                  <td colSpan="9" className="empty-state">
                    No mail found.
                  </td>
                </tr>
              ) : (
                filteredCourriers.map(c => {
                  const overdue = isLate(c);
                  const attachedServices = services.filter(s => c.serviceIds.includes(s.id));

                  return (
                    <tr key={c.id} className={overdue ? 'row-overdue' : ''}>
                      <td>
                        <strong>{c.cotation}</strong><br />
                        <small className="text-muted">{formatDate(c.dateReception)}</small>
                      </td>
                      <td>{c.objet || <span className="text-muted">—</span>}</td>
                      <td>{c.expediteur}</td>
                      <td>
                        {attachedServices.map(s => (
                          <span key={s.id} className="service-badge-tag">{s.nom}</span>
                        ))}
                      </td>
                      <td>
                        <span className={`status-pill ${statutClass(c.statut)}`}>
                          {statutLabel(c.statut)}
                        </span>
                      </td>
                      <td>
                        {c.fichier ? (
                          <button type="button" className="btn btn-secondary btn-small" onClick={() => handleViewFichier(c.fichier)}>
                            View
                          </button>
                        ) : (
                          <span className="text-muted" style={{ fontSize: '0.92rem' }}>—</span>
                        )}
                      </td>
                      <td>
                        {formatDate(c.echeance)}
                        {overdue && <span className="late-tag">Late</span>}
                      </td>
                      <td>
                        {c.estDecharge ? (
                          <div className="decharge-signature-notice">
                            {c.dechargeParNom}<br />
                            <small>{formatDate(c.dateDecharge)}</small>
                          </div>
                        ) : (
                          <span className="text-muted" style={{ fontSize: '0.92rem' }}>Pending</span>
                        )}
                      </td>
                      <td>
                        <div className="btn-group-wrap">
                          {c.statut === 'traite' && (
                            <button type="button" className="btn btn-sm btn-secondary" onClick={() => updateStatutCourrier(c.id, 'archive')}>
                              Archive
                            </button>
                          )}
                          <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setHistoryTarget(c)}>
                            History
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <MailHistoryModal
        isOpen={!!historyTarget}
        courrier={historyTarget}
        loadHistory={fetchHistorique}
        onClose={() => setHistoryTarget(null)}
      />
    </div>
  );
};