import React, { createContext, useState, useCallback, useEffect } from 'react';
import { supabase } from '../config/supabaseClient';

export const DataContext = createContext(null);

const INITIAL_SITES = [
  { id: 'paris', nom: 'Paris — Siège Social' },
  { id: 'lyon', nom: 'Lyon — Agence Rhône-Alpes' },
  { id: 'marseille', nom: 'Marseille — Agence PACA' }
];

const INITIAL_SERVICES = [
  // Site Paris
  { id: 'rh-paris', siteId: 'paris', nom: 'Ressources Humaines', actif: true, dateDesactivation: null, historique: [] },
  { id: 'fin-paris', siteId: 'paris', nom: 'Finance & Comptabilité', actif: true, dateDesactivation: null, historique: [] },
  { id: 'it-paris', siteId: 'paris', nom: 'Informatique & SI', actif: true, dateDesactivation: null, historique: [] },
  { id: 'dir-paris', siteId: 'paris', nom: 'Direction Générale', actif: true, dateDesactivation: null, historique: [] },
  // Site Lyon
  { id: 'rh-lyon', siteId: 'lyon', nom: 'Ressources Humaines', actif: true, dateDesactivation: null, historique: [] },
  { id: 'fin-lyon', siteId: 'lyon', nom: 'Finance & Comptabilité', actif: true, dateDesactivation: null, historique: [] },
  { id: 'com-lyon', siteId: 'lyon', nom: 'Communication & Ventes', actif: true, dateDesactivation: null, historique: [] },
  // Site Marseille
  { id: 'rh-marseille', siteId: 'marseille', nom: 'Ressources Humaines', actif: true, dateDesactivation: null, historique: [] },
  { id: 'tech-marseille', siteId: 'marseille', nom: 'Technique & Operations', actif: true, dateDesactivation: null, historique: [] },
  { id: 'fin-marseille', siteId: 'marseille', nom: 'Finance & Comptabilité', actif: true, dateDesactivation: null, historique: [] }
];

const INITIAL_TYPES_COURRIER = [
  { id: 'administratif', label: '📄 Administratif' },
  { id: 'financier', label: '💶 Financier' },
  { id: 'technique', label: '🔧 Technique' }
];

const INITIAL_RESPONSABLES = [
  { id: 'resp-1', nom: 'Thomas Dupont', roleKey: 'responsable', siteId: 'paris', serviceId: 'rh-paris', actif: true, dateDesactivation: null, historique: [] },
  { id: 'resp-2', nom: 'Julie Moreau', roleKey: 'responsable', siteId: 'paris', serviceId: 'rh-paris', actif: true, dateDesactivation: null, historique: [] },
  { id: 'resp-3', nom: 'Marc Vasseur', roleKey: 'responsable', siteId: 'paris', serviceId: 'fin-paris', actif: true, dateDesactivation: null, historique: [] },
  { id: 'resp-4', nom: 'Sarah Cohen', roleKey: 'responsable', siteId: 'paris', serviceId: 'it-paris', actif: true, dateDesactivation: null, historique: [] },
  { id: 'resp-5', nom: 'Antoine Bernard', roleKey: 'responsable', siteId: 'lyon', serviceId: 'rh-lyon', actif: true, dateDesactivation: null, historique: [] },
  { id: 'resp-6', nom: 'Élodie Petit', roleKey: 'responsable', siteId: 'marseille', serviceId: 'tech-marseille', actif: true, dateDesactivation: null, historique: [] }
];

const INITIAL_AGENTS = [
  { id: 'agent-1', nom: 'Sophie Martin', roleKey: 'agent', siteId: 'paris', actif: true, dateDesactivation: null, historique: [] },
  { id: 'agent-2', nom: 'Lucas Bernard', roleKey: 'agent', siteId: 'paris', actif: true, dateDesactivation: null, historique: [] },
  { id: 'agent-3', nom: 'Amélie Petit', roleKey: 'agent', siteId: 'lyon', actif: true, dateDesactivation: null, historique: [] },
  { id: 'agent-4', nom: 'Julien Moreau', roleKey: 'agent', siteId: 'marseille', actif: true, dateDesactivation: null, historique: [] }
];

