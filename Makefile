#
# Run `make` to list targets. Development targets call the corresponding
# scripts in `run/`. See docs/development/tools.md.
#

# Pass space-separated arguments without interpreting shell syntax or globs.
export ARGS ?=

.PHONY: install lint lint-shell lint-editorconfig fix typecheck test drift check format version help

help:
	@echo "Pass options or names with ARGS, eg. make install ARGS=--list"
	@echo "Available targets:"
	@echo "  install           - Install Pi extensions from src/extensions/ into ~/.pi/agent/extensions/"
	@echo "  lint              - Lint all JavaScript and TypeScript sources with ESLint"
	@echo "  lint-shell        - Lint the shell scripts in run/ with ShellCheck"
	@echo "  lint-editorconfig - Check files against .editorconfig"
	@echo "  fix               - Auto-fix lint problems with ESLint, then report anything that remains"
	@echo "  typecheck         - Type-check all TypeScript sources with tsc, without emitting output"
	@echo "  test              - Run the test suite with the Node.js built-in test runner"
	@echo "  drift             - Check that the installed version of Pi matches the pinned version"
	@echo "  check             - Run lint, lint-shell, type-check, tests, then drift, in sequence"
	@echo "  format            - Format the Markdown files"
	@echo "  version           - Tag a new version and update the changelog"
	@echo "  help              - Show this help message"

install:
	@set -f; ./run/install $$ARGS

lint:
	@set -f; ./run/lint $$ARGS

lint-shell:
	@set -f; ./run/lint-shell $$ARGS

lint-editorconfig:
	@set -f; ./run/lint-editorconfig $$ARGS

fix:
	@set -f; ./run/fix $$ARGS

typecheck:
	@set -f; ./run/typecheck $$ARGS

test:
	@set -f; ./run/test $$ARGS

drift:
	./run/drift

check:
	./run/check

format:
	@set -f; ./run/format $$ARGS

version:
	./run/version
