import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../config/supabaseClient';

// Chiffres calcules par la base (vues vue_kpi_sites et vue_kpi_services)
export function useKpi() {
  const [sitesKpi, setSitesKpi] = useState([]);
  const [servicesKpi, setServicesKpi] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      supabase.from('vue_kpi_sites').select('*'),
      supabase.from('vue_kpi_services').select('*')
    ]);
    if (a.error || b.error) {
      setError((a.error || b.error).message);
      return;
    }
    setError('');
    setSitesKpi(a.data || []);
    setServicesKpi(b.data || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  return { sitesKpi, servicesKpi, error, reload: load };
}
