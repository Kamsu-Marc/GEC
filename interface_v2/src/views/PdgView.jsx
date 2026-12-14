import React, { useContext } from 'react';
import { DataContext } from '../context/DataContext';
import { StatCard } from '../components/common/StatCard';

export const PdgView = () => {
  const { sites, services, agents, responsables, rafs, courriers } = useContext(DataContext);

  const totalCourriers = courriers.length;
  const overdueCourriers = courriers.filter(c => {
    if (c.statut === 'traité') return false;
    const diffHours = (new Date() - new Date(c.dateReception)) / (1000 * 60 * 60);
    return diffHours > 48;
  }).length;

  const totalUsers = agents.length + responsables.length + rafs.length;
  const activeUsers = [
    ...agents.filter(a => a.actif !== false),
    ...responsables.filter(r => r.actif !== false),
    ...rafs.filter(r => r.actif !== false)
  ].length;

  return (
    <div className="dashboard-view active">
      <div className="view-header">
        <div>
          <h2>General Management View — Network Oversight</h2>
          <p className="view-subtitle">Consolidated multi-site view, key performance indicators, and overall activity metrics.</p>
        </div>
      </div>

      <div className="kpi-grid">
        <StatCard label="Total Network Mail Items" value={totalCourriers} />
        <StatCard label="Overdue Mail Items (>48h)" value={overdueCourriers} type={overdueCourriers > 0 ? 'danger' : 'success'} />
        <StatCard label="Affiliated Sites" value={sites.length} />
        <StatCard label="Active Network Staff" value={`${activeUsers} / ${totalUsers}`} type="success" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {sites.map(site => {
          const siteCourriers = courriers.filter(c => c.siteId === site.id);
          const siteServices = services.filter(s => s.siteId === site.id && s.actif !== false);
          const siteAgents = agents.filter(a => a.siteId === site.id && a.actif !== false);
          const siteResps = responsables.filter(r => r.siteId === site.id && r.actif !== false);
          const siteRafs = rafs.filter(r => r.siteId === site.id && r.actif !== false);

          const siteOverdue = siteCourriers.filter(c => {
            if (c.statut === 'traité') return false;
            const diffHours = (new Date() - new Date(c.dateReception)) / (1000 * 60 * 60);
            return diffHours > 48;
          }).length;

          return (
            <div key={site.id} className="card-panel">
              <h3>{site.nom}</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '1rem', fontSize: '0.9rem' }}>
                <div className="stat-row">
                  <span>Mail items registered:</span>
                  <strong>{siteCourriers.length}</strong>
                </div>
                <div className="stat-row">
                  <span>Overdue (&gt;48h):</span>
                  <strong style={{ color: siteOverdue > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>
                    {siteOverdue}
                  </strong>
                </div>
                <div className="stat-row">
                  <span>Active departments:</span>
                  <strong>{siteServices.length}</strong>
                </div>
                <div className="stat-row">
                  <span>Mail agents:</span>
                  <strong>{siteAgents.length}</strong>
                </div>
                <div className="stat-row">
                  <span>Department managers:</span>
                  <strong>{siteResps.length}</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};