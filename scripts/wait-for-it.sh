#!/usr/bin/env bash
#   Use this script to wait until a host and port become available.
#
#   Usage:
#     ./wait-for-it.sh host:port [-t timeout] [-- command args]
#     ./wait-for-it.sh -s host:port [-t timeout] [-- command args]
#     ./wait-for-it.sh -l host:port [-t timeout] [-- command args]
#
#   Options:
#     -s, --strict            Only execute command if the host and port are available.
#     -l, --listen            Use nc -l instead of nc.
#     -t, --timeout TIMEOUT   Timeout in seconds, zero for no timeout.
#     --                  Execute command after the test finishes.
#

set -e

TIMEOUT=15
STRICT=0
LISTEN=0
CMD=""
HOST=""
PORT=""

while (( "$#" )); do
  case "$1" in
    -s | --strict)
      STRICT=1
      shift
      ;;
    -l | --listen)
      LISTEN=1
      shift
      ;;
    -t | --timeout)
      TIMEOUT="$2"
      if [[ "$TIMEOUT" =~ ^[0-9]+$ ]]; then
        shift 2
      else
        echo "Error: Timeout must be an integer." >&2
        exit 1
      fi
      ;;
    --)
      shift
      CMD="$@"
      break
      ;;
    *:*)
      HOST="$(echo "$1" | cut -d: -f1)"
      PORT="$(echo "$1" | cut -d: -f2)"
      shift
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

if [[ -z "$HOST" || -z "$PORT" ]]; then
  echo "Error: Host and port are required." >&2
  exit 1
fi

echo "Waiting for $HOST:$PORT to be available (timeout: $TIMEOUTs)"

start_time=$(date +%s)
while :; do
  if (( LISTEN )); then
    (nc -l "$HOST" "$PORT" -w 1 >/dev/null 2>&1)
  else
    (nc -z "$HOST" "$PORT" -w 1 >/dev/null 2>&1)
  fi
  if (( $? == 0 )); then
    echo "$HOST:$PORT is available."
    break
  fi

  current_time=$(date +%s)
  elapsed_time=$(( current_time - start_time ))

  if (( TIMEOUT > 0 && elapsed_time >= TIMEOUT )); then
    echo "Timeout reached while waiting for $HOST:$PORT." >&2
    if (( STRICT )); then
      exit 1
    fi
    break
  fi

  sleep 1
done

if [[ -n "$CMD" ]]; then
  exec "$CMD"
fi
