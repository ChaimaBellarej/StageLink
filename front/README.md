# StageLink – Frontend

Cette partie du projet contient les pages du site. Elle utilise Angular 21. Par exemple, quand un étudiant ouvre la liste des offres, Angular demande les offres au backend et les affiche à l’écran.

## Lancer le site

Installer Node.js 24 avec npm et démarrer le [backend](../back/README.md). Dans un deuxième terminal, depuis la racine du projet, taper ces commandes.

```sh
cd front
npm ci
npm start
```

Ouvrir [http://localhost:4200](http://localhost:4200) dans le navigateur. Pour les prochains lancements, il suffit de taper `npm start` dans le dossier `front`.

## Où trouver le code ?

- [pages](src/app/pages/) contient les écrans, comme la connexion et la liste des offres.
- [components](src/app/components/) regroupe les éléments utilisés dans plusieurs pages.
- [services](src/app/services/) contient les échanges avec le backend.

Si le site s’ouvre mais que les offres ne se chargent pas, vérifier que Laravel tourne sur le port 8000. C’est le port utilisé dans [proxy.conf.json](proxy.conf.json).
