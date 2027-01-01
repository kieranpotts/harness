#!/usr/bin/env bash

#
# Helpers for discovering and installing Pi extensions.
#
# `run/install` defines the source and destination directories for extensions
# and roles before sourcing these helpers.
# shellcheck disable=SC2154

# check_prerequisites - Check for Pi and prepare the target directory.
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
# Match discovered names so a relative path such as `../foo` is rejected.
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

# install_extension - Install a single extension from source.
#
# Copy the entire directory so Pi can discover `<name>/index.ts` and load
# its helper modules.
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

# has_roles - Test whether the user's roles directory contains any roles.
#
# A role is any `.md` file directly inside the directory, which matches how
# `role-switcher` discovers them. Symlinks count, even if they are broken.
#
# Returns:
#   0 if at least one role exists, 1 otherwise.
#
has_roles() {
  local role

  for role in "${pi_roles_dir}"/*.md; do
    [[ -d "${role}" && ! -L "${role}" ]] && continue
    # Guard against the glob staying literal when there are no matches.
    [[ -e "${role}" || -L "${role}" ]] && return 0
  done
  return 1
}

# install_role_seeds - Copy the bundled roles to the user's roles directory.
#
# Install the seeds only if the user has no roles. Otherwise, reinstalling would
# bring back bundled roles that the user has deleted or renamed. To restore a
# bundled role, copy it from `src/roles/`.
#
install_role_seeds() {
  if [[ ! -d "${roles_src_dir}" ]]; then
    print_warning "No role seeds found at ${roles_src_dir}."
    return 0
  fi

  if has_roles; then
    print_info "Skipped the bundled roles, because ${pi_roles_dir}/ already has roles."
    return 0
  fi

  print_info "Installing role definitions..."
  mkdir -p "${pi_roles_dir}"

  local copied=0 role
  for role in "${roles_src_dir}"/*.md; do
    # Guard against the glob staying literal when the directory has no matches.
    [[ -e "${role}" ]] || continue

    cp "${role}" "${pi_roles_dir}/"
    copied=$((copied + 1))
  done

  print_success "Installed ${copied} role(s) to ${pi_roles_dir}/."
}
