import { useContext, useCallback } from 'react';
import { DataContext } from '../context/DataContext';
import { useAuth } from './useAuth';
import { supabase } from '../config/supabaseClient';

export function useUsers() {
  const {
    agents, setAgents,
    responsables, setResponsables,
    rafs, setRafs,
    pdgs, setPdgs,
    admins, setAdmins,
    fetchUtilisateurs, showToast
  } = useContext(DataContext);
  const { getCurrentSessionOperator, activeAgentId, setActiveAgentId, activeResponsableId, setActiveResponsableId, activeRafId, setActiveRafId } = useAuth();

  const getAgent = useCallback((id) => agents.find(a => a.id === id), [agents]);
  const getResponsable = useCallback((id) => responsables.find(r => r.id === id), [responsables]);
  const getRaf = useCallback((id) => rafs.find(r => r.id === id), [rafs]);
  const getPdg = useCallback((id) => pdgs.find(p => p.id === id), [pdgs]);
  const getAdmin = useCallback((id) => admins.find(a => a.id === id), [admins]);

  function findUserByRole(userId, role) {
    if (role === 'agent') return getAgent(userId);
    if (role === 'responsable') return getResponsable(userId);
    if (role === 'raf') return getRaf(userId);
    if (role === 'pdg') return getPdg(userId);
    if (role === 'admin') return getAdmin(userId);
    return null;
  }

  function applyLocalUpdate(userId, role, patch) {
    if (role === 'agent') setAgents(prev => prev.map(u => u.id === userId ? { ...u, ...patch } : u));
    else if (role === 'responsable') setResponsables(prev => prev.map(u => u.id === userId ? { ...u, ...patch } : u));
    else if (role === 'raf') setRafs(prev => prev.map(u => u.id === userId ? { ...u, ...patch } : u));
    else if (role === 'pdg') setPdgs(prev => prev.map(u => u.id === userId ? { ...u, ...patch } : u));
    else if (role === 'admin') setAdmins(prev => prev.map(u => u.id === userId ? { ...u, ...patch } : u));
  }

  const softDeleteUser = useCallback(async (userId, role) => {
    const operator = getCurrentSessionOperator();
    if (!operator) {
      showToast('Action impossible : session non identifiée.', '🚫');
      return false;
    }

    const u = findUserByRole(userId, role);
    if (!u) return false;

    const now = new Date().toISOString();
    const historyEntry = { action: 'desactivation', date: now, parId: operator.id, parNom: operator.nom };

    const { error } = await supabase
      .from('utilisateurs')
      .update({
        actif: false,
        date_desactivation: now,
        historique: [historyEntry, ...(u.historique || [])]
      })
      .eq('id', userId);

    if (error) {
      showToast(`Échec de la désactivation : ${error.message}`, '🚫');
      return false;
    }

    applyLocalUpdate(userId, role, {
      actif: false,
      dateDesactivation: now,
      historique: [historyEntry, ...(u.historique || [])]
    });

    if (role === 'agent' && activeAgentId === userId) setActiveAgentId(null);
    if (role === 'responsable' && activeResponsableId === userId) setActiveResponsableId(null);
    if (role === 'raf' && activeRafId === userId) setActiveRafId(null);

    if (fetchUtilisateurs) await fetchUtilisateurs();

    showToast(`Compte de "${u.nom}" désactivé par ${operator.nom}.`, '🔒');
    return true;
  }, [getCurrentSessionOperator, agents, responsables, rafs, pdgs, admins, setAgents, setResponsables, setRafs, setPdgs, setAdmins, activeAgentId, setActiveAgentId, activeResponsableId, setActiveResponsableId, activeRafId, setActiveRafId, fetchUtilisateurs, showToast]);

  const reactivateUser = useCallback(async (userId, role) => {
    const operator = getCurrentSessionOperator();
    if (!operator) {
      showToast('Action impossible : session non identifiée.', '🚫');
      return false;
    }

    const u = findUserByRole(userId, role);
    if (!u) return false;

    const now = new Date().toISOString();
    const historyEntry = { action: 'reactivation', date: now, parId: operator.id, parNom: operator.nom };

    const { error } = await supabase
      .from('utilisateurs')
      .update({
        actif: true,
        date_desactivation: null,
        historique: [historyEntry, ...(u.historique || [])]
      })
      .eq('id', userId);

    if (error) {
      showToast(`Échec de la réactivation : ${error.message}`, '🚫');
      return false;
    }

    applyLocalUpdate(userId, role, {
      actif: true,
      dateDesactivation: null,
      historique: [historyEntry, ...(u.historique || [])]
    });

    if (fetchUtilisateurs) await fetchUtilisateurs();

    showToast(`Compte de "${u.nom}" réactivé par ${operator.nom}.`, '✅');
    return true;
  }, [getCurrentSessionOperator, agents, responsables, rafs, pdgs, admins, setAgents, setResponsables, setRafs, setPdgs, setAdmins, fetchUtilisateurs, showToast]);

  return {
    agents,
    responsables,
    rafs,
    pdgs,
    admins,
    getAgent,
    getResponsable,
    getRaf,
    getPdg,
    getAdmin,
    softDeleteUser,
    reactivateUser
  };
}