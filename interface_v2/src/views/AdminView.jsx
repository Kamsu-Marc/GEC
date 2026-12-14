import React, { useContext } from 'react';
import { DataContext } from '../context/DataContext';
import { useUsers } from '../hooks/useUsers';
import { StatCard } from '../components/common/StatCard';

export const AdminView = ({ onOpenUserModal, onOpenHistoryModal, onOpenDeleteServiceModal, onOpenServiceModal, onOpenSiteModal }) => {
  const { sites, services, courriers } = useContext(DataContext);
  const { agents, responsables, rafs, pdgs, admins, softDeleteUser, reactivateUser } = useUsers();

  const allUsers = [
    ...agents.map(a => ({ ...a, roleKey: 'agent', roleLabel: 'Mail Agent' })),
    ...responsables.map(r => ({ ...r, roleKey: 'responsable', roleLabel: 'Department Manager' })),
    ...rafs.map(r => ({ ...r, roleKey: 'raf', roleLabel: 'Admin & Finance Manager' })),
    ...pdgs.map(p => ({ ...p, roleKey: 'pdg', roleLabel: 'Director General' })),
    ...admins.map(a => ({ ...a, roleKey: 'admin', roleLabel: 'System Administrator' }))
  ];

  function formatDateShort(isoString) {
    if (!isoString) return '—';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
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
          <h2>Admin View — System Administration</h2>
          <p className="view-subtitle">Global management of sites, departments and user accounts across all sites.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={onOpenSiteModal}>
            + Add a site
          </button>
          <button type="button" className="btn btn-secondary" onClick={onOpenServiceModal}>
            + Add a department
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onOpenUserModal(null)}>
            + New account
          </button>
        </div>
      </div>

      {/* KPI Section */}
      <div className="kpi-grid">
        <StatCard label="Sites" value={sites.length} />
        <StatCard label="Departments (all sites)" value={services.length} />
        <StatCard label="Active Accounts" value={allUsers.filter(u => u.actif !== false).length} type="success" />
        <StatCard label="Deactivated Accounts" value={allUsers.filter(u => u.actif === false).length} />
      </div>

      <div className="grid-2col">
        {/* Sites Table */}
        <div className="card-panel" style={{ gridColumn: '1 / -1' }}>
          <div className="flex-between" style={{ marginBottom: '1rem' }}>
            <h3>Sites ({sites.length})</h3>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Short Code</th>
                  <th>Address</th>
                  <th>Linked Departments</th>
                  <th>Linked Staff</th>
                </tr>
              </thead>
              <tbody>
                {sites.length === 0 ? (
                  <tr><td colSpan="5" className="empty-state">No site registered.</td></tr>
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
            <h3>Staff Directory (all sites)</h3>
            <span className="text-muted" style={{ fontSize: '0.82rem' }}>Soft deactivation keeping the full history</span>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Site</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {allUsers.length === 0 ? (
                  <tr><td colSpan="6" className="empty-state">No user account.</td></tr>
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
                            <span className="status-pill status-recu">Active</span>
                          ) : (
                            <span className="status-pill status-distribue" style={{ background: '#f2f3f5', color: '#4f5863' }}>
                              Inactive (deactivated on {formatDateShort(u.dateDesactivation)})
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
                              Edit
                            </button>

                            {isActif ? (
                              <button
                                type="button"
                                className="btn btn-xs btn-danger"
                                onClick={() => softDeleteUser(u.id, u.roleKey)}
                              >
                                Deactivate
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-xs btn-success"
                                onClick={() => reactivateUser(u.id, u.roleKey)}
                              >
                                Reactivate
                              </button>
                            )}

                            <button
                              type="button"
                              className="btn btn-xs btn-secondary"
                              onClick={() => onOpenHistoryModal(`History — ${u.nom}`, u.historique, isActif ? 'Active' : 'Inactive')}
                              title="View history"
                            >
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

        {/* Services Table */}
        <div className="card-panel" style={{ gridColumn: '1 / -1' }}>
          <div className="flex-between" style={{ marginBottom: '1rem' }}>
            <h3>Departments (all sites) ({services.length})</h3>
            <button type="button" className="btn btn-sm btn-outline-primary" onClick={onOpenServiceModal}>
              Add a Department
            </button>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Department Name</th>
                  <th>Site</th>
                  <th>Status</th>
                  <th>Linked Mail Items</th>
                  <th>Linked Managers</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.length === 0 ? (
                  <tr><td colSpan="6" className="empty-state">No department registered.</td></tr>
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
                            <span className="status-pill status-recu">Active</span>
                          ) : (
                            <span className="status-pill status-distribue" style={{ background: '#f2f3f5', color: '#4f5863' }}>
                              Inactive
                            </span>
                          )}
                        </td>
                        <td>{attachedMailsCount} mail item(s)</td>
                        <td>{attachedRespsCount} manager(s)</td>
                        <td>
                          {isActif && (
                            <button
                              type="button"
                              className="btn btn-xs btn-danger"
                              onClick={() => onOpenDeleteServiceModal(s)}
                            >
                              Deactivate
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