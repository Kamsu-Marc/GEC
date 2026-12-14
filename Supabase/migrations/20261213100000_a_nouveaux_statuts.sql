-- ETAPE 2 - FICHIER A : ajoute les nouveaux statuts.
-- A executer SEUL, avant le fichier B (PostgreSQL ne permet pas d'utiliser
-- une nouvelle valeur d'enum dans la meme transaction que sa creation).

alter type public.statut_courrier add value if not exists 'en_cours';
alter type public.statut_courrier add value if not exists 'traite';
alter type public.statut_courrier add value if not exists 'archive';
