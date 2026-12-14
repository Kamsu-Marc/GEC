import React, { useContext, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { DataContext } from '../context/DataContext';
import { useCourriers } from '../hooks/useCourriers';
import { supabase } from '../config/supabaseClient';
import { statutLabel, statutClass, isLate, formatDate } from '../utils/statuts';
import { PasswordConfirmModal } from '../components/modals/PasswordConfirmModal';
import { TransferModal } from '../components/modals/TransferModal';
import { MailHistoryModal } from '../components/modals/MailHistoryModal';

export const ResponsableView = () => {
  const { userProfile, activeSiteId, activeResponsableId, getCurrentSessionOperator } = useContext(AuthContext);
  const { responsables, services, showToast } = useContext(DataContext);
  const { courriers, confirmDischarge, updateStatutCourrier, transferCourrier, fetchHistorique } = useCourriers();

  const [searchQuery, setSearchQuery] = useState('');
  const [listFilter, setListFilter] = useState('active');
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [transferTarget, setTransferTarget] = useState(null);
  const [historyTarget, setHistoryTarget] = useState(null);

  const operator = getCurrentSessionOperator();
  const activeResp = (userProfile && userProfile.role === 'responsable' && userProfile.actif !== false)
    ? userProfile
    : (operator ? { id: operator.id, nom: operator.nom, serviceId: userProfile?.service_id || userProfile?.serviceId } : responsables.find(r => r.id === activeResponsableId && r.actif !== false));

  const respServiceId = activeResp ? (activeResp.service_id || activeResp.serviceId) : null;
  const respService = respServiceId
    ? services.find(s => s.id === respServiceId)
    : (services.find(s => s.siteId === activeSiteId && s.actif !== false) || services[0] || null);

  const serviceCourriers = respService
    ? courriers.filter(c => c.siteId === activeSiteId && c.serviceIds.includes(respService.id))
    : [];

  const pendingSignatureCourriers = serviceCourriers.filter(c => !c.estDecharge);

  const activeCourriers = serviceCourriers
    .filter(c => c.estDecharge)
    .filter(c => {
      if (listFilter === 'active') return c.statut === 'distribue' || c.statut === 'en_cours';
      if (listFilter === 'traite') return c.statut === 'traite';
      if (listFilter === 'archive') return c.statut === 'archive';
      return true;
    })
    .filter(c => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      const haystack = [c.cotation, c.expediteur, c.objet].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(q);
    });

  const otherServices = respService
    ? services.filter(s => s.siteId === activeSiteId && s.actif !== false && s.id !== respService.id)
    : [];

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

  function FichierButton({ fichier }) {
    if (!fichier) return <span className="text-muted" style={{ fontSize: '0.92rem' }}>—</span>;
    return (
      <button
        type="button"
        className="btn btn-secondary btn-small"
        onClick={() => handleViewFichier(fichier)}
      >
        View
      </button>
    );
  }

  return (
    <div className="dashboard-view active">
      <div className="view-header">
        <div>
          <h2>Department Manager{respService ? ' (' + respService.nom + ')' : ''}</h2>
          <p className="view-subtitle">Confirm the mail delivered to your department and handle it.</p>
        </div>
      </div>

      {!activeResp ? (
        <div className="card-panel alert-notice-banner">
          No manager is signed in.
        </div>
      ) : (
        <>
          {pendingSignatureCourriers.length > 0 && (
            <div className="card-panel" style={{ marginBottom: '1.5rem', borderLeft: '4px solid var(--color-warning)' }}>
              <h3>Mail to confirm ({pendingSignatureCourriers.length})</h3>
              <p style={{ fontSize: '0.92rem', color: 'var(--color-text-muted)', marginBottom: '1rem' }}>
                The agent has brought mail for your department. Confirm that you received it:
              </p>
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Subject</th>
                      <th>Sender</th>
                      <th>Agent</th>
                      <th>File</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingSignatureCourriers.map(c => (
                      <tr key={c.id}>
                        <td><strong>{c.cotation}</strong></td>
                        <td>{c.objet || <span className="text-muted">—</span>}</td>
                        <td>{c.expediteur}</td>
                        <td>{c.agentNom}</td>
                        <td><FichierButton fichier={c.fichier} /></td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-sm btn-success"
                            onClick={() => setConfirmTarget(c)}
                          >
                            Confirm receipt
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="card-panel">
            <div className="flex-between" style={{ marginBottom: '1rem' }}>
              <h3>Mail in my department ({activeCourriers.length})</h3>
              <div className="filter-pills">
                <button type="button" className={`pill-filter ${listFilter === 'active' ? 'active' : ''}`} onClick={() => setListFilter('active')}>To handle</button>
                <button type="button" className={`pill-filter ${listFilter === 'traite' ? 'active' : ''}`} onClick={() => setListFilter('traite')}>Done</button>
                <button type="button" className={`pill-filter ${listFilter === 'archive' ? 'active' : ''}`} onClick={() => setListFilter('archive')}>Archived</button>
                <button type="button" className={`pill-filter ${listFilter === 'all' ? 'active' : ''}`} onClick={() => setListFilter('all')}>All</button>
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
                    <th>Status</th>
                    <th>Deadline</th>
                    <th>File</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCourriers.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="empty-state">
                        No mail in your department.
                      </td>
                    </tr>
                  ) : (
                    activeCourriers.map(c => (
                      <tr key={c.id} className={isLate(c) ? 'row-overdue' : ''}>
                        <td>
                          <strong>{c.cotation}</strong><br />
                          <small className="text-muted">{formatDate(c.dateReception)}</small>
                        </td>
                        <td>
                          {c.objet || <span className="text-muted">—</span>}
                          {c.commentaire ? <><br /><small className="text-muted">{c.commentaire}</small></> : null}
                        </td>
                        <td>{c.expediteur}</td>
                        <td>
                          <span className={`status-pill ${statutClass(c.statut)}`}>
                            {statutLabel(c.statut)}
                          </span>
                        </td>
                        <td>
                          {formatDate(c.echeance)}
                          {isLate(c) && <span className="late-tag">Late</span>}
                        </td>
                        <td><FichierButton fichier={c.fichier} /></td>
                        <td>
                          <div className="btn-group-wrap">
                            {c.statut === 'distribue' && (
                              <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => updateStatutCourrier(c.id, 'en_cours')}>
                                Start
                              </button>
                            )}
                            {(c.statut === 'distribue' || c.statut === 'en_cours') && (
                              <>
                                <button type="button" className="btn btn-sm btn-success" onClick={() => updateStatutCourrier(c.id, 'traite')}>
                                  Mark as done
                                </button>
                                <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setTransferTarget(c)}>
                                  Transfer
                                </button>
                              </>
                            )}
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
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <PasswordConfirmModal
        isOpen={!!confirmTarget}
        courrier={confirmTarget}
        onConfirm={confirmDischarge}
        onClose={() => setConfirmTarget(null)}
      />
      <TransferModal
        isOpen={!!transferTarget}
        courrier={transferTarget}
        services={otherServices}
        onConfirm={transferCourrier}
        onClose={() => setTransferTarget(null)}
      />
      <MailHistoryModal
        isOpen={!!historyTarget}
        courrier={historyTarget}
        loadHistory={fetchHistorique}
        onClose={() => setHistoryTarget(null)}
      />
    </div>
  );
};