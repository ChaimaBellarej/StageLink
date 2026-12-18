<?php

namespace Database\Seeders;

use App\Models\NotificationType;
use Illuminate\Database\Seeder;

class NotificationTypeSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $types = [
            [
                'name' => 'message',
                'label' => 'Nouveau message',
                'icon' => 'envelope',
                'color' => '#3b82f6' // Blue
            ],
            [
                'name' => 'candidature_recue',
                'label' => 'Nouvelle candidature',
                'icon' => 'file-alt',
                'color' => '#8b5cf6' // Purple
            ],
            [
                'name' => 'candidature_acceptee',
                'label' => 'Candidature acceptée',
                'icon' => 'check-circle',
                'color' => '#10b981' // Green
            ],
            [
                'name' => 'candidature_refusee',
                'label' => 'Candidature refusée',
                'icon' => 'times-circle',
                'color' => '#ef4444' // Red
            ],
            [
                'name' => 'entretien_prevu',
                'label' => 'Entretien planifié',
                'icon' => 'calendar',
                'color' => '#f59e0b' // Orange
            ],
            [
                'name' => 'admin_broadcast',
                'label' => 'Annonce administrative',
                'icon' => 'bullhorn',
                'color' => '#6366f1' // Indigo
            ],
        ];

        foreach ($types as $type) {
            NotificationType::updateOrCreate(['name' => $type['name']], $type);
        }
    }
}
