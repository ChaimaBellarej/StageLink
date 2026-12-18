<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Competence;
use App\Models\Experience;
use App\Models\Formation;
use App\Models\Project;
use App\Models\Langue;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class NewStudentsSeeder extends Seeder
{
    public function run(): void
    {
        $students = [
            [
                'name' => 'Yasmine Ben Amar',
                'email' => 'yasmine.benamar@stagelink.tn',
                'university' => 'INSAT',
                'field_of_study' => 'Génie Logiciel',
                'level' => '4ème année',
                'city' => 'Tunis',
                'phone' => '+216 22 333 444',
                'bio' => 'Passionnée par le développement Fullstack et les architectures microservices. Toujours à la recherche de nouveaux défis techniques.',
                'skills' => [
                    ['nom' => 'Angular', 'niveau' => 90],
                    ['nom' => 'Laravel', 'niveau' => 85],
                    ['nom' => 'TypeScript', 'niveau' => 80],
                    ['nom' => 'Docker', 'niveau' => 70],
                ],
                'experiences' => [
                    [
                        'titre' => 'Stagiaire Développeur Web',
                        'entreprise' => 'Vermeg',
                        'description' => 'Développement de modules front-end avec Angular et intégration d\'API REST.',
                        'date_debut' => '2023-06-01',
                        'date_fin' => '2023-08-31',
                    ]
                ],
                'formations' => [
                    [
                        'diplome' => 'Cycle Ingénieur en Génie Logiciel',
                        'etablissement' => 'INSAT',
                        'date_debut' => '2020-09-15',
                        'date_fin' => null,
                    ]
                ],
                'projects' => [
                    [
                        'titre' => 'StageLink Platform',
                        'description' => 'Plateforme de mise en relation étudiants/entreprises.',
                        'lien' => 'https://github.com/yasmine/stagelink',
                    ]
                ],
                'langues' => [
                    ['langue' => 'Français', 'niveau' => 'C2'],
                    ['langue' => 'Anglais', 'niveau' => 'C1'],
                ]
            ],
            [
                'name' => 'Mehdi Trabelsi',
                'email' => 'mehdi.trabelsi@stagelink.tn',
                'university' => 'ESPRIT',
                'field_of_study' => 'Data Science',
                'level' => '5ème année',
                'city' => 'Ariana',
                'phone' => '+216 55 666 777',
                'bio' => 'Futur ingénieur spécialisé en Intelligence Artificielle et Machine Learning. Expert en analyse de données et visualisation.',
                'skills' => [
                    ['nom' => 'Python', 'niveau' => 95],
                    ['nom' => 'TensorFlow', 'niveau' => 80],
                    ['nom' => 'SQL', 'niveau' => 85],
                    ['nom' => 'Tableau', 'niveau' => 75],
                ],
                'experiences' => [
                    [
                        'titre' => 'Data Analyst Intern',
                        'entreprise' => 'Instadeep',
                        'description' => 'Analyse de datasets complexes et création de modèles prédictifs.',
                        'date_debut' => '2023-07-01',
                        'date_fin' => '2023-09-30',
                    ]
                ],
                'formations' => [
                    [
                        'diplome' => 'Ingénierie en Informatique',
                        'etablissement' => 'ESPRIT',
                        'date_debut' => '2019-09-01',
                        'date_fin' => null,
                    ]
                ],
                'projects' => [
                    [
                        'titre' => 'Fraud Detection System',
                        'description' => 'Système de détection de fraude bancaire utilisant Random Forest.',
                        'lien' => 'https://github.com/mehdi/fraud-detection',
                    ]
                ],
                'langues' => [
                    ['langue' => 'Français', 'niveau' => 'B2'],
                    ['langue' => 'Anglais', 'niveau' => 'C2'],
                ]
            ],
            [
                'name' => 'Sarah Jridi',
                'email' => 'sarah.jridi@stagelink.tn',
                'university' => 'ENIT',
                'field_of_study' => 'Cloud Computing',
                'level' => '3ème année',
                'city' => 'Sousse',
                'phone' => '+216 99 888 777',
                'bio' => 'Passionnée par les infrastructures Cloud et l\'automatisation DevOps. Certifiée AWS Cloud Practitioner.',
                'skills' => [
                    ['nom' => 'AWS', 'niveau' => 85],
                    ['nom' => 'Kubernetes', 'niveau' => 75],
                    ['nom' => 'Terraform', 'niveau' => 80],
                    ['nom' => 'Linux', 'niveau' => 90],
                ],
                'experiences' => [
                    [
                        'titre' => 'Cloud Engineer Trainee',
                        'entreprise' => 'Orange Business Services',
                        'description' => 'Migration d\'applications vers le Cloud AWS et mise en place de pipelines CI/CD.',
                        'date_debut' => '2024-01-01',
                        'date_fin' => '2024-04-30',
                    ]
                ],
                'formations' => [
                    [
                        'diplome' => 'Génie Télécom',
                        'etablissement' => 'ENIT',
                        'date_debut' => '2021-09-15',
                        'date_fin' => null,
                    ]
                ],
                'projects' => [
                    [
                        'titre' => 'Auto-scaling Infra',
                        'description' => 'Infrastructure auto-scalable sur AWS avec Terraform.',
                        'lien' => 'https://github.com/sarah/aws-infra',
                    ]
                ],
                'langues' => [
                    ['langue' => 'Français', 'niveau' => 'C1'],
                    ['langue' => 'Anglais', 'niveau' => 'B2'],
                    ['langue' => 'Allemand', 'niveau' => 'A2'],
                ]
            ]
        ];

        foreach ($students as $s) {
            // Delete existing user with same email to avoid duplicates if re-run
            User::where('email', $s['email'])->delete();

            $user = User::create([
                'name' => $s['name'],
                'email' => $s['email'],
                'password' => Hash::make('password123'),
                'role' => 'etudiant',
                'university' => $s['university'],
                'field_of_study' => $s['field_of_study'],
                'level' => $s['level'],
                'city' => $s['city'],
                'phone' => $s['phone'],
                'bio' => $s['bio'],
                'is_active' => true,
            ]);

            foreach ($s['skills'] as $skill) {
                Competence::create([
                    'user_id' => $user->id,
                    'nom' => $skill['nom'],
                    'niveau' => $skill['niveau'],
                ]);
            }

            foreach ($s['experiences'] as $exp) {
                Experience::create(array_merge($exp, ['user_id' => $user->id]));
            }

            foreach ($s['formations'] as $form) {
                Formation::create(array_merge($form, ['user_id' => $user->id]));
            }

            foreach ($s['projects'] as $proj) {
                Project::create(array_merge($proj, ['user_id' => $user->id]));
            }

            foreach ($s['langues'] as $lang) {
                Langue::create(array_merge($lang, ['user_id' => $user->id]));
            }
        }
    }
}
