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
      showToast('Action impossible : session non identifiée.', '🚫');
      return;
    }

    if (!nom.trim()) {
      showToast('Veuillez saisir un nom complet.', '⚠️');
      return;
    }
    if (roleNeedsSite && !siteId) {
      showToast('Veuillez sélectionner un site pour ce rôle.', '⚠️');
      return;
    }
    if (roleNeedsService && !serviceId) {
      showToast('Veuillez sélectionner un service pour le responsable.', '⚠️');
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
          showToast(`Erreur lors de la modification : ${error.message}`, '❌');
          return;
        }

        showToast(`Compte de "${nom.trim()}" mis à jour par ${operator.nom}.`, '✏️');
      } else {
        if (!email.trim()) {
          showToast('Veuillez saisir un email de connexion.', '⚠️');
          return;
        }
        if (!password || password.length < 6) {
          showToast('Le mot de passe doit contenir au moins 6 caractères.', '⚠️');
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
          showToast(`Erreur lors de la création du compte : ${error.message}`, '❌');
          return;
        }
        if (data?.error) {
          showToast(`Erreur lors de la création du compte : ${data.error}`, '❌');
          return;
        }

        showToast(`Compte "${nom.trim()}" créé avec succès par ${operator.nom}.`, '👤');
      }

      if (fetchUtilisateurs) {
        await fetchUtilisateurs();
      }
      onClose();
    } catch (err) {
      showToast(`Erreur inattendue : ${err.message || 'Erreur inconnue'}`, '❌');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <h3>{isEditing ? `✏️ Modifier le Compte (${editUserData.nom})` : '👤 Nouveau Compte Utilisateur'}</h3>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label htmlFor="modal-user-role">Rôle de l'utilisateur *</label>
              <select
                id="modal-user-role"
                className="form-control"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                disabled={isEditing}
                required
              >
                <option value="agent">Agent Courrier</option>
                <option value="responsable">Responsable de Service</option>
                <option value="raf">Responsable Admin &amp; Financier (RAF)</option>
                <option value="pdg">PDG (Direction Générale)</option>
                <option value="admin">Admin du Système</option>
              </select>
              {isEditing && (
                <small className="text-muted">Le rôle ne peut pas être changé après création.</small>
              )}
            </div>

            {roleNeedsSite && (
              <div className="form-group">
                <label htmlFor="modal-user-site">Site de rattachement *</label>
                <select
                  id="modal-user-site"
                  className="form-control"
                  value={siteId}
                  onChange={(e) => setSiteId(e.target.value)}
                  required
                >
                  <option value="">-- Sélectionner un site --</option>
                  {sites.map(s => (
                    <option key={s.id} value={s.id}>{s.nom}</option>
                  ))}
                </select>
              </div>
            )}

            {roleNeedsService && (
              <div className="form-group">
                <label htmlFor="modal-user-service">Service géré *</label>
                <select
                  id="modal-user-service"
                  className="form-control"
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  required
                >
                  <option value="">-- Sélectionner un service --</option>
                  {siteServices.map(s => (
                    <option key={s.id} value={s.id}>{s.nom}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="modal-user-name">Nom complet *</label>
              <input
                type="text"
                id="modal-user-name"
                className="form-control"
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Ex: Jean Dupont"
                required
              />
            </div>

            {!isEditing && (
              <>
                <div className="form-group">
                  <label htmlFor="modal-user-email">Email de connexion *</label>
                  <input
                    type="email"
                    id="modal-user-email"
                    className="form-control"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Ex: jean.dupont@panzani.cm"
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="modal-user-password">Mot de passe temporaire *</label>
                  <input
                    type="text"
                    id="modal-user-password"
                    className="form-control"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Au moins 6 caractères"
                    required
                  />
                  <small className="text-muted">L'utilisateur devra le changer à sa première connexion.</small>
                </div>
              </>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>Annuler</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Enregistrement...' : (isEditing ? 'Enregistrer les modifications' : 'Créer le compte')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};