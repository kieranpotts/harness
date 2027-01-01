#!/usr/bin/env bash

#
# Banner, summary, and usage output for the installer.
#
# `run/install` defines `src_dir`, `pi_extensions_dir`, and `repo_root`.
# `run/inc/fn/extensions.sh` provides `discover_extensions`.
# shellcheck disable=SC2154

# print_banner - Print a heavy-ruled banner box around a single-line label.
#
# Models the STARTING / FINISHED banners in the bootstrap project's
# `run/inc/fn/steps.sh`. The inner width (78) matches those banners.
#
# Arguments:
#   $1 - Color escape sequence to render the box in (eg. ${BLUE}).
#   $2 - Label text (rendered as-is, typically uppercase).
#
print_banner() {
  local color="$1"
  local label="$2"

  # Inner width between the box corners, matching the bootstrap banners.
  local width=78
  local rule
  rule=$(printf '━%.0s' $(seq 1 "${width}"))

  # Reserve one leading space and pad the rest of the line after the label.
  local pad=$(( width - 1 - ${#label} ))
  (( pad < 0 )) && pad=0

  printf '%b┏%s┓\n' "${color}" "${rule}"
  printf '┃ %s%*s┃\n' "${label}" "${pad}" ''
  printf '┗%s┛%b\n' "${rule}" "${RESET}"
}

# print_header - Print the installer's title banner.
#
print_header() {
  echo ""
  print_banner "${BLUE}" "PI EXTENSIONS INSTALLER"
  echo ""
}

# print_summary - Report successful and failed installations.
#
# Arguments:
#   $1 - Count of successfully installed extensions.
#   $2 - Count of failed extensions.
#
print_summary() {
  local success_count="$1"
  local fail_count="$2"

  print_success "Installed: ${success_count} extension(s)."
  if [[ "${fail_count}" -gt 0 ]]; then
    print_error "Failed: ${fail_count} extension(s)."
  fi
}

# show_usage - Print usage information and the list of available extensions.
#
show_usage() {
  echo "Usage: make install [ARGS=...]"
  echo ""
  echo "Install Pi extensions to ~/.pi/agent/extensions/."
  echo ""
  echo "Values for ARGS:"
  echo "  (omitted)           Install all extensions."
  echo "  extension-name      Install specific extension(s)."
  echo "  -h, --help          Show this help message."
  echo "  -l, --list          List available extensions."
  echo ""
  echo "Examples:"
  echo '  make install                                # Install all extensions.'
  echo '  make install ARGS=pickling-penguins         # Install one extension.'
  echo '  make install ARGS="command-gate tool-gate"  # Install both gates.'
  echo '  make install ARGS=--list                    # List extensions.'
}

# post_install_instructions - Print next steps and documentation pointers.
#
post_install_instructions() {
  echo ""
  print_banner "${GREEN}" "INSTALLATION COMPLETE"
  echo ""
  printf '%b%bNext steps:%b\n' "${BOLD}" "${BLUE}" "${RESET}"
  echo ""
  echo "1. Start or restart Pi:"
  printf '   %b%s%b\n' "${GREEN}" "pi" "${RESET}"
  echo "2. In Pi, reload extensions:"
  printf '   %b%s%b\n' "${GREEN}" "/reload" "${RESET}"
  echo "3. Try an extension:"
  if [[ -f "${pi_extensions_dir}/pickling-penguins/index.ts" ]]; then
    printf '   %b%s%b   (just give Pi a prompt and watch the status line)\n' "${GREEN}" "pickling-penguins" "${RESET}"
  fi
  printf '   %b%s%b\n' "${GREEN}" "${repo_root}/README.md" "${RESET}"
  local ext
  while IFS= read -r ext; do
    if [[ -f "${pi_extensions_dir}/${ext}/index.ts" ]]; then
      printf '   %b%s%b\n' "${GREEN}" "${src_dir}/${ext}/README.md" "${RESET}"
    fi
  done < <(discover_extensions)
}
