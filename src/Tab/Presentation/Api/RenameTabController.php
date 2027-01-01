<?php

declare(strict_types=1);

namespace App\Tab\Presentation\Api;

use App\Tab\Application\RenameTab\RenameTabHandler;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Routing\Requirement\Requirement;
use Symfony\Component\Uid\Ulid;

#[Route('/api/tabs/{id}/name', name: 'api_tab_rename', requirements: ['id' => Requirement::ULID], methods: ['PUT'], format: 'json')]
final class RenameTabController extends AbstractController
{
    public function __invoke(Ulid $id, #[MapRequestPayload] NamePayload $payload, RenameTabHandler $rename): Response
    {
        $rename($id, $payload->name);

        return new Response(status: Response::HTTP_NO_CONTENT);
    }
}
