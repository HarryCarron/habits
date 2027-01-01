# Source this from ~/.zshrc or ~/.bashrc, after setting SNUS_URL.
#   snus      log a pouch at the default strength
#   snus 4    log a 4 mg pouch
snus() {
  if [ -z "$SNUS_URL" ]; then
    echo "snus: set SNUS_URL to your web app URL" >&2
    return 1
  fi
  # No -X POST: Google replies with a redirect, which curl must follow as a GET.
  curl -sS --fail -L --data "strength=${1:-}" "$SNUS_URL" && echo
}