const INITIAL_RAF_LIST = [
  { id: 'raf-1', nom: 'Nadia Benali', roleKey: 'raf', siteId: 'paris', actif: true, dateDesactivation: null, historique: [] },
  { id: 'raf-2', nom: 'Karim Mansouri', roleKey: 'raf', siteId: 'lyon', actif: true, dateDesactivation: null, historique: [] },
  { id: 'raf-3', nom: 'Valérie Dupont', roleKey: 'raf', siteId: 'marseille', actif: true, dateDesactivation: null, historique: [] }
];

const now = new Date();
function hoursAgoISO(hours) {
  return new Date(now.getTime() - hours * 60 * 60 * 1000).toISOString();
}

const INITIAL_COURRIERS = [
  {
    id: 'CR-2026-001',
    siteId: 'paris',
    serviceIds: ['rh-paris', 'fin-paris'],
    expediteur: 'URSSAF Île-de-France',
    type: 'administratif',
    cotation: 'URSSAF-2026-0142',
    dateReception: hoursAgoISO(120),
    statut: 'reçu',
    commentaire: 'Vérifier la déclaration du T1 avec la comptabilité',
    fichier: 'attestation_urssaf.pdf',
    agentId: 'agent-1',
    agentNom: 'Sophie Martin',
    estDecharge: false,
    dateDecharge: null,
    dechargeParId: null,
    dechargeParNom: null
  },
  {
    id: 'CR-2026-002',
    siteId: 'paris',
    serviceIds: ['fin-paris'],
    expediteur: 'Banque Populaire',
    type: 'financier',
    cotation: 'BP-RELEVE-JAN',
    dateReception: hoursAgoISO(96),
    statut: 'distribué',
    commentaire: 'Relevé mensuel de compte principal',
    fichier: 'releve_janvier.pdf',
    agentId: 'agent-1',
    agentNom: 'Sophie Martin',
    estDecharge: true,
    dateDecharge: hoursAgoISO(90),
    dechargeParId: 'resp-3',
    dechargeParNom: 'Marc Vasseur'
  },
  {
    id: 'CR-2026-003',
    siteId: 'paris',
    serviceIds: ['it-paris'],
    expediteur: 'Orange Business Services',
    type: 'technique',
    cotation: 'OB-FAC-8821',
    dateReception: hoursAgoISO(72),
    statut: 'en cours',
    commentaire: 'Facture fibre optique en cours de validation',
    fichier: 'facture_orange.pdf',
    agentId: 'agent-2',
    agentNom: 'Lucas Bernard',
    estDecharge: true,
    dateDecharge: hoursAgoISO(65),
    dechargeParId: 'resp-4',
    dechargeParNom: 'Sarah Cohen'
  },
  {
    id: 'CR-2026-004',
    siteId: 'paris',
    serviceIds: ['dir-paris', 'fin-paris'],
    expediteur: 'Ministère de l\'Économie',
    type: 'administratif',
    cotation: 'MINECO-DG-2026-07',
    dateReception: hoursAgoISO(54),
    statut: 'reçu',
    commentaire: 'Urgent à faire lire par la direction',
    fichier: 'circulaire_ministere.pdf',
    agentId: 'agent-1',
    agentNom: 'Sophie Martin',
    estDecharge: false,
    dateDecharge: null,
    dechargeParId: null,
    dechargeParNom: null
  },
  {
    id: 'CR-2026-005',
    siteId: 'paris',
    serviceIds: ['rh-paris'],
    expediteur: 'CPAM Paris Extra-Muros',
    type: 'administratif',
    cotation: 'CPAM-AT-445',
    dateReception: hoursAgoISO(40),
    statut: 'distribué',
    commentaire: '',
    fichier: 'arret_travail.pdf',
    agentId: 'agent-1',
    agentNom: 'Sophie Martin',
    estDecharge: true,
    dateDecharge: hoursAgoISO(36),
    dechargeParId: 'resp-1',
    dechargeParNom: 'Thomas Dupont'
  },
  {
    id: 'CR-2026-006',
    siteId: 'paris',
    serviceIds: ['fin-paris'],
    expediteur: 'DGFiP - Centre des Impôts',
    type: 'financier',
    cotation: 'DGFIP-TAXE-2026',
    dateReception: hoursAgoISO(18),
    statut: 'reçu',
    commentaire: '',
    fichier: 'avis_imposition.pdf',
    agentId: 'agent-2',
    agentNom: 'Lucas Bernard',
    estDecharge: false,
    dateDecharge: null,
    dechargeParId: null,
    dechargeParNom: null
  },
  {
    id: 'CR-2026-007',
    siteId: 'paris',
    serviceIds: ['rh-paris'],
    expediteur: 'France Travail (Pôle Emploi)',
    type: 'administratif',
    cotation: 'FT-ATTEST-991',
    dateReception: hoursAgoISO(6),
    statut: 'reçu',
    commentaire: '',
    fichier: null,
    agentId: 'agent-1',
    agentNom: 'Sophie Martin',
    estDecharge: false,
    dateDecharge: null,
    dechargeParId: null,
    dechargeParNom: null
  }
];

