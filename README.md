# HelloWork Network Finder — Mobile

Extension Chromium Manifest V3 conçue pour être testée dans Vivaldi sur Android. La compatibilité et le chargement d'extensions dans la version Android installée de Vivaldi doivent d'abord être vérifiés sur l'appareil.

Le script de contenu et l'extracteur d'entreprise sont partagés avec la version ordinateur pour cette première base. Les sélecteurs d'entreprise doivent être vérifiés sur des offres réelles ouvertes dans Vivaldi Android.

Depuis la racine du dépôt, exécuter `npm run build:extensions`. Après vérification que Vivaldi Android permet le chargement manuel, transférer ce dossier sur le téléphone et charger le dossier de l'extension.

La commande copie dans ce dossier le noyau commun, le script de contenu et `Connections.csv`. Ce fichier contient des données personnelles et n'est pas inclus dans ce dépôt. Après clonage, place ton export LinkedIn localement dans ce dossier sous le nom `Connections.csv` pour utiliser l'extension. Il est ignoré par Git. La version mobile utilise une feuille de style adaptée aux petits écrans.
