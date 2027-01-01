<?php

declare(strict_types=1);

namespace App\Tests\Unit\Tab\Domain;

use App\Identity\Domain\Email;
use App\Identity\Domain\User;
use App\Shared\Domain\Exception\DomainException;
use App\Tab\Domain\Exception\BendOutOfRange;
use App\Tab\Domain\Exception\ConfidenceOutOfRange;
use App\Tab\Domain\Exception\FretOutOfRange;
use App\Tab\Domain\Exception\NotesOverlap;
use App\Tab\Domain\Exception\NoteWithoutDuration;
use App\Tab\Domain\Exception\PitchOutOfRange;
use App\Tab\Domain\Exception\StringCountOutOfRange;
use App\Tab\Domain\Exception\TabNameRequired;
use App\Tab\Domain\Exception\TabNameTooLong;
use App\Tab\Domain\Exception\UnknownString;
use App\Tab\Domain\Note;
use App\Tab\Domain\Tab;
use App\Tab\Domain\Tuning;
use App\Tests\Support\DomainExceptions;
use App\Tests\Support\TestMoment;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\TestCase;

final class TabTest extends TestCase
{
    private const array STANDARD = [64, 59, 55, 50, 45, 40];

    public function testNotesAreOrderedByStart(): void
    {
        $tab = self::tab([self::note(start: 2, end: 3), self::note(start: 0, end: 1)]);

        self::assertSame([0.0, 2.0], array_column($tab->notes(), 'start'));
        self::assertSame(2, $tab->noteCount());
    }

    /** @param list<int> $pitches */
    #[TestWith([[64, 59, 55, 50, 45]])]
    #[TestWith([[64, 59, 55, 50, 45, 40, 35, 30, 25]])]
    public function testATuningHasSixToEightStrings(array $pitches): void
    {
        DomainExceptions::assertThrown(new StringCountOutOfRange(6, 8), static fn () => new Tuning($pitches));
    }

    #[TestWith([-1])]
    #[TestWith([128])]
    public function testATuningHoldsMidiPitches(int $pitch): void
    {
        DomainExceptions::assertThrown(new PitchOutOfRange(127), static fn () => new Tuning([64, 59, 55, 50, 45, $pitch]));
    }

    public function testEightStringsAreAccepted(): void
    {
        self::assertTrue(new Tuning([64, 59, 55, 50, 45, 40, 35, 30])->hasString(8));
    }

    /** @param array<string, int|float> $change */
    #[DataProvider('refusedNotes')]
    public function testAnImpossibleNoteIsRefused(DomainException $refusal, array $change): void
    {
        DomainExceptions::assertThrown($refusal, static fn () => self::note(...$change));
    }

    /** @return iterable<string, array{DomainException, array<string, int|float>}> */
    public static function refusedNotes(): iterable
    {
        yield 'before the recording' => [new NoteWithoutDuration(), ['start' => -0.1]];
        yield 'no duration' => [new NoteWithoutDuration(), ['start' => 1, 'end' => 1]];
        yield 'negative fret' => [new FretOutOfRange(24), ['fret' => -1]];
        yield 'past the neck' => [new FretOutOfRange(24), ['fret' => 25]];
        yield 'negative bend' => [new BendOutOfRange(), ['bend' => -0.5]];
        yield 'negative confidence' => [new ConfidenceOutOfRange(), ['confidence' => -0.1]];
        yield 'confidence above one' => [new ConfidenceOutOfRange(), ['confidence' => 1.1]];
    }

    #[TestWith([0])]
    #[TestWith([7])]
    public function testANoteIsOnAStringOfTheTuning(int $string): void
    {
        DomainExceptions::assertThrown(new UnknownString($string), static fn () => self::tab([self::note(string: $string)]));
    }

    public function testTwoNotesOfOneStringNeverOverlap(): void
    {
        DomainExceptions::assertThrown(new NotesOverlap(6), static fn () => self::tab([self::note(start: 0.9, end: 2), self::note(start: 0, end: 1)]));
    }

    public function testNotesThatTouchOrShareATimeOnOtherStringsAreKept(): void
    {
        $tab = self::tab([self::note(start: 0, end: 1), self::note(start: 1, end: 2), self::note(start: 0, end: 2, string: 5)]);

        self::assertSame(3, $tab->noteCount());
    }

    public function testACorrectionReplacesTuningAndNotes(): void
    {
        $tab = self::tab([self::note()]);

        $tab->correct(new Tuning([64, 59, 55, 50, 45, 38]), [self::note(fret: 7), self::note(start: 1, end: 2)], TestMoment::get());

        self::assertSame([64, 59, 55, 50, 45, 38], $tab->tuning()->pitches);
        self::assertSame([7, 0], array_column($tab->notes(), 'fret'));
    }

    public function testARefusedCorrectionChangesNothing(): void
    {
        $tab = self::tab([self::note()]);

        DomainExceptions::assertThrown(new UnknownString(8), static fn () => $tab->correct(new Tuning([64, 59, 55, 50, 45, 38]), [self::note(string: 8)], TestMoment::get()));

        self::assertSame(self::STANDARD, $tab->tuning()->pitches);
    }

    public function testATabHasAShortName(): void
    {
        $tab = self::tab([], '  Riff  ');
        self::assertSame('Riff', $tab->name());

        DomainExceptions::assertThrown(new TabNameRequired(), static fn () => $tab->rename('  '));
        DomainExceptions::assertThrown(new TabNameTooLong(120), static fn () => $tab->rename(str_repeat('é', 121)));
        $tab->rename(str_repeat('é', 120));
        self::assertSame(120, mb_strlen($tab->name()));
    }

    /** @param list<Note> $notes */
    private static function tab(array $notes, string $name = 'Riff'): Tab
    {
        return new Tab(User::join('account', Email::of('fern@example.com'), TestMoment::get()), $name, new Tuning(self::STANDARD), $notes, TestMoment::get());
    }

    private static function note(float $start = 0, float $end = 1, int $string = 6, int $fret = 0, float $bend = 0, float $confidence = 1): Note
    {
        return new Note($start, $end, $string, $fret, false, $bend, $confidence);
    }
}
