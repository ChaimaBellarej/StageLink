<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('university')->nullable()->after('profile_photo_path');
            $table->string('level')->nullable()->after('university');
            $table->string('field_of_study')->nullable()->after('level');
            $table->string('city')->nullable()->after('field_of_study');
            $table->string('phone')->nullable()->after('city');
            $table->text('bio')->nullable()->after('phone');
            $table->string('portfolio_url')->nullable()->after('bio');
            $table->json('skills')->nullable()->after('portfolio_url');
            $table->string('cv_path')->nullable()->after('skills');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'university',
                'level',
                'field_of_study',
                'city',
                'phone',
                'bio',
                'portfolio_url',
                'skills',
                'cv_path',
            ]);
        });
    }
};
