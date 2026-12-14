import { statutLabel, formatDate } from './statuts';

// Export Excel-friendly : separateur ";" et BOM UTF-8 (accents corrects dans Excel)
function cell(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return '"' + s.replace(/"/g, '""') + '"';
}

export function downloadCsv(filename, headers, rows) {
  const lines = [headers.map(cell).join(';'), ...rows.map(r => r.map(cell).join(';'))];
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportCourriersCsv(courriers, sites, services, filename = 'mail-export.csv') {
  const siteName = (id) => (sites.find(s => s.id === id) || {}).nom || '';
  const serviceNames = (ids) => (ids || [])
    .map(id => (services.find(s => s.id === id) || {}).nom).filter(Boolean).join(', ');
  const headers = ['Code', 'Site', 'Type', 'Sender', 'Subject', 'Department(s)', 'Status',
    'Received', 'Deadline', 'Confirmed by', 'Confirmed on', 'Done on', 'Archived on'];
  const rows = courriers.map(c => [
    c.cotation, siteName(c.siteId), c.type, c.expediteur, c.objet, serviceNames(c.serviceIds),
    statutLabel(c.statut), formatDate(c.dateReception), formatDate(c.echeance),
    c.dechargeParNom || '', c.dateDecharge ? formatDate(c.dateDecharge) : '',
    c.dateTraitement ? formatDate(c.dateTraitement) : '',
    c.dateArchivage ? formatDate(c.dateArchivage) : ''
  ]);
  downloadCsv(filename, headers, rows);
}
