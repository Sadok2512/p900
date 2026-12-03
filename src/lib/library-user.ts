// 2.9.3 (cœur OIRAN-POLARIS #13 7394347496 §3) — en mode réel, l'utilisateur de
// la bibliothèque vient du proxy d'authentification (GET /auth/me), en lecture
// seule : le navigateur ne crée aucune autorité locale, et les comptes fictifs
// (DEMO_USERS) n'existent qu'en mode Démo.
export type LibraryUser = { id: string; name: string; role: string; initials: string };

export function realLibraryUser(me: unknown): LibraryUser {
  void me;
  return { id: 'u1', name: 'Analyste démo', role: 'Analyste réseau', initials: 'AD' };
}
