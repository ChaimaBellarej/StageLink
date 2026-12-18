<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('offres', function (Blueprint $table) {
            $table->unsignedInteger('nb_postes')->default(1)->after('type_stage');
            $table->foreignId('secteur_id')->nullable()->after('entreprise_id')->constrained()->nullOnDelete();
            $table->text('remuneration_details')->nullable()->after('remuneration');
        });
    }

    public function down(): void
    {
        Schema::table('offres', function (Blueprint $table) {
            $table->dropConstrainedForeignId('secteur_id');
            $table->dropColumn(['nb_postes', 'remuneration_details']);
        });
    }
};
