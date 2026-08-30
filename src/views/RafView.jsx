import React, { useContext, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { DataContext } from '../context/DataContext';
import { supabase } from '../config/supabaseClient';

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
      return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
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
      showToast('Impossible d\'ouvrir le fichier joint.', '🚫');
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="dashboard-view active">
      <div className="view-header">
        <div>
          <h2>🔑 Vue RAF — Supervision du Courrier ({activeSite ? activeSite.nom : '—'})</h2>
          <p className="view-subtitle">Consultation en lecture seule de l'ensemble des courriers reçus sur le site.</p>
        </div>
      </div>

      {/* KPI Section */}
      <div className="kpi-grid">
        <div className="stat-card">
          <span className="stat-label">Total Courriers du Site</span>
          <span className="stat-value">{totalCourriers}</span>
        </div>
        <div className="stat-card" style={{ borderLeft: enRetard > 0 ? '4px solid #dc2626' : undefined }}>
          <span className="stat-label">Courriers en Retard (&gt;48h)</span>
          <span className="stat-value">{enRetard}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">En attente de remise</span>
          <span className="stat-value">{enAttente}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Distribués / Traités</span>
          <span className="stat-value">{distribues}</span>
        </div>
      </div>

      <div className="card-panel">
        <div className="flex-between" style={{ marginBottom: '1rem' }}>
          <h3>📋 Registre des Courriers du Site ({filteredCourriers.length})</h3>
          <div className="filter-pills">
            <button type="button" className={`pill-filter ${statusFilter === 'all' ? 'active' : ''}`} onClick={() => setStatusFilter('all')}>
              Tous ({totalCourriers})
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'reçu' ? 'active' : ''}`} onClick={() => setStatusFilter('reçu')}>
              En attente
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'distribué' ? 'active' : ''}`} onClick={() => setStatusFilter('distribué')}>
              Distribués
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'traité' ? 'active' : ''}`} onClick={() => setStatusFilter('traité')}>
              Traités
            </button>
            <button type="button" className={`pill-filter ${statusFilter === 'retard' ? 'active' : ''}`} onClick={() => setStatusFilter('retard')}>
              🚨 En retard
            </button>
          </div>
        </div>

        <div className="form-group" style={{ marginBottom: '1rem' }}>
          <input
            type="text"
            className="form-control"
            placeholder="🔎 Rechercher par cotation, expéditeur ou objet..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Cotation</th>
                <th>Objet</th>
                <th>Expéditeur</th>
                <th>Services Destinataires</th>
                <th>Statut</th>
                <th>Fichier</th>
                <th>Décharge</th>
              </tr>
            </thead>
            <tbody>
              {filteredCourriers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="empty-state">
                    Aucun courrier ne correspond à ce filtre.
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
                          <span className="status-pill status-recu" style={{ background: '#fef2f2', color: '#dc2626', display: 'block', width: 'fit-content', marginTop: '2px' }}>
                            🚨 Retard &gt;48h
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
                          ● {c.statut.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        {c.fichier ? (
                          <button type="button" className="btn btn-secondary btn-small" onClick={() => handleViewFichier(c.fichier)}>
                            📎 Voir
                          </button>
                        ) : (
                          <span className="text-muted" style={{ fontSize: '0.8rem' }}>—</span>
                        )}
                      </td>
                      <td>
                        {c.estDecharge ? (
                          <div className="decharge-signature-notice">
                            ✍️ {c.dechargeParNom}<br />
                            <small>{formatDateShort(c.dateDecharge)}</small>
                          </div>
                        ) : (
                          <span className="text-muted" style={{ fontSize: '0.8rem' }}>En attente</span>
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