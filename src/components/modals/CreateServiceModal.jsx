import React, { useState, useEffect, useContext } from 'react';
import { DataContext } from '../../context/DataContext';
import { AuthContext } from '../../context/AuthContext';
import { supabase } from '../../config/supabaseClient';

export const CreateServiceModal = ({ isOpen, onClose }) => {
  const { setServices, fetchServices, sites, showToast } = useContext(DataContext);
  const { activeSiteId, getCurrentSessionOperator } = useContext(AuthContext);

  const [selectedSiteIds, setSelectedSiteIds] = useState([]);
  const [nom, setNom] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNom('');
      setSelectedSiteIds(activeSiteId ? [activeSiteId] : []);
    }
  }, [isOpen, activeSiteId]);

  if (!isOpen) return null;

  const activeSiteObj = sites?.find(s => s.id === activeSiteId);
  const siteName = activeSiteObj ? activeSiteObj.nom : (activeSiteId || 'Site actif');

  const handleToggleSite = (siteId) => {
    setSelectedSiteIds(prev =>
      prev.includes(siteId) ? prev.filter(id => id !== siteId) : [...prev, siteId]
    );
  };

  const handleSelectAllSites = () => {
    setSelectedSiteIds((sites || []).map(s => s.id));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const operator = getCurrentSessionOperator();

    if (!nom.trim()) {
      showToast('Veuillez saisir un nom de service.', '⚠️');
      return;
    }

    const targetSiteIds = activeSiteId ? [activeSiteId] : selectedSiteIds;

    if (targetSiteIds.length === 0) {
      showToast('Veuillez sélectionner au moins un site pour ce service.', '⚠️');
      return;
    }

    setLoading(true);

    try {
      const rows = targetSiteIds.map(siteId => ({
        site_id: siteId,
        nom: nom.trim(),
        actif: true
      }));

      const { data, error } = await supabase
        .from('services')
        .insert(rows)
        .select();

      if (error) {
        showToast(`Erreur lors de la création du service : ${error.message}`, '❌');
        return;
      }
      if (!data || data.length === 0) {
        showToast('Erreur lors de la création du service : Aucune donnée retournée par Supabase.', '❌');
        return;
      }

      if (fetchServices) {
        await fetchServices();
      } else {
        const now = new Date().toISOString();
        const newServices = data.map(insertedService => ({
          id: insertedService.id,
          siteId: insertedService.site_id,
          nom: insertedService.nom,
          actif: true,
          dateDesactivation: null,
          historique: [{ action: 'creation', date: now, parId: operator?.id || 'admin', parNom: operator?.nom || 'Admin' }]
        }));
        setServices(prev => [...prev, ...newServices]);
      }

      const siteWord = data.length > 1 ? `${data.length} sites` : '1 site';
      showToast(`Service « ${nom.trim()} » créé avec succès sur ${siteWord}.`, '🏢');
      onClose();
    } catch (err) {
      showToast(`Erreur lors de la création du service : ${err.message || 'Erreur réseau/inconnue'}`, '❌');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <h3>🏢 Nouveau Service</h3>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label>Site(s) de rattachement *</label>
              {activeSiteId ? (
                <input
                  type="text"
                  className="form-control"
                  value={siteName}
                  readOnly
                  disabled
                  style={{ backgroundColor: '#f1f5f9', cursor: 'not-allowed' }}
                />
              ) : (
                <>
                  <div className="multi-select-box">
                    {(sites || []).length === 0 ? (
                      <span className="text-muted" style={{ fontSize: '0.8rem' }}>Aucun site disponible</span>
                    ) : (
                      sites.map(s => (
                        <label key={s.id} className="checkbox-pill">
                          <input
                            type="checkbox"
                            checked={selectedSiteIds.includes(s.id)}
                            onChange={() => handleToggleSite(s.id)}
                          />
                          <span>{s.nom}</span>
                        </label>
                      ))
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-xs btn-secondary"
                    style={{ marginTop: '0.4rem' }}
                    onClick={handleSelectAllSites}
                  >
                    Tout sélectionner ({(sites || []).length} sites)
                  </button>
                  <small className="text-muted" style={{ display: 'block', marginTop: '0.3rem' }}>
                    Coche plusieurs sites pour créer le même service partout en une seule fois.
                  </small>
                </>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="modal-service-name">Nom du service *</label>
              <input
                type="text"
                id="modal-service-name"
                className="form-control"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Ex: Caisse, Logistique & Approvisionnement..."
                required
                autoFocus
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Création en cours...' : 'Créer le service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};