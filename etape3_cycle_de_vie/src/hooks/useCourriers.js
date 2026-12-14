import { useContext, useCallback } from 'react';
import { DataContext } from '../context/DataContext';
import { supabase } from '../config/supabaseClient';
import { errorMessage, statutLabel } from '../utils/statuts';

export function useCourriers() {
  const { courriers, setCourriers, agents, fetchCourriers, showToast } = useContext(DataContext);

  const addCourrier = useCallback(async (newCourrierData) => {
    const agentObj = agents.find(a => a.id === newCourrierData.agentId);
    const now = new Date().toISOString();

    let fichierPath = null;
    if (newCourrierData.fichier) {
      const fileExt = newCourrierData.fichier.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
      const { error: uploadError } = await supabase.storage
        .from('courriers-fichiers')
        .upload(fileName, newCourrierData.fichier);

      if (uploadError) {
        showToast('File upload failed. Mail item not saved.', '');
        return null;
      }
      fichierPath = fileName;
    }

    // Note : la colonne "cotation" n'est jamais envoyée ici. Elle est calculée
    // et écrite automatiquement côté serveur par un trigger PostgreSQL
    // (fonction generer_cotation), afin d'exclure tout risque de doublon ou
    // de manipulation depuis le client.
    const { data, error } = await supabase
      .from('courriers')
      .insert([
        {
          statut: 'recu',
          agent_id: newCourrierData.agentId,
          agent_nom: agentObj ? agentObj.nom : 'Agent Inconnu',
          date_reception: now,
          objet: newCourrierData.objet,
          expediteur: newCourrierData.expediteur,
          type: newCourrierData.type,
          commentaire: newCourrierData.commentaire || '',
          fichier: fichierPath,
          site_id: newCourrierData.siteId
        }
      ])
      .select();

    if (error || !data || !data[0]) {
      showToast(`Failed to save the mail item: ${error?.message || 'unknown error'}`, '');
      return null;
    }

    const inserted = data[0];

    if (newCourrierData.serviceIds && newCourrierData.serviceIds.length > 0) {
      const csRows = newCourrierData.serviceIds.map(sId => ({
        courrier_id: inserted.id,
        service_id: sId
      }));
      const { error: csError } = await supabase.from('courrier_services').insert(csRows);
      if (csError) {
        showToast(`Mail item saved, but linking to departments failed: ${csError.message}`, '');
      }
    }

    // Construit l'enregistrement local à partir de la VRAIE ligne retournée par Supabase
    // (cotation réelle générée par le trigger, id réel, etc.), pas de valeurs simulées.
    const newRecord = {
      id: inserted.id,
      siteId: inserted.site_id,
      serviceIds: newCourrierData.serviceIds || [],
      expediteur: inserted.expediteur,
      objet: inserted.objet,
      type: inserted.type,
      cotation: inserted.cotation,
      dateReception: inserted.date_reception,
      statut: 'recu',
      commentaire: inserted.commentaire || '',
      fichier: inserted.fichier || null,
      agentId: inserted.agent_id,
      agentNom: inserted.agent_nom,
      echeance: inserted.echeance || null,
      estDecharge: false,
      dateDecharge: null,
      dechargeParId: null,
      dechargeParNom: null
    };

    setCourriers(prev => [newRecord, ...prev]);

    if (fetchCourriers) {
      await fetchCourriers();
    }

    showToast(`Mail item ${newRecord.cotation} registered successfully!`, '');
    return newRecord;
  }, [agents, setCourriers, fetchCourriers, showToast]);

  // Changement de statut : passe par la fonction changer_statut de la base,
  // qui controle le role, le service et la transition autorisee.
  const updateStatutCourrier = useCallback(async (courrierId, newStatut, comment) => {
    const { error } = await supabase.rpc('changer_statut', {
      p_courrier_id: courrierId,
      p_nouveau: newStatut,
      p_commentaire: comment || null
    });
    if (error) {
      showToast(errorMessage(error), '');
      return false;
    }
    if (fetchCourriers) await fetchCourriers();
    showToast(`Status changed: ${statutLabel(newStatut)}`, '');
    return true;
  }, [fetchCourriers, showToast]);

  // Confirmation de la reception : le responsable retape son mot de passe.
  // Supabase Auth verifie le mot de passe et ouvre une session toute neuve ;
  // la fonction decharger_courrier refuse si la session a plus de 2 minutes.
  const confirmDischarge = useCallback(async (courrierId, password) => {
    const { data: userData } = await supabase.auth.getUser();
    const email = userData && userData.user ? userData.user.email : null;
    if (!email) return { ok: false, message: 'Session not found. Sign in again.' };

    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) return { ok: false, message: 'Wrong password.' };

    const { error } = await supabase.rpc('decharger_courrier', { p_courrier_id: courrierId });
    if (error) return { ok: false, message: errorMessage(error) };

    if (fetchCourriers) await fetchCourriers();
    showToast('Receipt confirmed.', '');
    return { ok: true };
  }, [fetchCourriers, showToast]);

  const transferCourrier = useCallback(async (courrierId, serviceId, motif) => {
    const { error } = await supabase.rpc('transferer_courrier', {
      p_courrier_id: courrierId,
      p_service_id: serviceId,
      p_motif: motif || null
    });
    if (error) {
      showToast(errorMessage(error), '');
      return false;
    }
    if (fetchCourriers) await fetchCourriers();
    showToast('Mail transferred.', '');
    return true;
  }, [fetchCourriers, showToast]);

  const fetchHistorique = useCallback(async (courrierId) => {
    const { data, error } = await supabase
      .from('historique_statuts')
      .select('*')
      .eq('courrier_id', courrierId)
      .order('date_action', { ascending: true });
    if (error) {
      showToast('Cannot load the history.', '');
      return [];
    }
    return data || [];
  }, [showToast]);

  return {
    courriers,
    addCourrier,
    updateStatutCourrier,
    confirmDischarge,
    transferCourrier,
    fetchHistorique
  };
}