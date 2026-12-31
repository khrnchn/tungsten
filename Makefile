BLOOD ?= $(or $(wildcard $(CURDIR)/.tools/blood),blood)
export FILAMENT_DATA ?= $(CURDIR)/.build/panel.json
.PHONY: build run check typecheck lint test
build:
	mkdir -p .build
	cd filament && $(BLOOD) build -o ../.build/tungsten
run: build
	.build/tungsten
check:
	$(MAKE) -j 3 typecheck lint test
typecheck:
	cd filament && $(BLOOD) check
lint:
	cd filament && $(BLOOD) lint
test:
	cd filament && $(BLOOD) test
