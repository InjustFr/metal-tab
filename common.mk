DC = docker compose
NO_TTY = $(if $(CI),-T)
EXEC = $(DC) exec $(NO_TTY)
RUN = $(DC) run $(NO_TTY) --rm
PHP = $(EXEC) php
CONSOLE = $(PHP) php bin/console

TAG ?= $(shell git describe --tags --exact-match --match 'v*' 2>/dev/null || git rev-parse --short=7 HEAD)
RELEASE_TAG ?= v$(shell date -u +%Y.%m.%d.%H%M)
PLATFORM ?= linux/amd64
REMOTE_DOCKER ?= sudo -n docker
SMOKE_URL ?=
-include .deploy.env
DEPLOY_FILES ?= deploy/compose.yaml deploy/.env.dist deploy/README.md

UP_SERVICES ?= php database node oidc
CI_SERVICES ?= php database oidc
PHPUNIT = php bin/phpunit
PHPUNIT_ARGS ?=
CRAP_MAX ?= 10
COVERAGE = var/coverage
CRAP_REPORT = $(COVERAGE)/crap4j.xml

E2E_ASSETS_DIR ?= build-e2e
E2E_SERVICES ?= php-e2e
E2E_ENV ?=
E2E_RESET ?=
E2E_CONSOLE = $(EXEC) $(E2E_ENV) php-e2e php bin/console
PLAYWRIGHT_ARGS ?=
export E2E_ASSETS_DIR

OUTPUT_SYNC = $(if $(filter output-sync,$(.FEATURES)),--output-sync=target)
BUILD = docker buildx build --platform $(PLATFORM) --target prod -t $(IMAGE):$(TAG) -t $(IMAGE):latest
NEEDS_DEPLOY_TARGET = @test -n "$(DEPLOY_HOST)" -a -n "$(DEPLOY_DIR)" || { echo "Set DEPLOY_HOST and DEPLOY_DIR (e.g. in .deploy.env)"; exit 1; }

.PHONY: rules up down build install assets assets-e2e db db-test migration test crap test-unit test-functional test-js deptrac phpstan cs cs-fix audit audit-php audit-js e2e e2e-run qa ci ci-up ci-deps ci-node ci-assets ci-lint ci-build ci-checks ci-e2e image push release deploy deploy-files

up: ## Start the dev stack (URLs at the top of the Makefile)
	$(DC) up -d --wait $(UP_SERVICES)

down:
	$(DC) down

build:
	$(DC) build

install:
	$(PHP) composer install
	$(RUN) --no-deps node npm install
	$(RUN) --no-deps node npm install --prefix e2e

assets:
	$(RUN) --no-deps node npm run build

assets-e2e:
	$(RUN) --no-deps -e ASSETS_DIR=$(E2E_ASSETS_DIR) node npm run build

db: ## Create and migrate the dev database
	$(CONSOLE) doctrine:database:create --if-not-exists
	$(CONSOLE) doctrine:migrations:migrate --no-interaction --allow-no-migration

db-test: ## Create and migrate the test database
	$(CONSOLE) doctrine:database:create --if-not-exists --env=test
	$(CONSOLE) doctrine:migrations:migrate --no-interaction --allow-no-migration --env=test

migration: ## Generate a migration from mapping changes
	$(CONSOLE) doctrine:migrations:diff --no-interaction

test: db-test ## PHPUnit (unit + functional)
	$(PHP) $(PHPUNIT) $(PHPUNIT_ARGS)

crap: PHPUNIT = php -d pcov.enabled=1 bin/phpunit
crap: PHPUNIT_ARGS = --coverage-crap4j $(CRAP_REPORT) --coverage-xml $(COVERAGE)/coverage-xml --log-junit $(COVERAGE)/junit.xml --exclude-group timing
crap: test ## PHPUnit with coverage, fails when a src method has a CRAP score above CRAP_MAX
	$(PHP) php bin/crap $(CRAP_REPORT) $(CRAP_MAX)

test-unit:
	$(PHP) php bin/phpunit --testsuite unit

test-functional: db-test
	$(PHP) php bin/phpunit --testsuite functional

test-js: ## Vitest (pure JS modules)
	$(RUN) --no-deps node npx vitest run

deptrac: ## Check onion layer dependencies
	$(PHP) vendor/bin/deptrac analyse --no-progress

rules: ## House rules (rules.json holds the exceptions)
	python3 bin/rules.py

cs: ## Coding standard check
	$(EXEC) php vendor/bin/php-cs-fixer fix --dry-run --diff

cs-fix: ## Apply the coding standard
	$(EXEC) php vendor/bin/php-cs-fixer fix

phpstan: ## Static analysis (level in phpstan.dist.neon)
	$(PHP) vendor/bin/phpstan analyse --no-progress --memory-limit=1G

audit: audit-php audit-js ## Known vulnerabilities in the locked dependencies

audit-php:
	$(PHP) composer audit

audit-js:
	$(RUN) --no-deps node npm audit --omit=dev --audit-level=low

