# Matrice ACC01

Référence | Fonctionnalité | État initial | Action réalisée | Test effectué | Environnement | Niveau de preuve | Résultat | Réserve
---|---|---|---|---|---|---|---|---
A01|Lecture historique|Nom historique|Éditeur privé|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
A02|Nom|Nom historique|Éditeur privé|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
A03|Prénoms|Nom historique|Éditeur privé|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
A04|Noms composés|Nom historique|Éditeur privé|api.cjs|Node|Fonction réelle|Développé et testé|Local
A05|Accents|Nom historique|Éditeur privé|api.cjs|Node|Fonction réelle|Développé et testé|Local
A06|Nom vide|Nom historique|Éditeur privé|api.cjs|Node|Fonction réelle|Développé et testé|Local
A07|Naissance valide|Nom historique|Éditeur privé|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
A08|Date future|Nom historique|Éditeur privé|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
A09|Effacement|Nom historique|Éditeur privé|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
A10|Nom calculé|Nom historique|Éditeur privé|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
A11|Anciennes données|Nom historique|Éditeur privé|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
A12|Bandeau|Nom historique|Éditeur privé|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
A13|Reconnexion|Nom historique|Éditeur privé|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
A14|Rôle|Nom historique|Éditeur privé|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
A15|Autre profil|Nom historique|Éditeur privé|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
B01|Ajout|Avatar historique|Stockage privé|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
B02|Remplacement|Avatar historique|Stockage privé|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
B03|Suppression|Avatar historique|Stockage privé|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
B04|Aperçu|Avatar historique|Stockage privé|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
B05|Recadrage|Avatar historique|Stockage privé|api.cjs|Node|Fonction réelle|Développé et testé|Local
B06|Compression|Avatar historique|Stockage privé|api.cjs|Node|Fonction réelle|Développé et testé|Local
B07|Trois formats|Avatar historique|Stockage privé|api.cjs|Node|Fonction réelle|Développé et testé|Local
B08|Fichier invalide|Avatar historique|Stockage privé|api.cjs|Node|Fonction réelle|Développé et testé|Local
B09|Taille|Avatar historique|Stockage privé|api.cjs|Node|Fonction réelle|Développé et testé|Local
B10|Réseau|Avatar historique|Stockage privé|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
B11|Échec SQL|Avatar historique|Stockage privé|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
B12|Ancienne photo|Avatar historique|Stockage privé|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
B13|Initiales|Avatar historique|Stockage privé|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
B14|Isolation des objets|Avatar historique|Stockage privé|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
B15|Métadonnées|Avatar historique|Stockage privé|api.cjs|Node|Fonction réelle|Développé et testé|Local
B16|Logo distinct|Avatar historique|Stockage privé|Diff ciblé|Git|Périmètre|Conforme|Sans essai financier
C01|Adresse actuelle|Consultation|Parcours Auth|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
C02|Absence|Consultation|Parcours Auth|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
C03|Vérifiée|Consultation|Parcours Auth|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
C04|Non vérifiée|Consultation|Parcours Auth|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
C05|Format|Consultation|Parcours Auth|api.cjs|Node|Fonction réelle|Développé et testé|Local
C06|Adresse utilisée|Consultation|Parcours Auth|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
C07|Réauthentification|Consultation|Parcours Auth|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
C08|Demande|Consultation|Parcours Auth|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
C09|Confirmation|Consultation|Parcours Auth|Inventaire|Auth|Dépendance|Bloqué|Voir AUTH.md
C10|Expiration|Consultation|Parcours Auth|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
C11|Incomplète|Consultation|Parcours Auth|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
C12|Renvoi|Consultation|Parcours Auth|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
C13|Synchronisation|Consultation|Parcours Auth|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
C14|Ancien accès|Consultation|Parcours Auth|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
C15|Confidentialité|Consultation|Parcours Auth|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
C16|État en attente|Consultation|Parcours Auth|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
D01|Numéro ivoirien|Consultation|Validation et OTP|api.cjs|Node|Fonction réelle|Développé et testé|Local
D02|Numéro invalide|Consultation|Validation et OTP|api.cjs|Node|Fonction réelle|Développé et testé|Local
D03|Indicatif|Consultation|Validation et OTP|api.cjs|Node|Fonction réelle|Développé et testé|Local
D04|International|Consultation|Validation et OTP|api.cjs|Node|Fonction réelle|Développé et testé|Local
D05|Absence|Consultation|Validation et OTP|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
D06|Doublon|Consultation|Validation et OTP|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
D07|Demande|Consultation|Validation et OTP|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
D08|OTP accepté|Consultation|Validation et OTP|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
D09|OTP incorrect|Consultation|Validation et OTP|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
D10|OTP expiré|Consultation|Validation et OTP|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
D11|Renvoi|Consultation|Validation et OTP|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
D12|Limite|Consultation|Validation et OTP|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
D13|Service fermé|Consultation|Validation et OTP|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
D14|Synchronisation|Consultation|Validation et OTP|Inventaire|Auth|Dépendance|Bloqué|Voir AUTH.md
D15|WhatsApp distinct|Consultation|Validation et OTP|Diff ciblé|Git|Périmètre|Conforme|Sans essai financier
D16|Mobile Money distinct|Consultation|Validation et OTP|Diff ciblé|Git|Périmètre|Conforme|Sans essai financier
E01|Mot de passe actuel|Indisponible|Changement Auth|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
E02|Incorrect|Indisponible|Changement Auth|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
E03|Critères insuffisants|Indisponible|Changement Auth|api.cjs|Node|Fonction réelle|Développé et testé|Local
E04|Conformité|Indisponible|Changement Auth|api.cjs|Node|Fonction réelle|Développé et testé|Local
E05|Confirmation|Indisponible|Changement Auth|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
E06|Réutilisation|Indisponible|Changement Auth|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
E07|Sans mot de passe|Indisponible|Changement Auth|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
E08|Succès|Indisponible|Changement Auth|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
E09|Échec|Indisponible|Changement Auth|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
E10|Autres sessions|Indisponible|Changement Auth|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
E11|Session conservée|Indisponible|Changement Auth|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
E12|Récupération|Indisponible|Changement Auth|Inventaire|Auth|Dépendance|Bloqué|Voir AUTH.md
E13|Journaux|Indisponible|Changement Auth|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
F01|Pas de 2FA Organizer|MFA Back Office|Aucun changement|Diff|Dépôt|Périmètre|Reporté volontairement|MFA existant inchangé
F02|Pas de migration|MFA Back Office|Aucun changement|Diff|Dépôt|Périmètre|Reporté volontairement|MFA existant inchangé
F03|Mécanismes existants|MFA Back Office|Aucun changement|Diff|Dépôt|Périmètre|Reporté volontairement|MFA existant inchangé
F04|Back Office|MFA Back Office|Aucun changement|Diff|Dépôt|Périmètre|Reporté volontairement|MFA existant inchangé
F05|Report documenté|MFA Back Office|Aucun changement|Diff|Dépôt|Périmètre|Reporté volontairement|MFA existant inchangé
G01|Session courante|Déconnexion simple|Projection privée|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
G02|Lecture|Déconnexion simple|Projection privée|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
G03|Métadonnées|Déconnexion simple|Projection privée|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
G04|Données absentes|Déconnexion simple|Projection privée|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
G05|Révocation individuelle|Déconnexion simple|Projection privée|Inventaire|Auth|Dépendance|Bloqué|Voir AUTH.md
G06|Révocation groupée|Déconnexion simple|Projection privée|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
G07|Confirmation|Déconnexion simple|Projection privée|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
G08|Échec|Déconnexion simple|Projection privée|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
G09|Reconnexion|Déconnexion simple|Projection privée|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
G10|Refresh révoqué|Déconnexion simple|Projection privée|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
G11|Expiration JWT|Déconnexion simple|Projection privée|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
G12|Autre compte|Déconnexion simple|Projection privée|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
G13|Absence de jetons|Déconnexion simple|Projection privée|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
H01|Quatre éléments|Libellés indisponibles|Présentation|Vue 20 et diff|Chromium et dépôt|Présentation|Interface uniquement|Aucun export
H02|Visuel|Libellés indisponibles|Présentation|Vue 20 et diff|Chromium et dépôt|Présentation|Interface uniquement|Aucun export
H03|Actions futures|Libellés indisponibles|Présentation|Vue 20 et diff|Chromium et dépôt|Présentation|Interface uniquement|Aucun export
H04|Aucun faux export|Libellés indisponibles|Présentation|Vue 20 et diff|Chromium et dépôt|Présentation|Interface uniquement|Aucun export
H05|Aucun faux envoi|Libellés indisponibles|Présentation|Vue 20 et diff|Chromium et dépôt|Présentation|Interface uniquement|Aucun export
H06|Pas de nouvelle API|Libellés indisponibles|Présentation|Vue 20 et diff|Chromium et dépôt|Présentation|Interface uniquement|Aucun export
H07|Pas de table|Libellés indisponibles|Présentation|Vue 20 et diff|Chromium et dépôt|Présentation|Interface uniquement|Aucun export
H08|Pas de migration|Libellés indisponibles|Présentation|Vue 20 et diff|Chromium et dépôt|Présentation|Interface uniquement|Aucun export
H09|Liens|Libellés indisponibles|Présentation|Vue 20 et diff|Chromium et dépôt|Présentation|Interface uniquement|Aucun export
H10|Préservation|Libellés indisponibles|Présentation|Vue 20 et diff|Chromium et dépôt|Présentation|Interface uniquement|Aucun export
I01|Compte éligible|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I02|Agent|Fermeture indisponible|Diagnostic et laboratoire|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
I03|Événement actif|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I04|Billets|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I05|Solde non régularisé|Fermeture indisponible|Diagnostic et laboratoire|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
I06|Solde inconnu|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I07|Reversement|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I08|Litige|Fermeture indisponible|Diagnostic et laboratoire|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
I09|Propriétaire|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I10|Motifs|Fermeture indisponible|Diagnostic et laboratoire|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
I11|Identité|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I12|Saisie incorrecte|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I13|SUPPRIMER|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I14|Annulation|Fermeture indisponible|Diagnostic et laboratoire|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
I15|Double demande|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I16|Concurrence|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I17|Nouvelle obligation|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I18|Révocation|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I19|Suppression Auth|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I20|Photo|Fermeture indisponible|Diagnostic et laboratoire|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
I21|Affectations|Fermeture indisponible|Diagnostic et laboratoire|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
I22|Billets conservés|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I23|Transactions conservées|Fermeture indisponible|Diagnostic et laboratoire|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
I24|Organisation conservée|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I25|Échec partiel|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I26|Reprise|Fermeture indisponible|Diagnostic et laboratoire|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
I27|Autre compte|Fermeture indisponible|Diagnostic et laboratoire|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
I28|Verrou serveur|Fermeture indisponible|Diagnostic et laboratoire|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
J01|Inchangé|Lecture seule|Brouillon et révision|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
J02|Valide|Lecture seule|Brouillon et révision|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
J03|Invalide|Lecture seule|Brouillon et révision|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
J04|Annulation|Lecture seule|Brouillon et révision|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
J05|Double clic|Lecture seule|Brouillon et révision|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
J06|Succès|Lecture seule|Brouillon et révision|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
J07|Échec|Lecture seule|Brouillon et révision|browser.cjs|Chromium|Composants|Simulé localement|Sans connexion réelle
J08|Navigation|Lecture seule|Brouillon et révision|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
J09|Rechargement|Lecture seule|Brouillon et révision|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
J10|Reconnexion|Lecture seule|Brouillon et révision|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
J11|Concurrence|Lecture seule|Brouillon et révision|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
K01|Anonyme|Contrôles ORG04|Isolation par acteur|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
K02|Agent|Contrôles ORG04|Isolation par acteur|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
K03|Propriétaire|Contrôles ORG04|Isolation par acteur|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
K04|Administrateur|Contrôles ORG04|Isolation par acteur|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
K05|Suspension|Contrôles ORG04|Isolation par acteur|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
K06|Autre compte|Contrôles ORG04|Isolation par acteur|local.cjs et removal.cjs|GoTrue et PostgreSQL locaux|Intégration synthétique|Développé et testé|Dépendances métier réduites
K07|API directe|Contrôles ORG04|Isolation par acteur|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
K08|Rôle|Contrôles ORG04|Isolation par acteur|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
K09|Permissions|Contrôles ORG04|Isolation par acteur|Adaptateurs de test|Node|Services fictifs|Simulé localement|Sans service hébergé
K10|Storage|Contrôles ORG04|Isolation par acteur|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
K11|Cache|Contrôles ORG04|Isolation par acteur|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
K12|Journaux|Contrôles ORG04|Isolation par acteur|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
K13|ORG04|Contrôles ORG04|Isolation par acteur|Lecture du code|Dépôt|Statique|Non vérifié|Parcours intégré à qualifier
K14|Reversements|Contrôles ORG04|Isolation par acteur|gel.txt et catalogue|PostgreSQL local et Test|Droits et triggers|Conforme|Aucun paiement
K15|GeniusPay|Contrôles ORG04|Isolation par acteur|Diff ciblé|Git|Périmètre|Conforme|Sans essai financier
K16|ORG07|Contrôles ORG04|Isolation par acteur|Diff ciblé|Git|Périmètre|Conforme|Sans essai financier
S1|Profil privé|Absent|Migration 1|Tables, ACL, bucket|Principal|Catalogue|Conforme|Photo non chargée
S2|Sessions|Absent|Migration 2|Empreintes et deux refus|Principal|SQL|Conforme|Pas de session réelle
S3|Gel financier|Actif|Contrôle aux trois étapes|Droits et triggers|Principal|Catalogue|Conforme|Aucune opération financière
S4|Previews|PR 8|Lecture de cinq routes|HTTP 200|Vercel|Sans connexion|Accessible|Parcours privés non vérifiés
