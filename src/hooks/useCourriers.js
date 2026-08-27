import { useContext, useCallback } from 'react';
import { DataContext } from '../context/DataContext';
import { supabase } from '../config/supabaseClient';

export function useCourriers() {
  const { courriers, setCourriers, agents, responsables, fetchCourriers, showToast } = useContext(DataContext);

  const addCourrier = useCallback(async (newCourrierData) => {
    const nextNum = courriers.length + 1;
    const fallbackId = `CR-2026-${String(nextNum).padStart(3, '0')}`;
    const agentObj = agents.find(a => a.id === newCourrierData.agentId);

    const now = new Date().toISOString();

    try {
      let fichierPath = null;
if (newCourrierData.fichier) {
  const fileExt = newCourrierData.fichier.name.split('.').pop();
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
  const { error: uploadError } = await supabase.storage
    .from('courriers-fichiers')
    .upload(fileName, newCourrierData.fichier);

  if (uploadError) {
    console.error('[useCourriers] Erreur upload fichier:', uploadError);
    showToast('Erreur lors du téléversement du fichier.', '⚠️');
  } else {
    fichierPath = fileName;
  }
}
      const { data, error } = await supabase
        .from('courriers')
        .insert([
          {
            cotation: newCourrierData.cotation || `COT-${Date.now()}`,
            statut: 'recu',
            agent_id: newCourrierData.agentId,
            agent_nom: agentObj ? agentObj.nom : 'Agent Inconnu',
            date_reception: now,
            expediteur: newCourrierData.expediteur,
            type: newCourrierData.type,
            commentaire: newCourrierData.commentaire || '',
            fichier: fichierPath,
            site_id: newCourrierData.siteId
          }
        ])
        .select();

      if (error) {
        console.warn('[useCourriers] Notice Supabase insert courrier:', error.message);
      }

      if (data && data[0] && newCourrierData.serviceIds && newCourrierData.serviceIds.length > 0) {
        const csRows = newCourrierData.serviceIds.map(sId => ({
          courrier_id: data[0].id,
          service_id: sId
        }));
        const { error: csError } = await supabase.from('courrier_services').insert(csRows);
        if (csError) {
          console.warn('[useCourriers] Notice Supabase insert courrier_services:', csError.message);
        }
      }
    } catch (err) {
      console.error('[useCourriers] Erreur insert courrier Supabase:', err);
    }

    // Local fallback update for optimistic display
    const newRecord = {
      id: fallbackId,
      siteId: newCourrierData.siteId,
      serviceIds: newCourrierData.serviceIds || [],
      expediteur: newCourrierData.expediteur,
      type: newCourrierData.type,
      cotation: newCourrierData.cotation || 'SANS-COTATION',
      dateReception: now,
      statut: 'reçu',
      commentaire: newCourrierData.commentaire || '',
      fichier: newCourrierData.fichier || null,
      agentId: newCourrierData.agentId,
      agentNom: agentObj ? agentObj.nom : 'Agent Inconnu',
      estDecharge: false,
      dateDecharge: null,
      dechargeParId: null,
      dechargeParNom: null
    };

    setCourriers(prev => [newRecord, ...prev]);

    // Real re-fetch from Supabase
    if (fetchCourriers) {
      await fetchCourriers();
    }

    showToast(`Courrier ${newRecord.cotation || newRecord.id} enregistré avec succès !`, '✅');
    return newRecord;
  }, [courriers.length, agents, setCourriers, fetchCourriers, showToast]);

  const updateStatutCourrier = useCallback(async (courrierId, newStatut, comment) => {
    const statutDb = newStatut === 'reçu' ? 'recu' : newStatut === 'distribué' ? 'distribue' : newStatut;
    const updatePayload = { statut: statutDb };
    if (comment !== undefined) updatePayload.commentaire = comment;

    try {
      await supabase.from('courriers').update(updatePayload).eq('id', courrierId);
    } catch (err) {
      console.warn('[useCourriers] Notice Supabase update statut:', err);
    }

    setCourriers(prev => prev.map(c => {
      if (c.id === courrierId) {
        return {
          ...c,
          statut: newStatut,
          commentaire: comment !== undefined ? comment : c.commentaire
        };
      }
      return c;
    }));

    if (fetchCourriers) {
      await fetchCourriers();
    }

    showToast(`Statut du courrier mis à jour : ${newStatut}`, '🔄');
  }, [setCourriers, fetchCourriers, showToast]);

  const accuseReceipt = useCallback(async (courrierId, responsableId) => {
    const respObj = responsables.find(r => r.id === responsableId);
    if (!respObj) return false;

    const now = new Date().toISOString();

    try {
      await supabase
        .from('courriers')
        .update({
          statut: 'distribue',
          decharge_par_id: respObj.id,
          decharge_par_nom: respObj.nom,
          date_distribution: now
        })
        .eq('id', courrierId);
    } catch (err) {
      console.warn('[useCourriers] Notice Supabase update decharge:', err);
    }

    setCourriers(prev => prev.map(c => {
      if (c.id === courrierId) {
        return {
          ...c,
          statut: c.statut === 'reçu' ? 'distribué' : c.statut,
          estDecharge: true,
          dateDecharge: now,
          dechargeParId: respObj.id,
          dechargeParNom: respObj.nom
        };
      }
      return c;
    }));

    if (fetchCourriers) {
      await fetchCourriers();
    }

    showToast(`Accusé de réception signé pour le courrier par ${respObj.nom}`, '✍️');
    return true;
  }, [responsables, setCourriers, fetchCourriers, showToast]);

  return {
    courriers,
    addCourrier,
    updateStatutCourrier,
    accuseReceipt
  };
}
