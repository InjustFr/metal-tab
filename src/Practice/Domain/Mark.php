<?php

declare(strict_types=1);

namespace App\Practice\Domain;

enum Mark: string
{
    case Right = 'right';
    case Early = 'early';
    case Late = 'late';
    case Wrong = 'wrong';
    case Missed = 'missed';
}
