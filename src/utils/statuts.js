// Statuts du courrier (valeurs exactes de la base de donnees)
export const STATUT_LABELS = {
  recu: 'Received',
  distribue: 'Delivered',
  en_cours: 'In progress',
  traite: 'Done',
  archive: 'Archived',
};

export const statutLabel = (s) => STATUT_LABELS[s] || s || '';

const CLASSES = {
  recu: 'status-recu',
  distribue: 'status-distribue',
  en_cours: 'status-encours',
  traite: 'status-traite',
  archive: 'status-archive',
};
export const statutClass = (s) => CLASSES[s] || 'status-recu';

// Un courrier est "ouvert" tant qu'il n'est ni traite ni archive
export const isOpen = (s) => s === 'recu' || s === 'distribue' || s === 'en_cours';

// En retard = encore ouvert et echeance depassee
export const isLate = (c) => {
  if (!c || !isOpen(c.statut)) return false;
  const limit = c.echeance
    ? new Date(c.echeance)
    : new Date(new Date(c.dateReception).getTime() + 72 * 3600 * 1000);
  return limit < new Date();
};

export function formatDate(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch (e) {
    return iso;
  }
}

// Messages d'erreur des fonctions de la base
const ERRORS = {
  not_allowed: 'You are not allowed to do this.',
  not_your_department: 'This mail is not for your department.',
  mail_not_found: 'Mail not found.',
  already_delivered: 'This mail is already confirmed.',
  reauth_required: 'Please enter your password again.',
  invalid_transition: 'This change is not possible from the current status.',
  invalid_status: 'Unknown status.',
  same_department: 'Choose another department.',
  invalid_department: 'This department cannot receive the mail.',
};
export function errorMessage(error) {
  const msg = (error && error.message) || '';
  const key = Object.keys(ERRORS).find(k => msg.includes(k));
  return key ? ERRORS[key] : (msg || 'Unknown error.');
}
