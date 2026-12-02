// 2.8.19 (cœur OIRAN-POLARIS #13 7360123658) — la dissection tshark brute
// exposait les vecteurs d'authentification : la route Analyzer est coupée
// (2.27.2, 410) et le web ne l'appelle plus.
export const DISSECTION_DISABLED = "Désactivé pour raison de sécurité (vecteurs d'authentification)";