export const DataProvider = ({ children }) => {
  const [sites, setSites] = useState(INITIAL_SITES);
  const [services, setServices] = useState(INITIAL_SERVICES);
  const [typesCourrier, setTypesCourrier] = useState(INITIAL_TYPES_COURRIER);
  const [responsables, setResponsables] = useState(INITIAL_RESPONSABLES);
  const [agents, setAgents] = useState(INITIAL_AGENTS);
  const [rafs, setRafs] = useState(INITIAL_RAF_LIST);
    const [pdgs, setPdgs] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [courriers, setCourriers] = useState(INITIAL_COURRIERS);

  // Toast state
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((msg, icon = 'ℹ️') => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, msg, icon }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  }, []);

  // Fetch functions from Supabase
  const fetchServices = useCallback(async () => {
    try {
      const { data, error } = await supabase.from('services').select('*');
      if (error) {
        console.warn('[DataContext] Notice chargement services Supabase:', error.message);
        return;
      }
      if (data && data.length > 0) {
        const mappedServices = data.map(s => ({
          id: s.id,
          siteId: s.site_id || s.siteId,
          nom: s.nom,
          actif: s.actif ?? true,
          dateDesactivation: s.date_desactivation || s.dateDesactivation || null,
          historique: s.historique || []
        }));
        setServices(mappedServices);
      }
    } catch (err) {
      console.error('[DataContext] Erreur services Supabase:', err);
    }
  }, []);

  const fetchUtilisateurs = useCallback(async () => {
    try {
      const { data, error } = await supabase.from('utilisateurs').select('*');
      if (error) {
        console.warn('[DataContext] Notice chargement utilisateurs Supabase:', error.message);
        return;
      }
      if (data && data.length > 0) {
        const mappedUsers = data.map(u => ({
          id: u.id,
          nom: u.nom,
          roleKey: u.role,
          siteId: u.site_id || u.siteId,
          serviceId: u.service_id || u.serviceId,
          actif: u.actif ?? true,
          dateDesactivation: u.date_desactivation || u.dateDesactivation || null,
          historique: u.historique || [],
          auth_user_id: u.auth_user_id
        }));

        setAgents(mappedUsers.filter(u => u.roleKey === 'agent'));
        setResponsables(mappedUsers.filter(u => u.roleKey === 'responsable'));
        setRafs(mappedUsers.filter(u => u.roleKey === 'raf'));
                setPdgs(mappedUsers.filter(u => u.roleKey === 'pdg'));
        setAdmins(mappedUsers.filter(u => u.roleKey === 'admin'));
      }
    } catch (err) {
      console.error('[DataContext] Erreur utilisateurs Supabase:', err);
    }
  }, []);

  const fetchCourriers = useCallback(async () => {
    try {
      const { data: courriersData, error: courriersError } = await supabase.from('courriers').select('*');
      if (courriersError) {
        console.warn('[DataContext] Notice chargement courriers Supabase:', courriersError.message);
        return;
      }

      let servicesMap = {};
      try {
        const { data: csData } = await supabase.from('courrier_services').select('*');
        if (csData) {
          csData.forEach(item => {
            if (!servicesMap[item.courrier_id]) servicesMap[item.courrier_id] = [];
            servicesMap[item.courrier_id].push(item.service_id);
          });
        }
      } catch (csErr) {
        console.warn('[DataContext] Impossible de lire courrier_services:', csErr);
      }

      if (courriersData && courriersData.length > 0) {
        const mappedCourriers = courriersData.map(c => ({
          id: c.id,
          cotation: c.cotation || '',
          statut: c.statut === 'recu' ? 'reçu' : c.statut === 'distribue' ? 'distribué' : (c.statut || 'reçu'),
          agentId: c.agent_id || c.agentId,
          agentNom: c.agent_nom || c.agentNom,
          dateReception: c.date_reception || c.dateReception || c.created_at,
          dechargeParId: c.decharge_par_id || c.dechargeParId || null,
          dechargeParNom: c.decharge_par_nom || c.dechargeParNom || null,
          dateDecharge: c.date_distribution || c.dateDecharge || null,
          estDecharge: c.statut === 'distribue' || c.statut === 'distribué' || !!c.decharge_par_id,
                    objet: c.objet || '',
          expediteur: c.expediteur || 'Expéditeur',
          type: c.type || 'administratif',
          commentaire: c.commentaire || '',
          fichier: c.fichier || null,
          siteId: c.site_id || c.siteId || null,
          serviceIds: servicesMap[c.id] || c.serviceIds || c.service_ids || []
        }));
        setCourriers(mappedCourriers);
      }
    } catch (err) {
      console.error('[DataContext] Erreur courriers Supabase:', err);
    }
  }, []);

  const fetchSites = useCallback(async () => {
    try {
      const { data, error } = await supabase.from('sites').select('*');
      if (error) {
        console.warn('[DataContext] Notice chargement sites Supabase:', error.message);
        return;
      }
      if (data && data.length > 0) {
        const mappedSites = data.map(s => ({
          id: s.id,
          nom: s.nom,
          codeCourt: s.code_court,
          adresse: s.adresse
        }));
        setSites(mappedSites);
      }
    } catch (err) {
      console.error('[DataContext] Erreur sites Supabase:', err);
    }
  }, []);

  const refetchAll = useCallback(async () => {
    await Promise.all([
      fetchSites(),
      fetchServices(),
      fetchUtilisateurs(),
      fetchCourriers()
    ]);
  }, [fetchSites, fetchServices, fetchUtilisateurs, fetchCourriers]);

  // Initial load on mount
  useEffect(() => {
    fetchSites();
    fetchServices();
    fetchUtilisateurs();
    fetchCourriers();
  }, [fetchSites, fetchServices, fetchUtilisateurs, fetchCourriers]);

  return (
    <DataContext.Provider value={{
      sites,
      setSites,
      services,
      setServices,
      typesCourrier,
      setTypesCourrier,
      responsables,
      setResponsables,
      agents,
      setAgents,
      rafs,
      setRafs,
            pdgs,
      setPdgs,
      admins,
      setAdmins,
      courriers,
      setCourriers,
      toasts,
      showToast,
      fetchServices,
      fetchUtilisateurs,
      fetchCourriers,
      fetchSites,
      refetchAll
    }}>
      {children}
    </DataContext.Provider>
  );
};
