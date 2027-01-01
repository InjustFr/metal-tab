<?php

declare(strict_types=1);

namespace App\Tab\Presentation\Api;

use App\Tab\Application\CorrectTab\CorrectTabHandler;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Routing\Requirement\Requirement;
use Symfony\Component\Uid\Ulid;

#[Route('/api/tabs/{id}', name: 'api_tab_correct', requirements: ['id' => Requirement::ULID], methods: ['PUT'], format: 'json')]
final class CorrectTabController extends AbstractController
{
    public function __invoke(Ulid $id, #[MapRequestPayload] TabPayload $payload, CorrectTabHandler $correct): Response
    {
        $correct($id, $payload->tuning(), $payload->notes());

        return new Response(status: Response::HTTP_NO_CONTENT);
    }
}
