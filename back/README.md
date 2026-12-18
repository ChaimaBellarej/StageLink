# StageLink – Backend

Le backend utilise Laravel 12 et MySQL. Il gère les comptes, les offres, les candidatures et les messages. Par exemple, quand un étudiant postule, Laravel vérifie sa demande et enregistre la candidature dans la base de données.

## Première installation

Il faut PHP 8.2 ou plus récent avec l’extension `pdo_mysql`, Composer et MySQL.

1. Démarrer MySQL et créer une base vide appelée `stagelink_backend`, par exemple avec phpMyAdmin.
2. Depuis la racine du projet, installer les dépendances et créer le fichier de configuration.

```sh
cd back
composer install
php -r "file_exists('.env') || copy('.env.example', '.env');"
php artisan key:generate
```

3. Ouvrir le fichier `.env` dans le dossier `back`. Renseigner le nom d’utilisateur MySQL dans `DB_USERNAME` et le mot de passe dans `DB_PASSWORD`. Vérifier que `DB_DATABASE` correspond au nom de la base créée.
4. Dans le même terminal, créer les tables et rendre les fichiers publics accessibles.

```sh
php artisan migrate
php artisan storage:link
```

## Lancer le serveur

Dans le dossier `back`, lancer cette commande à chaque démarrage.

```sh
php artisan serve --host=127.0.0.1 --port=8000
```

Laisser ce terminal ouvert et passer au [frontend](../front/README.md).

Les adresses de l’API sont définies dans [routes/api.php](routes/api.php). Les [contrôleurs](app/Http/Controllers/) traitent les demandes et les [modèles](app/Models/) permettent de lire et d’enregistrer les données.
