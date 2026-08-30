import { useContext, useCallback } from 'react';
import { DataContext } from '../context/DataContext';
import { supabase } from '../config/supabaseClient';

export function useCourriers() {
  const { courriers, setCourriers, agents, responsables, fetchCourriers, showToast } = useContext(DataContext);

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
        showToast('Erreur lors du téléversement du fichier. Courrier non enregistré.', '⚠️');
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
      showToast(`Échec de l'enregistrement du courrier : ${error?.message || 'erreur inconnue'}`, '🚫');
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
        showToast(`Courrier enregistré, mais échec de l'association aux services : ${csError.message}`, '⚠️');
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
      statut: 'reçu',
      commentaire: inserted.commentaire || '',
      fichier: inserted.fichier || null,
      agentId: inserted.agent_id,
      agentNom: inserted.agent_nom,
      estDecharge: false,
      dateDecharge: null,
      dechargeParId: null,
      dechargeParNom: null
    };

    setCourriers(prev => [newRecord, ...prev]);

    if (fetchCourriers) {
      await fetchCourriers();
    }

    showToast(`Courrier ${newRecord.cotation} enregistré avec succès !`, '✅');
    return newRecord;
  }, [agents, setCourriers, fetchCourriers, showToast]);

  const updateStatutCourrier = useCallback(async (courrierId, newStatut, comment) => {
    const statutDb = newStatut === 'reçu' ? 'recu' : newStatut === 'distribué' ? 'distribue' : newStatut;
    const updatePayload = { statut: statutDb };
    if (comment !== undefined) updatePayload.commentaire = comment;

    const { error } = await supabase.from('courriers').update(updatePayload).eq('id', courrierId);
    if (error) {
      showToast(`Échec de la mise à jour du statut : ${error.message}`, '🚫');
      return;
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

    const { error } = await supabase
      .from('courriers')
      .update({
        statut: 'distribue',
        decharge_par_id: respObj.id,
        decharge_par_nom: respObj.nom,
        date_distribution: now
      })
      .eq('id', courrierId);

    if (error) {
      showToast(`Échec de l'accusé de réception : ${error.message}`, '🚫');
      return false;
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