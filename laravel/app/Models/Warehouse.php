<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Warehouse extends Model
{
    protected $fillable = ['user_id', 'business', 'name', 'branch', 'type', 'bins', 'status'];

    protected $casts = [
        'bins' => 'integer',
    ];
}
