#!/usr/bin/env bash

#
# Helpers for discovering, backing up, and installing Pi extensions.
#
# These read the globals defined in `run/install`:
#   src_dir               - Where extension sources live in this repo.
#   pi_extensions_dir     - Where extensions are installed to.
#   roles_src_dir         - Where `role-switcher`'s seed roles live in this repo.
#   pi_roles_dir          - Where roles are discovered from, per user.
#

# Globals above are assigned in `run/install` and sourced before this file.
# shellcheck disable=SC2154

# check_prerequisites - Verify Pi is available and ensure the target dir exists.
#
# Warns (but does not fail) when the `pi` binary is not on PATH. Extensions
# may be staged before Pi itself is installed. Creates the extensions
# directory if it does not already exist.
#
check_prerequisites() {
  if ! command -v pi &> /dev/null; then
    print_warning "Pi coding agent not found in PATH."
    print_info "Install Pi first: npm install -g @earendil-works/pi-coding-agent"
    print_info "Continuing anyway... your extensions will be ready when you install Pi."
  else
    print_success "Pi coding agent found: $(pi --version)."
  fi

  if [[ ! -d "${pi_extensions_dir}" ]]; then
    print_info "Creating extensions directory..."
    mkdir -p "${pi_extensions_dir}"
    print_success "Created ${pi_extensions_dir}."
  else
    print_success "Extensions directory exists."
  fi
}

