<?php

declare(strict_types=1);

namespace App\Tests\Unit\Practice\Domain;

use App\Identity\Domain\Email;
use App\Identity\Domain\User;
use App\Practice\Domain\Exception\NoteMarkedTwice;
use App\Practice\Domain\Exception\SpeedOutOfRange;
use App\Practice\Domain\Exception\UnknownNote;
use App\Practice\Domain\ExtraNote;
use App\Practice\Domain\Mark;
use App\Practice\Domain\NoteMark;
use App\Practice\Domain\Take;
use App\Practice\Domain\TakeSummary;
use App\Tab\Domain\Note;
use App\Tab\Domain\Tab;
use App\Tab\Domain\Tuning;
use App\Tests\Support\DomainExceptions;
use App\Tests\Support\TestMoment;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\TestCase;

final class TakeTest extends TestCase
{
    public function testItCountsEachMarkAndTheShareOfRightNotesAmongTheSureOnes(): void
    {
        $summary = TakeSummary::of([self::mark(0, Mark::Right), self::mark(1, Mark::Late), self::mark(2, Mark::Wrong, unsure: true)], [new ExtraNote(1.5, 40, 0.9)]);

        self::assertSame(['right' => 1, 'early' => 0, 'late' => 1, 'wrong' => 0, 'missed' => 0, 'unsure' => 1, 'extra' => 1, 'share' => 0.5], $summary);
    }

    public function testThereIsNoShareWhenNothingIsSure(): void
    {
        self::assertNull(TakeSummary::of([self::mark(0, Mark::Missed, unsure: true)], [])['share']);
    }

    #[TestWith([-1])]
    #[TestWith([3])]
    public function testAMarkIsAboutANoteOfTheTab(int $note): void
    {
        DomainExceptions::assertThrown(new UnknownNote($note), static fn () => self::take([self::mark($note, Mark::Right)]));
    }

    public function testANoteHasOneMark(): void
    {
        DomainExceptions::assertThrown(new NoteMarkedTwice(1), static fn () => self::take([self::mark(1, Mark::Right), self::mark(1, Mark::Late)]));
    }

    #[TestWith([0.0])]
    #[TestWith([2.1])]
    public function testTheSpeedIsPlayable(float $speed): void
    {
        DomainExceptions::assertThrown(new SpeedOutOfRange(2), static fn () => self::take([], speed: $speed));
    }

    /** @param list<NoteMark> $marks */
    private static function take(array $marks, float $speed = 1): Take
    {
        $user = User::join('account', Email::of('fern@example.com'), TestMoment::get());
        $notes = array_map(static fn (int $start): Note => new Note($start, $start + 1, 6, 0, false, 0, 1), [0, 1, 2]);

        return new Take($user, new Tab($user, 'Riff', new Tuning([64, 59, 55, 50, 45, 40]), $notes, TestMoment::get()), TestMoment::get(), $speed, 0.1, $marks, []);
    }

    private static function mark(int $note, Mark $mark, bool $unsure = false): NoteMark
    {
        return new NoteMark($note, $mark, $unsure, 12.5, 40, 6, 0.9);
    }
}
