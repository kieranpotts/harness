#
# Task runner for this project's development lifecycle. Each target wraps a
# same-named script in `run/`.
#
# See: docs > development > tools.
#

.PHONY: install lint fix typecheck test drift check format help

help:
	@echo "Available targets:"
	@echo "  install    - Install Pi extensions from src/extensions/ into ~/.pi/agent/extensions/"
	@echo "  lint       - Lint all JavaScript and TypeScript sources with ESLint"
	@echo "  fix        - Auto-fix lint problems with ESLint, then report anything that remains"
	@echo "  typecheck  - Type-check all TypeScript sources with tsc, without emitting output"
	@echo "  test       - Run the test suite with the Node.js built-in test runner"
	@echo "  drift      - Check that the installed version of Pi matches the pinned version"
	@echo "  check      - Run all checks: lint, type-check, tests, then drift, in sequence"
	@echo "  format     - Format the Markdown files"
	@echo "  help       - Show this help message"

install:
	./run/install

lint:
	./run/lint

fix:
	./run/fix

typecheck:
	./run/typecheck

test:
	./run/test

drift:
	./run/drift

check:
	./run/check

format:
	./run/format
