import React, { useContext } from 'react';
import { AuthContext } from '../../context/AuthContext';
import { DataContext } from '../../context/DataContext';
import { OfflineContext } from '../../context/OfflineContext';
import { useLanguage } from '../../hooks/useLanguage';

export const Header = () => {
  const {
    userProfile,
    logout,
    activeRole,
    activeSiteId,
    setActiveSiteId,
    activeAgentId,
    setActiveAgentId,
    activeResponsableId,
    setActiveResponsableId,
    activeRafId,
    setActiveRafId,
    getCurrentSessionOperator
  } = useContext(AuthContext);

  const { sites, agents, responsables, rafs } = useContext(DataContext);
  const { isOnline } = useContext(OfflineContext);
  const { t } = useLanguage();

  const currentOperator = getCurrentSessionOperator();

  const siteAgents = agents.filter(a => a.siteId === activeSiteId && a.actif !== false);

  const roleBadges = {
    agent: t('role.agent'),
    responsable: t('role.responsable'),
    raf: t('role.raf'),
    admin: t('role.admin'),
    pdg: t('role.pdg'),
  };

  return (
    <header>
      <div className="top-header">
        <div className="header-container">
          <div className="brand-section">
            <div className="brand-text">
              <h1>{t('header.brandTitle')}</h1>
              <span className="brand-subtitle">{t('header.brandSubtitle')}</span>
            </div>
          </div>

          <div className="header-actions">
            {!isOnline && (
              <span className="header-offline">{t('header.offlineMode')}</span>
            )}

            {userProfile && (
              <div className="header-user">
                <div className="header-user-name">{userProfile.nom}</div>
                <div className="header-user-role">
                  {roleBadges[userProfile.role] || userProfile.role}
                </div>
              </div>
            )}

            <button
              type="button"
              className="btn-logout-header"
              onClick={logout}
              title={t('header.disconnectTitle')}
            >
              {t('header.disconnect')}
            </button>
          </div>
        </div>
      </div>

      {/* Context Sub-Bar */}
      <div className="context-bar">
        <div className="context-container">
          <div className="context-selector-group">
            {activeRole !== 'pdg' && activeRole !== 'admin' && (
  <div className="context-field">
    <label htmlFor="header-site-select">{t('header.siteLabel')}</label>
    <select
      id="header-site-select"
      className="ctx-select"
      value={activeSiteId || ''}
      onChange={(e) => setActiveSiteId(e.target.value)}
    >
      {sites.map(s => (
        <option key={s.id} value={s.id}>{s.nom}</option>
      ))}
    </select>
  </div>
)}

            {userProfile ? (
              <div className="context-field">
                <span className="context-label">{t('header.connectedAs')}</span>
                <span className="context-value">{userProfile.nom}</span>
              </div>
            ) : (
              activeRole === 'agent' && (
                <div className="context-field">
                  <label htmlFor="header-agent-select">{t('header.agentSelectLabel')}</label>
                  <select
                    id="header-agent-select"
                    className="ctx-select"
                    value={activeAgentId || ''}
                    onChange={(e) => setActiveAgentId(e.target.value || null)}
                  >
                    {siteAgents.length === 0 ? (
                      <option value="">{t('header.noActiveAgent')}</option>
                    ) : (
                      siteAgents.map(a => (
                        <option key={a.id} value={a.id}>{a.nom}</option>
                      ))
                    )}
                  </select>
                </div>
              )
            )}
          </div>

          <div className="user-profile-summary">
            <span>{t('header.sessionOperator')}</span>
            <span className="user-name">
              {currentOperator ? currentOperator.nom : t('header.disconnectedInactive')}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
