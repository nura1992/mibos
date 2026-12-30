<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Customer extends Model
{
    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id', 'business', 'branch', 'name', 'phone', 'group', 'points', 'debt', 'purchases', 'status',
    ];

    protected $casts = [
        'points' => 'integer',
        'debt' => 'float',
        'purchases' => 'integer',
    ];
}