e2e: assets-e2e ## Playwright against a dedicated APP_ENV=test container
	$(MAKE) e2e-run

e2e-run: ## Playwright against already built assets (E2E_ASSETS_DIR, default build-e2e)
	$(DC) --profile e2e up -d --wait $(E2E_SERVICES)
	$(EXEC) php-e2e php bin/console cache:clear --env=test
	$(E2E_RESET)
	$(E2E_CONSOLE) doctrine:database:drop --force --if-exists --env=test
	$(E2E_CONSOLE) doctrine:database:create --env=test
	$(E2E_CONSOLE) doctrine:migrations:migrate --no-interaction --allow-no-migration --env=test
	$(DC) --profile e2e run $(NO_TTY) --rm playwright sh -c "npm ci --no-audit --no-fund && ./node_modules/.bin/playwright test $(PLAYWRIGHT_ARGS)"

qa: ## Full local gate: the checks and e2e at the same time (their databases differ)
	$(MAKE) -j6 $(OUTPUT_SYNC) ci-checks e2e

ci: ci-build ## Full suite from a fresh checkout
	$(MAKE) -j4 $(OUTPUT_SYNC) ci-checks
	$(MAKE) ci-e2e

ci-up:
	$(DC) up -d --wait $(CI_SERVICES)

ci-deps: ## Install PHP and JS dependencies without starting the stack (node_modules links packages of vendor)
	$(RUN) --no-deps php composer install --no-interaction --no-progress
	$(MAKE) ci-node

ci-node: ## Install JS dependencies, unless the CI cache restored them
	test -d node_modules || $(RUN) --no-deps node npm ci --no-audit --no-fund
	test -d e2e/node_modules || $(RUN) --no-deps node npm ci --no-audit --no-fund --prefix e2e

ci-lint: ## One PHP linter from a fresh checkout, without the database (LINT=phpstan)
	$(RUN) --no-deps php composer install --no-interaction --no-progress
	$(if $(filter phpstan,$(LINT)),$(RUN) --no-deps php php bin/console cache:warmup --env=test)
	$(MAKE) $(LINT) EXEC='$(RUN) --no-deps'

ci-assets: ## Build the production assets, unless the CI cache restored them (outside CI, public/build may be old: always built)
	$(if $(CI),test -d public/build || )$(MAKE) assets

ci-build: ci-up ## Install PHP and JS dependencies and build the production assets (node_modules and the assets kept when the CI cache restored them)
	$(PHP) composer install --no-interaction --no-progress
	$(MAKE) ci-node ci-assets

ci-e2e: ## Playwright on the production build (PLAYWRIGHT_ARGS to pick projects or a shard)
	$(MAKE) e2e-run E2E_ASSETS_DIR=build

ci-checks: rules $(CHECKS)

image: ## Build the production image locally (IMAGE, TAG, PLATFORM)
	$(BUILD) --load .

push: qa ## Run the full suite, then build and push the production image by hand (CI does it for every v* tag; run docker login first)
	$(BUILD) --push .

release: ## Tag origin/main as RELEASE_TAG (vYYYY.MM.DD.HHMM) and push it: CI builds and publishes IMAGE:<tag> (the suite ran on the PR), then make deploy
	git fetch origin main
	@test "$$(git rev-parse HEAD)" = "$$(git rev-parse origin/main)" || { echo "Check out an up-to-date main first"; exit 1; }
	git tag $(RELEASE_TAG)
	git push origin $(RELEASE_TAG)

deploy-files: ## Copy DEPLOY_FILES (compose, env template, README) to DEPLOY_HOST:DEPLOY_DIR
	$(NEEDS_DEPLOY_TARGET)
	ssh $(DEPLOY_HOST) 'mkdir -p $(DEPLOY_DIR)'
	scp $(DEPLOY_FILES) $(DEPLOY_HOST):$(DEPLOY_DIR)/

deploy: ## Run IMAGE:TAG (published by CI for a v* tag; TAG defaults to the one on HEAD) on DEPLOY_HOST: set TAG in its .env, pull, restart
	$(NEEDS_DEPLOY_TARGET)
	@curl -sf -o /dev/null https://hub.docker.com/v2/repositories/$(patsubst docker.io/%,%,$(IMAGE))/tags/$(TAG) || { echo "$(IMAGE):$(TAG) is not published: the tag CI run builds and publishes it (still running, or failed?)"; exit 1; }
	scp deploy/compose.yaml $(DEPLOY_HOST):$(DEPLOY_DIR)/
	ssh $(DEPLOY_HOST) 'set -e; cd $(DEPLOY_DIR); \
		sed -i "s|^IMAGE=.*|IMAGE=$(IMAGE)|; s|^TAG=.*|TAG=$(TAG)|" .env; \
		$(REMOTE_DOCKER) compose pull app; \
		$(REMOTE_DOCKER) compose up -d --remove-orphans'
	@[ -z "$(SMOKE_URL)" ] || sh bin/smoke-prod $(SMOKE_URL)

print-%: ## Print a make variable (CI reads IMAGE with `make -s print-IMAGE`)
	@echo '$($*)'
