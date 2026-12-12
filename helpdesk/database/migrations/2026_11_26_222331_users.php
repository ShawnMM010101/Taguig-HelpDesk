<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('userss', function(Blueprint $table){
            $table->id();
            $table->string('fname');
            $table->string('lname');
            $table->string('mname');
            $table->string('baranggay');
            $table->string('category');
            $table->date('date_filled');
            $table->timestamps();
            $table->longText('file_path')->charset('binary'); //4gb storage file path pwede pang pinaypie.com
            $table->string('email');
            $table->integer('contact');
            $table->string('password');
            $table->longText('description')->charset('binary');
        });
    }
    public function down(): void
    {
        Schema::dropIfExists('userss');
    }
};
