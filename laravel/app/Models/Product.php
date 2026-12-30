<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    protected $keyType = 'string';

    public $incrementing = false;

    protected $fillable = [
        'id', 'business', 'branch', 'name', 'sku', 'category', 'brand', 'unit',
        'cost', 'price', 'stock', 'reorder', 'batch', 'expiry', 'supplier', 'status',
        'variants', 'price_levels', 'discount_limit',
    ];

    protected $casts = [
        'cost' => 'float',
        'price' => 'float',
        'stock' => 'integer',
        'reorder' => 'integer',
        'expiry' => 'date',
        'variants' => 'array',
        'price_levels' => 'array',
        'discount_limit' => 'float',
    ];

    public static function deriveStatus(int $stock, int $reorder): string
    {
        if ($stock <= 0) {
            return 'out_of_stock';
        }

        return $stock <= $reorder ? 'low_stock' : 'active';
    }
}
