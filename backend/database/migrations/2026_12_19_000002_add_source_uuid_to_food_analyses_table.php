<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('food_analyses', function (Blueprint $table) {
            $table->uuid('source_uuid')->nullable()->unique();
        });
    }

    public function down(): void
    {
        Schema::table('food_analyses', function (Blueprint $table) {
            $table->dropUnique(['source_uuid']);
            $table->dropColumn('source_uuid');
        });
    }
};
