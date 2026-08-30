import React, { useState, useEffect, useContext } from 'react';
import { DataContext } from '../../context/DataContext';
import { supabase } from '../../config/supabaseClient';

export const CreateSiteModal = ({ isOpen, onClose }) => {
  const { fetchSites, showToast } = useContext(DataContext);

  const [nom, setNom] = useState('');
  const [codeCourt, setCodeCourt] = useState('');
  const [adresse, setAdresse] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNom('');
      setCodeCourt('');
      setAdresse('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!nom.trim()) {
      showToast('Veuillez saisir un nom de site.', '⚠️');
      return;
    }
    if (!codeCourt.trim()) {
      showToast('Veuillez saisir un code court (ex: DLA, BFS).', '⚠️');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from('sites')
        .insert([
          {
            nom: nom.trim(),
            code_court: codeCourt.trim().toUpperCase(),
            adresse: adresse.trim() || null
          }
        ]);

      if (error) {
        showToast(`Erreur lors de la création du site : ${error.message}`, '❌');
        return;
      }

      if (fetchSites) {
        await fetchSites();
      }

      showToast(`Site « ${nom.trim()} » créé avec succès.`, '🏭');
      onClose();
    } catch (err) {
      showToast(`Erreur lors de la création du site : ${err.message || 'Erreur réseau/inconnue'}`, '❌');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <h3>🏭 Nouveau Site</h3>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label htmlFor="modal-site-name">Nom du site *</label>
              <input
                type="text"
                id="modal-site-name"
                className="form-control"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Ex: Bafoussam"
                required
                autoFocus
              />
            </div>

            <div className="form-group">
              <label htmlFor="modal-site-code">Code court *</label>
              <input
                type="text"
                id="modal-site-code"
                className="form-control"
                value={codeCourt}
                onChange={(e) => setCodeCourt(e.target.value)}
                placeholder="Ex: BFS"
                maxLength={10}
                required
              />
              <small className="text-muted">Utilisé dans le code de cotation des courriers (ex: BFS-2026-S35-001).</small>
            </div>

            <div className="form-group">
              <label htmlFor="modal-site-adresse">Adresse (optionnel)</label>
              <input
                type="text"
                id="modal-site-adresse"
                className="form-control"
                value={adresse}
                onChange={(e) => setAdresse(e.target.value)}
                placeholder="Ex: Zone industrielle, Bafoussam"
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Création en cours...' : 'Créer le site'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};