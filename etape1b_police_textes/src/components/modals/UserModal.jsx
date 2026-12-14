import React, { useState, useEffect, useContext } from 'react';
import { DataContext } from '../../context/DataContext';
import { AuthContext } from '../../context/AuthContext';
import { supabase } from '../../config/supabaseClient';

export const UserModal = ({ isOpen, onClose, editUserData = null }) => {
  const { sites, services, fetchUtilisateurs, showToast } = useContext(DataContext);
  const { activeSiteId, getCurrentSessionOperator } = useContext(AuthContext);

  const [role, setRole] = useState('agent');
  const [siteId, setSiteId] = useState(activeSiteId || '');
  const [serviceId, setServiceId] = useState('');
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const isEditing = !!editUserData;
  const roleNeedsSite = role === 'agent' || role === 'responsable' || role === 'raf';
  const roleNeedsService = role === 'responsable';

  useEffect(() => {
    if (editUserData) {
      setRole(editUserData.roleKey || 'agent');
      setSiteId(editUserData.siteId || '');
      setServiceId(editUserData.serviceId || '');
      setNom(editUserData.nom || '');
    } else {
      setRole('agent');
      setSiteId(activeSiteId || '');
      setServiceId('');
      setNom('');
    }
    setEmail('');
    setPassword('');
  }, [editUserData, activeSiteId, isOpen]);

  if (!isOpen) return null;

  const siteServices = services.filter(s => s.siteId === siteId && s.actif !== false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const operator = getCurrentSessionOperator();
    if (!operator) {
      showToast('You are not signed in.', '');
      return;
    }

    if (!nom.trim()) {
      showToast('Enter the full name.', '');
      return;
    }
    if (roleNeedsSite && !siteId) {
      showToast('Choose a site.', '');
      return;
    }
    if (roleNeedsService && !serviceId) {
      showToast('Choose a department.', '');
      return;
    }

    setLoading(true);

    try {
      if (isEditing) {
        const now = new Date().toISOString();
        const { error } = await supabase
          .from('utilisateurs')
          .update({
            nom: nom.trim(),
            role: role,
            site_id: roleNeedsSite ? siteId : null,
            service_id: roleNeedsService ? serviceId : null,
            historique: [
              { action: 'modification', date: now, parId: operator.id, parNom: operator.nom },
              ...(editUserData.historique || [])
            ]
          })
          .eq('id', editUserData.id);

        if (error) {
          showToast(`Could not update the account: ${error.message}`, '');
          return;
        }

        showToast(`Account "${nom.trim()}" updated by ${operator.nom}.`, '');
      } else {
        if (!email.trim()) {
          showToast('Enter the email.', '');
          return;
        }
        if (!password || password.length < 6) {
          showToast('The password must have at least 6 characters.', '');
          return;
        }

        const { data, error } = await supabase.functions.invoke('create-user', {
          body: {
            email: email.trim(),
            password,
            nom: nom.trim(),
            role,
            site_id: roleNeedsSite ? siteId : null,
            service_id: roleNeedsService ? serviceId : null
          }
        });

        if (error) {
          showToast(`Could not create the account: ${error.message}`, '');
          return;
        }
        if (data?.error) {
          showToast(`Could not create the account: ${data.error}`, '');
          return;
        }

        showToast(`Account "${nom.trim()}" created by ${operator.nom}.`, '');
      }

      if (fetchUtilisateurs) {
        await fetchUtilisateurs();
      }
      onClose();
    } catch (err) {
      showToast(`Error: ${err.message || 'Unknown error'}`, '');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <h3>{isEditing ? `Edit Account (${editUserData.nom})` : 'New account'}</h3>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label htmlFor="modal-user-role">Role *</label>
              <select
                id="modal-user-role"
                className="form-control"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                disabled={isEditing}
                required
              >
                <option value="agent">Mail Agent</option>
                <option value="responsable">Department Manager</option>
                <option value="raf">Admin &amp; Finance Manager</option>
                <option value="pdg">Director General</option>
                <option value="admin">Administrator</option>
              </select>
              {isEditing && (
                <small className="text-muted">The role cannot be changed later.</small>
              )}
            </div>

            {roleNeedsSite && (
              <div className="form-group">
                <label htmlFor="modal-user-site">Site *</label>
                <select
                  id="modal-user-site"
                  className="form-control"
                  value={siteId}
                  onChange={(e) => setSiteId(e.target.value)}
                  required
                >
                  <option value="">Choose a site</option>
                  {sites.map(s => (
                    <option key={s.id} value={s.id}>{s.nom}</option>
                  ))}
                </select>
              </div>
            )}

            {roleNeedsService && (
              <div className="form-group">
                <label htmlFor="modal-user-service">Department *</label>
                <select
                  id="modal-user-service"
                  className="form-control"
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  required
                >
                  <option value="">Choose a department</option>
                  {siteServices.map(s => (
                    <option key={s.id} value={s.id}>{s.nom}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="modal-user-name">Full Name *</label>
              <input
                type="text"
                id="modal-user-name"
                className="form-control"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="e.g. John Doe"
                required
              />
            </div>

            {!isEditing && (
              <>
                <div className="form-group">
                  <label htmlFor="modal-user-email">Email *</label>
                  <input
                    type="email"
                    id="modal-user-email"
                    className="form-control"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. john.doe@panzani.cm"
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="modal-user-password">Temporary password *</label>
                  <input
                    type="text"
                    id="modal-user-password"
                    className="form-control"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    required
                  />
                  <small className="text-muted">The user must change it at the first login.</small>
                </div>
              </>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving...' : (isEditing ? 'Save Changes' : 'Create Account')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};