# discover_extensions - Print the name of each available extension, one per line.
#
# An extension is any directory in `src_dir` that has an `index.ts` entry point.
# Other directories are ignored. Names are printed in alphabetical order.
#
discover_extensions() {
  local entry_point

  for entry_point in "${src_dir}"/*/index.ts; do
    # Guard against the glob staying literal when there are no matches.
    [[ -f "${entry_point}" ]] || continue
    basename "$(dirname "${entry_point}")"
  done
}

# extension_exists - Test whether an extension with the given name exists.
#
# Compares against the discovered names, rather than testing for the path, so
# that a name such as `../foo` is never accepted.
#
# Arguments:
#   $1 - Extension name to test.
#
# Returns:
#   0 if the extension exists, 1 otherwise.
#
extension_exists() {
  local name="$1"
  local ext

  while IFS= read -r ext; do
    [[ "${ext}" == "${name}" ]] && return 0
  done < <(discover_extensions)
  return 1
}

# describe_extension - Print an extension's one-line description.
#
# The description is the first paragraph of the doc comment (`/** ... */`) that
# opens the extension's `index.ts`, joined into one line. Prints nothing if the
# file does not start with a doc comment.
#
# Arguments:
#   $1 - Extension name.
#
describe_extension() {
  local ext_name="$1"

  awk '
    NR == 1 && !/^\/\*\*/ { exit }
    {
      is_last = /\*\//
      sub(/\*\/.*$/, "")
      sub(/^[[:space:]]*\/?\*+/, "")
      gsub(/^[[:space:]]+|[[:space:]]+$/, "")
      if ($0 != "") summary = summary (summary == "" ? "" : " ") $0
      if (is_last || ($0 == "" && summary != "")) exit
    }
    END { if (summary != "") print summary }
  ' "${src_dir}/${ext_name}/index.ts"
}

# list_extensions - Print the available extensions and descriptions.
#
list_extensions() {
  printf '%b%bAvailable extensions:%b\n' "${BOLD}" "${BLUE}" "${RESET}"

  local ext desc
  while IFS= read -r ext; do
    desc="$(describe_extension "${ext}")"
    printf '  %b%s%b%s\n' "${GREEN}" "${ext}" "${RESET}" "${desc:+ - ${desc}}"
  done < <(discover_extensions)
}

# backup_existing_extension - Back up an installed extension before overwriting.
#
# Arguments:
#   $1 - Extension name.
#
backup_existing_extension() {
  local ext_name="$1"
  local target_dir="${pi_extensions_dir}/${ext_name}"

  if [[ -d "${target_dir}" ]]; then
    local backup_dir
    backup_dir="${target_dir}.backup.$(date +%Y%m%d_%H%M%S)"
    print_warning "Existing extension found, backing up to $(basename "${backup_dir}")."
    cp -R "${target_dir}" "${backup_dir}"
    print_success "Backup created."
  fi
}

# install_extension - Install a single extension from source.
#
# Copies the extension's source directory into the Pi extensions directory,
# preserving the `<name>/index.ts` layout so directory-form (multi-file)
# extensions are auto-discovered by Pi.
#
# Arguments:
#   $1 - Extension name. Source must exist at
#        `${src_dir}/<name>/index.ts`.
#
# Returns:
#   0 on success, 1 if the source is missing or the copy fails.
#
install_extension() {
  local ext_name="$1"
  local source_dir="${src_dir}/${ext_name}"
  local source_file="${source_dir}/index.ts"
  local target_dir="${pi_extensions_dir}/${ext_name}"

  if [[ ! -f "${source_file}" ]]; then
    print_error "Extension entry point not found: ${source_file}"
    return 1
  fi

  backup_existing_extension "${ext_name}"

  print_info "Installing ${ext_name}..."
  # Replace any previous install so files removed from source do not linger.
  rm -rf "${target_dir}"
  if cp -R "${source_dir}" "${target_dir}"; then
    print_success "Installed ${ext_name} to ${target_dir}/."
    return 0
  else
    print_error "Failed to install ${ext_name}."
    return 1
  fi
}

# install_all_extensions - Install every available extension.
#
install_all_extensions() {
  print_info "Installing all extensions..."

  local success_count=0
  local fail_count=0
  local ext

  while IFS= read -r ext; do
    if install_extension "${ext}"; then
      success_count=$((success_count + 1))
    else
      fail_count=$((fail_count + 1))
    fi
  done < <(discover_extensions)

  print_summary "${success_count}" "${fail_count}"
}

# install_named_extensions - Install a specific set of named extensions.
#
# Unknown names are reported and counted as failures, but do not abort the run.
#
# Arguments:
#   $@ - Extension names to install.
#
install_named_extensions() {
  local success_count=0
  local fail_count=0
  local ext_name

  for ext_name in "$@"; do
    if ! extension_exists "${ext_name}"; then
      print_error "Unknown extension: ${ext_name}"
      list_extensions
      fail_count=$((fail_count + 1))
      continue
    fi

    if install_extension "${ext_name}"; then
      success_count=$((success_count + 1))
    else
      fail_count=$((fail_count + 1))
    fi
  done

  print_summary "${success_count}" "${fail_count}"
}

# install_role_seeds - Copy this repo's role definitions to the user's roles dir.
#
# `role-switcher` discovers roles as `<name>.md` files in `~/.pi/roles/`, so the
# personas this repo ships have to land there to be selectable. They are seeds,
# not managed files: an existing role of the same name is LEFT ALONE rather than
# replaced, because these files are meant to be edited and an installer that
# overwrote them would discard the user's own wording on every run. Deleting one
# and re-running is the way to get the original back.
#
# Reads the globals `roles_src_dir` and `pi_roles_dir` from `run/install`.
#
install_role_seeds() {
  if [[ ! -d "${roles_src_dir}" ]]; then
    print_warning "No role seeds found at ${roles_src_dir}."
    return 0
  fi

  print_info "Installing role definitions..."
  mkdir -p "${pi_roles_dir}"

  local copied=0 kept=0 role name
  for role in "${roles_src_dir}"/*.md; do
    # Guard against the glob staying literal when the directory has no matches.
    [[ -e "${role}" ]] || continue

    name="$(basename "${role}")"
    if [[ -e "${pi_roles_dir}/${name}" ]]; then
      kept=$((kept + 1))
      continue
    fi

    cp "${role}" "${pi_roles_dir}/${name}"
    copied=$((copied + 1))
  done

  print_success "Roles: ${copied} installed, ${kept} left as-is, in ${pi_roles_dir}/."
}
