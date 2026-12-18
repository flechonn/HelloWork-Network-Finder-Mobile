# HelloWork Network Finder — Mobile

Extension Chromium Manifest V3 conçue pour retrouver les contacts LinkedIn correspondants aux entreprises d'offres HelloWork et Welcome to the Jungle. Elle est conçue pour être testée dans Vivaldi sur Android ; la compatibilité et le chargement d'extensions dans la version Android installée doivent d'abord être vérifiés sur l'appareil.

Le script de contenu et l'extracteur d'entreprise sont partagés avec la version ordinateur pour cette première base. Les sélecteurs d'entreprise doivent être vérifiés sur des offres réelles des deux sites ouvertes dans Vivaldi Android.

Depuis la racine du dépôt, exécuter `npm run build:extensions`. Après vérification que Vivaldi Android permet le chargement manuel, transférer ce dossier sur le téléphone et charger le dossier de l'extension.

La commande copie dans ce dossier le noyau commun, le script de contenu et `Connections.csv`. Ce fichier contient des données personnelles et n'est pas inclus dans ce dépôt. Après clonage, place ton export LinkedIn localement dans ce dossier sous le nom `Connections.csv` pour utiliser l'extension ; si le fichier est absent, l'extension affiche une alerte. Il est ignoré par Git. Pour lancer les tests de ce dépôt, exécuter `npm test` (Node.js requis, aucune dépendance externe).

La commande `npm run build:extensions` appartient à l'arborescence de développement complète, à sa racine où se trouve `scripts/build-extensions.js` ; elle n'est pas disponible dans ce dépôt Mobile autonome. Elle copie dans ce dossier le noyau commun, le script de contenu et `Connections.csv`. Après vérification que Vivaldi Android permet le chargement manuel, transférer ce dossier sur le téléphone et charger le dossier de l'extension. La version mobile utilise une feuille de style adaptée aux petits écrans.

`Connections.csv` contient des données personnelles et n'est pas inclus dans ce dépôt. Après clonage, place ton export LinkedIn localement dans ce dossier sous le nom `Connections.csv` pour utiliser l'extension. Il est ignoré par Git. Les tests utilisent des données fictives et ne nécessitent pas ce fichier.
