import React, { useContext } from 'react';
import { DataContext } from '../context/DataContext';
import { useUsers } from '../hooks/useUsers';
import { StatCard } from '../components/common/StatCard';

export const AdminView = ({ onOpenUserModal, onOpenHistoryModal, onOpenDeleteServiceModal, onOpenServiceModal, onOpenSiteModal }) => {
  const { sites, services, courriers } = useContext(DataContext);
  const { agents, responsables, rafs, pdgs, admins, softDeleteUser, reactivateUser } = useUsers();

  const allUsers = [
    ...agents.map(a => ({ ...a, roleKey: 'agent', roleLabel: 'Agent Courrier' })),
    ...responsables.map(r => ({ ...r, roleKey: 'responsable', roleLabel: 'Responsable de Service' })),
    ...rafs.map(r => ({ ...r, roleKey: 'raf', roleLabel: 'RAF' })),
    ...pdgs.map(p => ({ ...p, roleKey: 'pdg', roleLabel: 'PDG' })),
    ...admins.map(a => ({ ...a, roleKey: 'admin', roleLabel: 'Admin Système' }))
  ];

  function formatDateShort(isoString) {
    if (!isoString) return '—';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch (e) {
      return isoString;
    }
  }

  function siteName(siteId) {
    const s = sites.find(s => s.id === siteId);
    return s ? s.nom : '—';
  }

  return (
    <div className="dashboard-view active">
      <div className="view-header">
        <div>
          <h2>🛠️ Vue Admin — Administration du Système</h2>
          <p className="view-subtitle">Gestion globale des sites, services et comptes utilisateurs, tous sites confondus.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={onOpenSiteModal}>
            🏭 + Ajouter un site
          </button>
          <button type="button" className="btn btn-secondary" onClick={onOpenServiceModal}>
            🏢 + Ajouter un service
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onOpenUserModal(null)}>
            👤 + Nouveau compte
          </button>
        </div>
      </div>

      {/* KPI Section */}
      <div className="kpi-grid">
        <StatCard label="Sites" value={sites.length} />
        <StatCard label="Services (tous sites)" value={services.length} />
        <StatCard label="Comptes Actifs" value={allUsers.filter(u => u.actif !== false).length} type="success" />
        <StatCard label="Comptes Désactivés" value={allUsers.filter(u => u.actif === false).length} />
      </div>

      <div className="grid-2col">
        {/* Sites Table */}
        <div className="card-panel" style={{ gridColumn: '1 / -1' }}>
          <div className="flex-between" style={{ marginBottom: '1rem' }}>
            <h3>🏭 Sites ({sites.length})</h3>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Code Court</th>
                  <th>Adresse</th>
                  <th>Services rattachés</th>
                  <th>Personnel rattaché</th>
                </tr>
              </thead>
              <tbody>
                {sites.length === 0 ? (
                  <tr><td colSpan="5" className="empty-state">Aucun site enregistré.</td></tr>
                ) : (
                  sites.map(s => (
                    <tr key={s.id}>
                      <td><strong>{s.nom}</strong></td>
                      <td>{s.codeCourt || s.code_court || '—'}</td>
                      <td>{s.adresse || <span className="text-muted">—</span>}</td>
                      <td>{services.filter(sv => sv.siteId === s.id).length}</td>
                      <td>{allUsers.filter(u => u.siteId === s.id).length}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Personnel Table */}
        <div className="card-panel" style={{ gridColumn: '1 / -1' }}>
          <div className="flex-between" style={{ marginBottom: '1rem' }}>
            <h3>👥 Répertoire du Personnel (tous sites)</h3>
            <span className="text-muted" style={{ fontSize: '0.82rem' }}>Désactivation logique conservant l'historique complet</span>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Rôle</th>
                  <th>Site</th>
                  <th>Service</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {allUsers.length === 0 ? (
                  <tr><td colSpan="6" className="empty-state">Aucun compte utilisateur.</td></tr>
                ) : (
                  allUsers.map(u => {
                    const isActif = u.actif !== false;
                    const serviceObj = u.serviceId ? services.find(s => s.id === u.serviceId) : null;

                    return (
                      <tr key={`${u.roleKey}-${u.id}`} className={!isActif ? 'row-inactive' : ''}>
                        <td><strong>{u.nom}</strong></td>
                        <td><span className="user-role-tag">{u.roleLabel}</span></td>
                        <td>{u.siteId ? siteName(u.siteId) : <span className="text-muted">— (global)</span>}</td>
                        <td>{serviceObj ? serviceObj.nom : '—'}</td>
                        <td>
                          {isActif ? (
                            <span className="status-pill status-recu">● Actif</span>
                          ) : (
                            <span className="status-pill status-distribue" style={{ background: '#f1f5f9', color: '#64748b' }}>
                              ○ Inactif (désactivé le {formatDateShort(u.dateDesactivation)})
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="btn-group-inline">
                            <button
                              type="button"
                              className="btn btn-xs btn-outline-primary"
                              onClick={() => onOpenUserModal(u)}
                            >
                              ✏️ Modifier
                            </button>

                            {isActif ? (
                              <button
                                type="button"
                                className="btn btn-xs btn-danger"
                                onClick={() => softDeleteUser(u.id, u.roleKey)}
                              >
                                🔒 Désactiver
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-xs btn-success"
                                onClick={() => reactivateUser(u.id, u.roleKey)}
                              >
                                🔄 Réactiver
                              </button>
                            )}

                            <button
                              type="button"
                              className="btn btn-xs btn-secondary"
                              onClick={() => onOpenHistoryModal(`📜 Historique — ${u.nom}`, u.historique, isActif ? 'Actif' : 'Inactif')}
                              title="Consulter l'historique"
                            >
                              📜 Historique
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

        {/* Services Table */}
        <div className="card-panel" style={{ gridColumn: '1 / -1' }}>
          <div className="flex-between" style={{ marginBottom: '1rem' }}>
            <h3>🏢 Services (tous sites) ({services.length})</h3>
            <button type="button" className="btn btn-sm btn-outline-primary" onClick={onOpenServiceModal}>
              ➕ Ajouter un Service
            </button>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nom du Service</th>
                  <th>Site</th>
                  <th>Statut</th>
                  <th>Courriers Rattachés</th>
                  <th>Responsables Rattachés</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.length === 0 ? (
                  <tr><td colSpan="6" className="empty-state">Aucun service enregistré.</td></tr>
                ) : (
                  services.map(s => {
                    const isActif = s.actif !== false;
                    const attachedMailsCount = courriers.filter(c => c.serviceIds.includes(s.id)).length;
                    const attachedRespsCount = responsables.filter(r => r.serviceId === s.id && r.actif !== false).length;

                    return (
                      <tr key={s.id} className={!isActif ? 'row-inactive' : ''}>
                        <td><strong>{s.nom}</strong></td>
                        <td>{siteName(s.siteId)}</td>
                        <td>
                          {isActif ? (
                            <span className="status-pill status-recu">● Actif</span>
                          ) : (
                            <span className="status-pill status-distribue" style={{ background: '#f1f5f9', color: '#64748b' }}>
                              ○ Inactif
                            </span>
                          )}
                        </td>
                        <td>{attachedMailsCount} courrier(s)</td>
                        <td>{attachedRespsCount} responsable(s)</td>
                        <td>
                          {isActif && (
                            <button
                              type="button"
                              className="btn btn-xs btn-danger"
                              onClick={() => onOpenDeleteServiceModal(s)}
                            >
                              🗑️ Désactiver
                            </button>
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