# Stockage

org07-brand est public en lecture par URL. Les images JPEG, PNG et WebP de 5 Mio au plus sont décodées, recadrées, réencodées en WebP sans reprise des métadonnées et écrites sur un chemin aléatoire par organisation. Plafonds de 24 millions de pixels et 8192 pixels par côté. Compression préalable des gros fichiers pour le transport. Aucun écrasement. Suppression ciblée de la version remplacée après succès, compensation sur échec SQL certain. Une panne réseau ambiguë nécessite un inventaire avant toute suppression. Les anciennes images avatars ne sont pas supprimées.

org07-proof est privé. Les politiques Storage existantes visent uniquement avatars et events. Le serveur vérifie la propriété ou l’habilitation administrative et demande un lien signé pour 45 secondes. Le contrôle des empreintes limite les essais aux spécimens PDF, JPEG et PNG. Cette mesure ne remplace pas une analyse antimalware pour une ouverture réelle.
