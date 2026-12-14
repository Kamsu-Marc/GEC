import React, { useContext, useState } from 'react';
import { StatCard } from '../components/common/StatCard';
import { AuthContext } from '../context/AuthContext';
import { DataContext } from '../context/DataContext';
import { supabase } from '../config/supabaseClient';

function statutLabel(statut) {
  if (statut === 'reçu') return 'RECEIVED';
  if (statut === 'distribué') return 'DISTRIBUTED';
  if (statut === 'traité') return 'PROCESSED';
  return statut ? statut.toUpperCase() : statut;
}

export const RafView = () => {
  const { activeSiteId } = useContext(AuthContext);
  const { sites, services, courriers, showToast } = useContext(DataContext);

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const activeSite = sites.find(s => s.id === activeSiteId);
  const siteCourriers = courriers.filter(c => c.siteId === activeSiteId);
  

  const totalCourriers = siteCourriers.length;
  const enRetard = siteCourriers.filter(c => {
    if (c.statut === 'traité') return false;
    const diffHours = (new Date() - new Date(c.dateReception)) / (1000 * 60 * 60);
    return diffHours > 48;
  }).length;
  const distribues = siteCourriers.filter(c => c.statut === 'distribué' || c.statut === 'traité').length;
  const enAttente = siteCourriers.filter(c => c.statut === 'reçu').length;

  const filteredCourriers = siteCourriers
    .filter(c => {
      if (statusFilter === 'reçu' && c.statut !== 'reçu') return false;
      if (statusFilter === 'distribué' && c.statut !== 'distribué') return false;
      if (statusFilter === 'traité' && c.statut !== 'traité') return false;
      if (statusFilter === 'retard') {
        const diffHours = (new Date() - new Date(c.dateReception)) / (1000 * 60 * 60);
        if (!(diffHours > 48 && c.statut !== 'traité')) return false;
      }
      return true;
    })
    .filter(c => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      const haystack = [c.cotation, c.expediteur, c.objet].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(q);
    });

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
          <h2>Admin &amp; Finance Manager View — Mail Oversight ({activeSite ? activeSite.nom : '—'})</h2>
          <p className="view-subtitle">Read-only view of all mail items received on this site.</p>
        </div>
      </div>

      <div className="kpi-grid">
        <StatCard label="Total Site Mail Items" value={totalCourriers} />
        <StatCard label="Overdue Mail Items (>48h)" value={enRetard} type={enRetard > 0 ? 'danger' : 'default'} />
        <StatCard label="Awaiting Delivery" value={enAttente} type="warning" />
        <StatCard label="Distributed / Processed" value={distribues} type="success" />
      </div>

      <div className="card-panel">
        <div className="flex-between" style={{ marginBottom: '1rem' }}>
          <h3>Site Mail Register ({filteredCourriers.length})</h3>
          <div className="filter-pills">
            <button type="button" className={`pill-filter ${statusFilter === 'all' ? 'active' : ''}`} onClick={() => setStatusFilter('all')}>
              All ({totalCourriers})
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'reçu' ? 'active' : ''}`} onClick={() => setStatusFilter('reçu')}>
              Pending
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'distribué' ? 'active' : ''}`} onClick={() => setStatusFilter('distribué')}>
              Distributed
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'traité' ? 'active' : ''}`} onClick={() => setStatusFilter('traité')}>
              Processed
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'retard' ? 'active' : ''}`} onClick={() => setStatusFilter('retard')}>
              Overdue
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
                    No mail item matches this filter.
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
                        {overdue && (
                          <span className="status-pill status-recu" style={{ background: '#ffffff', color: '#b3261e', display: 'block', width: 'fit-content', marginTop: '2px' }}>
                            Overdue &gt;48h
                          </span>
                        )}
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
                          <button type="button" className="btn btn-secondary btn-small" onClick={() => handleViewFichier(c.fichier)}>
                            View
                          </button>
                        ) : (
                          <span className="text-muted" style={{ fontSize: '0.8rem' }}>—</span>
                        )}
                      </td>
                      <td>
                        {c.estDecharge ? (
                          <div className="decharge-signature-notice">
                            {c.dechargeParNom}<br />
                            <small>{formatDateShort(c.dateDecharge)}</small>
                          </div>
                        ) : (
                          <span className="text-muted" style={{ fontSize: '0.8rem' }}>Pending</span>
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
  );
};