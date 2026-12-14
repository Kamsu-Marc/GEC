import { useState, useEffect, useCallback, useContext } from 'react';
import { supabase } from '../config/supabaseClient';
import { AuthContext } from '../context/AuthContext';
import { DataContext } from '../context/DataContext';
import { isOpen } from '../utils/statuts';

// Alertes du RAF : la base cree les alertes manquantes (generer_alertes),
// puis on lit celles qui ne sont pas encore lues.
export function useAlertes() {
  const { userProfile } = useContext(AuthContext);
  const { courriers } = useContext(DataContext);
  const [alertes, setAlertes] = useState([]);

  const load = useCallback(async () => {
    const { data: created } = await supabase.rpc('generer_alertes');
    if (created && created > 0) {
      // E-mail aux RAF concernes (bonus : sans effet si la fonction n'est pas deployee)
      supabase.functions.invoke('send-alerts').catch(() => {});
    }
    const { data, error } = await supabase
      .from('alertes')
      .select('*')
      .is('lue_at', null)
      .order('created_at', { ascending: false });
    if (!error) setAlertes(data || []);
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, [load]);

  // On n'affiche que les alertes dont le courrier est encore ouvert
  const visibles = alertes.filter(a => {
    const c = courriers.find(x => x.id === a.courrier_id);
    return !c || isOpen(c.statut);
  });

  const markRead = useCallback(async (id) => {
    const { error } = await supabase
      .from('alertes')
      .update({ lue_at: new Date().toISOString(), lue_par: userProfile ? userProfile.id : null })
      .eq('id', id);
    if (!error) setAlertes(prev => prev.filter(a => a.id !== id));
  }, [userProfile]);

  return { alertes: visibles, markRead, reload: load };
}
