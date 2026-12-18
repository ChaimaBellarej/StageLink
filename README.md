# StageLink

[Voir la démo de StageLink](https://chaimabellarej.github.io/StageLink/)

La démo permet de découvrir l’interface. Pour créer un compte, postuler ou envoyer des messages, il faut lancer le projet en local avec Laravel et MySQL.

StageLink est une application web qui aide les étudiants à trouver un stage. Un étudiant peut chercher une offre, envoyer son CV et suivre sa candidature. L’entreprise peut consulter les profils et discuter avec les candidats par message.

L’administrateur gère les comptes, les offres et les signalements.

## Comment lancer le projet ?

Il faut ouvrir deux terminaux dans le dossier du projet.

1. Dans le premier, [lancer le backend Laravel](back/README.md) pour connecter l’application à MySQL.
2. Dans le deuxième, [lancer le frontend Angular](front/README.md) pour afficher le site.

Une fois les deux serveurs lancés, ouvrir `http://localhost:4200` et créer un compte étudiant ou entreprise.

Pour tester le parcours complet, on peut publier une offre avec un compte entreprise, puis se connecter avec un compte étudiant pour postuler. La candidature apparaît ensuite dans l’espace de l’entreprise.
