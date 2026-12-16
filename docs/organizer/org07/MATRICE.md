# Contrôles ORG07

Chaque ligne suit la section 23. Les preuves locales sont dans preuves/ et les scénarios dans tests/org07/. Les simulations ne qualifient pas la production.

Référence | Fonctionnalité | État initial | Action réalisée | Test effectué | Environnement | Niveau de preuve | Résultat | Réserve
---|---|---|---|---|---|---|---|---
A01|Lecture du profil existant.|Nom et logo|Éditeur et contrôles|Transaction annulée|Supabase Test|SQL|Réussi|Sans Auth interactive
A02|Modification du nom.|Nom et logo|Éditeur et contrôles|Transaction annulée|Supabase Test|SQL|Réussi|Sans Auth interactive
A03|Six types d'organisateurs.|Nom et logo|Éditeur et contrôles|unit.cjs|Node|Unitaire|Réussi|Périmètre local
A04|Description valide.|Nom et logo|Éditeur et contrôles|Transaction annulée|Supabase Test|SQL|Réussi|Sans Auth interactive
A05|Description supérieure à 500 caractères.|Nom et logo|Éditeur et contrôles|unit.cjs|Node|Unitaire|Réussi|Périmètre local
A06|Sélection multiple des secteurs.|Nom et logo|Éditeur et contrôles|unit.cjs|Node|Unitaire|Réussi|Périmètre local
A07|Catégorie invalide.|Nom et logo|Éditeur et contrôles|unit.cjs|Node|Unitaire|Réussi|Périmètre local
A08|Persistance après reconnexion.|Nom et logo|Éditeur et contrôles|Non exécuté en conditions réelles|Dépôt|Statique|À vérifier|Recette hébergée requise
A09|Préservation des anciennes organisations.|Nom et logo|Éditeur et contrôles|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
A10|Refus des modifications par un agent.|Nom et logo|Éditeur et contrôles|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
B01|Ajout du logo.|Logo historique|Traitement des visuels|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
B02|Remplacement du logo.|Logo historique|Traitement des visuels|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
B03|Aperçu.|Logo historique|Traitement des visuels|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
B04|Recadrage.|Logo historique|Traitement des visuels|unit.cjs|Node|Unitaire|Réussi|Périmètre local
B05|Compression.|Logo historique|Traitement des visuels|unit.cjs|Node|Unitaire|Réussi|Périmètre local
B06|Ajout de couverture.|Logo historique|Traitement des visuels|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
B07|Remplacement de couverture.|Logo historique|Traitement des visuels|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
B08|Suppression de couverture.|Logo historique|Traitement des visuels|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
B09|Fichier invalide.|Logo historique|Traitement des visuels|unit.cjs|Node|Unitaire|Réussi|Périmètre local
B10|Fichier trop volumineux.|Logo historique|Traitement des visuels|unit.cjs|Node|Unitaire|Réussi|Périmètre local
B11|Erreur réseau.|Logo historique|Traitement des visuels|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
B12|Accès aux fichiers d'une autre organisation.|Logo historique|Traitement des visuels|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
B13|Absence de métadonnées GPS exposées.|Logo historique|Traitement des visuels|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
C01|Abidjan.|Score partiel|Ville et score|unit.cjs|Node|Unitaire|Réussi|Périmètre local
C02|Grand-Bassam.|Score partiel|Ville et score|unit.cjs|Node|Unitaire|Réussi|Périmètre local
C03|Assinie.|Score partiel|Ville et score|unit.cjs|Node|Unitaire|Réussi|Périmètre local
C04|Ville invalide.|Score partiel|Ville et score|unit.cjs|Node|Unitaire|Réussi|Périmètre local
C05|Pays non modifiable.|Score partiel|Ville et score|browser.cjs|Chromium|Composants|Simulé|Données fictives
C06|Score à 0 %, 20 %, 40 %, 60 %, 80 % et 100 %.|Score partiel|Ville et score|unit.cjs|Node|Unitaire|Réussi|Périmètre local
C07|Redirection vers les informations manquantes.|Score partiel|Ville et score|browser.cjs|Chromium|Composants|Simulé|Données fictives
C08|Recalcul après modification.|Score partiel|Ville et score|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
C09|Indépendance entre complétude et vérification.|Score partiel|Ville et score|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
D01|Les six champs.|Site seul|Liens normalisés|unit.cjs|Node|Unitaire|Réussi|Périmètre local
D02|URL valide.|Site seul|Liens normalisés|unit.cjs|Node|Unitaire|Réussi|Périmètre local
D03|URL invalide.|Site seul|Liens normalisés|unit.cjs|Node|Unitaire|Réussi|Périmètre local
D04|Domaine incorrect.|Site seul|Liens normalisés|unit.cjs|Node|Unitaire|Réussi|Périmètre local
D05|Protocole dangereux.|Site seul|Liens normalisés|unit.cjs|Node|Unitaire|Réussi|Périmètre local
D06|Numéro WhatsApp invalide.|Site seul|Liens normalisés|unit.cjs|Node|Unitaire|Réussi|Périmètre local
D07|Suppression d'un lien.|Site seul|Liens normalisés|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
D08|Persistance.|Site seul|Liens normalisés|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
D09|Affichage public des liens autorisés.|Site seul|Liens normalisés|browser.cjs|Chromium|Composants|Simulé|Données fictives
D10|Absence de données personnelles privées exposées.|Site seul|Liens normalisés|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
D11|Compatibilité des anciennes routes Présence en ligne.|Site seul|Liens normalisés|Même route /settings|Dépôt|Statique|Partiel|Ancienne navigation sans URL spécifique
E01|Les six types d'organisateurs.|Aucun dossier|Machine à états|unit.cjs|Node|Unitaire|Réussi|Périmètre local
E02|Les justificatifs associés.|Aucun dossier|Machine à états|unit.cjs|Node|Unitaire|Réussi|Périmètre local
E03|Fichier manquant.|Aucun dossier|Machine à états|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
E04|Fichier non conforme.|Aucun dossier|Machine à états|unit.cjs|Node|Unitaire|Réussi|Périmètre local
E05|Soumission.|Aucun dossier|Machine à états|Transaction annulée|Supabase Test|SQL|Réussi|Sans Auth interactive
E06|Double soumission.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E07|Demande déjà active.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E08|Validation.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E09|Demande de complément.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E10|Nouvelle soumission.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E11|Refus motivé.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E12|Attribution du badge.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E13|Retrait du badge.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E14|Modification du nom.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E15|Modification du type.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E16|Modification de l'identité légale.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E17|Suspension atomique du badge.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E18|Nouvelle validation.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E19|Préservation de l'historique.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
E20|Refus des transitions interdites.|Aucun dossier|Machine à états|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
F01|Authentification administrative.|Approbation commerciale|Revue MFA|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
F02|MFA applicable.|Approbation commerciale|Revue MFA|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
F03|Liste des dossiers.|Approbation commerciale|Revue MFA|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
F04|Recherche.|Approbation commerciale|Revue MFA|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
F05|Filtres.|Approbation commerciale|Revue MFA|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
F06|Pagination.|Approbation commerciale|Revue MFA|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
F07|Consultation autorisée des justificatifs.|Approbation commerciale|Revue MFA|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
F08|Consultation non autorisée.|Approbation commerciale|Revue MFA|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
F09|Expiration des URL signées.|Approbation commerciale|Revue MFA|Durée demandée de 45 s testée|Dépôt|Statique|À vérifier|Expiration effective à vérifier
F10|Journalisation des consultations.|Approbation commerciale|Revue MFA|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
F11|Journalisation des décisions.|Approbation commerciale|Revue MFA|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
F12|Refus sans motif.|Approbation commerciale|Revue MFA|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
F13|Demande de complément sans description.|Approbation commerciale|Revue MFA|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
F14|Double validation.|Approbation commerciale|Revue MFA|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
F15|Décisions concurrentes.|Approbation commerciale|Revue MFA|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
F16|Retrait du badge.|Approbation commerciale|Revue MFA|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
F17|Absence de modification financière.|Approbation commerciale|Revue MFA|Diff et projection SQL|Dépôt|Statique|Conforme au diff|Sans essai fournisseur
G01|Organisation existante.|Page de présentation|Projection restreinte|Transaction annulée|Supabase Test|SQL|Réussi|Sans Auth interactive
G02|Organisation inexistante.|Page de présentation|Projection restreinte|404 sur identifiant mal formé|Preview|Statique|Partiel|UUID absent à tester
G03|Organisation suspendue.|Page de présentation|Projection restreinte|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
G04|Profil vérifié.|Page de présentation|Projection restreinte|browser.cjs|Chromium|Composants|Simulé|Données fictives
G05|Profil non vérifié.|Page de présentation|Projection restreinte|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
G06|Profil incomplet.|Page de présentation|Projection restreinte|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
G07|Logo absent.|Page de présentation|Projection restreinte|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
G08|Couverture absente.|Page de présentation|Projection restreinte|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
G09|Liens non renseignés.|Page de présentation|Projection restreinte|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
G10|Événements publiés à venir.|Page de présentation|Projection restreinte|browser.cjs|Chromium|Composants|Simulé|Données fictives
G11|Événements terminés.|Page de présentation|Projection restreinte|unit.cjs|Node|Unitaire|Réussi|Périmètre local
G12|Événements annulés.|Page de présentation|Projection restreinte|unit.cjs|Node|Unitaire|Réussi|Périmètre local
G13|Brouillons.|Page de présentation|Projection restreinte|unit.cjs|Node|Unitaire|Réussi|Périmètre local
G14|Événements à lieu secret.|Page de présentation|Projection restreinte|Diff et projection SQL|Dépôt|Statique|Conforme au diff|Sans essai fournisseur
G15|Absence de justificatifs publics.|Page de présentation|Projection restreinte|Transaction annulée|Supabase Test|SQL|Réussi|Sans Auth interactive
G16|Absence d'informations financières.|Page de présentation|Projection restreinte|Diff et projection SQL|Dépôt|Statique|Conforme au diff|Sans essai fournisseur
G17|Retrait du badge après modification sensible.|Page de présentation|Projection restreinte|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
H01|Présentation visuelle conforme.|Options indisponibles|Aperçu désactivé|browser.cjs|Chromium|Composants|Simulé|Données fictives
H02|Cinq catégories de notifications.|Options indisponibles|Aperçu désactivé|browser.cjs|Chromium|Composants|Simulé|Données fictives
H03|Trois paramètres régionaux.|Options indisponibles|Aperçu désactivé|browser.cjs|Chromium|Composants|Simulé|Données fictives
H04|Deux options de visibilité.|Options indisponibles|Aperçu désactivé|browser.cjs|Chromium|Composants|Simulé|Données fictives
H05|Conservation des fonctionnalités existantes.|Options indisponibles|Aperçu désactivé|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
H06|Désactivation claire des nouvelles options non opérationnelles.|Options indisponibles|Aperçu désactivé|browser.cjs|Chromium|Composants|Simulé|Données fictives
H07|Absence de fausse confirmation d'enregistrement.|Options indisponibles|Aperçu désactivé|browser.cjs|Chromium|Composants|Simulé|Données fictives
H08|Absence de nouvelle table.|Options indisponibles|Aperçu désactivé|Diff et projection SQL|Dépôt|Statique|Conforme au diff|Sans essai fournisseur
H09|Absence de nouvelle migration dédiée.|Options indisponibles|Aperçu désactivé|Diff et projection SQL|Dépôt|Statique|Conforme au diff|Sans essai fournisseur
H10|Absence de nouvelle API.|Options indisponibles|Aperçu désactivé|Diff et projection SQL|Dépôt|Statique|Conforme au diff|Sans essai fournisseur
H11|Absence de nouveau moteur de notifications.|Options indisponibles|Aperçu désactivé|Diff et projection SQL|Dépôt|Statique|Conforme au diff|Sans essai fournisseur
H12|Absence de modification des règles de visibilité existantes.|Options indisponibles|Aperçu désactivé|Diff et projection SQL|Dépôt|Statique|Conforme au diff|Sans essai fournisseur
I01|Formulaire inchangé.|Éditeur minimal|Version et brouillon|browser.cjs|Chromium|Composants|Simulé|Données fictives
I02|Modification valide.|Éditeur minimal|Version et brouillon|browser.cjs|Chromium|Composants|Simulé|Données fictives
I03|Modification invalide.|Éditeur minimal|Version et brouillon|browser.cjs|Chromium|Composants|Simulé|Données fictives
I04|Annulation.|Éditeur minimal|Version et brouillon|browser.cjs|Chromium|Composants|Simulé|Données fictives
I05|Double clic.|Éditeur minimal|Version et brouillon|browser.cjs|Chromium|Composants|Simulé|Données fictives
I06|Réponse serveur réussie.|Éditeur minimal|Version et brouillon|browser.cjs|Chromium|Composants|Simulé|Données fictives
I07|Réponse serveur échouée.|Éditeur minimal|Version et brouillon|browser.cjs|Chromium|Composants|Simulé|Données fictives
I08|Navigation sans enregistrement.|Éditeur minimal|Version et brouillon|browser.cjs|Chromium|Composants|Simulé|Données fictives
I09|Rechargement.|Éditeur minimal|Version et brouillon|browser.cjs|Chromium|Composants|Simulé|Données fictives
I10|Reconnexion.|Éditeur minimal|Version et brouillon|Non exécuté en conditions réelles|Dépôt|Statique|À vérifier|Recette hébergée requise
I11|Modification concurrente.|Éditeur minimal|Version et brouillon|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
J01|Utilisateur anonyme.|Socle ORG04|Contrôles d’accès|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
J02|Agent.|Socle ORG04|Contrôles d’accès|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
J03|Propriétaire.|Socle ORG04|Contrôles d’accès|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
J04|Administrateur habilité.|Socle ORG04|Contrôles d’accès|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
J05|Administrateur non habilité.|Socle ORG04|Contrôles d’accès|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
J06|Organisation suspendue.|Socle ORG04|Contrôles d’accès|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
J07|Autre organisation.|Socle ORG04|Contrôles d’accès|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
J08|Accès direct aux API.|Socle ORG04|Contrôles d’accès|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
J09|Tentative de modification du badge.|Socle ORG04|Contrôles d’accès|db.cjs|PostgreSQL jetable|Transaction|Réussi|Schéma métier minimal
J10|Accès direct au stockage privé.|Socle ORG04|Contrôles d’accès|Non exécuté en conditions réelles|Dépôt|Statique|À vérifier|Recette hébergée requise
J11|Fuite de données via les API.|Socle ORG04|Contrôles d’accès|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
J12|Fuite de données via le cache.|Socle ORG04|Contrôles d’accès|api.cjs|Node|Adaptateurs simulés|Simulé|Sans session ni objet distant
J13|Maintien des protections ORG04.|Socle ORG04|Contrôles d’accès|Inspection du code|Dépôt|Statique|Partiel|Essai intégré restant
J14|Maintien du gel des reversements.|Socle ORG04|Contrôles d’accès|gel.txt et catalogue SQL|PostgreSQL et Test|Droits et triggers|Réussi|Aucune opération réelle
J15|Maintien du gel GeniusPay.|Socle ORG04|Contrôles d’accès|Diff et projection SQL|Dépôt|Statique|Conforme au diff|Sans essai fournisseur
