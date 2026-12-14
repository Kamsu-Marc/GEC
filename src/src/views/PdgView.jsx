import React, { useContext } from 'react';
import { DataContext } from '../context/DataContext';
import { StatCard } from '../components/common/StatCard';
import { isLate } from '../utils/statuts';
import { useKpi } from '../hooks/useKpi';
import { exportCourriersCsv, downloadCsv } from '../utils/exportCsv';

export const PdgView = () => {
  const { sites, services, agents, responsables, rafs, courriers } = useContext(DataContext);

  const { sitesKpi, servicesKpi, error: kpiError } = useKpi();
  const totalCourriers = courriers.length;
  const overdueCourriers = courriers.filter(c => isLate(c)).length;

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
          <h2>Director General</h2>
          <p className="view-subtitle">Mail activity of all sites.</p>
        </div>
        <div className="btn-group-wrap no-print">
          <button type="button" className="btn btn-outline-primary" onClick={() => exportCourriersCsv(courriers, sites, services, 'mail-all-sites.csv')}>
            Export all mail (CSV)
          </button>
          <button type="button" className="btn btn-outline-primary" onClick={() => window.print()}>
            Print / PDF
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <StatCard label="Mail registered (all sites)" value={totalCourriers} />
        <StatCard label="Late mail" value={overdueCourriers} type={overdueCourriers > 0 ? 'danger' : 'success'} />
        <StatCard label="Sites" value={sites.length} />
        <StatCard label="Active staff" value={`${activeUsers} / ${totalUsers}`} type="success" />
      </div>


      <div className="card-panel" style={{ marginBottom: '1.5rem' }}>
        <div className="flex-between" style={{ marginBottom: '0.8rem' }}>
          <h3 style={{ border: 'none', margin: 0, padding: 0 }}>Figures by site</h3>
          <button
            type="button"
            className="btn btn-sm btn-outline-primary no-print"
            onClick={() => downloadCsv('kpi-sites.csv',
              ['Site', 'Total', 'Received', 'Delivered', 'In progress', 'Done', 'Archived', 'Late', 'Avg. hours to deliver', 'Avg. hours to finish'],
              sitesKpi.map(k => [k.site_nom, k.total, k.recus, k.distribues, k.en_cours, k.traites, k.archives, k.en_retard, k.delai_moyen_distribution_h ?? '', k.delai_moyen_traitement_h ?? '']))}
          >
            Export figures (CSV)
          </button>
        </div>
        {kpiError && <div className="login-error">Cannot load the figures: {kpiError}</div>}
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Site</th><th>Total</th><th>Received</th><th>Delivered</th><th>In progress</th>
                <th>Done</th><th>Archived</th><th>Late</th><th>Avg. hours to deliver</th><th>Avg. hours to finish</th>
              </tr>
            </thead>
            <tbody>
              {sitesKpi.map(k => (
                <tr key={k.site_id}>
                  <td><strong>{k.site_nom}</strong></td>
                  <td>{k.total}</td><td>{k.recus}</td><td>{k.distribues}</td><td>{k.en_cours}</td>
                  <td>{k.traites}</td><td>{k.archives}</td>
                  <td style={{ color: k.en_retard > 0 ? 'var(--color-danger)' : undefined, fontWeight: 700 }}>{k.en_retard}</td>
                  <td>{k.delai_moyen_distribution_h ?? '—'}</td>
                  <td>{k.delai_moyen_traitement_h ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card-panel" style={{ marginBottom: '1.5rem' }}>
        <h3>Figures by department</h3>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Department</th><th>Site</th><th>Total</th><th>In progress</th><th>Done</th><th>Late</th><th>Avg. hours to finish</th>
              </tr>
            </thead>
            <tbody>
              {servicesKpi.filter(k => k.total > 0).length === 0 ? (
                <tr><td colSpan="7" className="empty-state">No mail yet.</td></tr>
              ) : servicesKpi.filter(k => k.total > 0).map(k => (
                <tr key={k.service_id}>
                  <td><strong>{k.service_nom}</strong></td>
                  <td>{(sites.find(x => x.id === k.site_id) || {}).nom || ''}</td>
                  <td>{k.total}</td><td>{k.en_cours}</td><td>{k.traites}</td>
                  <td style={{ color: k.en_retard > 0 ? 'var(--color-danger)' : undefined, fontWeight: 700 }}>{k.en_retard}</td>
                  <td>{k.delai_moyen_traitement_h ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {sites.map(site => {
          const siteCourriers = courriers.filter(c => c.siteId === site.id);
          const siteServices = services.filter(s => s.siteId === site.id && s.actif !== false);
          const siteAgents = agents.filter(a => a.siteId === site.id && a.actif !== false);
          const siteResps = responsables.filter(r => r.siteId === site.id && r.actif !== false);
          const siteRafs = rafs.filter(r => r.siteId === site.id && r.actif !== false);

          const siteOverdue = siteCourriers.filter(c => isLate(c)).length;

          return (
            <div key={site.id} className="card-panel">
              <h3>{site.nom}</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '1rem', fontSize: '0.9rem' }}>
                <div className="stat-row">
                  <span>Mail registered:</span>
                  <strong>{siteCourriers.length}</strong>
                </div>
                <div className="stat-row">
                  <span>Late:</span>
                  <strong style={{ color: siteOverdue > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>
                    {siteOverdue}
                  </strong>
                </div>
                <div className="stat-row">
                  <span>Departments:</span>
                  <strong>{siteServices.length}</strong>
                </div>
                <div className="stat-row">
                  <span>Mail agents:</span>
                  <strong>{siteAgents.length}</strong>
                </div>
                <div className="stat-row">
                  <span>Managers:</span>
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