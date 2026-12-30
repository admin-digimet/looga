# UX10 · Vues de la Webapp

Les pages partagent app/layout.tsx et fusion.css. La colonne locale mesure le rendu Chromium avec fixtures, sans attestation de toutes les variantes. A indique un participant simulé. Pour chaque ligne, Preview publique à rapprocher après publication, Preview authentifiée et appareil physique non testés. Les preuves sont relatives à l’archive, avec les captures avant et après aux largeurs 390 et 1440.

| Vue | Route | Entrée | Session | Local | Réussites / Échecs / Omis | Preuve |
| --- | --- | --- | --- | --- | --- | --- |
| W01 | / | app/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W01.json |
| W02 | /search | app/search/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W02.json |
| W03 | /events/[id] | app/events/[id]/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W03.json |
| W04 | /auth/login | app/auth/login/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W04.json |
| W05 | /auth/register | app/auth/register/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W05.json |
| W06 | /a-propos | app/a-propos/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W06.json |
| W07 | /aide | app/aide/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W07.json |
| W08 | /contact | app/contact/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W08.json |
| W09 | /cgu | app/cgu/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W09.json |
| W10 | /confidentialite | app/confidentialite/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W10.json |
| W11 | /organisateur | app/organisateur/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W11.json |
| W12 | /mobile | app/mobile/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W12.json |
| W13 | /carrieres | app/carrieres/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W13.json |
| W14 | /communaute | app/communaute/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W14.json |
| W15 | /securite | app/securite/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W15.json |
| W16 | /tickets | app/tickets/page.tsx | A | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W16.json |
| W17 | /tickets/[id] | app/tickets/[id]/page.tsx | A | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W17.json |
| W18 | /payment/success | app/payment/success/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W18.json |
| W19 | /payment/error | app/payment/error/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W19.json |
| W20 | /favorites | app/favorites/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W20.json |
| W21 | /parametres | app/parametres/page.tsx | A | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W21.json |
| W22 | /profile | app/profile/page.tsx | A | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W22.json |
| W23 | /profile/informations | app/profile/[section]/page.tsx | A | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W23.json |
| W24 | /profile/billets | app/profile/[section]/page.tsx | A | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W24.json |
| W25 | /profile/notifications | app/profile/[section]/page.tsx | A | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W25.json |
| W26 | /profile/securite | app/profile/[section]/page.tsx | A | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W26.json |
| W27 | /profile/aide | app/profile/[section]/page.tsx | A | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W27.json |
| W28 | /profile/legal | app/profile/[section]/page.tsx | A | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W28.json |
| W29 | /profile/suppression | app/profile/[section]/page.tsx | A | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W29.json |
| W30 | /organisateur/[id] | app/organisateur/[id]/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/W30.json |
| WX01 | /visual-probe | app/visual-probe/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/WX01.json |
| WX02 | /responsive-probe | app/responsive-probe/page.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/WX02.json |
| WX03 | /__absent | app/not-found.tsx | guest | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/WX03.json |
| WX04 | /profile/inconnue | app/profile/[section]/page.tsx | A | MIGRÉE ET VÉRIFIÉE | 24 / 0 / 0 | apres/WX04.json |

WX01 et WX02 sont des sondes UI existantes. WX03 exerce la 404 et WX04 la section de profil inconnue. Le segment profil dynamique dessert huit vues. app/error.tsx est une limite d’erreur commune migrée, sans déclenchement autonome. Les routes techniques avatar, favicon et les deux handlers experience-preview de développement ne sont pas des pages utilisateur. Pas de nouveau chemin. Le manifeste Next distingue également ses deux entrées système.

Lecture et formulaires passent des fonds sombres indépendants à des panneaux clairs, avec Syne et Inter locaux. Fiche, réservation et découverte gardent leurs zones immersives. L’espace privé reprend les mêmes contrôles avec ProfileScreen, TicketList et TicketQRModal. Les erreurs de paiement restent informatives. Les états et parcours autres que le rendu nominal sont décomptés séparément dans UX10_TESTS.
