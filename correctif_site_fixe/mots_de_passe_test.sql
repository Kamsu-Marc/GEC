-- A lancer dans le SQL Editor de TON Supabase LOCAL (pas celui de l'encadreur).
-- 1) Liste les comptes et leurs e-mails
select u.nom, u.role, a.email
from public.utilisateurs u join auth.users a on a.id = u.auth_user_id
order by u.role, u.nom;

-- 2) Donne un mot de passe connu a Florian et au RAF du Siege.
--    Remplace les deux e-mails par ceux vus en 1), puis lance ces 2 lignes.
update auth.users set encrypted_password = extensions.crypt('Demo2026!', extensions.gen_salt('bf'))
where email = 'EMAIL_DE_FLORIAN';
update auth.users set encrypted_password = extensions.crypt('Demo2026!', extensions.gen_salt('bf'))
where email = 'EMAIL_DU_RAF_SIEGE';
