<?php

declare(strict_types=1);

namespace App\Tab\Presentation\Web;

use App\Shared\Presentation\Web\VuePage;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/tabs', name: 'tabs', methods: ['GET'])]
final class MyTabsController
{
    public function __invoke(VuePage $page): Response
    {
        return $page->render('MyTabs', 'tabs');
    }
}
