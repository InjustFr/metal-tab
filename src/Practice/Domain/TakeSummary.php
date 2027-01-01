<?php

declare(strict_types=1);

namespace App\Practice\Domain;

final class TakeSummary
{
    private const string UNSURE = 'unsure';

    /**
     * @param list<NoteMark>  $marks
     * @param list<ExtraNote> $extras
     *
     * @return array<string, int|float|null>
     */
    public static function of(array $marks, array $extras): array
    {
        $counts = array_fill_keys([...array_column(Mark::cases(), 'value'), self::UNSURE], 0);
        foreach ($marks as $mark) {
            ++$counts[$mark->unsure ? self::UNSURE : $mark->mark->value];
        }
        $judged = \count($marks) - $counts[self::UNSURE];

        return [...$counts, 'extra' => \count($extras), 'share' => 0 === $judged ? null : $counts[Mark::Right->value] / $judged];
    }
}
