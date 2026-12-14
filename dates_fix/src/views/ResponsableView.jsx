import React, { useContext, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { DataContext } from '../context/DataContext';
import { useCourriers } from '../hooks/useCourriers';
import { supabase } from '../config/supabaseClient';

function statutLabel(statut) {
  if (statut === 'reçu') return 'RECEIVED';
  if (statut === 'distribué') return 'DISTRIBUTED';
  if (statut === 'traité') return 'PROCESSED';
  return statut ? statut.toUpperCase() : statut;
}

export const ResponsableView = () => {
  const { userProfile, activeSiteId, activeResponsableId, getCurrentSessionOperator } = useContext(AuthContext);
  const { responsables, services, showToast } = useContext(DataContext);
  const { courriers, accuseReceipt, updateStatutCourrier } = useCourriers();

  const [searchQuery, setSearchQuery] = useState('');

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
    .filter(c => c.estDecharge && c.statut !== 'traité')
    .filter(c => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      const haystack = [c.cotation, c.expediteur, c.objet].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(q);
    });

  const handleSignAccuse = (courrierId) => {
    if (!activeResp) {
      showToast('Action not allowed: no active department manager signed in.', '');
      return;
    }
    accuseReceipt(courrierId, activeResp.id);
  };

  function formatDateShort(isoString) {
    if (!isoString) return '—';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
    } catch (e) {
      return isoString;
    }
  }

  async function handleViewFichier(fichierPath) {
    if (!fichierPath) return;
    const { data, error } = await supabase.storage
      .from('courriers-fichiers')
      .createSignedUrl(fichierPath, 60);

    if (error || !data?.signedUrl) {
      showToast('Unable to open the attached file.', '');
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  function FichierButton({ fichier }) {
    if (!fichier) return <span className="text-muted" style={{ fontSize: '0.8rem' }}>—</span>;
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
          <h2>Department Manager View — {respService ? respService.nom : '—'}</h2>
          <p className="view-subtitle">Acknowledge receipt of delivered mail and handle internal department processing.</p>
        </div>
      </div>

      {!activeResp ? (
        <div className="card-panel alert-notice-banner">
          No department manager signed in on this site. Please check the account connection.
        </div>
      ) : (
        <>
          {pendingSignatureCourriers.length > 0 && (
            <div className="card-panel" style={{ marginBottom: '1.5rem', borderLeft: '4px solid var(--color-warning)' }}>
              <h3>Deliveries Awaiting Signature ({pendingSignatureCourriers.length})</h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginBottom: '1rem' }}>
                The agent has dropped off mail items for your department. Confirm physical receipt below:
              </p>
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tracking Code</th>
                      <th>Subject</th>
                      <th>Sender</th>
                      <th>Delivering Agent</th>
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
                            onClick={() => handleSignAccuse(c.id)}
                          >
                            Sign Receipt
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
            <h3>Mail Items in Progress ({activeCourriers.length})</h3>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <input
                type="text"
                className="form-control"
                placeholder="Search by tracking code, sender, or subject..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tracking Code</th>
                    <th>Subject</th>
                    <th>Sender</th>
                    <th>Current Status</th>
                    <th>Comment / Instructions</th>
                    <th>File</th>
                    <th>Change Status</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCourriers.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="empty-state">
                        No mail item currently in progress for this department.
                      </td>
                    </tr>
                  ) : (
                    activeCourriers.map(c => (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.cotation}</strong><br />
                          <small className="text-muted">{formatDateShort(c.dateReception)}</small>
                        </td>
                        <td>{c.objet || <span className="text-muted">—</span>}</td>
                        <td>{c.expediteur}</td>
                        <td>
                          <span className={`status-pill status-${c.statut === 'reçu' ? 'recu' : c.statut === 'distribué' ? 'distribue' : 'traite'}`}>
                            {statutLabel(c.statut)}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontSize: '0.85rem' }}>{c.commentaire || '—'}</span>
                        </td>
                        <td><FichierButton fichier={c.fichier} /></td>
                        <td>
                          <div className="btn-group-inline">
                            <button
                              type="button"
                              className="btn btn-xs btn-outline-primary"
                              onClick={() => updateStatutCourrier(c.id, 'en cours')}
                            >
                              ⏳ In Progress
                            </button>
                            <button
                              type="button"
                              className="btn btn-xs btn-success"
                              onClick={() => updateStatutCourrier(c.id, 'traité')}
                            >
                              Mark as Processed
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
    </div>
  );
};