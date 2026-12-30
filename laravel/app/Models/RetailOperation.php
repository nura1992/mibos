<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RetailOperation extends Model
{
    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id', 'business', 'branch', 'module', 'kind', 'reference', 'title',
        'status', 'occurred_on', 'amount', 'quantity', 'product_id',
        'customer_id', 'supplier_id', 'sale_id', 'details', 'requires_approval',
        'created_by', 'approved_by', 'approved_at',
    ];

    protected $casts = [
        'occurred_on' => 'date',
        'amount' => 'float',
        'quantity' => 'integer',
        'details' => 'array',
        'requires_approval' => 'boolean',
        'approved_at' => 'datetime',
    ];
}
