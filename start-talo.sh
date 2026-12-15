#!/usr/bin/env bash
set -eu

project_dir="$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)"
private_dir="$(dirname -- "$project_dir")/.private"
python_bin="$private_dir/talo-venv/bin/python"
ollama_bin="$private_dir/ollama/bin/ollama"
ollama_pid=''

if [ ! -x "$python_bin" ]; then
  printf '%s\n' 'Talo speech dependencies are missing. See README.md for setup.' >&2
  exit 1
fi

if ! curl -fsS --max-time 2 http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
  if [ -x "$ollama_bin" ]; then
    OLLAMA_MODELS="$private_dir/ollama-models" "$ollama_bin" serve &
    ollama_pid=$!
  else
    printf '%s\n' 'Ollama is not installed here; cloud AI can still be used.'
  fi
fi

cleanup() {
  if [ -n "$ollama_pid" ]; then kill "$ollama_pid" 2>/dev/null || true; fi
}
trap cleanup EXIT INT TERM
cd "$project_dir"
"$python_bin" -u server.py
