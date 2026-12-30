<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ResetPasswordNotification extends Notification
{
    use Queueable;

    public function __construct(public string $token)
    {
    }

    public function via($notifiable): array
    {
        return ['mail'];
    }

    public function toMail($notifiable): MailMessage
    {
        // The MANAB-IBO frontend is a hash-routed SPA, so the reset link
        // must target /#/reset-password (the stock broker link would
        // point at a non-existent web route).
        $url = config('app.url') . '/#/reset-password?token='
            . urlencode($this->token) . '&email=' . urlencode($notifiable->email);

        return (new MailMessage)
            ->subject('Reset your MANAB-IBO password')
            ->line('We received a request to reset the password for your account.')
            ->action('Choose a new password', $url)
            ->line('This link is single-use and expires in 60 minutes. If you did not request it, ignore this email.');
    }
}
