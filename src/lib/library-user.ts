// 2.9.3 (cœur OIRAN-POLARIS #13 7394347496 §3) — en mode réel, l'utilisateur de
// la bibliothèque vient du proxy d'authentification (GET /auth/me), en lecture
// seule : le navigateur ne crée aucune autorité locale, et les comptes fictifs
// (DEMO_USERS) n'existent qu'en mode Démo.
export type LibraryUser = { id: string; name: string; role: string; initials: string };

export function realLibraryUser(me: unknown): LibraryUser {
  const record = me && typeof me === 'object' ? (me as Record<string, unknown>) : {};
  const role = typeof record['role'] === 'string' && record['role'].trim() ? record['role'].trim() : 'inconnu';
  // Une seule identité locale : « moi », sans nom ni identifiant inventés.
  const frRole: Record<string, string> = { operator: 'opérateur', administrator: 'administrateur', admin: 'administrateur', viewer: 'lecteur', analyst: 'analyste', analyzer: 'analyste' };
  const label = frRole[role.toLowerCase()] ?? role;
  return { id: 'me', name: label.charAt(0).toUpperCase()+label.slice(1), role: `Rôle : ${label}`, initials: role.slice(0, 2).toUpperCase() };
}
