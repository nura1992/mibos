<?php

namespace App\Services;

use App\Models\Product;
use App\Models\RetailBatch;
use App\Models\StockMovement;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RetailStock
{
    public static function movement(array $context, Product $product, int $delta, string $reason): StockMovement
    {
        return StockMovement::create([
            'business' => $context['business'],
            'branch' => $context['branch'],
            'product_id' => $product->id,
            'delta' => $delta,
            'reason' => $reason,
            'balance_after' => (int) $product->stock,
        ]);
    }

    public static function change(Product $product, int $delta, string $reason, array $context, bool $adjustBatches = true): Product
    {
        $next = (int) $product->stock + $delta;
        if ($next < 0) {
            throw ValidationException::withMessages(['quantity' => ['This adjustment would make stock negative.']]);
        }

        if ($adjustBatches && $delta !== 0) {
            $hasBatchRecords = RetailBatch::where('business', $context['business'])
                ->where('branch', $context['branch'])->where('product_id', $product->id)->exists();
            // Products created before batch tracking have no batch rows to
            // adjust. Their explicit stock correction remains valid; products
            // with batch records retain the stricter coverage checks.
            if ($delta > 0 || $hasBatchRecords) self::adjustBatches($product, $delta, $reason, $context);
        }

        $product->stock = $next;
        $product->status = Product::deriveStatus($next, (int) $product->reorder);
        $product->save();
        self::movement($context, $product, $delta, $reason);

        return $product;
    }

    public static function receive(Product $product, int $quantity, string $batchNumber, ?string $expiry, string $reason, array $context): RetailBatch
    {
        if ($quantity < 1) {
            throw ValidationException::withMessages(['quantity' => ['Received quantity must be at least one.']]);
        }

        $batch = RetailBatch::where('business', $context['business'])->where('branch', $context['branch'])
            ->where('product_id', $product->id)->where('batch_number', $batchNumber)->first();
        if (! $batch) {
            do {
                $id = 'RB-' . Str::upper(Str::random(10));
            } while (RetailBatch::whereKey($id)->exists());
            $batch = new RetailBatch([
                'id' => $id, 'business' => $context['business'], 'branch' => $context['branch'],
                'product_id' => $product->id, 'batch_number' => $batchNumber,
                'expiry_date' => $expiry, 'quantity' => 0, 'status' => 'active',
            ]);
        }
        $batch->quantity += $quantity;
        $batch->expiry_date = $expiry ?: $batch->expiry_date;
        $batch->status = 'active';
        $batch->save();

        self::change($product, $quantity, $reason, $context, false);
        $product->batch = $batchNumber;
        $product->expiry = $expiry ?: $product->expiry;
        $product->save();

        return $batch;
    }

    public static function consumeBatches(Product $product, int $quantity, string $reason, array $context): void
    {
        $batches = RetailBatch::where('business', $context['business'])->where('branch', $context['branch'])
            ->where('product_id', $product->id)->where('status', 'active')->where('quantity', '>', 0)
            ->orderBy('expiry_date')->get();
        if (! $batches->count()) {
            return;
        }
        $available = $batches->sum('quantity');
        if ($available < $quantity) {
            throw ValidationException::withMessages(['items' => ["Batch quantities for {$product->name} do not cover this sale."]]);
        }
        $remaining = $quantity;
        foreach ($batches as $batch) {
            $taken = min((int) $batch->quantity, $remaining);
            $batch->quantity -= $taken;
            $batch->status = $batch->quantity > 0 ? 'active' : 'depleted';
            $batch->save();
            $remaining -= $taken;
            if ($remaining === 0) {
                break;
            }
        }
    }

    private static function adjustBatches(Product $product, int $delta, string $reason, array $context): void
    {
        if ($delta > 0) {
            $batch = RetailBatch::where('business', $context['business'])->where('branch', $context['branch'])
                ->where('product_id', $product->id)->where('status', 'active')->orderBy('expiry_date')->first();
            if (! $batch) {
                do {
                    $id = 'RB-' . Str::upper(Str::random(10));
                } while (RetailBatch::whereKey($id)->exists());
                $batch = new RetailBatch([
                    'id' => $id, 'business' => $context['business'], 'branch' => $context['branch'],
                    'product_id' => $product->id, 'batch_number' => 'ADJ-' . Str::upper(Str::random(6)),
                    'expiry_date' => null, 'quantity' => 0, 'status' => 'active',
                ]);
            }
            $batch->quantity += $delta;
            $batch->save();
            return;
        }

        $remaining = abs($delta);
        $batches = RetailBatch::where('business', $context['business'])->where('branch', $context['branch'])
            ->where('product_id', $product->id)->where('status', 'active')->where('quantity', '>', 0)
            ->orderBy('expiry_date')->get();
        $available = $batches->sum('quantity');
        if ($available < $remaining) {
            throw ValidationException::withMessages(['quantity' => ['Batch quantities cannot cover this stock reduction. Receive or correct the batch first.']]);
        }
        foreach ($batches as $batch) {
            $taken = min((int) $batch->quantity, $remaining);
            $batch->quantity -= $taken;
            $batch->status = $batch->quantity > 0 ? 'active' : 'depleted';
            $batch->save();
            $remaining -= $taken;
            if ($remaining === 0) {
                break;
            }
        }
    }
}
