BLOOD ?= $(or $(wildcard $(CURDIR)/.tools/blood),blood)
export FILAMENT_DATA ?= $(CURDIR)/.build/panel.db
.PHONY: build run check typecheck lint rules test
build:
	mkdir -p .build
	$(BLOOD) build filament.main -o .build/tungsten
run: build
	.build/tungsten
check:
	$(MAKE) -j 4 typecheck lint rules test
typecheck:
	$(BLOOD) check
lint:
	$(BLOOD) lint
test:
	$(BLOOD) test
rules:
	./rules.sh
