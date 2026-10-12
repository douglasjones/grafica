<?php

namespace App\Support\Models;

trait TracksUserAudit
{
    public static function bootTracksUserAudit(): void
    {
        static::creating(function ($model) {
            $userId = auth()->id();

            if (!$model->created_by) {
                $model->created_by = $userId;
            }

            if (!$model->updated_by) {
                $model->updated_by = $userId;
            }
        });

        static::updating(function ($model) {
            $model->updated_by = auth()->id();
        });
    }
}
