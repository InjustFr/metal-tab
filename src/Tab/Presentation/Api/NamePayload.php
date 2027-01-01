<?php

declare(strict_types=1);

namespace App\Tab\Presentation\Api;

final readonly class NamePayload
{
    public function __construct(public string $name = '')
    {
    }
}
