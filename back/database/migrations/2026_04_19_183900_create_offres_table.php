<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('offres', function (Blueprint $table) {
            $table->id();
            $table->foreignId('entreprise_id')->constrained('users')->cascadeOnDelete();
            $table->string('titre');
            $table->text('description');
            $table->string('lieu')->nullable();
            $table->string('type_stage')->nullable();
            $table->decimal('remuneration', 10, 2)->nullable();
            $table->date('date_limite')->nullable();
            $table->string('statut')->default('publiee');
            $table->timestamps();

            $table->index(['entreprise_id', 'statut']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('offres');
    }
};
