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
      showToast('Please enter a site name.', '');
      return;
    }
    if (!codeCourt.trim()) {
      showToast('Please enter a short code (e.g. DLA, BFS).', '');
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
        showToast(`Error while creating the site: ${error.message}`, '');
        return;
      }

      if (fetchSites) {
        await fetchSites();
      }

      showToast(`Site "${nom.trim()}" successfully created.`, '');
      onClose();
    } catch (err) {
      showToast(`Error while creating the site: ${err.message || 'Unknown/network error'}`, '');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <h3>New Site</h3>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label htmlFor="modal-site-name">Site name *</label>
              <input
                type="text"
                id="modal-site-name"
                className="form-control"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="e.g. Bafoussam"
                required
                autoFocus
              />
            </div>

            <div className="form-group">
              <label htmlFor="modal-site-code">Short code *</label>
              <input
                type="text"
                id="modal-site-code"
                className="form-control"
                value={codeCourt}
                onChange={(e) => setCodeCourt(e.target.value)}
                placeholder="e.g. BFS"
                maxLength={10}
                required
              />
              <small className="text-muted">Used in the mail tracking code (e.g. BFS-2026-S35-001).</small>
            </div>

            <div className="form-group">
              <label htmlFor="modal-site-adresse">Address (optional)</label>
              <input
                type="text"
                id="modal-site-adresse"
                className="form-control"
                value={adresse}
                onChange={(e) => setAdresse(e.target.value)}
                placeholder="e.g. Industrial Zone, Bafoussam"
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Create Site'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};