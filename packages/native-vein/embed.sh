#!/usr/bin/env bash
# Prints a Blood file that holds the text of each source FILE, so that a development build can read its own
# source without a file system. Usage: embed.sh NAMESPACE FILE.. > sources.blood
set -euo pipefail
printf 'namespace %s\n\n/// Each file of the app, and what it says.\npub const FILES: [(str, str); %d] = [\n' "$1" $(($# - 1))
shift
for file in "$@"; do printf '    ("%s", r########"' "$file"; cat "$file"; printf '"########)\n'; done
printf ']\n'
