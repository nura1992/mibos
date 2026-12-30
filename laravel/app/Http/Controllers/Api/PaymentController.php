<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use Illuminate\Http\JsonResponse;

class PaymentController extends Controller
{
    public function transactions(): JsonResponse
    {
        return response()->json([
            'data' => Payment::orderByDesc('date')->orderByDesc('created_at')->get(),
            'providers' => $this->providersWithStatus(),
        ]);
    }

    public function providers(): JsonResponse
    {
        // Providers flip to enabled server-side only when a webhook secret
        // is configured (env) AND a verification spec exists in
        // PaymentWebhookController. The UI must never claim otherwise.
        return response()->json(['data' => $this->providersWithStatus()]);
    }

    private function providersWithStatus(): array
    {
        $secrets = config('manab.providerSecrets', []);

        return collect(config('manab.providers', []))->map(function ($provider) use ($secrets) {
            $enabled = in_array($provider['id'], PaymentWebhookController::SPEC_PROVIDERS, true)
                && ! empty($secrets[$provider['id']] ?? null);

            return array_merge($provider, [
                'enabled' => $enabled,
                'note' => $enabled ? 'Webhook verification active' : $provider['note'],
            ]);
        })->values()->all();
    }
}
