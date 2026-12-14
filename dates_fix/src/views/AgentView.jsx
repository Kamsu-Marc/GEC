import React, { useState, useContext, useRef } from 'react';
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

export const AgentView = () => {
  const { userProfile, activeSiteId, activeAgentId, getCurrentSessionOperator } = useContext(AuthContext);
  const { sites, services, typesCourrier, agents, responsables, showToast } = useContext(DataContext);
  const { courriers, addCourrier } = useCourriers();

  const [selectedServiceIds, setSelectedServiceIds] = useState([]);
  const [objet, setObjet] = useState('');
  const [expediteur, setExpediteur] = useState('');
  const [type, setType] = useState('administratif');
  const [commentaire, setCommentaire] = useState('');
  const [fichier, setFichier] = useState(null);
  const fileInputRef = useRef(null);

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const operator = getCurrentSessionOperator();
  const activeAgent = (userProfile && userProfile.role === 'agent' && userProfile.actif !== false)
    ? userProfile
    : (operator ? { id: operator.id, nom: operator.nom } : agents.find(a => a.id === activeAgentId));

  const siteServices = services.filter(s => s.siteId === activeSiteId && s.actif !== false);

  const siteCourriers = courriers.filter(c => c.siteId === activeSiteId);

  const filteredCourriers = siteCourriers.filter(c => {
    if (statusFilter === 'reçu' && c.statut !== 'reçu') return false;
    if (statusFilter === 'distribué' && c.statut !== 'distribué') return false;
    if (statusFilter === 'traité' && c.statut !== 'traité') return false;

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const haystack = [c.cotation, c.expediteur, c.objet]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const handleToggleService = (sId) => {
    setSelectedServiceIds(prev =>
      prev.includes(sId) ? prev.filter(id => id !== sId) : [...prev, sId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const currentAgentId = activeAgent ? activeAgent.id : activeAgentId;
    if (!currentAgentId || !activeAgent) {
      showToast('Unable to register: no active mail agent selected.', '');
      return;
    }
    if (selectedServiceIds.length === 0) {
      showToast('Please select at least one destination department.', '');
      return;
    }
    if (!objet.trim()) {
      showToast('Please provide the subject of the mail item.', '');
      return;
    }
    if (!expediteur.trim()) {
      showToast('Please provide the sender of the mail item.', '');
      return;
    }

    const result = await addCourrier({
      siteId: activeSiteId,
      serviceIds: selectedServiceIds,
      objet: objet.trim(),
      expediteur: expediteur.trim(),
      type,
      commentaire: commentaire.trim(),
      fichier: fichier,
      agentId: currentAgentId
    });

    if (result) {
      setSelectedServiceIds([]);
      setObjet('');
      setExpediteur('');
      setType('administratif');
      setCommentaire('');
      setFichier(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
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

  function isOverdue(isoString, statut) {
    if (statut === 'traité') return false;
    const diffHours = (new Date() - new Date(isoString)) / (1000 * 60 * 60);
    return diffHours > 48;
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

  return (
    <div className="dashboard-view active">
      <div className="view-header">
        <div>
          <h2>Mail Agent View — Registration &amp; Distribution</h2>
          <p className="view-subtitle">Register incoming mail items and hand-deliver them against signed discharge.</p>
        </div>
      </div>

      <div className="grid-2col">
        <div className="card-panel">
          <h3>New Incoming Mail</h3>

          {!activeAgent ? (
            <div className="alert-notice-banner">
              No agent signed in on this site. Please check the account connection.
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Registering Agent:</label>
                <input type="text" className="form-control" value={activeAgent.nom} disabled />
              </div>

              <div className="form-group">
                <label>Destination Department(s) (Multi-Select) *</label>
                <div className="multi-select-box">
                  {siteServices.length === 0 ? (
                    <span className="text-muted" style={{ fontSize: '0.8rem' }}>No active department on this site</span>
                  ) : (
                    siteServices.map(s => (
                      <label key={s.id} className="checkbox-pill">
                        <input
                          type="checkbox"
                          checked={selectedServiceIds.includes(s.id)}
                          onChange={() => handleToggleService(s.id)}
                        />
                        <span>{s.nom}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="agent-objet">Subject *</label>
                <input
                  type="text"
                  id="agent-objet"
                  className="form-control"
                  value={objet}
                  onChange={(e) => setObjet(e.target.value)}
                  placeholder="e.g. Statement request, Invoice No..., Summons..."
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="agent-expediteur">Sender / Organization *</label>
                <input
                  type="text"
                  id="agent-expediteur"
                  className="form-control"
                  value={expediteur}
                  onChange={(e) => setExpediteur(e.target.value)}
                  placeholder="e.g. Tax Office, Bank, Client..."
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="agent-type">Nature / Type of Mail *</label>
                <select
                  id="agent-type"
                  className="form-control"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                >
                  {typesCourrier.map(t => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="agent-commentaire">Instructions / Comments</label>
                <textarea
                  id="agent-commentaire"
                  className="form-control"
                  rows="2"
                  value={commentaire}
                  onChange={(e) => setCommentaire(e.target.value)}
                  placeholder="Any remarks..."
                />
              </div>

              <div className="form-group">
                <label>Scan (Optional)</label>
                <input
                  type="file"
                  ref={fileInputRef}
                  className="form-control"
                  onChange={(e) => setFichier(e.target.files[0] || null)}
                  accept=".pdf,.jpg,.jpeg,.png"
                />
              </div>

              <button type="submit" className="btn btn-primary btn-full">
                Register Mail Item
              </button>
            </form>
          )}
        </div>

        <div className="card-panel">
          <div className="flex-between" style={{ marginBottom: '1rem' }}>
            <h3>Site Mail Register ({siteCourriers.length})</h3>
            <div className="filter-pills">
              <button
                type="button"
                className={`pill-filter ${statusFilter === 'all' ? 'active' : ''}`}
                onClick={() => setStatusFilter('all')}
              >
                All ({siteCourriers.length})
              </button>
              <button
                type="button"
                className={`pill-filter ${statusFilter === 'reçu' ? 'active' : ''}`}
                onClick={() => setStatusFilter('reçu')}
              >
                To Distribute
              </button>
              <button
                type="button"
                className={`pill-filter ${statusFilter === 'distribué' ? 'active' : ''}`}
                onClick={() => setStatusFilter('distribué')}
              >
                Distributed
              </button>
            </div>
          </div>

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
                  <th>Destination Department(s)</th>
                  <th>Status</th>
                  <th>File</th>
                  <th>Delivery Receipt</th>
                </tr>
              </thead>
              <tbody>
                {filteredCourriers.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="empty-state">
                      No mail item registered on this site for this filter.
                    </td>
                  </tr>
                ) : (
                  filteredCourriers.map(c => {
                    const overdue = isOverdue(c.dateReception, c.statut);
                    const attachedServices = services.filter(s => c.serviceIds.includes(s.id));

                    return (
                      <tr key={c.id} className={overdue ? 'row-overdue' : ''}>
                        <td>
                          <strong>{c.cotation}</strong><br />
                          <small className="text-muted">{formatDateShort(c.dateReception)}</small>
                          {overdue && <span className="status-pill status-recu" style={{ background: '#ffffff', color: '#b3261e', display: 'block', width: 'fit-content', marginTop: '2px' }}>Overdue &gt;48h</span>}
                        </td>
                        <td>{c.objet || <span className="text-muted">—</span>}</td>
                        <td>{c.expediteur}</td>
                        <td>
                          {attachedServices.map(s => (
                            <span key={s.id} className="service-badge-tag">{s.nom}</span>
                          ))}
                        </td>
                        <td>
                          <span className={`status-pill status-${c.statut === 'reçu' ? 'recu' : c.statut === 'distribué' ? 'distribue' : 'traite'}`}>
                            {statutLabel(c.statut)}
                          </span>
                        </td>
                        <td>
                          {c.fichier ? (
                            <button
                              type="button"
                              className="btn btn-secondary btn-small"
                              onClick={() => handleViewFichier(c.fichier)}
                            >
                              View
                            </button>
                          ) : (
                            <span className="text-muted" style={{ fontSize: '0.8rem' }}>—</span>
                          )}
                        </td>
                        <td>
                          {c.estDecharge ? (
                            <div className="decharge-signature-notice">
                              Signed by <strong>{c.dechargeParNom}</strong><br />
                              <small>{formatDateShort(c.dateDecharge)}</small>
                            </div>
                          ) : (
                            <span className="text-muted" style={{ fontSize: '0.8rem' }}>Awaiting delivery</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
