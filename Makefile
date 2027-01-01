IMAGE ?= docker.io/injust/metal-tab
DEPLOY_HOST ?= debian@duprat.cloud
DEPLOY_DIR ?= /mnt/metal-tab
SMOKE_URL ?= https://metal-tab.mossyleaf.studio
CHECKS = cs phpstan deptrac audit crap lint-js test-js
E2E_SERVICES = php-e2e oidc
E2E_RESET = $(DC) --profile e2e restart php-e2e && $(DC) --profile e2e up -d --wait php-e2e

lint-js:
	$(RUN) --no-deps node npm run lint

include common.mk

.PHONY: lint-js try smoke-prod

try: ## Static try-it page, without a server (public/build-try)
	$(RUN) --no-deps node npm run build:try

smoke-prod: ## Read-only anonymous checks of SMOKE_URL (health, home page, sign-in redirect, assets); make deploy runs them after each deploy
	sh bin/smoke-prod $(SMOKE_URL)
