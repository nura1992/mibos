<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProductionBatch extends Model
{
    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = ['id', 'product', 'planned', 'produced', 'status'];

    protected $casts = [
        'planned' => 'integer',
        'produced' => 'integer',
    ];
}
