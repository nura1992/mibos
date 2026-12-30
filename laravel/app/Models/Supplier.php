<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Supplier extends Model
{
    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id', 'name', 'contact', 'phone', 'category', 'orders', 'balance', 'status',
    ];

    protected $casts = [
        'orders' => 'integer',
        'balance' => 'float',
    ];
}
