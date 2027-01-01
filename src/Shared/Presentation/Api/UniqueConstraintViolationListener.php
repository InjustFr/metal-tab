<?php

declare(strict_types=1);

namespace App\Shared\Presentation\Api;

use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\ExceptionEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Contracts\Translation\TranslatorInterface;

#[AsEventListener(event: KernelEvents::EXCEPTION)]
final readonly class UniqueConstraintViolationListener
{
    public function __construct(private TranslatorInterface $translator)
    {
    }

    public function __invoke(ExceptionEvent $event): void
    {
        if (!$this->isViolation($event->getThrowable())) {
            return;
        }

        $event->setResponse(new ProblemResponse(
            $this->translator->trans('problem.conflict'),
            Response::HTTP_CONFLICT,
            $this->translator->trans('conflict.generic', [], 'exceptions'),
        ));
    }

    private function isViolation(\Throwable $throwable): bool
    {
        for ($cause = $throwable; null !== $cause; $cause = $cause->getPrevious()) {
            if ($cause instanceof UniqueConstraintViolationException) {
                return true;
            }
        }

        return false;
    }
}
