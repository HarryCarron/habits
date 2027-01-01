# Source this from ~/.zshrc or ~/.bashrc, after setting HABIT_URL.
#   habit snus                          log with the habit's default value
#   habit snus 4                        log a value
#   habit screen-time 190 2026-12-31    fill in a past day
habit() {
  if [ -z "$HABIT_URL" ]; then
    echo "habit: set HABIT_URL to your web app URL" >&2
    return 1
  fi
  if [ -z "$1" ]; then
    echo "usage: habit <id> [value] [yyyy-mm-dd]" >&2
    return 1
  fi
  local id="$1" value="$2" day="$3"
  # Allow a date with no value.
  case "$value" in
    ????-??-??) day="$value" value="" ;;
  esac
  # No -X POST: Google replies with a redirect, which curl must follow as a GET.
  curl -sS --fail -L --data-urlencode "habit=$id" --data-urlencode "value=$value" \
    --data-urlencode "date=$day" "$HABIT_URL" && echo
}
